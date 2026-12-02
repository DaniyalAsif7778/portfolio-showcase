export const ANALYTICS_CONSENT_KEY = "portfolio_analytics_consent";
export const TRAFFIC_MODE_KEY = "portfolio_traffic_mode";
export const ANALYTICS_CONSENT_EVENT = "portfolio:analytics-consent-changed";
export const OPEN_ANALYTICS_SETTINGS_EVENT = "portfolio:open-analytics-settings";

function readPublicMetaContent(name: string) {
  if (typeof document === "undefined") return "";
  return (
    document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content
      .trim() || ""
  );
}

export const GTM_ID = readPublicMetaContent("gtm-container-id");
export const CLARITY_PROJECT_ID = readPublicMetaContent("clarity-project-id");

export const EXCLUDED_ROUTE_PREFIXES = ["/admin-panel"];

export const CAMPAIGN_QUERY_PARAMETERS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
]);

export const STATE_QUERY_PARAMETERS = new Set([
  "page",
  "sort",
  "tab",
  "view",
  "category",
]);
