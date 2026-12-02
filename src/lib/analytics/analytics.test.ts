import { beforeEach, describe, expect, it, vi } from "vitest";

type DataLayerEvent = Record<string, unknown> & {
  event?: string;
  event_name?: string;
};

async function loadAnalytics() {
  vi.resetModules();
  return import("./analytics");
}

function getPortfolioEvents() {
  return (window.dataLayer || []).filter(
    (item): item is DataLayerEvent =>
      typeof item === "object" &&
      item !== null &&
      (item as DataLayerEvent).event === "portfolio_analytics_event",
  );
}

describe("analytics consent and event handling", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.dataLayer = undefined;
    window.gtag = undefined;
    window.clarity = undefined;
    document
      .querySelectorAll(
        'script[data-portfolio-gtm="true"], script[data-portfolio-clarity="true"]',
      )
      .forEach((script) => script.remove());
    window.history.replaceState({}, "", "/");
  });

  it("does not load providers or push analytics events before consent", async () => {
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.trackEvent("contact_form_success", {});

    expect(document.querySelector('[data-portfolio-gtm="true"]')).toBeNull();
    expect(document.querySelector('[data-portfolio-clarity="true"]')).toBeNull();
    expect(getPortfolioEvents()).toHaveLength(0);

    analytics.setAnalyticsConsent("granted");
    expect(document.querySelector('[data-portfolio-gtm="true"]')).toHaveAttribute(
      "src",
      expect.stringContaining("id=GTM-P4CNJSPJ"),
    );
    expect(
      document.querySelector<HTMLScriptElement>(
        '[data-portfolio-clarity="true"]',
      )?.src,
    ).toContain("https://www.clarity.ms/tag/zmtmfhl7wo");
    analytics.trackEvent("contact_form_success", {});
    expect(getPortfolioEvents()).toHaveLength(1);
  });

  it("respects rejected consent and labels internal traffic without excluding it", async () => {
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.setAnalyticsConsent("denied");
    analytics.trackEvent("contact_form_success", {});
    expect(getPortfolioEvents()).toHaveLength(0);

    analytics.setAnalyticsConsent("granted");
    window.localStorage.setItem("portfolio_traffic_mode", "internal");
    analytics.trackEvent("section_view", {
      section_id: "projects",
      section_name: "Projects",
    });

    expect(getPortfolioEvents()).toHaveLength(1);
    expect(getPortfolioEvents()[0]).toMatchObject({
      event_name: "section_view",
      traffic_type: "internal",
    });
  });

  it("sends one sanitized page view for a meaningful route", async () => {
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.setAnalyticsConsent("granted");
    window.history.replaceState(
      {},
      "",
      "/contact?email=ada%40example.com&utm_source=portfolio&password=secret",
    );
    document.title = "Contact";
    Object.defineProperty(document, "referrer", {
      configurable: true,
      value: "https://search.example/?email=ada%40example.com",
    });

    analytics.trackPageView(
      "/contact",
      "?email=ada%40example.com&utm_source=portfolio&password=secret",
    );
    analytics.trackPageView(
      "/contact",
      "?email=ada%40example.com&utm_source=portfolio&password=secret",
    );

    const pageViews = getPortfolioEvents().filter(
      (event) => event.event_name === "page_view",
    );
    expect(pageViews).toHaveLength(1);
    expect(pageViews[0]).toMatchObject({
      event_name: "page_view",
      page_path: "/contact?utm_source=portfolio",
      page_location: `${window.location.origin}/contact?utm_source=portfolio`,
      page_referrer: "https://search.example/",
    });
    expect(JSON.stringify(getPortfolioEvents())).not.toContain("ada@example.com");
    expect(JSON.stringify(getPortfolioEvents())).not.toContain("secret");
  });
});
