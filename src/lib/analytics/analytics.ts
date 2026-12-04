import {
  ANALYTICS_CONSENT_EVENT,
  ANALYTICS_CONSENT_KEY,
  CLARITY_PROJECT_ID,
  EXCLUDED_ROUTE_PREFIXES,
  GTM_ID,
} from "./analytics.config";
import {
  getRouteIdentity,
  getSanitizedPagePath,
  sanitizeLinkText,
  sanitizePageLocation,
  sanitizeReferrer,
} from "./urlSanitizer";
import { getTrafficType } from "./trafficClassification";
import type {
  AnalyticsConsent,
  AnalyticsDataLayerEvent,
  AnalyticsEventName,
  AnalyticsEventParameters,
} from "./analytics.types";

type ConsentSettings = {
  analytics_storage: "granted" | "denied";
  ad_storage: "denied";
  ad_user_data: "denied";
  ad_personalization: "denied";
};

const EVENT_PARAMETER_ALLOWLIST: Record<
  AnalyticsEventName,
  readonly string[]
> = {
  page_view: [
    "page_location",
    "page_path",
    "page_title",
    "page_referrer",
  ],
  section_view: ["section_id", "section_name"],
  scroll_depth: ["depth_percent"],
  navigation_click: ["link_type", "link_text"],
  outbound_click: ["link_type", "link_domain", "link_text"],
  project_detail_view: ["project_name", "project_slug", "project_category"],
  project_cta_click: [
    "project_name",
    "project_slug",
    "cta_type",
    "link_domain",
  ],
  project_media_interaction: [
    "project_name",
    "project_slug",
    "media_type",
    "media_action",
  ],
  project_timeline_phase_select: [
    "project_name",
    "project_slug",
    "phase_index",
  ],
  cv_download_click: ["link_domain", "link_text"],
  linkedin_click: ["link_domain", "link_text"],
  github_profile_click: ["link_domain", "link_text"],
  email_click: ["link_type", "link_text"],
  profile_page_view: [],
  contact_form_view: [],
  contact_form_start: [],
  contact_form_submit_attempt: ["has_attachment"],
  contact_form_success: [],
  contact_form_error: ["error_category"],
  contact_form_rate_limited: [],
  feedback_widget_open: [],
  feedback_form_start: [],
  feedback_submit_attempt: [],
  feedback_submit_success: [],
  feedback_submit_error: ["error_category"],
  feedback_rate_limited: [],
};

const EMPTY_CONSENT: ConsentSettings = {
  analytics_storage: "denied",
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
};

let consentChoice: AnalyticsConsent = "unknown";
let lastTrackedPageLocation = "";
let lastTrackedRouteIdentity = "";
let clarityEnabled = false;
let dataLayerInitialized = false;
let analyticsProvidersScheduled = false;

