import { type FormEvent, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, LoaderCircle, MessageSquareText, Send, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { sendPortfolioEmail } from "@/lib/portfolioEmail";
import { trackEvent } from "@/lib/analytics/analytics";

const COOLDOWN_KEY = "portfolio-feedback-last-sent";
const COOLDOWN_MS = 60_000;

type FeedbackStatus = "idle" | "sending" | "sent" | "error";

const FeedbackWidget = () => {
  const { pathname } = useLocation();
  const { settings } = useSiteSettings();
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [status, setStatus] = useState<FeedbackStatus>("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [footerVisible, setFooterVisible] = useState(false);
  const [pageHeroVisible, setPageHeroVisible] = useState(false);
  const messageRef = useRef<HTMLTextAreaElement>(null);
  const formStartedRef = useRef(false);

  useEffect(() => {
    const footer = document.querySelector(".site-footer");
    if (!footer || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(([entry]) => {
      setFooterVisible(entry.isIntersecting);
    });
    observer.observe(footer);
    return () => observer.disconnect();
  }, [pathname]);

  useEffect(() => {
    setPageHeroVisible(false);
    if (!("IntersectionObserver" in window)) return;

    let intersectionObserver: IntersectionObserver | undefined;
    let mutationObserver: MutationObserver | undefined;
    const observePageHero = () => {
      const hero = document.querySelector("[data-feedback-hide]");
      if (!hero) return false;

      intersectionObserver = new IntersectionObserver(([entry]) => {
        setPageHeroVisible(entry.isIntersecting);
      });
      intersectionObserver.observe(hero);
      return true;
    };

    if (!observePageHero() && "MutationObserver" in window) {
      mutationObserver = new MutationObserver(() => {
        if (observePageHero()) mutationObserver?.disconnect();
      });
      mutationObserver.observe(document.body, { childList: true, subtree: true });
    }

    return () => {
      intersectionObserver?.disconnect();
      mutationObserver?.disconnect();
    };
  }, [pathname]);

  useEffect(() => {
    if (footerVisible || pageHeroVisible) setIsOpen(false);
  }, [footerVisible, pageHeroVisible]);

  useEffect(() => {
    setIsOpen(false);
    setMessage("");
    setEmail("");
    setStatus("idle");
    setStatusMessage("");
  }, [pathname]);

  useEffect(() => {
    if (!isOpen) return;
    const frame = window.requestAnimationFrame(() => messageRef.current?.focus());
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  if (pathname.startsWith("/admin-panel")) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (website || !message.trim() || status === "sending") return;

    try {
      const lastSentAt = Number(window.localStorage.getItem(COOLDOWN_KEY) || 0);
      if (lastSentAt && Date.now() - lastSentAt < COOLDOWN_MS) {
        trackEvent("feedback_rate_limited", {});
        setStatus("error");
        setStatusMessage("Please wait a minute before sending more feedback.");
        return;
      }
    } catch {
      // Keep feedback available when browser storage is blocked.
    }

    setStatus("sending");
    setStatusMessage("");
    trackEvent("feedback_submit_attempt", {});
    const pageTitle = document.title || "Portfolio";
    try {
      await sendPortfolioEmail({
        from_name: "Portfolio visitor",
        from_email: email.trim() || "Not provided",
        reply_to: email.trim(),
        to_name: settings.name,
        subject: `Website feedback — ${pageTitle}`,
        message: `${message.trim()}\n\nPage: ${pageTitle}\nURL: ${window.location.origin}${pathname}`,
      });
      trackEvent("feedback_submit_success", {});
      try {
        window.localStorage.setItem(COOLDOWN_KEY, String(Date.now()));
      } catch {
        // EmailJS applies its own service limits if browser storage is unavailable.
      }
      setStatus("sent");
      setStatusMessage("Thanks — your feedback was sent.");
      setMessage("");
      setEmail("");
    } catch {
      trackEvent("feedback_submit_error", { error_category: "email_delivery" });
      setStatus("error");
      setStatusMessage("We couldn’t send that yet. Please try again or use the contact page.");
    }
  };

  return (
    <div className={`feedback-widget${isOpen ? " is-open" : ""}${footerVisible ? " is-footer-visible" : ""}${pageHeroVisible ? " is-hero-visible" : ""}`} aria-hidden={footerVisible || pageHeroVisible}>
      {isOpen && (
        <section id="feedback-panel" className="feedback-panel" role="region" aria-labelledby="feedback-title" aria-describedby="feedback-context">
          <header className="feedback-panel__header">
            <div>
              <p className="eyebrow">Help improve this site</p>
              <h2 id="feedback-title">Give feedback</h2>
            </div>
            <button type="button" className="feedback-panel__close" onClick={() => setIsOpen(false)} aria-label="Close feedback form">
              <X size={18} />
            </button>
          </header>
          <p id="feedback-context" className="feedback-panel__context">Your note will be sent to {settings.name} with this page attached.</p>
          <form
            className="feedback-form"
            onSubmit={handleSubmit}
            onFocusCapture={() => {
              if (formStartedRef.current) return;
              formStartedRef.current = true;
              trackEvent("feedback_form_start", {});
            }}
            data-clarity-mask="true"
          >
            <label htmlFor="feedback-message">What could be better?</label>
            <textarea
              ref={messageRef}
              id="feedback-message"
              value={message}
              onChange={(event) => { setMessage(event.target.value); setStatus("idle"); setStatusMessage(""); }}
              maxLength={3000}
              rows={5}
              placeholder="Share a thought or suggestion…"
              required
            />
            <label htmlFor="feedback-email">Email (optional, if you’d like a reply)</label>
            <input
              id="feedback-email"
              type="email"
              value={email}
              onChange={(event) => { setEmail(event.target.value); setStatus("idle"); setStatusMessage(""); }}
              maxLength={254}
              placeholder="you@example.com"
              autoComplete="email"
            />
            <label className="feedback-form__honeypot" aria-hidden="true">
              Leave this field empty
              <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
            </label>
            {statusMessage && <p className={`feedback-form__status is-${status}`} role={status === "error" ? "alert" : "status"}>
              {status === "sent" ? <Check size={15} /> : status === "error" ? <AlertCircle size={15} /> : null}
              {statusMessage}
            </p>}
            <button type="submit" className="feedback-form__submit" disabled={!message.trim() || status === "sending"}>
              {status === "sending" ? <><LoaderCircle size={16} className="feedback-spinner" /> Sending…</> : <><Send size={15} /> Send feedback</>}
            </button>
          </form>
        </section>
      )}
      <button
        type="button"
        className="feedback-widget__trigger"
        aria-expanded={isOpen}
        aria-controls="feedback-panel"
        aria-label={isOpen ? "Close feedback" : "Give feedback"}
        tabIndex={footerVisible || pageHeroVisible ? -1 : 0}
        onClick={() => setIsOpen((open) => {
          if (!open) {
            formStartedRef.current = false;
            trackEvent("feedback_widget_open", {});
          }
          return !open;
        })}
      >
        {isOpen ? <X size={18} aria-hidden="true" /> : <MessageSquareText size={18} aria-hidden="true" />}
        <span className="feedback-widget__tooltip" aria-hidden="true">{isOpen ? "Close feedback" : "Give feedback"}</span>
      </button>
    </div>
  );
};

export default FeedbackWidget;
