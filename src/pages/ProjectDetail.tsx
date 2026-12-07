import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Github,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { ANALYTICS_CONSENT_EVENT } from "@/lib/analytics/analytics.config";
import {
  getAnalyticsConsent,
  trackEvent,
} from "@/lib/analytics/analytics";
import { Skeleton } from "@/components/ui/skeleton";
import ProjectVideoScrub from "@/components/ProjectVideoScrub";
import Navbar from "@/components/Navbar";
import { withCurrentProjectContent } from "@/lib/featuredProjectContent";
import SEO from "@/components/SEO";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ProjectDetailProject {
  id: string;
  slug: string;
  title: string;
  description: string;
  detailed_description: string | null;
  tech_stack: string[];
  github_url: string | null;
  live_url: string | null;
  video_url: string | null;
  images: string[];
  created_at?: string | null;
  detail_content?: {
    labels?: Record<string, string>;
    timeline?: {
      title: string;
      summary: string;
      detail: string;
      detail_heading?: string;
      focus: string[];
      focus_heading?: string;
      outcome: string;
      outcome_heading?: string;
      sections?: { heading: string; body: string }[];
    }[];
    faqs?: { question: string; answer: string }[];
    sections?: { heading: string; body: string }[];
  };
}

type ProjectDetailProps = {
  previewProject?: ProjectDetailProject;
  previewMode?: boolean;
};

const readInitialProject = (slug?: string): ProjectDetailProject | null => {
  if (typeof document === "undefined" || !slug) return null;
  const payload = document.getElementById("portfolio-project-data")?.textContent;
  if (!payload) return null;
  try {
    const project = JSON.parse(payload) as ProjectDetailProject;
    return project?.slug === slug ? withCurrentProjectContent(project) : null;
  } catch {
    return null;
  }
};

