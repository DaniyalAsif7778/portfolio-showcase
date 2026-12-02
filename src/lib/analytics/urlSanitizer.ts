import {
  CAMPAIGN_QUERY_PARAMETERS,
  STATE_QUERY_PARAMETERS,
} from "./analytics.config";

const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const PHONE_PATTERN = /(?:\+?\d[\d\s().-]{7,}\d)/;
const SAFE_QUERY_VALUE = /^[\p{L}\p{N} _.-]{1,80}$/u;

function isSensitiveValue(value: string) {
  return EMAIL_PATTERN.test(value) || PHONE_PATTERN.test(value);
}

function sanitizePathname(pathname: string) {
  let decodedPath = pathname;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return "/[redacted]";
  }
  return isSensitiveValue(decodedPath) ? "/[redacted]" : pathname;
}

function sanitizeQuery(search: string, includeCampaign: boolean) {
  const parameters = new URLSearchParams(search);
  const sanitized = new URLSearchParams();

  parameters.forEach((value, rawKey) => {
    const key = rawKey.toLowerCase();
    const isCampaign = CAMPAIGN_QUERY_PARAMETERS.has(key);
    const isState = STATE_QUERY_PARAMETERS.has(key);
    if ((!isCampaign && !isState) || (isCampaign && !includeCampaign)) return;
    if (!SAFE_QUERY_VALUE.test(value) || isSensitiveValue(value)) return;
    sanitized.append(key, value);
  });

  sanitized.sort();
  return sanitized.toString();
}

export function getRouteIdentity(pathname: string, search: string) {
  const stateQuery = sanitizeQuery(search, false);
  return stateQuery ? `${pathname}?${stateQuery}` : pathname;
}

export function getSanitizedPagePath(pathname: string, search: string) {
  const query = sanitizeQuery(search, true);
  const safePathname = sanitizePathname(pathname);
  return query ? `${safePathname}?${query}` : safePathname;
}

export function sanitizePageLocation(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    const query = sanitizeQuery(url.search, true);
    const pathname = sanitizePathname(url.pathname);
    return `${url.origin}${pathname}${query ? `?${query}` : ""}`;
  } catch {
    return "";
  }
}

export function sanitizeReferrer(value: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
    return `${url.origin}${sanitizePathname(url.pathname)}`;
  } catch {
    return "";
  }
}

export function sanitizeLinkText(value: string, maxLength = 60) {
  const text = value.replace(/\s+/g, " ").trim();
  if (isSensitiveValue(text)) return "Link";
  return text.slice(0, maxLength);
}
