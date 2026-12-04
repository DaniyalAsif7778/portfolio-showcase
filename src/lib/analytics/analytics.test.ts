import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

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
    vi.useFakeTimers();
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.trackEvent("contact_form_success", {});

    expect(document.querySelector('[data-portfolio-gtm="true"]')).toBeNull();
    expect(document.querySelector('[data-portfolio-clarity="true"]')).toBeNull();
    expect(getPortfolioEvents()).toHaveLength(0);

    analytics.setAnalyticsConsent("granted");
    expect(document.querySelector('[data-portfolio-gtm="true"]')).toBeNull();
    vi.advanceTimersByTime(5000);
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

  it("uses Clarity consentv2 for consent grants and later revocations", async () => {
    vi.useFakeTimers();
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();

    analytics.setAnalyticsConsent("denied");
    expect(document.querySelector('[data-portfolio-clarity="true"]')).toBeNull();

    analytics.setAnalyticsConsent("granted");
    vi.advanceTimersByTime(5000);
    expect(window.clarity?.q).toContainEqual([
      "consentv2",
      { ad_Storage: "denied", analytics_Storage: "granted" },
    ]);

    analytics.setAnalyticsConsent("denied");
    expect(window.clarity?.q).toContainEqual([
      "consentv2",
      { ad_Storage: "denied", analytics_Storage: "denied" },
    ]);
    expect(window.clarity?.q?.some(([command]) => command === "consent")).toBe(
      false,
    );
  });

  it("does not load providers if consent is withdrawn before idle loading", async () => {
    vi.useFakeTimers();
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();

    analytics.setAnalyticsConsent("granted");
    analytics.setAnalyticsConsent("denied");
    vi.advanceTimersByTime(5000);

    expect(document.querySelector('[data-portfolio-gtm="true"]')).toBeNull();
    expect(document.querySelector('[data-portfolio-clarity="true"]')).toBeNull();
  });

  it("does not mark a page view as tracked until an event can be sent", async () => {
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();

    expect(analytics.trackPageView("/contact", "")).toBe(false);
    expect(getPortfolioEvents()).toHaveLength(0);

    analytics.setAnalyticsConsent("granted");
    expect(analytics.trackPageView("/contact", "")).toBe(true);
    expect(analytics.trackPageView("/contact", "")).toBe(false);
    expect(getPortfolioEvents()).toContainEqual(
      expect.objectContaining({ event_name: "page_view" }),
    );
    expect(
      getPortfolioEvents().filter((event) => event.event_name === "page_view"),
    ).toHaveLength(1);
  });

  it("queues one custom GTM event with the real name and sanitized parameters", async () => {
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.setAnalyticsConsent("granted");

    analytics.trackEvent("project_detail_view", {
      project_name: "Demo project",
      project_slug: "demo",
      project_category: "Portfolio",
    });

    expect(window.dataLayer).toContainEqual(
      expect.objectContaining({
        event: "portfolio_analytics_event",
        event_name: "project_detail_view",
        project_slug: "demo",
      }),
    );
    expect(
      (window.dataLayer || []).filter(
        (item) => Array.isArray(item) && item[0] === "event",
      ),
    ).toHaveLength(0);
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

  it("does not let a broken data layer interrupt the caller", async () => {
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.setAnalyticsConsent("granted");

    const logError = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(window.dataLayer!, "push").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() =>
      analytics.trackEvent("contact_form_success", {}),
    ).not.toThrow();
    expect(analytics.trackEvent("contact_form_success", {})).toBe(false);
    expect(logError).toHaveBeenCalledWith(
      "Analytics event could not be queued.",
      expect.any(Error),
    );
  });

  it("blocks events for admin routes and preview content", async () => {
    vi.useFakeTimers();
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.setAnalyticsConsent("granted");

    window.history.replaceState({}, "", "/admin-panel");
    expect(analytics.trackEvent("contact_form_success", {})).toBe(false);
    analytics.synchronizeAnalyticsRoute("/admin-panel");
    vi.advanceTimersByTime(5000);
    expect(document.querySelector('[data-portfolio-gtm="true"]')).toBeNull();
    expect(document.querySelector('[data-portfolio-clarity="true"]')).toBeNull();

    window.history.replaceState({}, "", "/");
    const preview = document.createElement("main");
    preview.dataset.analyticsExclude = "true";
    document.body.appendChild(preview);
    expect(analytics.trackEvent("project_detail_view", {
      project_name: "Demo",
      project_slug: "demo",
    })).toBe(false);
    preview.remove();
    expect(getPortfolioEvents()).toHaveLength(0);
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

  it("removes personal data from automatic page titles", async () => {
    const analytics = await loadAnalytics();
    analytics.initializeAnalytics();
    analytics.setAnalyticsConsent("granted");
    document.title = "Contact ada@example.com";

    analytics.trackPageView("/contact", "");

    expect(getPortfolioEvents()[0]).toMatchObject({
      event_name: "page_view",
      page_title: "Link",
    });
    expect(JSON.stringify(getPortfolioEvents())).not.toContain("ada@example.com");
  });
});
