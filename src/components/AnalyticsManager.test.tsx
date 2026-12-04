import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AnalyticsManager from "./AnalyticsManager";
import {
  initializeAnalytics,
  setAnalyticsConsent,
} from "@/lib/analytics/analytics";
import {
  OPEN_ANALYTICS_SETTINGS_EVENT,
} from "@/lib/analytics/analytics.config";

vi.mock("@vercel/analytics/react", () => ({
  Analytics: () => null,
}));

describe("AnalyticsManager consent controls", () => {
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  beforeEach(() => {
    window.localStorage.clear();
    window.dataLayer = undefined;
    window.gtag = undefined;
    window.history.replaceState({}, "", "/");
    document
      .querySelectorAll('script[data-portfolio-gtm="true"]')
      .forEach((script) => script.remove());
    initializeAnalytics();
  });

  it("loads analytics only after acceptance and lets visitors change their choice", () => {
    vi.useFakeTimers();
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AnalyticsManager />
      </MemoryRouter>,
    );

    const consentNotice = screen.getByRole("complementary");
    expect(consentNotice).toHaveTextContent(
      "Analytics help me understand which pages and projects visitors interact with.",
    );
    expect(consentNotice).toHaveTextContent(
      "Your name, email, message, and attachments aren't included in analytics events.",
    );
    expect(consentNotice).toHaveTextContent(
      "Reports may include approximate city and country; location never excludes visitors.",
    );
    expect(consentNotice).not.toHaveTextContent(
      /Google Tag Manager|Google Analytics|Vercel Analytics|Microsoft Clarity/,
    );

    expect(
      document.querySelector('script[data-portfolio-gtm="true"]'),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Allow analytics" }),
    );
    expect(
      document.querySelector('script[data-portfolio-gtm="true"]'),
    ).toBeNull();
    vi.advanceTimersByTime(5000);
    expect(
      document.querySelector('script[data-portfolio-gtm="true"]'),
    ).not.toBeNull();

    act(() => {
      window.dispatchEvent(new Event(OPEN_ANALYTICS_SETTINGS_EVENT));
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Keep analytics off" }),
    );
    expect(window.localStorage.getItem("portfolio_analytics_consent")).toBe(
      "denied",
    );
  });

  it("can be minimized and expanded without choosing analytics consent", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AnalyticsManager />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Minimize notice" }));
    expect(
      screen.getByRole("button", { name: "Expand notice" }),
    ).toHaveAttribute("aria-expanded", "false");
    expect(window.localStorage.getItem("portfolio_analytics_consent")).toBeNull();
    expect(
      document.querySelector('script[data-portfolio-gtm="true"]'),
    ).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Expand notice" }));
    expect(
      screen.getByRole("button", { name: "Minimize notice" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByRole("button", { name: "Allow analytics" }),
    ).toBeInTheDocument();
  });

  it("hides the notice while scrolling down and reveals it when scrolling up", () => {
    let scrollY = 100;
    Object.defineProperty(window, "scrollY", {
      configurable: true,
      get: () => scrollY,
    });
    let frameCallback: FrameRequestCallback | undefined;
    const requestAnimationFrame = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation((callback) => {
        frameCallback = callback;
        return 1;
      });

    render(
      <MemoryRouter initialEntries={["/"]}>
        <AnalyticsManager />
      </MemoryRouter>,
    );

    const notice = document.querySelector("[data-analytics-consent-banner]");
    expect(notice).toHaveAttribute("aria-hidden", "false");

    act(() => {
      scrollY = 140;
      fireEvent.scroll(window);
      frameCallback?.(0);
    });
    expect(notice).toHaveAttribute("aria-hidden", "true");

    act(() => {
      scrollY = 100;
      fireEvent.scroll(window);
      frameCallback?.(0);
    });
    expect(notice).toHaveAttribute("aria-hidden", "false");
    requestAnimationFrame.mockRestore();
  });

  it("does not load analytics on the admin route", () => {
    window.history.replaceState({}, "", "/admin-panel");
    initializeAnalytics();
    render(
      <MemoryRouter initialEntries={["/admin-panel"]}>
        <AnalyticsManager />
      </MemoryRouter>,
    );

    expect(screen.queryByRole("button", { name: "Allow analytics" })).toBeNull();
    setAnalyticsConsent("granted");
    expect(
      document.querySelector('script[data-portfolio-gtm="true"]'),
    ).toBeNull();
  });
});
