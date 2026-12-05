import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { ThemeProvider } from "next-themes";
import { MotionConfig } from "framer-motion";
import FeedbackWidget from "@/components/FeedbackWidget";
import AnalyticsManager from "@/components/AnalyticsManager";
import InitialLoadingScreen from "@/components/InitialLoadingScreen";
import Index from "./pages/Index";
import SEO from "@/components/SEO";

const ProjectDetail = lazy(() => import("./pages/ProjectDetail"));
const Profiles = lazy(() => import("./pages/Profiles"));
const Contact = lazy(() => import("./pages/Contact"));
const Admin = lazy(() => import("./pages/Admin"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const NotFound = lazy(() => import("./pages/NotFound"));

const RouteAccessibility = ({ enabled }: { enabled: boolean }) => (
  <a
    className="skip-to-content"
    href="#main-content"
    tabIndex={enabled ? 0 : -1}
    aria-hidden={!enabled}
  >
    Skip to content
  </a>
);

const RouteLoadingFallback = () => (
  <main id="main-content" className="route-main route-loading" tabIndex={-1} aria-busy="true">
    <span className="sr-only" role="status" aria-live="polite">Loading page…</span>
    <div className="route-loading__skeleton" aria-hidden="true">
      <span className="route-loading__bar route-loading__bar--title" />
      <span className="route-loading__bar route-loading__bar--copy" />
      <span className="route-loading__bar route-loading__bar--copy-short" />
      <span className="route-loading__block" />
    </div>
  </main>
);

const PortfolioRoutes = ({ onReady }: { onReady: () => void }) => {
  const location = useLocation();
  const previousPathRef = useRef<string | null>(null);

  useEffect(() => {
    const previousPath = previousPathRef.current;
    previousPathRef.current = location.pathname;

    if (previousPath === null) {
      onReady();
      return;
    }
    if (previousPath === location.pathname || location.hash) return;

    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
    const frame = window.requestAnimationFrame(() => {
      document.getElementById("main-content")?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [location.hash, location.pathname, onReady]);

  return (
    <Routes>
      <Route path="/" element={<Index />} />
      <Route path="/about" element={<Navigate to="/#about" replace />} />
      <Route path="/skills" element={<Navigate to="/#skills" replace />} />
      <Route path="/projects" element={<Navigate to="/#projects" replace />} />
      <Route path="/projects/:slug" element={<ProjectDetail />} />
      <Route path="/profiles" element={<Profiles />} />
      <Route path="/github" element={<Navigate to="/profiles" replace />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="/admin-panel" element={<><SEO title="Portfolio Admin" description="Portfolio content administration." noIndex /><Admin /></>} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/terms" element={<Terms />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

const App = () => {
  const [initialRouteReady, setInitialRouteReady] = useState(false);
  const [loaderComplete, setLoaderComplete] = useState(false);
  const handleRouteReady = useCallback(() => setInitialRouteReady(true), []);
  const handleLoaderComplete = useCallback(() => setLoaderComplete(true), []);

  return (
    <TooltipProvider>
      <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} storageKey="portfolio-theme">
        <MotionConfig reducedMotion="user">
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <RouteAccessibility enabled={loaderComplete} />
            <InitialLoadingScreen
              ready={initialRouteReady}
              onComplete={handleLoaderComplete}
            />
            <Suspense fallback={<RouteLoadingFallback />}>
              <PortfolioRoutes onReady={handleRouteReady} />
            </Suspense>
            <AnalyticsManager />
            <FeedbackWidget />
          </BrowserRouter>
        </MotionConfig>
      </ThemeProvider>
    </TooltipProvider>
  );
};

export default App;