const ProjectDetail = ({
  previewProject,
  previewMode = false,
}: ProjectDetailProps) => {
  const { slug: routeSlug } = useParams<{ slug: string }>();
  const slug = previewProject?.slug || routeSlug;
  const [initialProject] = useState(() => previewProject || readInitialProject(slug));
  const [project, setProject] = useState<ProjectDetailProject | null>(
    initialProject,
  );
  const [loading, setLoading] = useState(!initialProject);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [detailsEntered, setDetailsEntered] = useState(false);
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedMedia, setSelectedMedia] = useState(0);
  const [isMediaRevealed, setIsMediaRevealed] = useState(false);
  const [videoMuted, setVideoMuted] = useState(true);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState(
    () =>
      previewMode ||
      (typeof window !== "undefined" &&
        window.matchMedia("(min-width: 1024px)").matches),
  );
  const [selectedPhase, setSelectedPhase] = useState(0);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [analyticsConsent, setAnalyticsConsent] = useState(getAnalyticsConsent);
  const projectRef = useRef(project);
  const trackedProjectViewRef = useRef("");
  const isLoadingProject = loading || (!loadError && !previewMode && Boolean(slug) && project?.slug !== slug);
  const imageCount = project?.images?.length ?? 0;
  const hasVideo = Boolean(project?.video_url);
  const canShowVideo = hasVideo && isDesktopViewport && !previewMode;
  const mediaCount = previewMode
    ? imageCount
    : isDesktopViewport
      ? imageCount + (hasVideo ? 1 : 0)
      : 0;

  useEffect(() => {
    projectRef.current = project;
  }, [project]);

  useEffect(() => {
    if (previewMode) return;
    const viewport = window.matchMedia("(min-width: 1024px)");
    const updateViewport = () => {
      setIsDesktopViewport(viewport.matches);
      setSelectedMedia(0);
      setIsMediaRevealed(false);
      setVideoMuted(true);
    };
    viewport.addEventListener("change", updateViewport);
    return () => viewport.removeEventListener("change", updateViewport);
  }, [previewMode]);

  useEffect(() => {
    const updateConsent = () => setAnalyticsConsent(getAnalyticsConsent());
    window.addEventListener(ANALYTICS_CONSENT_EVENT, updateConsent);
    return () =>
      window.removeEventListener(ANALYTICS_CONSENT_EVENT, updateConsent);
  }, []);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updatePreference = () => setReduceMotion(preference.matches);
    updatePreference();
    preference.addEventListener("change", updatePreference);
    return () => preference.removeEventListener("change", updatePreference);
  }, []);

  const changeImage = (direction: -1 | 1) => {
    if (!imageCount) return;
    if (!previewMode && project) {
      trackEvent("project_media_interaction", {
        project_name: project.title,
        project_slug: project.slug,
        media_type: "image",
        media_action: direction < 0 ? "gallery_previous" : "gallery_next",
      });
    }
    setSelectedImage(
      (current) => (current + direction + imageCount) % imageCount,
    );
  };

  useEffect(() => {
    if (!galleryOpen || imageCount < 2) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const direction =
        event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!direction) return;
      if (!previewMode && project) {
        trackEvent("project_media_interaction", {
          project_name: project.title,
          project_slug: project.slug,
          media_type: "image",
          media_action:
            direction < 0 ? "gallery_previous" : "gallery_next",
        });
      }
      setSelectedImage(
        (current) => (current + direction + imageCount) % imageCount,
      );
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [galleryOpen, imageCount, previewMode, project]);

  useEffect(() => {
    let active = true;
    if (previewProject) {
      setProject(previewProject);
      setLoading(false);
      setLoadError(null);
      setDetailsEntered(true);
      setSelectedImage(0);
      setSelectedMedia(0);
      setSelectedPhase(0);
      setIsMediaRevealed(false);
      setVideoMuted(true);
      return () => {
        active = false;
      };
    }
    const fetchProject = async () => {
      if (!slug) {
        setProject(null);
        setLoading(false);
        return;
      }
      const hasCurrentProject = projectRef.current?.slug === slug;
      if (!hasCurrentProject) setLoading(true);
      setLoadError(null);
      try {
        const { data, error } = await supabase
          .from("projects")
          .select("*")
          .eq("slug", slug)
          .single();
        if (!active) return;
        if (error && error.code !== "PGRST116") throw error;
        setProject(
          data ? withCurrentProjectContent(data as ProjectDetailProject) : null,
        );
        setSelectedImage(0);
        setSelectedMedia(0);
        setSelectedPhase(0);
        setIsMediaRevealed(false);
        setVideoMuted(true);
      } catch (error) {
        if (!active) return;
        console.error("Unable to load project details:", error);
        if (!hasCurrentProject) {
          setProject(null);
          setLoadError(
            "Could not load this project. Check your connection and try again.",
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    const updates = slug
      ? supabase
          .channel(`project-detail-${slug}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "projects",
            },
            () => {
              void fetchProject();
            },
          )
          .subscribe()
      : null;
    void fetchProject();
    return () => {
      active = false;
      if (updates) void supabase.removeChannel(updates);
    };
  }, [slug, retryCount, previewProject]);

  useEffect(() => {
    if (previewMode) {
      setDetailsEntered(true);
      return;
    }
    if (!project) return;
    const section = document.getElementById("project-overview");
    if (!section || !("IntersectionObserver" in window)) {
      setDetailsEntered(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setDetailsEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -8% 0px" },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [project, previewMode]);

  useEffect(() => {
    const phaseCount =
      project?.detail_content?.timeline?.filter((phase) => phase.title?.trim())
        .length ?? 0;
    if (phaseCount === 0) {
      setSelectedPhase(0);
      return;
    }
    setSelectedPhase((current) =>
      current >= phaseCount ? 0 : current,
    );
  }, [project?.detail_content?.timeline]);

  useEffect(() => {
    if (
      previewMode ||
      analyticsConsent !== "granted" ||
      isLoadingProject ||
      loadError ||
      !project
    ) {
      return;
    }
    const identity = `${slug || project.slug}:${project.slug}`;
    if (trackedProjectViewRef.current === identity) return;
    const sent = trackEvent("project_detail_view", {
      project_name: project.title,
      project_slug: project.slug,
    });
    if (sent) trackedProjectViewRef.current = identity;
  }, [analyticsConsent, isLoadingProject, loadError, previewMode, project, slug]);

  if (isLoadingProject)
    return (
      <div className="min-h-screen bg-background">
        <main id="main-content" className="route-main container pb-16 pt-8" tabIndex={-1} aria-busy="true">
          <span className="sr-only" role="status" aria-live="polite">Loading project details…</span>
          <Skeleton className="mb-8 h-8 w-40" />
          <div className="grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
            <Skeleton className="aspect-[16/10] w-full" />
            <div className="grid content-start gap-4">
              <Skeleton className="h-3 w-28" />
              <Skeleton className="h-14 w-4/5" />
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-5/6" />
              <Skeleton className="mt-4 h-12 w-44" />
            </div>
          </div>
          <Skeleton className="mt-12 h-32 w-full" />
        </main>
      </div>
    );

  if (!project)
    return (
      <div className="min-h-screen bg-background">
        <SEO
          title="Project not found"
          description="This portfolio project could not be found."
          path={`/projects/${slug || ""}`}
          noIndex
        />
        <main id="main-content" className="route-main container pb-24 pt-20 text-center" tabIndex={-1}>
          <h1 className="mb-4 text-2xl font-display font-bold">
            {loadError ? "Project unavailable" : "Project not found"}
          </h1>
          {loadError ? (
            <div className="flex flex-col items-center gap-4">
              <p role="alert" className="text-muted-foreground">
                {loadError}
              </p>
              <button
                type="button"
                onClick={() => setRetryCount((count) => count + 1)}
                className="text-primary hover:underline"
              >
                Retry
              </button>
            </div>
          ) : (
            <Link to="/" className="text-primary hover:underline">
              ← Back to home
            </Link>
          )}
        </main>
      </div>
    );

  const published = project.created_at
    ? new Date(project.created_at).toLocaleDateString(undefined, {
        month: "long",
        year: "numeric",
      })
    : null;
  const heroImage = project.images?.[0];
  const isVideoActive = canShowVideo && selectedMedia === 0;
  const activeImageIndex = Math.max(0, selectedMedia - (canShowVideo ? 1 : 0));
  const trackMediaInteraction = (
    mediaAction: string,
    mediaType: "image" | "video" = isVideoActive ? "video" : "image",
  ) => {
    if (previewMode) return;
    trackEvent("project_media_interaction", {
      project_name: project.title,
      project_slug: project.slug,
      media_type: mediaType,
      media_action: mediaAction,
    });
  };
  const moveMedia = (direction: -1 | 1) => {
    if (mediaCount < 2) return;
    const nextMedia = (selectedMedia + direction + mediaCount) % mediaCount;
    const nextIsVideo = canShowVideo && nextMedia === 0;
    trackMediaInteraction(
      direction < 0 ? "previous" : "next",
      nextIsVideo ? "video" : "image",
    );
    setSelectedMedia(nextMedia);
    setIsMediaRevealed(!(canShowVideo && nextMedia === 0 && videoMuted));
  };
  const detailContent = project.detail_content || {};
  const labels = detailContent.labels || {};
  const backHomeLabel = labels.back_home?.trim() || "Back to home";
  const liveLinkLabel = labels.live_link?.trim() || "View live project";
  const sourceLinkLabel = labels.source_link?.trim() || "View source code";
  const closeMediaLabel = labels.close_media?.trim() || "Close media view";
  const mediaControlsLabel = labels.media_controls?.trim() || "Project media";
  const previousMediaLabel =
    labels.previous_media?.trim() || "Previous project media";
  const nextMediaLabel =
    labels.next_media?.trim() || "Next project media";
  const unmuteVideoLabel = labels.unmute_video?.trim() || "Unmute video";
  const muteVideoLabel = labels.mute_video?.trim() || "Mute video";
  const technologyHeadingLabel =
    labels.tech_heading?.trim() || "Technology";
  const showcasePhases = (detailContent.timeline || []).filter((phase) =>
    phase.title?.trim(),
  );
  const projectFaqs = (detailContent.faqs || []).filter(
    (item) => item.question?.trim() && item.answer?.trim(),
  );
  const renderTimeline = (placement: "hero" | "details") =>
    showcasePhases.length > 0 && (
      <section
        className={`project-showcase__timeline-section project-showcase__timeline-section--${placement}`}
        aria-label={labels.timeline_aria || undefined}
      >
        <div
          className={`${placement === "hero" ? "container " : ""} project-showcase__timeline-inner `}
        >
          {(labels.timeline_eyebrow ||
            labels.timeline_heading ||
            labels.timeline_description) && (
            <div className="mb-6">
              {labels.timeline_eyebrow && (
                <p className="eyebrow mb-2">{labels.timeline_eyebrow}</p>
              )}
              {labels.timeline_heading && (
                <h2 className="text-2xl font-bold sm:text-3xl">
                  {labels.timeline_heading}
                </h2>
              )}
              {labels.timeline_description && (
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
                  {labels.timeline_description}
                </p>
              )}
            </div>
          )}
          <div className="project-showcase__timeline-layout ">
            <ol
              className="project-showcase__timeline"
              aria-label="Project timeline"
            >
              {showcasePhases.map((phase, index) => (
                <li key={phase.title}>
                  <button
                    type="button"
                    aria-current={selectedPhase === index ? "step" : undefined}
                    onClick={() => {
                      if (selectedPhase === index) return;
                      setSelectedPhase(index);
                      if (!previewMode) {
                        trackEvent("project_timeline_phase_select", {
                          project_name: project.title,
                          project_slug: project.slug,
                          phase_index: index,
                        });
                      }
                    }}
                    className="project-showcase__timeline-button"
                  >
                    <span className="project-showcase__timeline-marker">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>
                      <span className="block font-semibold text-foreground">
                        {phase.title}
                      </span>
                      <span className="mt-1 block text-sm text-muted-foreground">
                        {phase.summary}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {showcasePhases[selectedPhase] && (
              <article
                className="project-showcase__phase-detail"
                aria-live="polite"
              >
                {labels.phase_label && (
                  <p className="eyebrow mb-2">
                    {labels.phase_label}{" "}
                    {String(selectedPhase + 1).padStart(2, "0")}
                  </p>
                )}
                <h3 className="mb-3 text-lg font-bold">
                  {showcasePhases[selectedPhase].title}
                </h3>
                {showcasePhases[selectedPhase].detail && (
                  <section>
                    <h4 className="project-showcase__phase-label">
                      {showcasePhases[selectedPhase].detail_heading?.trim() ||
                        labels.phase_detail_label?.trim() ||
                        "Details"}
                    </h4>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {showcasePhases[selectedPhase].detail}
                    </p>
                  </section>
                )}
                {showcasePhases[selectedPhase].focus?.length > 0 && (
                  <section className="mt-5">
                    <h4 className="project-showcase__phase-label">
                      {showcasePhases[selectedPhase].focus_heading?.trim() ||
                        labels.phase_focus_label?.trim() ||
                        "Focus"}
                    </h4>
                    <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed text-muted-foreground">
                      {showcasePhases[selectedPhase].focus.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </section>
                )}
                {showcasePhases[selectedPhase].outcome && (
                  <section className="mt-5">
                    <h4 className="project-showcase__phase-label">
                      {showcasePhases[selectedPhase].outcome_heading?.trim() ||
                        labels.phase_outcome_label?.trim() ||
                        "Outcome"}
                    </h4>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {showcasePhases[selectedPhase].outcome}
                    </p>
                  </section>
                )}
                {showcasePhases[selectedPhase].sections
                  ?.filter((section) => section.heading?.trim() || section.body?.trim())
                  .map((section, sectionIndex) => (
                    <section className="project-showcase__phase-custom-section" key={`${sectionIndex}-${section.heading}`}>
                      {section.heading && <h4 className="project-showcase__phase-custom-heading">{section.heading}</h4>}
                      {section.body && <p className="project-showcase__phase-custom-copy">{section.body}</p>}
                    </section>
                  ))}
              </article>
            )}
          </div>
        </div>
      </section>
    );

  return (
    <div
      className={`project-detail-page min-h-screen bg-background${previewMode ? " project-detail-preview" : ""}`}
      data-analytics-exclude={previewMode ? "true" : undefined}
      onClickCapture={(event) => {
        if (
          previewMode &&
          event.target instanceof Element &&
          event.target.closest("a")
        )
          event.preventDefault();
      }}
    >
      {!previewMode && (
        <Navbar projectMediaVisible={isDesktopViewport && isMediaRevealed} />
      )}
      {!previewMode && (
        <SEO
          title={`${project.title} | Daniyal Asif`}
          description={project.description}
          path={`/projects/${project.slug}`}
          image={heroImage || "/daniyal-profile-640.webp"}
          structuredData={{
            "@type": "CreativeWork",
            name: project.title,
            description: project.description,
            url: `${import.meta.env.VITE_SITE_URL || "https://daniyal-porfolio-three.vercel.app"}/projects/${project.slug}`,
            image: heroImage,
            author: {
              "@type": "Person",
              "@id": `${import.meta.env.VITE_SITE_URL || "https://daniyal-porfolio-three.vercel.app"}/#person`,
              name: "Daniyal Asif",
            },
            keywords: project.tech_stack?.join(", "),
          }}
        />
      )}
      <main
        id="main-content"
        tabIndex={-1}
        className={`route-main project-showcase${previewMode ? " project-showcase--preview" : !isDesktopViewport ? " project-showcase--text-only" : ""}`}
      >
        <div
          className={`project-showcase__backdrop${isMediaRevealed ? " is-media-revealed" : ""}`}
        >
          {!isDesktopViewport ? (
            <div className="project-showcase__empty" />
          ) : isVideoActive ? (
            <ProjectVideoScrub
              src={project.video_url!}
              poster={heroImage}
              title={project.title}
              muted={videoMuted}
              reduceMotion={reduceMotion}
            />
          ) : project.images?.[activeImageIndex] ? (
            <button
              type="button"
              className="project-showcase__poster-button"
              onClick={() => {
                if (!isMediaRevealed) {
                  trackMediaInteraction("reveal", "image");
                  setIsMediaRevealed(true);
                  return;
                }
                trackMediaInteraction("open_gallery", "image");
                setSelectedImage(activeImageIndex);
                setGalleryOpen(true);
              }}
              aria-label={
                isMediaRevealed
                  ? `Open full-size ${project.title} image ${activeImageIndex + 1}`
                  : `Reveal ${project.title} image ${activeImageIndex + 1}`
              }
            >
              <img src={project.images[activeImageIndex]} alt="" />
            </button>
          ) : (
            <div className="project-showcase__empty" />
          )}
          <div
            className={`project-showcase__shade${isVideoActive && videoMuted ? " is-muted" : ""}`}
            aria-hidden="true"
          />
          {!isVideoActive && mediaCount > 0 && (
            <div
              className={`project-showcase__curtain${isMediaRevealed ? " is-hidden" : ""}`}
              aria-hidden="true"
            />
          )}
        </div>

        <section
          className={`project-showcase__intro${isMediaRevealed ? " is-media-view" : ""}${!isDesktopViewport ? " is-media-hidden" : ""}`}
          data-feedback-hide
          aria-labelledby="project-title"
        >
          <div className="project-showcase__intro-inner">
            {previewMode ? (
              <span className="project-showcase__back-link">
                <ArrowLeft size={16} /> {backHomeLabel}
              </span>
            ) : (
              <Link to="/" className="project-showcase__back-link">
                <ArrowLeft size={16} /> {backHomeLabel}
              </Link>
            )}
            {labels.hero_eyebrow && (
              <p className="eyebrow text-white/80">
                {labels.hero_eyebrow}
                {published ? ` · ${published}` : ""}
              </p>
            )}
            <h1
              id="project-title"
              className="max-w-3xl text-4xl font-extrabold tracking-tight text-primary sm:text-5xl md:text-6xl"
            >
              {project.title}
            </h1>
            <p className="w-full text-base leading-relaxed text-white/85 sm:text-lg">
              {project.description}
            </p>
            {(project.live_url || project.github_url) && (
              <div className="project-showcase__intro-actions flex flex-row flex-wrap gap-2 pt-1 sm:gap-3">
                {project.live_url && (
                  <a
                    href={project.live_url}
                    data-analytics-project-name={project.title}
                    data-analytics-project-slug={project.slug}
                    data-analytics-cta-type="live_demo"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="project-showcase__action-button inline-flex items-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-bold text-primary-foreground hover:opacity-90"
                  >
                    {liveLinkLabel}
                  </a>
                )}
                {project.github_url && (
                  <a
                    href={project.github_url}
                    data-analytics-project-name={project.title}
                    data-analytics-project-slug={project.slug}
                    data-analytics-cta-type="github_repo"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`project-showcase__action-button inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold ${isDesktopViewport ? "border border-white/40 bg-black/20 text-white hover:bg-black/35" : "border border-border bg-card text-foreground hover:border-primary"}`}
                  >
                    <Github size={16} /> {sourceLinkLabel}
                  </a>
                )}
              </div>
            )}
            {labels.scroll_label && (
              <a
                href="#project-overview"
                className="mt-4 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-white/75 hover:text-white"
              >
                {labels.scroll_label} <ArrowDown size={14} />
              </a>
            )}
          </div>
          {isVideoActive && (
            <button
              type="button"
              className="project-showcase__unmute"
              aria-label={videoMuted ? unmuteVideoLabel : muteVideoLabel}
              aria-pressed={!videoMuted}
              onClick={() => {
                const nextMuted = !videoMuted;
                trackMediaInteraction(nextMuted ? "mute" : "unmute", "video");
                setVideoMuted(nextMuted);
                setIsMediaRevealed(!nextMuted);
              }}
            >
              {videoMuted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          )}
          {!isVideoActive && isDesktopViewport && isMediaRevealed && (
            <button
              type="button"
              className="project-showcase__close-photo"
              aria-label={closeMediaLabel}
              onClick={() => {
                trackMediaInteraction("close", "image");
                setIsMediaRevealed(false);
              }}
            >
              <X size={19} />
            </button>
          )}
          {mediaCount > 1 && (
            <div
              className="project-showcase__media-controls"
              role="group"
              aria-label={mediaControlsLabel}
            >
              <button
                type="button"
                onClick={() => moveMedia(-1)}
                aria-label={previousMediaLabel}
              >
                <ArrowLeft size={19} />
              </button>
              <span aria-live="polite">
                {selectedMedia + 1} / {mediaCount}
              </span>
              <button
                type="button"
                onClick={() => moveMedia(1)}
                aria-label={nextMediaLabel}
              >
                <ArrowRight size={19} />
              </button>
            </div>
          )}
        </section>

        <section
          id="project-overview"
          className={`project-showcase__story${detailsEntered ? " is-entered" : ""}`}
          aria-label={`${project.title} details`}
        >
          <div className="container project-showcase__story-inner">
            {(labels.overview_eyebrow ||
              labels.overview_heading ||
              project.detailed_description) && (
              <section
                className="project-showcase__overview-copy"
                aria-labelledby="overview-heading"
              >
                {(labels.overview_eyebrow ||
                  labels.overview_heading ||
                  (published && labels.published_label)) && (
                  <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
                    <div>
                      {labels.overview_eyebrow && (
                        <p className="eyebrow mb-3">
                          {labels.overview_eyebrow}
                        </p>
                      )}
                      {labels.overview_heading && (
                        <h2
                          id="overview-heading"
                          className="max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl"
                        >
                          {labels.overview_heading}
                        </h2>
                      )}
                    </div>
                    {published && labels.published_label && (
                      <p className="text-sm text-muted-foreground">
                        {labels.published_label} {published}
                      </p>
                    )}
                  </div>
                )}
                {project.detailed_description && (
                  <div className="max-w-4xl whitespace-pre-wrap  mb-5 text-base leading-8 text-muted-foreground sm:text-lg">
                    {project.detailed_description}
                  </div>
                )}
              </section>
            )}
            {renderTimeline("details")}
            {detailContent.sections
              ?.filter((section) => section.heading || section.body)
              .map((section, index) => (
                <section
                  className="project-showcase__custom-section"
                  key={`${index}-${section.heading}`}
                  aria-labelledby={section.heading ? `project-detail-section-${index + 1}` : undefined}
                >
                  {section.heading && (
                    <h2 id={`project-detail-section-${index + 1}`} className="project-showcase__custom-heading mb-4 text-2xl font-bold">
                      {section.heading}
                    </h2>
                  )}
                  {section.body && (
                    <div className="project-showcase__custom-copy max-w-4xl whitespace-pre-wrap text-base leading-8 text-muted-foreground sm:text-lg">
                      {section.body}
                    </div>
                  )}
                </section>
              ))}

            <Dialog
              open={galleryOpen}
              onOpenChange={(open) => {
                if (!open && galleryOpen) {
                  trackMediaInteraction("close_gallery", "image");
                }
                setGalleryOpen(open);
              }}
            >
              <DialogContent className="h-[94svh] w-[96vw] max-w-[1600px] overflow-hidden border-white/15 bg-black p-3 text-white sm:p-5">
                <DialogTitle className="sr-only">
                  {project.title} image {selectedImage + 1} of {imageCount}
                </DialogTitle>
                <DialogDescription className="sr-only">
                  Use the previous and next buttons or arrow keys to browse
                  project screenshots.
                </DialogDescription>
                <div className="relative flex h-full min-h-0 items-center justify-center pt-8">
                  <img
                    src={project.images[selectedImage]}
                    alt={`${project.title} screenshot ${selectedImage + 1}`}
                    className="max-h-full max-w-full object-contain"
                  />
                  {imageCount > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() => changeImage(-1)}
                        aria-label="Previous project image"
                        className="absolute left-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white hover:bg-white/30 sm:left-5"
                      >
                        <ArrowLeft size={24} />
                      </button>
                      <button
                        type="button"
                        onClick={() => changeImage(1)}
                        aria-label="Next project image"
                        className="absolute right-2 top-1/2 grid h-12 w-12 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white hover:bg-white/30 sm:right-5"
                      >
                        <ArrowRight size={24} />
                      </button>
                    </>
                  )}
                </div>
              </DialogContent>
            </Dialog>
            {project.tech_stack?.length > 0 && (
              <section
                className="project-showcase__tech-strip"
                aria-label={technologyHeadingLabel}
              >
                <p className="eyebrow mb-5">{technologyHeadingLabel}</p>
                <div
                  className="project-showcase__tech-track"
                  aria-hidden="true"
                >
                  {[
                    ...project.tech_stack,
                    ...project.tech_stack,
                    ...project.tech_stack,
                  ].map((tech, index) => (
                    <span
                      className="project-showcase__tech-item"
                      key={`${tech}-${index}`}
                    >
                      {tech}
                    </span>
                  ))}
                </div>
                <ul className="sr-only">
                  {project.tech_stack.map((tech) => (
                    <li key={tech}>{tech}</li>
                  ))}
                </ul>
              </section>
            )}
            {projectFaqs.length > 0 && (
              <section
                className="project-showcase__faq"
                aria-labelledby="project-faq-heading"
              >
                {labels.faq_eyebrow && (
                  <p className="eyebrow mb-3">{labels.faq_eyebrow}</p>
                )}
                {labels.faq_heading && (
                  <h2
                    id="project-faq-heading"
                    className="mb-7 text-2xl font-bold sm:text-3xl"
                  >
                    {labels.faq_heading}
                  </h2>
                )}
                <div className="project-showcase__faq-list">
                  {projectFaqs.map((item, index) => (
                    <details key={`${index}-${item.question}`}>
                      <summary>{item.question}</summary>
                      <p>{item.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            )}
            {(labels.back_home || project.live_url || project.github_url) && (
              <div className="mt-16 flex flex-wrap items-center justify-between gap-5 pt-8">
                {labels.back_home &&
                  (previewMode ? (
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-primary">
                      <ArrowLeft size={16} /> {labels.back_home}
                    </span>
                  ) : (
                    <Link
                      to="/"
                      className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:gap-3"
                    >
                      <ArrowLeft size={16} /> {labels.back_home}
                    </Link>
                  ))}
                <div className="flex gap-5">
                  {project.live_url && (
                    <a
                      href={project.live_url}
                      data-analytics-project-name={project.title}
                      data-analytics-project-slug={project.slug}
                      data-analytics-cta-type="live_demo"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold hover:text-primary"
                    >
                      {liveLinkLabel}
                    </a>
                  )}
                  {project.github_url && (
                    <a
                      href={project.github_url}
                      data-analytics-project-name={project.title}
                      data-analytics-project-slug={project.slug}
                      data-analytics-cta-type="github_repo"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-semibold hover:text-primary"
                    >
                      {sourceLinkLabel} <Github size={15} />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};

export default ProjectDetail;
