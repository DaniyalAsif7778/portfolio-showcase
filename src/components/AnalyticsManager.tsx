import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Analytics } from "@vercel/analytics/react";
import { Link, useLocation } from "react-router-dom";
import {
  ANALYTICS_CONSENT_EVENT,
  EXCLUDED_ROUTE_PREFIXES,
  OPEN_ANALYTICS_SETTINGS_EVENT,
} from "@/lib/analytics/analytics.config";
import {
  getAnalyticsConsent,
  isAnalyticsConsentGranted,
  setAnalyticsConsent,
  synchronizeAnalyticsRoute,
  trackEvent,
  trackPageView,
} from "@/lib/analytics/analytics";
import {
  getRouteIdentity,
  sanitizeLinkText,
} from "@/lib/analytics/urlSanitizer";
import type { AnalyticsConsent } from "@/lib/analytics/analytics.types";

const SECTION_LABELS: Record<string, string> = {
  home: "Home",
  skills: "Skills",
  projects: "Projects",
  about: "About",
  faq: "FAQ",
  contact: "Contact",
  "project-overview": "Project overview",
  "project-details": "Project details",
  "project-timeline": "Project timeline",
};

function isExcludedRoute(pathname: string) {
  return EXCLUDED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

function AnalyticsConsentBanner({
  visible,
  minimized,
  hiddenByScroll,
  onMinimizedChange,
}: {
  visible: boolean;
  minimized: boolean;
  hiddenByScroll: boolean;
  onMinimizedChange: (minimized: boolean) => void;
}) {
  if (!visible || isExcludedRoute(window.location.pathname)) return null;

  const className =
    `fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 z-[100] w-[min(26rem,calc(100vw-2rem))] rounded-xl border border-border bg-background text-foreground shadow-[0_16px_48px_-24px_rgba(12,27,29,0.65)] transition-[opacity,transform,visibility] duration-300 ease-out motion-reduce:transition-none md:bottom-4${hiddenByScroll ? " pointer-events-none invisible translate-y-3 opacity-0" : ""}`;

  if (minimized) {
    return (
      <aside
        className={`${className} px-4 py-2.5`}
        aria-labelledby="analytics-consent-title"
        aria-hidden={hiddenByScroll}
        data-analytics-consent-banner
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="analytics-consent-title"
            className="text-sm font-semibold normal-case tracking-normal"
          >
            Analytics
          </h2>
          <button
            type="button"
            className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            aria-label="Expand notice"
            aria-expanded={false}
            onClick={() => onMinimizedChange(false)}
          >
            <ChevronUp size={18} aria-hidden="true" />
          </button>
        </div>
      </aside>
    );
  }

  return (
    <aside
      className={`${className} p-4 md:p-5`}
      aria-labelledby="analytics-consent-title"
      aria-live="polite"
      aria-hidden={hiddenByScroll}
      data-analytics-consent-banner
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2
          id="analytics-consent-title"
          className="text-base font-semibold normal-case tracking-normal"
        >
          Analytics
        </h2>
        <button
          type="button"
          className="grid size-9 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="Minimize notice"
          aria-expanded={true}
          onClick={() => onMinimizedChange(true)}
        >
          <ChevronDown size={18} aria-hidden="true" />
        </button>
      </div>
      <p className="mb-3 text-sm leading-relaxed text-muted-foreground">
        Analytics help me understand which pages and projects visitors
        interact with. They stay off until you allow them. Your name, email,
        message, and attachments aren&apos;t included in analytics events.
        Reports may include approximate city and country; location never
        excludes visitors.{" "}
        <Link
          to="/privacy"
          className="font-medium text-foreground underline underline-offset-4"
        >
          Privacy policy
        </Link>
      </p>
      <div className="grid grid-cols-[1.2fr_1fr] gap-2">
        <button
          type="button"
          className="min-h-11 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground shadow-sm transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="Allow analytics"
          onClick={() => {
            setAnalyticsConsent("granted");
          }}
        >
          Allow
        </button>
        <button
          type="button"
          className="min-h-11 rounded-lg px-3 py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          aria-label="Keep analytics off"
          onClick={() => {
            setAnalyticsConsent("denied");
          }}
        >
          Keep off
        </button>
      </div>
    </aside>
  );
}

const AnalyticsManager = () => {
  const { pathname, search } = useLocation();
  const [consent, setConsent] = useState<AnalyticsConsent>(getAnalyticsConsent);
  const [bannerVisible, setBannerVisible] = useState(
    () => getAnalyticsConsent() === "unknown",
  );
  const [bannerMinimized, setBannerMinimized] = useState(false);
  const [bannerHiddenByScroll, setBannerHiddenByScroll] = useState(false);
  const routeIdentity = useMemo(
    () => getRouteIdentity(pathname, search),
    [pathname, search],
  );

  useLayoutEffect(() => {
    synchronizeAnalyticsRoute(pathname);
  }, [pathname]);

  useEffect(() => {
    const updateConsent = () => {
      const nextConsent = getAnalyticsConsent();
      setConsent(nextConsent);
      setBannerVisible((visible) =>
        nextConsent === "unknown" ? visible : false,
      );
      setBannerHiddenByScroll(false);
      if (nextConsent !== "unknown") setBannerMinimized(false);
    };
    const openSettings = () => {
      setBannerMinimized(false);
      setBannerHiddenByScroll(false);
      setBannerVisible(true);
    };

    window.addEventListener(ANALYTICS_CONSENT_EVENT, updateConsent);
    window.addEventListener(OPEN_ANALYTICS_SETTINGS_EVENT, openSettings);
    return () => {
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, updateConsent);
      window.removeEventListener(OPEN_ANALYTICS_SETTINGS_EVENT, openSettings);
    };
  }, []);

  useEffect(() => {
    if (!bannerVisible || isExcludedRoute(pathname)) {
      setBannerHiddenByScroll(false);
      return;
    }

    let previousY = window.scrollY;
    let directionTravel = 0;
    let direction = 0;
    let frame = 0;

    const updateBannerVisibility = () => {
      frame = 0;
      const currentY = window.scrollY;
      const delta = currentY - previousY;
      const nextDirection = Math.sign(delta);
      previousY = currentY;

      if (currentY <= 72) {
        setBannerHiddenByScroll(false);
        directionTravel = 0;
        direction = 0;
        return;
      }
      if (!nextDirection) return;

      directionTravel =
        nextDirection === direction
          ? directionTravel + Math.abs(delta)
          : Math.abs(delta);
      direction = nextDirection;

      const threshold = window.innerWidth >= 768 ? 30 : 18;
      if (directionTravel < threshold) return;

      const banner = document.querySelector<HTMLElement>(
        "[data-analytics-consent-banner]",
      );
      if (banner?.contains(document.activeElement)) {
        directionTravel = 0;
        return;
      }

      setBannerHiddenByScroll(nextDirection > 0);
      directionTravel = 0;
    };

    const onScroll = () => {
      if (!frame) {
        frame = window.requestAnimationFrame(updateBannerVisibility);
      }
    };
    const onResize = () => {
      previousY = window.scrollY;
      directionTravel = 0;
      direction = 0;
      setBannerHiddenByScroll(false);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [bannerVisible, pathname]);

  useEffect(() => {
    if (!isAnalyticsConsentGranted() || isExcludedRoute(pathname)) return;
    const timer = window.setTimeout(
      () => trackPageView(pathname, search),
      0,
    );
    return () => window.clearTimeout(timer);
  }, [consent, pathname, routeIdentity, search]);

  useEffect(() => {
    if (!isAnalyticsConsentGranted() || isExcludedRoute(pathname)) return;

    if (!("IntersectionObserver" in window)) return;

    const observedSections = new Set<string>();
    const seenSections = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const section = entry.target as HTMLElement;
          if (
            !entry.isIntersecting ||
            seenSections.has(section.id) ||
            section.closest('[data-analytics-exclude="true"]')
          ) {
            return;
          }
          const sent = trackEvent("section_view", {
            section_id: section.id,
            section_name: SECTION_LABELS[section.id],
          });
          if (sent) seenSections.add(section.id);
        });
      },
      { threshold: 0.4 },
    );
    const observeSections = () => {
      document
        .querySelectorAll<HTMLElement>("section[id]")
        .forEach((section) => {
          if (
            !SECTION_LABELS[section.id] ||
            observedSections.has(section.id) ||
            section.closest('[data-analytics-exclude="true"]')
          ) {
            return;
          }
          observedSections.add(section.id);
          observer.observe(section);
        });
    };
    const mutations = new MutationObserver(observeSections);
    mutations.observe(document.body, { childList: true, subtree: true });
    observeSections();
    return () => {
      observer.disconnect();
      mutations.disconnect();
    };
  }, [consent, pathname, routeIdentity]);

  useEffect(() => {
    if (!isAnalyticsConsentGranted() || isExcludedRoute(pathname)) return;

    const thresholds = [25, 50, 75, 90] as const;
    const reached = new Set<number>();
    let frame = 0;
    const checkScrollDepth = () => {
      frame = 0;
      if (document.querySelector('[data-analytics-exclude="true"]')) return;
      const scrollableHeight =
        document.documentElement.scrollHeight - window.innerHeight;
      if (scrollableHeight <= 0) return;
      const depth = Math.floor(
        (window.scrollY / scrollableHeight) * 100,
      );
      thresholds.forEach((threshold) => {
        if (depth < threshold || reached.has(threshold)) return;
        if (trackEvent("scroll_depth", { depth_percent: threshold })) {
          reached.add(threshold);
        }
      });
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(checkScrollDepth);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [consent, pathname, routeIdentity]);

  useEffect(() => {
    if (!isAnalyticsConsentGranted() || isExcludedRoute(pathname)) return;

    const onDocumentClick = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor || anchor.closest('[data-analytics-exclude="true"]')) return;

      const text = sanitizeLinkText(
        anchor.getAttribute("aria-label") ||
        anchor.innerText ||
        anchor.textContent ||
        "Link",
      );
      const href = anchor.href;
      if (href.startsWith("mailto:")) {
        trackEvent("email_click", { link_type: "mailto", link_text: text });
        return;
      }

      let destination: URL;
      try {
        destination = new URL(href);
      } catch {
        return;
      }
      if (destination.protocol !== "http:" && destination.protocol !== "https:") {
        return;
      }

      const isCvLink =
        destination.pathname.toLowerCase().endsWith(".pdf") &&
        /(cv|resume|résumé)/i.test(destination.pathname);
      if (destination.origin === window.location.origin) {
        if (
          destination.pathname === window.location.pathname &&
          destination.search === window.location.search &&
          destination.hash === "#"
        ) {
          return;
        }
        if (isCvLink) {
          trackEvent("cv_download_click", {
            link_domain: destination.hostname.toLowerCase(),
            link_text: text,
          });
        } else {
          trackEvent("navigation_click", {
            link_type: destination.hash ? "section" : "internal",
            link_text: text,
          });
        }
        return;
      }

      const linkDomain = destination.hostname.toLowerCase();
      const projectLink = anchor.dataset.analyticsProjectSlug;
      const projectName = anchor.dataset.analyticsProjectName;
      const ctaType = anchor.dataset.analyticsCtaType;
      if (
        projectLink &&
        projectName &&
        (ctaType === "live_demo" || ctaType === "github_repo")
      ) {
        trackEvent("project_cta_click", {
          project_name: projectName,
          project_slug: projectLink,
          cta_type: ctaType,
          link_domain: linkDomain,
        });
      }

      if (isCvLink) {
        trackEvent("cv_download_click", {
          link_domain: linkDomain,
          link_text: text,
        });
      } else if (linkDomain === "linkedin.com" || linkDomain.endsWith(".linkedin.com")) {
        trackEvent("linkedin_click", {
          link_domain: linkDomain,
          link_text: text,
        });
      } else if (
        (linkDomain === "github.com" || linkDomain.endsWith(".github.com")) &&
        destination.pathname.split("/").filter(Boolean).length === 1
      ) {
        trackEvent("github_profile_click", {
          link_domain: linkDomain,
          link_text: text,
        });
      }

      trackEvent("outbound_click", {
        link_type: anchor.hasAttribute("download") ? "download" : "external",
        link_domain: linkDomain,
        link_text: text,
      });
    };

    document.addEventListener("click", onDocumentClick);
    return () => document.removeEventListener("click", onDocumentClick);
  }, [consent, pathname]);

  return (
    <>
      {consent === "granted" && !isExcludedRoute(pathname) && <Analytics />}
      <AnalyticsConsentBanner
        visible={bannerVisible}
        minimized={bannerMinimized}
        hiddenByScroll={bannerHiddenByScroll}
        onMinimizedChange={setBannerMinimized}
      />
    </>
  );
};

export default AnalyticsManager;