function isExcludedPath(pathname: string) {
  return EXCLUDED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function isAnalyticsExcluded() {
  return (
    typeof window === "undefined" ||
    isExcludedPath(window.location.pathname) ||
    Boolean(document.querySelector('[data-analytics-exclude="true"]'))
  );
}

function ensureDataLayer() {
  if (typeof window === "undefined") return false;

  try {
    window.dataLayer = window.dataLayer || [];
    window.gtag =
      window.gtag ||
      function gtag() {
        // Google’s gtag queue uses the original arguments object.
        // eslint-disable-next-line prefer-rest-params
        window.dataLayer?.push(arguments);
      };
    if (!dataLayerInitialized) {
      window.gtag("consent", "default", EMPTY_CONSENT);
      dataLayerInitialized = true;
    }
    return true;
  } catch (error) {
    console.error("Google consent initialization failed.", error);
    return false;
  }
}

function updateGoogleConsent(granted: boolean) {
  if (typeof window === "undefined") return;
  if (!ensureDataLayer()) return;
  try {
    window.gtag?.("consent", "update", {
      ...EMPTY_CONSENT,
      analytics_storage: granted ? "granted" : "denied",
    } satisfies ConsentSettings);
  } catch (error) {
    console.error("Google consent update failed.", error);
  }
}

function loadGoogleTagManager() {
  if (
    typeof document === "undefined" ||
    !GTM_ID ||
    document.querySelector('script[data-portfolio-gtm="true"]')
  ) {
    return;
  }

  try {
    if (!ensureDataLayer()) return;
    window.gtag?.("js", new Date());
    window.dataLayer?.push({ "gtm.start": Date.now(), event: "gtm.js" });

    const script = document.createElement("script");
    script.async = true;
    script.dataset.portfolioGtm = "true";
    script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(GTM_ID)}`;
    script.addEventListener("error", () => {
      console.warn("Google Tag Manager is unavailable; analytics will retry on the next page visit.");
    });
    document.head.appendChild(script);
  } catch (error) {
    console.error("Google Tag Manager could not be initialized.", error);
  }
}

function ensureClarityQueue() {
  if (typeof window === "undefined" || window.clarity) return;
  const clarityQueue = ((...arguments_: unknown[]) => {
    clarityQueue.q.push(arguments_);
  }) as Window["clarity"];
  clarityQueue.q = [];
  window.clarity = clarityQueue;
}

function loadClarity() {
  if (
    typeof document === "undefined" ||
    !CLARITY_PROJECT_ID ||
    isAnalyticsExcluded()
  ) {
    return;
  }

  try {
    ensureClarityQueue();
    window.clarity?.("consentv2", {
      ad_Storage: "denied",
      analytics_Storage: "granted",
    });
    window.clarity?.("set", "traffic_type", getTrafficType());
    clarityEnabled = true;

    if (document.querySelector('script[data-portfolio-clarity="true"]')) return;
    const script = document.createElement("script");
    script.async = true;
    script.dataset.portfolioClarity = "true";
    script.src = `https://www.clarity.ms/tag/${encodeURIComponent(CLARITY_PROJECT_ID)}`;
    script.addEventListener("error", () => {
      console.warn("Microsoft Clarity is unavailable; analytics will retry on the next page visit.");
    });
    document.head.appendChild(script);
  } catch (error) {
    console.error("Microsoft Clarity could not be initialized.", error);
  }
}

function scheduleAnalyticsProviders() {
  if (
    typeof window === "undefined" ||
    analyticsProvidersScheduled ||
    consentChoice !== "granted" ||
    isAnalyticsExcluded()
  ) {
    return;
  }

  analyticsProvidersScheduled = true;
  const loadWhenIdle = () => {
    analyticsProvidersScheduled = false;
    if (consentChoice !== "granted" || isAnalyticsExcluded()) return;
    loadGoogleTagManager();
    loadClarity();
  };

  const idleWindow = window as Window & {
    requestIdleCallback?: (
      callback: () => void,
      options?: { timeout: number },
    ) => number;
  };
  if (idleWindow.requestIdleCallback) {
    idleWindow.requestIdleCallback(loadWhenIdle, { timeout: 5000 });
  } else {
    window.setTimeout(loadWhenIdle, 5000);
  }
}

function updateClarityConsent(granted: boolean) {
  if (typeof window === "undefined" || !window.clarity) return;
  try {
    window.clarity("consentv2", {
      ad_Storage: "denied",
      analytics_Storage: granted ? "granted" : "denied",
    });
    clarityEnabled = granted;
  } catch (error) {
    console.error("Microsoft Clarity consent update failed.", error);
  }
}

function updateStoredConsent(choice: Exclude<AnalyticsConsent, "unknown">) {
  try {
    window.localStorage.setItem(ANALYTICS_CONSENT_KEY, choice);
  } catch {
    // Keep the current-session choice active if browser storage is unavailable.
  }
}

export function getAnalyticsConsent(): AnalyticsConsent {
  return consentChoice;
}

export function isAnalyticsConsentGranted() {
  return consentChoice === "granted";
}

export function initializeAnalytics() {
  if (typeof window === "undefined") return;

  ensureDataLayer();
  try {
    const storedChoice = window.localStorage.getItem(ANALYTICS_CONSENT_KEY);
    consentChoice =
      storedChoice === "granted" || storedChoice === "denied"
        ? storedChoice
        : "unknown";
  } catch {
    consentChoice = "unknown";
  }

  if (consentChoice === "granted" && !isAnalyticsExcluded()) {
    updateGoogleConsent(true);
    scheduleAnalyticsProviders();
  } else if (
    consentChoice === "denied" &&
    document.querySelector('script[data-portfolio-clarity="true"]')
  ) {
    updateClarityConsent(false);
  }
}

