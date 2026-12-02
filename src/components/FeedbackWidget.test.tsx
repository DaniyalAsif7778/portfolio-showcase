import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import FeedbackWidget from "./FeedbackWidget";
import {
  initializeAnalytics,
  setAnalyticsConsent,
} from "@/lib/analytics/analytics";

const { send } = vi.hoisted(() => ({ send: vi.fn() }));

vi.mock("@emailjs/browser", () => ({ default: { send } }));
vi.mock("@/hooks/useSiteSettings", () => ({
  useSiteSettings: () => ({ settings: { name: "Daniyal Asif" } }),
}));

describe("FeedbackWidget", () => {
  beforeEach(() => {
    send.mockReset().mockResolvedValue({ status: 200 });
    window.localStorage.clear();
    window.dataLayer = undefined;
    window.gtag = undefined;
    document
      .querySelectorAll('script[data-portfolio-gtm="true"]')
      .forEach((script) => script.remove());
    initializeAnalytics();
    document.title = "Pulse Analytics | Daniyal Asif";
  });

  it("sends feedback with the current page and optional reply address", async () => {
    let resolveSend!: (response: { status: number }) => void;
    send.mockImplementation(() => new Promise((resolve) => {
      resolveSend = resolve;
    }));
    setAnalyticsConsent("granted");
    render(
      <MemoryRouter initialEntries={["/projects/pulse-analytics"]}>
        <FeedbackWidget />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Give feedback" }));
    fireEvent.change(screen.getByLabelText("What could be better?"), {
      target: { value: "The timeline is helpful." },
    });
    fireEvent.change(screen.getByLabelText("Email (optional, if you’d like a reply)"), {
      target: { value: "visitor@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(
      (window.dataLayer || []).filter(
        (item) =>
          typeof item === "object" &&
          item !== null &&
          (item as { event_name?: string }).event_name ===
            "feedback_submit_success",
      ),
    ).toHaveLength(0);
    await act(async () => {
      resolveSend({ status: 200 });
    });
    expect(send).toHaveBeenCalledWith(
      "service_4pjt1o8",
      "template_j070jzr",
      expect.objectContaining({
        from_name: "Portfolio visitor",
        from_email: "visitor@example.com",
        reply_to: "visitor@example.com",
        to_name: "Daniyal Asif",
        subject: "Website feedback — Pulse Analytics | Daniyal Asif",
        message: expect.stringContaining(`The timeline is helpful.\n\nPage: Pulse Analytics | Daniyal Asif\nURL: ${window.location.origin}/projects/pulse-analytics`),
      }),
      "d7-qXzSLUnT7xVTbY",
    );
    expect(await screen.findByRole("status")).toHaveTextContent("Thanks — your feedback was sent.");
    const analyticsEvents = (window.dataLayer || []).filter(
      (item) =>
        typeof item === "object" &&
        item !== null &&
        (item as { event?: string }).event === "portfolio_analytics_event",
    );
    expect(analyticsEvents).toContainEqual(
      expect.objectContaining({
        event_name: "feedback_submit_success",
        traffic_type: "external",
      }),
    );
    expect(JSON.stringify(analyticsEvents)).not.toContain("visitor@example.com");
    expect(JSON.stringify(analyticsEvents)).not.toContain("The timeline is helpful.");
  });
});
