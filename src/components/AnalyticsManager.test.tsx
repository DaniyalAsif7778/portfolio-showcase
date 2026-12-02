import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
    render(
      <MemoryRouter initialEntries={["/"]}>
        <AnalyticsManager />
      </MemoryRouter>,
    );

    const consentNotice = screen.getByRole("complementary");
    expect(consentNotice).toHaveTextContent(
      "Optional analytics help me understand which pages and projects visitors interact with.",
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
      screen.getByRole("button", { name: "Allow optional analytics" }),
    );
    expect(
      document.querySelector('script[data-portfolio-gtm="true"]'),
    ).not.toBeNull();

    act(() => {
      window.dispatchEvent(new Event(OPEN_ANALYTICS_SETTINGS_EVENT));
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Keep optional analytics off" }),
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
      screen.getByRole("button", { name: "Allow optional analytics" }),
    ).toBeInTheDocument();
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