export function setAnalyticsConsent(
  choice: Exclude<AnalyticsConsent, "unknown">,
) {
  if (typeof window === "undefined") return;

  consentChoice = choice;
  updateStoredConsent(choice);
  updateGoogleConsent(choice === "granted");

  if (choice === "granted" && !isAnalyticsExcluded()) {
    scheduleAnalyticsProviders();
  } else if (
    choice === "denied" &&
    (clarityEnabled ||
      document.querySelector('script[data-portfolio-clarity="true"]'))
  ) {
    updateClarityConsent(false);
  }

  window.dispatchEvent(new Event(ANALYTICS_CONSENT_EVENT));
}

export function synchronizeAnalyticsRoute(pathname: string) {
  if (consentChoice !== "granted") return;

  if (isExcludedPath(pathname)) {
    if (
      clarityEnabled ||
      document.querySelector('script[data-portfolio-clarity="true"]')
    ) {
      updateClarityConsent(false);
    }
    return;
  }

  if (isAnalyticsExcluded()) {
    if (
      clarityEnabled ||
      document.querySelector('script[data-portfolio-clarity="true"]')
    ) {
      updateClarityConsent(false);
    }
    return;
  }
  scheduleAnalyticsProviders();
}

function getSafePageTitle() {
  const title = sanitizeLinkText(document.title, 120);
  return title || "Portfolio";
}

export function trackEvent<T extends AnalyticsEventName>(
  eventName: T,
  parameters: AnalyticsEventParameters[T],
): boolean {
  if (
    typeof window === "undefined" ||
    !isAnalyticsConsentGranted() ||
    isAnalyticsExcluded()
  ) {
    return false;
  }

  const parameterRecord = parameters as Record<string, unknown>;
  const safeParameters: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(parameterRecord)) {
    if (!EVENT_PARAMETER_ALLOWLIST[eventName].includes(key)) continue;
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      if (typeof value !== "string") {
        safeParameters[key] = value;
      } else if (key === "page_location") {
        safeParameters[key] = sanitizePageLocation(value);
      } else if (key === "page_path") {
        safeParameters[key] = getSanitizedPagePath(
          value.split("?")[0],
          value.includes("?") ? `?${value.split("?").slice(1).join("?")}` : "",
        );
      } else {
        safeParameters[key] = sanitizeLinkText(
          value,
          key === "project_name" || key === "page_title" ? 120 : 80,
        );
      }
    }
  }

  const event: AnalyticsDataLayerEvent = {
    event: "portfolio_analytics_event",
    event_name: eventName,
    traffic_type: getTrafficType(),
    page_path: getSanitizedPagePath(
      window.location.pathname,
      window.location.search,
    ),
    page_title: getSafePageTitle(),
    ...safeParameters,
  };

  try {
    if (!ensureDataLayer()) return false;
    window.dataLayer.push(event);
    return true;
  } catch (error) {
    console.error("Analytics event could not be queued.", error);
    return false;
  }
}

export function trackPageView(pathname: string, search: string) {
  const identity = getRouteIdentity(pathname, search);
  if (
    identity === lastTrackedRouteIdentity ||
    !isAnalyticsConsentGranted() ||
    isAnalyticsExcluded()
  ) {
    return false;
  }

  const pagePath = getSanitizedPagePath(pathname, search);
  const pageLocation = sanitizePageLocation(window.location.href);
  if (!pageLocation) return false;

  const sent = trackEvent("page_view", {
    page_location: pageLocation,
    page_path: pagePath,
    page_title: getSafePageTitle(),
    page_referrer:
      lastTrackedPageLocation || sanitizeReferrer(document.referrer),
  });
  if (!sent) return false;

  lastTrackedRouteIdentity = identity;
  lastTrackedPageLocation = pageLocation;

  if (pathname === "/profiles") trackEvent("profile_page_view", {});
  if (pathname === "/contact") trackEvent("contact_form_view", {});
  return true;
}
