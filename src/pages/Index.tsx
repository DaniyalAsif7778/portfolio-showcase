import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUpRight,
  Github,
  Linkedin,
  Mail,
  MapPin,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import ProjectVideoPreview from "@/components/ProjectVideoPreview";
import { defaultAbout, useSiteSettings } from "@/hooks/useSiteSettings";
import { useSkills } from "@/hooks/useSkills";
import { supabase } from "@/integrations/supabase/client";
import { withCurrentProjectContent } from "@/lib/featuredProjectContent";
import { getProjectImageProps } from "@/lib/projectImageSources";
import { getYouTubeThumbnailUrl } from "@/lib/projectVideo";
import { loadGsapRuntime } from "@/lib/gsapRuntime";
import SEO from "@/components/SEO";

type Project = {
  title: string;
  description: string;
  tech_stack: string[] | null;
  github_url: string | null;
  live_url: string | null;
  slug: string;
  images: string[] | null;
  video_url: string | null;
};

const Index = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const pageRef = useRef<HTMLDivElement>(null);
  const projectsSectionRef = useRef<HTMLElement>(null);
  const projectsPinRef = useRef<HTMLDivElement>(null);
  const projectsViewportRef = useRef<HTMLDivElement>(null);
  const projectsTrackRef = useRef<HTMLDivElement>(null);
  const { settings } = useSiteSettings();
  const homeFaqs = (settings.home_faqs || []).filter((item) => item.question.trim() && item.answer.trim());
  const { skills } = useSkills();
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoadError, setProjectsLoadError] = useState(false);
  const [activeProject, setActiveProject] = useState(0);
  const [projectDeckPinned, setProjectDeckPinned] = useState(false);
  const about = { ...defaultAbout, ...settings.about };
  const homepageSkills = skills.some((skill) => skill.featured)
    ? skills.filter((skill) => skill.featured)
    : skills;
  const skillGroups = Array.from(
    new Set(homepageSkills.map((skill) => skill.category)),
  );

  useEffect(() => {
    if (!location.hash) return;
    const target = document.getElementById(
      decodeURIComponent(location.hash.slice(1)),
    );
    if (!target) return;
    requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
  }, [location.hash]);

  useEffect(() => {
    let active = true;
    const loadProjects = async () => {
      const result = await supabase
        .from("projects")
        .select(
          "title, description, tech_stack, github_url, live_url, slug, images, video_url",
        )
        .order("sort_order")
        .order("created_at", { ascending: false });
      if (result.error && /video_url/i.test(result.error.message)) {
        const fallback = await supabase
          .from("projects")
          .select(
            "title, description, tech_stack, github_url, live_url, slug, images",
          )
          .order("sort_order")
          .order("created_at", { ascending: false });
        if (fallback.error) {
          console.error(
            "Unable to load portfolio projects:",
            fallback.error.message,
          );
          if (active) setProjectsLoadError(true);
          return;
        }
        if (active) {
          setProjects(
            (fallback.data || []).map((project) =>
              withCurrentProjectContent({ ...project, video_url: null }),
            ),
          );
          setProjectsLoadError(false);
        }
        return;
      }
      if (result.error) {
        console.error(
          "Unable to load portfolio projects:",
          result.error.message,
        );
        if (active) setProjectsLoadError(true);
        return;
      }
      if (active) {
        setProjects(
          ((result.data as Project[]) || []).map(withCurrentProjectContent),
        );
        setProjectsLoadError(false);
      }
    };
    const projectUpdates = supabase
      .channel("home-projects-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "projects" },
        () => {
          void loadProjects().catch((error: unknown) =>
            console.error("Unable to refresh portfolio projects:", error),
          );
        },
      )
      .subscribe();
    void loadProjects().catch((error: unknown) => {
      console.error("Unable to load portfolio projects:", error);
      if (active) setProjectsLoadError(true);
    });
    return () => {
      active = false;
      void supabase.removeChannel(projectUpdates);
    };
  }, []);

  useEffect(() => {
    const desktopMotion = window.matchMedia(
      "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
    ).matches;
    if (!desktopMotion) return;

    let cancelled = false;
    let revertContext = () => {};
    void loadGsapRuntime().then(({ gsap }) => {
      if (cancelled) return;
      const context = gsap.context(() => {

      const portrait = document.querySelector<HTMLElement>(".hero-art");
      const heroTitle = document.querySelector<HTMLElement>(".hero-title");
      const heroLede = document.querySelector<HTMLElement>(".hero-lede");
      const heroActions = document.querySelector<HTMLElement>(".hero-actions");

      if (portrait) {
        gsap.fromTo(
          portrait,
          { autoAlpha: 0, y: 36, scale: 0.94 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 1.1,
            delay: 0.05,
            ease: "editorial",
          },
        );
      }
      if (heroTitle) {
        gsap.fromTo(
          heroTitle,
          { autoAlpha: 0, y: 34 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.95,
            delay: 0.18,
            ease: "editorial",
          },
        );
      }
      if (heroLede) {
        gsap.fromTo(
          heroLede,
          { autoAlpha: 0, y: 24 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.85,
            delay: 0.34,
            ease: "editorial",
          },
        );
      }
      if (heroActions) {
        gsap.fromTo(
          heroActions,
          { autoAlpha: 0, y: 18 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.75,
            delay: 0.48,
            ease: "editorial",
          },
        );
      }

      const targets = gsap.utils
        .toArray<HTMLElement>(".home-reveal")
        .filter((element) => !element.classList.contains("hero-reveal"));
      targets.forEach((element) => {
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 34, scale: 0.985 },
          {
            autoAlpha: 1,
            y: 0,
            scale: 1,
            duration: 0.95,
            ease: "editorial",
            scrollTrigger: {
              trigger: element,
              start: "top 88%",
              end: "bottom 20%",
              toggleActions: "play none none none",
            },
          },
        );
      });
      }, pageRef);
      revertContext = () => context.revert();
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      revertContext();
    };
  }, [skills.length]);

  // About section text animations - granular line/word reveals
  useEffect(() => {
    const desktopMotion = window.matchMedia(
      "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
    ).matches;
    if (!desktopMotion) return;

    let cancelled = false;
    let revertContext = () => {};
    void loadGsapRuntime().then(({ gsap }) => {
      if (cancelled) return;
      const context = gsap.context(() => {

      // Animate each text element with staggered line-by-line reveal
      const textElements =
        gsap.utils.toArray<HTMLElement>(".about-text-reveal");

      textElements.forEach((element, index) => {
        // Split text into lines for paragraph elements
        const isParagraph =
          element.tagName === "P" && !element.classList.contains("eyebrow");
        const isListItem = element.tagName === "LI";
        const isHeading = element.tagName === "H3";
        const isFact =
          element.classList.contains("about-facts") ||
          element.querySelector(".about-facts");

        if (
          isParagraph &&
          element.textContent &&
          element.textContent.length > 50
        ) {
          // For longer paragraphs, animate line by line
          const lines = element.textContent.split(". ").filter(Boolean);
          if (lines.length > 1) {
            element.innerHTML = lines
              .map(
                (line, i) =>
                  `<span class="about-line" style="display: block; opacity: 0; transform: translateY(20px);">${line}.</span>`,
              )
              .join(" ");

            const lineElements = element.querySelectorAll(".about-line");
            gsap.to(lineElements, {
              opacity: 1,
              y: 0,
              duration: 0.7,
              ease: "power3.out",
              stagger: 0.1,
              scrollTrigger: {
                trigger: element,
                start: "top 85%",
                end: "bottom 18%",
                toggleActions: "play none none none",
              },
              delay: index * 0.05,
            });
            return;
          }
        }

        // Default animation for headings, list items, short paragraphs, facts
        gsap.fromTo(
          element,
          { autoAlpha: 0, y: 20 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.7,
            ease: "power3.out",
            scrollTrigger: {
              trigger: element,
              start: "top 85%",
              end: "bottom 18%",
              toggleActions: "play none none none",
            },
            delay: index * 0.03,
          },
        );
      });

      // Profile image parallax
      const profileImg = document.querySelector(".about-profile-img");
      if (profileImg) {
        gsap.to(profileImg, {
          yPercent: 10,
          ease: "none",
          scrollTrigger: {
            trigger: ".about-section",
            start: "top bottom",
            end: "bottom top",
            scrub: 1,
          },
        });
      }
      }, pageRef);
      revertContext = () => context.revert();
    }).catch(() => undefined);

    return () => {
      cancelled = true;
      revertContext();
    };
  }, []);

  useEffect(() => {
    if (projects.length < 2) return;
    const desktopPinQuery =
      "(min-width: 768px) and (min-height: 560px) and (prefers-reduced-motion: no-preference)";
    if (!window.matchMedia(desktopPinQuery).matches) return;

    let cancelled = false;
    let cleanup = () => {};
    void loadGsapRuntime().then(({ gsap, ScrollTrigger }) => {
      if (cancelled) return;
      const media = gsap.matchMedia();
      let refreshFrame = 0;
      media.add(desktopPinQuery, () => {
        const section = projectsSectionRef.current;
        const pin = projectsPinRef.current;
        const track = projectsTrackRef.current;
        const viewport = projectsViewportRef.current;
        if (!section || !pin || !viewport || !track) return;

        setProjectDeckPinned(true);
        const tween = gsap.to(track, {
          xPercent: -100 * (projects.length - 1),
          ease: "none",
          scrollTrigger: {
            trigger: section,
            pin,
            start: "top top",
            end: () => {
              const viewportWidth = viewport.clientWidth;
              if (!viewportWidth) return "+=0";
              const horizontalDistance = Math.max(
                0,
                track.scrollWidth - viewportWidth,
              );
              const viewportCount = horizontalDistance / viewportWidth;
              const scrollRoomPerProject = window.innerHeight * 1.15;
              return `+=${Math.ceil(viewportCount * scrollRoomPerProject)}`;
            },
            scrub: 0.65,
            anticipatePin: 1,
            pinSpacing: true,
            invalidateOnRefresh: true,
            snap: {
              snapTo: (progress) =>
                Math.round(progress * (projects.length - 1)) /
                (projects.length - 1),
              duration: { min: 0.4, max: 0.65 },
              delay: 0.2,
              ease: "power2.out",
              inertia: false,
            },
            onUpdate: (self) => {
              const next = Math.round(self.progress * (projects.length - 1));
              setActiveProject((current) =>
                current === next ? current : next,
              );
            },
          },
        });
        refreshFrame = requestAnimationFrame(() => ScrollTrigger.refresh());
        return () => {
          cancelAnimationFrame(refreshFrame);
          setProjectDeckPinned(false);
          setActiveProject(0);
        };
      });
      cleanup = () => {
        cancelAnimationFrame(refreshFrame);
        media.revert();
      };
    }).catch(() => undefined);
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [projects.length]);

  useEffect(() => {
    if (!projectDeckPinned || projects.length < 2) return;
    if (!window.matchMedia(
      "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
    ).matches) return;

    const slide = document.querySelector<HTMLElement>(
      `.project-slide-${activeProject}`,
    );
    if (!slide) return;

    const art = slide.querySelector<HTMLElement>(".project-slide-art");
    const copy = slide.querySelector<HTMLElement>(".project-slide-copy");
    let cancelled = false;
    let revertContext = () => {};
    void loadGsapRuntime().then(({ gsap }) => {
      if (cancelled) return;
      const context = gsap.context(() => {
        if (art) {
          gsap.fromTo(
            art,
            { autoAlpha: 0.72, y: 18, scale: 0.985 },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.55,
              ease: "editorial",
            },
          );
        }
        if (copy) {
          gsap.fromTo(
            copy,
            { autoAlpha: 0, y: 22 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.65,
              delay: 0.08,
              ease: "editorial",
            },
          );
        }
      }, slide);
      revertContext = () => context.revert();
    }).catch(() => undefined);

    return () => {
      cancelled = true;
      revertContext();
    };
  }, [activeProject, projectDeckPinned, projects.length]);

  return (
    <div ref={pageRef} className="min-h-screen bg-background">
      <SEO
        title="Daniyal Asif | MERN Stack Developer Portfolio"
        description="Daniyal Asif is a MERN Stack Developer in Islamabad, Pakistan, building full stack web applications with MongoDB, Express.js, React, and Node.js. Explore selected projects, technical skills, and contact details."
        image="/portfolio-og.png"
        path="/"
        structuredData={{
          "@type": "Person",
          "@id": `${import.meta.env.VITE_SITE_URL || "https://daniyal-porfolio-three.vercel.app"}/#person`,
          name: settings.name,
          jobTitle: "MERN Stack Developer",
          image: settings.profile_image || "/daniyal-profile-640.webp",
          url: `${import.meta.env.VITE_SITE_URL || "https://daniyal-porfolio-three.vercel.app"}/`,
          sameAs: [settings.github_url, settings.linkedin_url].filter(Boolean),
          address: {
            "@type": "PostalAddress",
            addressLocality: about.location,
            addressCountry: "PK",
          },
          knowsAbout: [
            "MongoDB",
            "Express.js",
            "React",
            "Node.js",
            "TypeScript",
            "REST APIs",
            "Responsive web design",
          ],
        }}
      />
      <Navbar />
      <main>
        <section
          id="home"
          className="container hero-grid scroll-mt-24"
          aria-labelledby="hero-title"
        >
          <div className="hero-art hero-reveal">
            <div className="hero-portrait-frame">
              <img
                className="hero-portrait"
                src={settings.profile_image || "/daniyal-profile-320.webp"}
                alt={`Portrait of ${settings.name}, ${settings.badge}`}
                width="800"
                height="800"
                decoding="async"
                {...(!settings.profile_image
                  ? {
                      fetchpriority: "high",
                      srcSet:
                        "/daniyal-profile-320.webp 320w, /daniyal-profile-640.webp 640w, /daniyal-profile.webp 800w",
                      sizes: "(max-width: 860px) 270px, 520px",
                    }
                  : {})}
              />
            </div>
          </div>
          <div className="hero-copy">
            <h1 id="hero-title" className="hero-title hero-reveal">
              MERN developer <em>building web apps.</em>
            </h1>
            <p className="hero-lede hero-reveal mt-7">{settings.intro}</p>
            <div className="hero-actions hero-reveal mt-9 flex flex-wrap items-center gap-3">
              <a
                href="/#projects"
                onClick={(event) => {
                  event.preventDefault();
                  navigate("/#projects");
                  document
                    .getElementById("projects")
                    ?.scrollIntoView({ block: "start", behavior: "smooth" });
                }}
                className="inline-flex items-center gap-3 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-primary-foreground hover:brightness-110"
              >
                Explore my work <ArrowUpRight size={16} />
              </a>
              <a
                href="/Daniyal_Asif_CV.pdf"
                download
                className="inline-flex items-center gap-2 rounded-full border border-border bg-white px-5 py-3.5 text-sm font-semibold hover:border-[var(--blue)]"
              >
                Download CV <ArrowDown size={15} />
              </a>
            </div>
            <div className="hero-social hero-reveal mt-8 flex items-center gap-5">
              <span className="hero-social-caption eyebrow">
                {settings.tagline}
              </span>
            </div>
          </div>
        </section>

        <section
          id="skills"
          className="skills-stage scroll-mt-20"
          aria-labelledby="skills-title"
        >
          <div className="container skills-stage-inner">
            <div className="skills-intro home-reveal">
              {" "}
              <h2 id="skills-title" className="skills-title">
                Skills with a purpose.
              </h2>
              <p className="mt-5 max-w-md text-base leading-7 text-white/75">
                A practical toolkit for designing, building, and shipping web
                experiences.
              </p>
            </div>
            <div className="skills-groups">
              {skillGroups.map((category, groupIndex) => (
                <article
                  className={`skill-group skill-group-${groupIndex % 4} home-reveal`}
                  key={category}
                >
                  <p className="eyebrow mb-5"> {category}</p>
                  <ul>
                    {homepageSkills
                      .filter((skill) => skill.category === category)
                      .map((skill) => (
                        <li key={skill.id}>{skill.name}</li>
                      ))}
                  </ul>
                </article>
              ))}
            </div>
            <p className="skills-footnote home-reveal">
              Curious by default. Always learning.
            </p>
          </div>
        </section>

        <section
          id="projects"
          ref={projectsSectionRef}
          className="projects-section scroll-mt-20"
          aria-label="Project showcase"
        >
          <h2 className="sr-only">Featured projects</h2>
          <div ref={projectsPinRef} className="projects-pin">
            <div
              ref={projectsViewportRef}
              className="projects-viewport"
              role="region"
              aria-label="Selected projects"
            >
              {projectsLoadError ? (
                <div className="project-empty-state">
                  <p>Projects couldn’t load.</p>
                  <span>Please refresh the page and try again.</span>
                </div>
              ) : projects.length ? (
                <div ref={projectsTrackRef} className="projects-track">
                  {projects.map((project, index) => {
                    const previewUrl =
                      project.images?.[0] ||
                      getYouTubeThumbnailUrl(project.video_url);
                    const previewImageProps = previewUrl
                      ? getProjectImageProps(previewUrl)
                      : null;

                    return (
                      <article
                        key={project.slug}
                        className={`project-slide project-slide-${index % 4}`}
                        aria-label={`Project ${index + 1} of ${projects.length}: ${project.title}`}
                        aria-hidden={projectDeckPinned && activeProject !== index}
                      >
                      <div className="project-slide-art group">
                        {previewImageProps ? (
                          <img
                            {...previewImageProps}
                            alt={`${project.title} interface preview`}
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <div
                            className="project-art-placeholder"
                            aria-hidden="true"
                          >
                            <div className="mock-browser">
                              <div className="mock-browser-bar">
                                <i />
                                <i />
                                <i />
                                <span>{project.slug}.app</span>
                              </div>
                              <div className="mock-browser-content">
                                <b>{project.title}</b>
                                <div />
                                <div />
                                <div />
                                <span />
                              </div>
                            </div>
                            <span className="art-orbit art-orbit-a" />
                            <span className="art-orbit art-orbit-b" />
                          </div>
                        )}
                        {project.video_url && (
                          <ProjectVideoPreview
                            src={project.video_url}
                            poster={project.images?.[0]
                              ? getProjectImageProps(project.images[0]).src
                              : undefined}
                            title={project.title}
                            isActive={!projectDeckPinned || activeProject === index}
                          />
                        )}
                        <span className="project-art-caption">
                          PROJECT PREVIEW
                        </span>
                      </div>
                      <div className="project-slide-copy">
                        <span className="eyebrow project-slide-type">
                          Featured project
                        </span>
                        <h2>{project.title}</h2>
                        <p>{project.description}</p>
                        <div className="project-slide-stack">
                          {(project.tech_stack || [])
                            .slice(0, 5)
                            .map((tech) => (
                              <span key={tech}>{tech}</span>
                            ))}
                        </div>
                        <Link
                          to={`/projects/${project.slug}`}
                          tabIndex={
                            projectDeckPinned && activeProject !== index
                              ? -1
                              : 0
                          }
                          className="project-slide-link"
                        >
                          Explore the project <ArrowUpRight size={18} />
                        </Link>
                      </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="project-empty-state">
                  <p>New work is taking shape.</p>
                  <span>Selected projects will appear here.</span>
                </div>
              )}
            </div>
          </div>
        </section>

        <section
          id="about"
          className="about-section scroll-mt-20"
          aria-labelledby="about-title"
        >
          <div className="container about-grid">
            {/* Profile Column - Left */}
            <div className="about-profile-col home-reveal">
              <div className="about-profile flex flex-row items-center justify-between gap-6">
                <h2 id="about-title" className="section-heading flex flex-col">
                  <span>About</span>
                  <span className="ml-[clamp(1rem,12vw,9rem)] text-[#0C6869]">
                    {settings.name.split(" ")[0]}.
                  </span>
                </h2>
                <div className="about-photo-wrap">
                  <img
                    src={settings.profile_image || "/daniyal-profile.webp"}
                    alt={`Portrait of ${settings.name}`}
                    width="800"
                    height="800"
                    loading="lazy"
                    className="about-profile-img"
                  />
                </div>
              </div>
            </div>

            {/* Content Column - Right */}
            <div className="about-copy-col home-reveal">
              <div className="about-copy">
                <h3 className="about-text-reveal">{about.whoTitle}</h3>
                <div className="about-paragraphs">
                  {about.paragraphs.filter(Boolean).map((paragraph, index) => (
                    <p key={index} className="about-text-reveal  text-muted-foreground leading-relaxed">
                      {paragraph}
                    </p>
                  ))}
                </div>
                <div className="about-facts">
                  <div className="about-text-reveal">
                    <MapPin size={16} />
                    <span>{about.location}</span>
                  </div>
                  {about.email && (
                    <div className="about-text-reveal">
                      <Mail size={16} />
                      <a href={`mailto:${about.email}`}>{about.email}</a>
                    </div>
                  )}
                </div>
                {about.education.length > 0 && (
                  <div className="about-subsection">
                    <p className="eyebrow about-text-reveal">Education</p>
                    {about.education.map((entry) => (
                      <div
                        className="education-row about-text-reveal"
                        key={`${entry.title}-${entry.school}`}
                      >
                        <div>
                          <strong>{entry.title}</strong>
                          <span>{entry.school}</span>
                        </div>
                        <time>{entry.period}</time>
                      </div>
                    ))}
                  </div>
                )}
                {about.goals.filter(Boolean).length > 0 && (
                  <div className="about-languages">
                    <p className="eyebrow about-text-reveal">
                      {about.goalsTitle}
                    </p>
                    <ul className="about-goals">
                      {about.goals.filter(Boolean).map((goal) => (
                        <li key={goal} className="about-text-reveal">
                          {goal}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {about.languages.filter(Boolean).length > 0 && (
                  <div className="about-languages">
                    <p className="eyebrow about-text-reveal">Languages</p>
                    <div>
                      {about.languages.filter(Boolean).map((language) => (
                        <span key={language} className="about-text-reveal">
                          {language}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {homeFaqs.length > 0 && <section id="faq" className="faq-section" aria-labelledby="faq-title">
          <div className="container faq-layout">
            <header className="faq-intro">
              <p className="eyebrow">{settings.home_faqs_heading || ''}</p>
              <h2 id="faq-title" className="section-heading">{settings.home_faqs_title || ''}</h2>
            </header>
            <div className="faq-list">
              {homeFaqs.map((item, index) => <details key={`${index}-${item.question}`}><summary>{item.question}</summary><p>{item.answer}</p></details>)}
            </div>
          </div>
        </section>}

        <section
          id="contact"
          className="contact-section scroll-mt-20"
          aria-labelledby="contact-title"
        >
          <div className="container py-24">
            <div className="contact-panel home-reveal">
              <div>
                
                <h2 id="contact-title" className="contact-title">
                  {settings.home_contact_heading ?? "Have a good idea?\nLet’s make it real."}
                </h2>
                <p className="mt-5 max-w-xl leading-7 text-muted-foreground">
                  {settings.home_contact_description ?? "I’m open to thoughtful collaborations, frontend opportunities, and projects that make the web easier to use."}
                </p>
              </div>
              <div className="contact-actions">
                <Link className="contact-email" to="/contact">
                  Send a message <ArrowUpRight size={16} />
                </Link>
                {about.email && (
                  <a className="contact-social" href={`mailto:${about.email}`}>
                    <Mail size={17} />
                    {about.email}
                  </a>
                )}
                {settings.linkedin_url && (
                  <a
                    className="contact-social"
                    href={settings.linkedin_url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Linkedin size={17} />
                    Connect on LinkedIn
                  </a>
                )}
                <Link className="contact-social" to="/github">
                  <Github size={17} />
                  View GitHub profile
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default Index;
