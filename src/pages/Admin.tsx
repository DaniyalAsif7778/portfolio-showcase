import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Upload,
  Plus,
  X,
  Loader2,
  Pencil,
  Trash2,
  ArrowLeft,
  Star,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  FolderOpen,
  House,
  UserRound,
  Share2,
  Wrench,
  ExternalLink,
  LogOut,
  Sun,
  Moon,
  Menu,
  X as CloseIcon,
} from "lucide-react";
import { useTheme } from "next-themes";
import {
  adminCall,
  adminLogin,
  adminUpload,
  clearAdminToken,
  hasAdminSession,
  getAdminLoginStatus,
  getProjectImagePath,
} from "@/lib/adminApi";
import AdminSkills from "@/components/admin/AdminSkills";
import AdminHome from "@/components/admin/AdminHome";
import AdminAbout from "@/components/admin/AdminAbout";
import AdminProfiles from "@/components/admin/AdminProfiles";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useToast } from "@/hooks/use-toast";
import { FieldLabel } from "@/components/admin/FieldHelp";
import { TECH_STACK_PRESETS } from "@/components/admin/presets";
import ProjectDetail, { type ProjectDetailProject } from "@/pages/ProjectDetail";
import "./Admin.css";

type Project = {
  id: string;
  title: string;
  slug: string;
  description: string;
  detailed_description: string | null;
  detail_content: Record<string, unknown> | null;
  live_url: string | null;
  github_url: string | null;
  video_url: string | null;
  tech_stack: string[] | null;
  images: string[] | null;
  sort_order: number;
};

type ProjectFaq = { question: string; answer: string };
type ProjectSection = { heading: string; body: string };
type ProjectPhaseSection = { heading: string; body: string };
type ProjectPhase = { title: string; summary: string; detail: string; detail_heading: string; focus: string[]; focus_heading: string; outcome: string; outcome_heading: string; sections: ProjectPhaseSection[] };
type ProjectDetailContent = { labels: Record<string, string>; sections: ProjectSection[]; timeline: ProjectPhase[]; faqs: ProjectFaq[] };

const detailLabelFields = [
  ["hero_eyebrow", "Hero label", "Small text above the project title. This is usually the project type or category."], ["back_home", "Back home link", "Text on the link that returns visitors to the homepage."], ["scroll_label", "Scroll link", "Text prompting visitors to scroll from the hero into the project details."], ["close_media", "Close media button", "Accessible label for closing the expanded photo or video view."],
  ["overview_eyebrow", "Overview label", "Small label above the project overview section."], ["overview_heading", "Overview title", "Main heading for the project overview and description."], ["published_label", "Published label", "Short label shown beside the project's date."],
  ["timeline_aria", "Timeline accessibility label", "Screen-reader description for the timeline navigation."], ["timeline_eyebrow", "Timeline label", "Small label above the timeline heading."], ["timeline_heading", "Timeline title", "Main heading for the project timeline."], ["timeline_description", "Timeline description", "Introductory sentence shown above the timeline steps."],
  ["phase_label", "Phase label", "Prefix shown with each timeline step, such as Phase."], ["phase_detail_label", "Shared explanation heading", "Default heading when a timeline phase does not define its own explanation heading."], ["phase_focus_label", "Shared focus heading", "Default heading when a timeline phase does not define its own focus heading."], ["phase_outcome_label", "Shared outcome heading", "Default heading when a timeline phase does not define its own outcome heading."],
  ["tech_heading", "Technology heading", "Heading above the scrolling project technology list."], ["faq_eyebrow", "FAQ label", "Small label above this project's FAQs."], ["faq_heading", "FAQ title", "Main heading above FAQs belonging to this project."],
  ["media_controls", "Media controls label", "Accessible description for the photo and video controls."],
  ["previous_media", "Previous media label", "Accessible label for the button that shows the previous photo or video."], ["next_media", "Next media label", "Accessible label for the button that shows the next photo or video."], ["unmute_video", "Unmute video label", "Accessible label shown when the video is muted."], ["mute_video", "Mute video label", "Accessible label shown when the video has sound."],
] as const;

const emptyDetailContent = (): ProjectDetailContent => ({ labels: {}, sections: [], timeline: [], faqs: [] });
const normalizeDetailContent = (value: Record<string, unknown> | null): ProjectDetailContent => {
  const content = value || {};
  const labels = content.labels && typeof content.labels === "object" && !Array.isArray(content.labels) ? content.labels as Record<string, unknown> : {};
  return {
    labels: Object.fromEntries(Object.entries(labels).filter(([, v]) => typeof v === "string")) as Record<string, string>,
    sections: Array.isArray(content.sections) ? content.sections.map((item) => ({ heading: String(item?.heading || ""), body: String(item?.body || "") })) : [],
    timeline: Array.isArray(content.timeline) ? content.timeline.map((item) => ({ title: String(item?.title || ""), summary: String(item?.summary || ""), detail: String(item?.detail || ""), detail_heading: String(item?.detail_heading || ""), focus: Array.isArray(item?.focus) ? item.focus.map(String) : [], focus_heading: String(item?.focus_heading || ""), outcome: String(item?.outcome || ""), outcome_heading: String(item?.outcome_heading || ""), sections: Array.isArray(item?.sections) ? item.sections.map((section) => ({ heading: String(section?.heading || ""), body: String(section?.body || "") })) : [] })) : [],
    faqs: Array.isArray(content.faqs) ? content.faqs.map((item) => ({ question: String(item?.question || ""), answer: String(item?.answer || "") })) : [],
  };
};

const emptyForm = {
  title: "",
  slug: "",
  description: "",
  detailedDescription: "",
  detailContent: emptyDetailContent(),
  liveUrl: "",
  githubUrl: "",
  videoUrl: "",
  techStack: [] as string[],
  existingImages: [] as string[],
  sortOrder: 0,
};

const AdminThemeToggle = ({ className = "" }: { className?: string }) => {
  const { theme, setTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      className={`admin-theme-toggle ${className}`}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      aria-label={`Switch to ${isDark ? "light" : "dark"} theme`}
      aria-pressed={isDark}
      title={`Switch to ${isDark ? "light" : "dark"} theme`}
    >
      {isDark ? <Sun size={17} /> : <Moon size={17} />}
    </button>
  );
};

const Admin = () => {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [loginStatus, setLoginStatus] = useState<
    "checking" | "ready" | "not-ready" | "offline"
  >("checking");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);
  const [tab, setTab] = useState<"projects" | "skills" | "homepage" | "about" | "profiles">(
    "projects",
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [view, setView] = useState<"list" | "form">("list");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [originalSlug, setOriginalSlug] = useState("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<Project | null>(null);
  const [loadingList, setLoadingList] = useState(false);
  const [projectLoadError, setProjectLoadError] = useState<string | null>(null);
  const [videoColumnStatus, setVideoColumnStatus] = useState<
    "checking" | "ready" | "missing" | "unavailable"
  >("checking");

  const [form, setForm] = useState({ ...emptyForm });
  const [initialForm, setInitialForm] = useState({ ...emptyForm });
  const [techInput, setTechInput] = useState("");
  const [mainImage, setMainImage] = useState<File | null>(null);
  const [otherImages, setOtherImages] = useState<File[]>([]);
  const [localImagePreviews, setLocalImagePreviews] = useState<string[]>([]);
  const [projectEditorView, setProjectEditorView] = useState<"edit" | "preview">("edit");
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (await hasAdminSession() && active) setAuthenticated(true);
      if (active) setCheckingSession(false);
    };
    void check();
    void getAdminLoginStatus()
      .then((ready) => active && setLoginStatus(ready ? "ready" : "not-ready"))
      .catch(() => active && setLoginStatus("offline"));
    return () => {
      active = false;
    };
  }, []);

  const fetchProjects = useCallback(async () => {
    setLoadingList(true);
    const [projectResult, videoColumnResult] = await Promise.all([
      supabase
        .from("projects")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
      supabase.from("projects").select("video_url").limit(1),
    ]);
    const columnError = videoColumnResult.error;
    setVideoColumnStatus(
      !columnError
        ? "ready"
        : columnError.code === "42703" ||
            /video_url.*does not exist|column.*video_url/i.test(
              columnError.message,
            )
          ? "missing"
          : "unavailable",
    );
    const { data, error } = projectResult;
    if (error) {
      setProjectLoadError(error.message);
      toast({
        title: "Could not load projects",
        description: error.message,
        variant: "destructive",
      });
    } else {
      setProjectLoadError(null);
      setProjects((data || []) as Project[]);
    }
    setLoadingList(false);
  }, [toast]);

  useEffect(() => {
    if (authenticated) void fetchProjects();
  }, [authenticated, fetchProjects]);

  const callAdmin = async (body: Record<string, unknown>) => {
    try {
      return await adminCall(body);
    } catch (err) {
      if (err instanceof Error && err.message === "Session expired. Please log in again.") setAuthenticated(false);
      throw err;
    }
  };

  const uploadImage = adminUpload;

  useEffect(() => {
    const files = [mainImage, ...otherImages].filter((file): file is File => Boolean(file));
    const previews = files.map((file) => URL.createObjectURL(file));
    setLocalImagePreviews(previews);
    return () => previews.forEach((url) => URL.revokeObjectURL(url));
  }, [mainImage, otherImages]);

  const projectEditorDirty = useMemo(
    () =>
      JSON.stringify(form) !== JSON.stringify(initialForm) ||
      mainImage !== null ||
      otherImages.length > 0,
    [form, initialForm, mainImage, otherImages],
  );

  useEffect(() => {
    if (!projectEditorDirty) return;
    const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warnBeforeLeaving);
    return () => window.removeEventListener("beforeunload", warnBeforeLeaving);
  }, [projectEditorDirty]);

  const previewProject = useMemo<ProjectDetailProject>(() => {
    const images = [...form.existingImages];
    let localIndex = 0;
    if (mainImage) {
      const mainPreview = localImagePreviews[localIndex++];
      if (mainPreview) images.unshift(mainPreview);
    }
    images.push(...localImagePreviews.slice(localIndex));
    const slug = form.slug || form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") || "project-preview";
    return {
      id: editingId || "project-preview",
      title: form.title || "Your project title",
      slug,
      description: form.description || "Add a short summary to see how this project introduction will read.",
      detailed_description: form.detailedDescription || null,
      detail_content: form.detailContent,
      live_url: form.liveUrl || null,
      github_url: form.githubUrl || null,
      video_url: form.videoUrl || null,
      tech_stack: form.techStack,
      images,
      created_at: null,
    };
  }, [editingId, form, localImagePreviews, mainImage]);

  const logout = () => {
    clearAdminToken();
    setAuthenticated(false);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      await adminLogin(username.trim(), password);
      setAuthenticated(true);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Invalid credentials";
      toast({
        title: "Could not sign in",
        description: message,
        variant: "destructive",
      });
    } finally {
      setPassword("");
      setLoggingIn(false);
    }
  };

  const resetForm = () => {
    setForm({ ...emptyForm });
    setInitialForm({ ...emptyForm });
    setTechInput("");
    setMainImage(null);
    setOtherImages([]);
    setEditingId(null);
    setOriginalSlug("");
  };

  const openNew = () => {
    resetForm();
    setInitialForm({ ...emptyForm });
    setProjectEditorView("edit");
    setView("form");
  };

  const openEdit = (p: Project) => {
    setOriginalSlug(p.slug);
    const nextForm = {
      title: p.title,
      slug: p.slug,
      description: p.description,
      detailedDescription: p.detailed_description || "",
      detailContent: normalizeDetailContent(p.detail_content),
      liveUrl: p.live_url || "",
      githubUrl: p.github_url || "",
      videoUrl: p.video_url || "",
      techStack: p.tech_stack || [],
      existingImages: p.images || [],
      sortOrder: p.sort_order ?? 0,
    };
    setForm(nextForm);
    setInitialForm(nextForm);
    setEditingId(p.id);
    setMainImage(null);
    setOtherImages([]);
    setProjectEditorView("edit");
    setView("form");
  };

  const handleDelete = async (p: Project) => {
    try {
      const result = await callAdmin({ action: "project_delete", id: p.id }) as { warning?: string };
      toast({
        title: "Project deleted",
        ...(result.warning ? { description: result.warning, variant: "destructive" as const } : {}),
      });
      await fetchProjects();
    } catch (err: unknown) {
      toast({
        title: "Error",
        description:
          err instanceof Error ? err.message : "Could not delete project.",
        variant: "destructive",
      });
    }
  };

  const addTech = (suggested?: string) => {
    const technology = (suggested ?? techInput).trim();
    if (technology && !form.techStack.some((item) => item.toLowerCase() === technology.toLowerCase())) {
      setForm((current) => ({ ...current, techStack: [...current.techStack, technology] }));
      setTechInput("");
    }
  };

  const removeTech = (tech: string) =>
    setForm({ ...form, techStack: form.techStack.filter((t) => t !== tech) });

  const featuredTechSuggestions = ["React", "TypeScript", "Node.js", "PostgreSQL", "Tailwind CSS", "Supabase", "Docker", "OpenAI API", "Vercel AI SDK", "Playwright"];
  const techSuggestions = (techInput.trim()
    ? TECH_STACK_PRESETS.filter((tech) => tech.toLowerCase().includes(techInput.trim().toLowerCase()))
    : featuredTechSuggestions)
    .filter((tech) => !form.techStack.some((item) => item.toLowerCase() === tech.toLowerCase()))
    .slice(0, 10);

  const removeExistingImage = (url: string) =>
    setForm({
      ...form,
      existingImages: form.existingImages.filter((u) => u !== url),
    });

  const moveImage = (index: number, dir: -1 | 1) => {
    const imgs = [...form.existingImages];
    const t = index + dir;
    if (t < 0 || t >= imgs.length) return;
    [imgs[index], imgs[t]] = [imgs[t], imgs[index]];
    setForm({ ...form, existingImages: imgs });
  };

  const moveDetailSection = (index: number, direction: -1 | 1) => {
    setForm((current) => {
      const sections = [...current.detailContent.sections];
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= sections.length) return current;
      [sections[index], sections[nextIndex]] = [sections[nextIndex], sections[index]];
      return { ...current, detailContent: { ...current.detailContent, sections } };
    });
  };

  const moveTimelinePhase = (index: number, direction: -1 | 1) => {
    setForm((current) => {
      const timeline = [...current.detailContent.timeline];
      const nextIndex = index + direction;
      if (nextIndex < 0 || nextIndex >= timeline.length) return current;
      [timeline[index], timeline[nextIndex]] = [timeline[nextIndex], timeline[index]];
      return { ...current, detailContent: { ...current.detailContent, timeline } };
    });
  };

  const movePhaseSection = (phaseIndex: number, sectionIndex: number, direction: -1 | 1) => {
    setForm((current) => {
      const timeline = current.detailContent.timeline.map((phase, index) => {
        if (index !== phaseIndex) return phase;
        const sections = [...phase.sections];
        const nextIndex = sectionIndex + direction;
        if (nextIndex < 0 || nextIndex >= sections.length) return phase;
        [sections[sectionIndex], sections[nextIndex]] = [sections[nextIndex], sections[sectionIndex]];
        return { ...phase, sections };
      });
      return { ...current, detailContent: { ...current.detailContent, timeline } };
    });
  };

  const makeMain = (index: number) => {
    const imgs = [...form.existingImages];
    const [img] = imgs.splice(index, 1);
    setForm({ ...form, existingImages: [img, ...imgs] });
  };

  const generateSlug = (name: string) =>
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (videoColumnStatus === "missing") {
      toast({
        title: "Supabase database migration required",
        description:
          "The project video column is missing. Apply supabase/migrations/20261030054000_repair_portfolio_content.sql, then refresh this page.",
        variant: "destructive",
      });
      return;
    }
    if (!form.title || !form.description) {
      toast({
        title: "Error",
        description: "Title and description are required",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    const newlyUploadedPaths: string[] = [];
    let projectSaved = false;
    try {
      const imageUrls: string[] = [...form.existingImages];

      if (mainImage) {
        const url = await uploadImage(mainImage);
        const path = getProjectImagePath(url);
        if (path) newlyUploadedPaths.push(path);
        // When editing without prior images, treat this as first (main). Otherwise append.
        if (imageUrls.length === 0) imageUrls.push(url);
        else imageUrls.splice(0, 0, url);
      }

      for (const img of otherImages) {
        const url = await uploadImage(img);
        const path = getProjectImagePath(url);
        if (path) newlyUploadedPaths.push(path);
        imageUrls.push(url);
      }

      const detail_content = {
        labels: Object.fromEntries(Object.entries(form.detailContent.labels).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value)),
        sections: form.detailContent.sections.filter((item) => item.heading.trim() || item.body.trim()),
        timeline: form.detailContent.timeline.filter((item) => item.title.trim()).map((item) => ({ ...item, focus: item.focus.map((focus) => focus.trim()).filter(Boolean), sections: item.sections.filter((section) => section.heading.trim() || section.body.trim()) })),
        faqs: form.detailContent.faqs.filter((item) => item.question.trim() && item.answer.trim()),
      };
      const projectSlug = form.slug || generateSlug(form.title);
      const payload = {
        title: form.title,
        slug: projectSlug,
        description: form.description,
        detailed_description: form.detailedDescription || null,
        detail_content,
        live_url: form.liveUrl || null,
        github_url: form.githubUrl || null,
        video_url: form.videoUrl || null,
        tech_stack: form.techStack,
        images: imageUrls,
        sort_order: Number(form.sortOrder) || 0,
      };

      if (editingId) {
        const result = await callAdmin({
          action: "project_update",
          id: editingId,
          project: payload,
        }) as { warning?: string };
        toast({
          title: "Project updated successfully!",
          ...(result.warning ? { description: result.warning, variant: "destructive" as const } : {}),
        });
      } else {
        await callAdmin({ action: "project_create", project: payload });
        toast({ title: "Project added successfully!" });
      }

      projectSaved = true;
      resetForm();
      setView("list");
      await fetchProjects();
    } catch (error: unknown) {
      if (!projectSaved && newlyUploadedPaths.length > 0) {
        await callAdmin({ action: "project_images_cleanup", paths: newlyUploadedPaths }).catch((cleanupError) => {
          console.error("Could not clean up images after the project save failed", cleanupError);
        });
      }
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Could not save project.",
        variant: "destructive",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (!authenticated) {
    if (checkingSession) {
      return (
        <main id="main-content" className="route-main min-h-screen bg-background flex items-center justify-center" tabIndex={-1}>
          <Loader2
            className="h-6 w-6 animate-spin text-primary"
            aria-label="Checking admin session"
          />
        </main>
      );
    }
    return (
      <main id="main-content" className="route-main admin-login-page" tabIndex={-1}>
        <AdminThemeToggle className="admin-login-theme" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="admin-login-card"
        >
          <div className="admin-brand">
            <span className="admin-brand-mark">DA</span>
            <div>
              <p className="admin-brand-title">Portfolio Studio</p>
              <p className="admin-brand-caption">Content management</p>
            </div>
          </div>
          <h1 className="text-2xl font-display font-bold mb-2 text-center text-foreground">
            Welcome back
          </h1>
          <p className="mb-6 text-center text-sm text-muted-foreground">
            Sign in to manage the content shown on your public portfolio.
          </p>
          {loginStatus === "not-ready" && (
            <p
              role="alert"
              className="mb-4 rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              Admin credentials are missing or malformed in Supabase. Run{" "}
              <code>scripts/reset-admin-password.ps1</code>, then refresh this
              page.
            </p>
          )}
          {loginStatus === "offline" && (
            <p
              role="status"
              className="mb-4 rounded-lg border border-border bg-secondary/50 p-3 text-sm text-muted-foreground"
            >
              Could not check Supabase right now. Check your connection and
              refresh.
            </p>
          )}
          <form onSubmit={handleLogin} className="space-y-4" autoComplete="off">
            <Input
              placeholder="Username"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
            <Input
              autoComplete="current-password"
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <Button
              type="submit"
              variant="default"
              className="w-full"
              disabled={loggingIn}
            >
              {loggingIn ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                "Login"
              )}
            </Button>
          </form>
        </motion.div>
      </main>
    );
  }

  if (view === "list") {
    const navItems = [
      {
        key: "projects",
        label: "Projects",
        icon: FolderOpen,
        detail: "Project work and demos",
      },
      {
        key: "skills",
        label: "Skills",
        icon: Wrench,
        detail: "Tools and capabilities",
      },
      {
        key: "homepage",
        label: "Home page",
        icon: House,
        detail: "Hero and profile links",
      },
      {
        key: "about",
        label: "About",
        icon: UserRound,
        detail: "Story and contact details",
      },
      {
        key: "profiles",
        label: "Profiles",
        icon: Share2,
        detail: "Public social and professional profiles",
      },
    ] as const;
    const activePage = navItems.find((item) => item.key === tab)!;
    return (
      <div className="admin-workspace">
        <aside className="admin-sidebar">
          <div className="admin-brand">
            <span className="admin-brand-mark">DA</span>
            <div>
              <p className="admin-brand-title">Portfolio Studio</p>
              <p className="admin-brand-caption">Content management</p>
            </div>
            <button
              type="button"
              className="admin-menu-toggle"
              aria-label={mobileNavOpen ? "Close admin menu" : "Open admin menu"}
              aria-expanded={mobileNavOpen}
              aria-controls="admin-section-navigation"
              onClick={() => setMobileNavOpen((open) => !open)}
            >
              {mobileNavOpen ? <CloseIcon size={19} /> : <Menu size={19} />}
            </button>
          </div>
          <p className="admin-nav-label">Workspace</p>
          <nav id="admin-section-navigation" className={`admin-nav${mobileNavOpen ? " is-open" : ""}`} aria-label="Admin sections">
            {navItems.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setMobileNavOpen(false);
                }}
                className="admin-nav-button"
                aria-current={tab === key ? "page" : undefined}
              >
                <Icon size={17} />
                {label}
                {key === "projects" && (
                  <span className="ml-auto text-[11px] opacity-70">
                    {projects.length}
                  </span>
                )}
              </button>
            ))}
          </nav>
          <div className="admin-sidebar-note">
            <strong>Changes publish live</strong>
            <p>
              Saved content is read from Supabase by your public portfolio on
              every device.
            </p>
          </div>
          <Button
            variant="ghost"
            onClick={logout}
            className="admin-sidebar-logout"
          >
            <LogOut size={16} className="mr-2" /> Sign out
          </Button>
        </aside>

        <div className="admin-main">
          <header className="admin-topbar">
            <p className="admin-breadcrumb">
              Workspace <span className="px-2 opacity-50">/</span>
              <strong>{activePage.label}</strong>
            </p>
            <div className="admin-top-actions">
              <a
                className="admin-view-site"
                href="/"
                target="_blank"
                rel="noreferrer"
              >
                View portfolio <ExternalLink size={14} />
              </a>
              <AdminThemeToggle />
              {tab === "projects" && (
                <Button onClick={openNew}>
                  <Plus size={17} className="mr-2" /> New project
                </Button>
              )}
              <Button variant="outline" className="admin-top-logout" onClick={logout} aria-label="Sign out">
                <LogOut size={16} className="sm:mr-2" />
                <span>Sign out</span>
              </Button>
            </div>
          </header>
          <main id="main-content" className="route-main admin-content" tabIndex={-1}>
            <section className="admin-page-intro">
              <p className="eyebrow">Portfolio content</p>
              <h1>{activePage.label}</h1>
              <p>
                {activePage.detail}. Changes saved here update the public
                portfolio, including the home page and project pages.
              </p>
            </section>

            {tab === "homepage" ? (
              <AdminHome />
            ) : tab === "profiles" ? (
              <AdminProfiles />
            ) : tab === "about" ? (
              <AdminAbout />
            ) : tab === "skills" ? (
              <AdminSkills />
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
              >
                {projectLoadError ? (
                  <div role="alert" className="glass-card p-8">
                    <p className="font-semibold">
                      Supabase could not load project data.
                    </p>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {projectLoadError}
                    </p>
                    <Button
                      className="mt-5"
                      variant="outline"
                      onClick={() => void fetchProjects()}
                    >
                      Retry
                    </Button>
                  </div>
                ) : loadingList ? (
                  <div className="flex justify-center py-20">
                    <Loader2 className="animate-spin text-primary" />
                  </div>
                ) : projects.length === 0 ? (
                  <div className="glass-card p-12 text-center">
                    <p className="text-muted-foreground mb-4">
                      No projects yet.
                    </p>
                    <Button onClick={openNew}>
                      <Plus size={18} className="mr-2" /> Add your first project
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {projects.map((p) => (
                      <div
                        key={p.id}
                        className="glass-card p-4 flex gap-4 items-center transition-all hover:border-primary/40 hover:shadow-[var(--shadow-primary)]"
                      >
                        {p.images && p.images[0] ? (
                          <img
                            src={p.images[0]}
                            alt={p.title}
                            loading="lazy"
                            className="w-20 h-20 rounded-lg object-cover flex-shrink-0 border border-border/60"
                          />
                        ) : (
                          <div className="w-20 h-20 rounded-lg bg-secondary flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold truncate">{p.title}</h3>
                          <p className="text-xs text-muted-foreground truncate mb-2">
                            /{p.slug} · order {p.sort_order ?? 0}
                          </p>
                          <p className="text-sm text-muted-foreground line-clamp-2">
                            {p.description}
                          </p>
                        </div>
                        <div className="flex flex-col gap-2">
                          <Button
                            size="icon"
                            variant="outline"
                            onClick={() => openEdit(p)}
                            aria-label="Edit project"
                          >
                            <Pencil size={16} />
                          </Button>
                          <Button
                            size="icon"
                            variant="destructive"
                            onClick={() => setDeleteProjectTarget(p)}
                            aria-label="Delete project"
                          >
                            <Trash2 size={16} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </main>
        </div>
        <AlertDialog
          open={deleteProjectTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteProjectTarget(null);
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete project?</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteProjectTarget
                  ? `"${deleteProjectTarget.title}" and its associated project images will be removed. This cannot be undone.`
                  : "This project will be removed. This cannot be undone."}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (deleteProjectTarget) void handleDelete(deleteProjectTarget);
                  setDeleteProjectTarget(null);
                }}
              >
                Delete project
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    );
  }

  return (
    <div className="admin-workspace">
      <div className="admin-main admin-editor-main">
        <header className="admin-topbar">
          <Button
            variant="ghost"
            onClick={() => {
              resetForm();
              setView("list");
            }}
          >
            <ArrowLeft size={16} className="mr-2" /> Back to projects
          </Button>
          <a
            className="admin-view-site"
            href="/"
            target="_blank"
            rel="noreferrer"
          >
            View portfolio <ExternalLink size={14} />
          </a>
          <AdminThemeToggle />
        </header>
        <main id="main-content" className="route-main admin-content" tabIndex={-1}>
          <section className="admin-page-intro">
            <p className="eyebrow">Project content</p>
            <h1>{editingId ? "Edit project" : "Add a project"}</h1>
            <p>
              Edit your project content or switch to its live visitor preview.
            </p>
          </section>
          <div className="admin-project-view-switch" role="group" aria-label="Project editor view">
            <button
              type="button"
              aria-pressed={projectEditorView === "edit"}
              aria-controls="project-editor-panel"
              onClick={() => setProjectEditorView("edit")}
            >
              Edit content
            </button>
            <button
              type="button"
              aria-pressed={projectEditorView === "preview"}
              aria-controls="project-preview-panel"
              onClick={() => setProjectEditorView("preview")}
            >
              Live preview
            </button>
          </div>
          <div className="admin-project-editor-layout">
          <motion.div
            className="admin-project-editor-form"
            id="project-editor-panel"
            hidden={projectEditorView !== "edit"}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <form
              onSubmit={handleSubmit}
              className="admin-project-form"
            >
              <div className="admin-project-basics space-y-2">
                <label className="block space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label="Project title *" description="The public name of this project. It appears in the portfolio cards and project detail heading." />
                <Input
                  placeholder="My Awesome Project"
                  value={form.title}
                  onChange={(e) => {
                    const title = e.target.value;
                    setForm((f) => ({
                      ...f,
                      title,
                      slug:
                        !editingId && !f.slug ? generateSlug(title) : f.slug,
                    }));
                  }}
                  required
                />
                </label>
              </div>

              <section className="admin-project-content" aria-label="Project page content">
                <div><h2 className="text-lg font-semibold">Project page content</h2><p className="text-sm text-muted-foreground">Add content with fields below. Empty items are left out when saved.</p></div>
                <details className="admin-editor-subsection">
                  <summary>Page labels and accessibility text <span>{detailLabelFields.length} optional labels</span></summary>
                  <div className="grid gap-3 sm:grid-cols-2">
                  {detailLabelFields.map(([key, label, description]) => <label key={key} className="space-y-1 text-sm"><FieldLabel label={label} description={description} /><Input value={form.detailContent.labels[key] || ""} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, labels: { ...f.detailContent.labels, [key]: e.target.value } } }))} /></label>)}
                  </div>
                </details>
                <details className="admin-editor-subsection">
                  <summary>Story sections <span>{form.detailContent.sections.length} added</span></summary>
                <div className="space-y-3">
                  <div><h3 className="font-medium">Project detail sections</h3><p className="text-xs text-muted-foreground">Create any sections you need. Use the arrows to set their order; they appear in this order after the timeline. Empty sections are skipped.</p></div>
                  {form.detailContent.sections.map((section, index) => <div key={index} className="admin-project-entry admin-project-detail-section grid gap-3">
                    <div className="admin-project-detail-section__toolbar">
                      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Section {String(index + 1).padStart(2, '0')} <span className="font-normal normal-case tracking-normal">of {form.detailContent.sections.length}</span></span>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon" aria-label={`Move section ${index + 1} up`} disabled={index === 0} onClick={() => moveDetailSection(index, -1)}><ChevronUp size={16} /></Button>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Move section ${index + 1} down`} disabled={index === form.detailContent.sections.length - 1} onClick={() => moveDetailSection(index, 1)}><ChevronDown size={16} /></Button>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Remove section ${index + 1}`} onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, sections: f.detailContent.sections.filter((_, i) => i !== index) } }))}><Trash2 size={16} /></Button>
                      </div>
                    </div>
                    <label className="min-w-0 space-y-1 text-sm"><FieldLabel label={`Section ${index + 1} heading`} description="Use any heading that fits this part of your project story." /><Input aria-label={`Section ${index + 1} heading`} placeholder="Write your own section heading" value={section.heading} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, sections: f.detailContent.sections.map((item, i) => i === index ? { ...item, heading: e.target.value } : item) } }))} /></label>
                    <label className="space-y-1 text-sm"><FieldLabel label={`Section ${index + 1} content`} description="Write freely. Separate paragraphs with a blank line." /><Textarea aria-label={`Section ${index + 1} content`} placeholder="Add the details for this section..." rows={4} value={section.body} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, sections: f.detailContent.sections.map((item, i) => i === index ? { ...item, body: e.target.value } : item) } }))} /></label>
                  </div>)}
                  <Button type="button" variant="outline" onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, sections: [...f.detailContent.sections, { heading: "", body: "" }] } }))}><Plus size={16} className="mr-2" />Add custom section</Button>
                </div>
                </details>
                <details className="admin-editor-subsection">
                  <summary>Project timeline <span>{form.detailContent.timeline.length} phases</span></summary>
                <div className="space-y-3">
                  <div><h3 className="font-medium">Project timeline</h3><p className="text-xs text-muted-foreground">Each phase becomes a point visitors can select to read its details.</p></div>
                  {form.detailContent.timeline.map((phase, index) => <div key={index} className="admin-project-entry admin-project-timeline-phase space-y-4">
                    <div className="admin-project-detail-section__toolbar">
                      <label className="min-w-0 flex-1 space-y-1 text-sm"><FieldLabel label={`Phase ${index + 1} title`} description="Short name displayed beside this point on the project timeline." /><Input aria-label={`Phase ${index + 1} title`} placeholder="e.g. Planning" value={phase.title} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, title: e.target.value } : item) } }))} /></label>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon" aria-label={`Move phase ${index + 1} up`} disabled={index === 0} onClick={() => moveTimelinePhase(index, -1)}><ChevronUp size={16} /></Button>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Move phase ${index + 1} down`} disabled={index === form.detailContent.timeline.length - 1} onClick={() => moveTimelinePhase(index, 1)}><ChevronDown size={16} /></Button>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Remove phase ${index + 1}`} onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.filter((_, i) => i !== index) } }))}><Trash2 size={16} /></Button>
                      </div>
                    </div>
                    <label className="block space-y-1 text-sm"><FieldLabel label="One-line summary" description="Short sentence shown when this timeline phase is selected." /><Input placeholder="Summarize this phase" aria-label={`Phase ${index + 1} summary`} value={phase.summary} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, summary: e.target.value } : item) } }))} /></label>
                    <label className="block space-y-1 text-sm"><FieldLabel label="Explanation heading" description="Custom heading above this phase's explanation. Leave empty to use the shared default." /><Input aria-label={`Phase ${index + 1} explanation heading`} placeholder="Details" value={phase.detail_heading} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, detail_heading: e.target.value } : item) } }))} /></label>
                    <label className="block space-y-1 text-sm"><FieldLabel label="Phase explanation" description="Longer description of what happened during this phase." /><Textarea placeholder="Describe the work completed..." aria-label={`Phase ${index + 1} details`} value={phase.detail} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, detail: e.target.value } : item) } }))} /></label>
                    <label className="block space-y-1 text-sm"><FieldLabel label="Focus heading" description="Custom heading above this phase's focus points. Leave empty to use the shared default." /><Input aria-label={`Phase ${index + 1} focus heading`} placeholder="Focus" value={phase.focus_heading} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, focus_heading: e.target.value } : item) } }))} /></label>
                    <label className="block space-y-1 text-sm"><FieldLabel label="Focus points" description="Add one short point per line. Each line is displayed as a separate item." /><Textarea placeholder="One focus point per line" aria-label={`Phase ${index + 1} focus points`} value={phase.focus.join("\n")} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, focus: e.target.value.split("\n") } : item) } }))} /></label>
                    <label className="block space-y-1 text-sm"><FieldLabel label="Outcome heading" description="Custom heading above this phase's outcome. Leave empty to use the shared default." /><Input aria-label={`Phase ${index + 1} outcome heading`} placeholder="Outcome" value={phase.outcome_heading} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, outcome_heading: e.target.value } : item) } }))} /></label>
                    <label className="block space-y-1 text-sm"><FieldLabel label="Outcome" description="The result or impact of this phase." /><Textarea placeholder="Describe the outcome" aria-label={`Phase ${index + 1} outcome`} value={phase.outcome} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, outcome: e.target.value } : item) } }))} /></label>
                    <div className="admin-phase-custom-sections">
                      <div className="admin-phase-custom-sections__heading"><strong>Custom sections in this phase</strong><span>Add any headings and content, then reorder them.</span></div>
                      {phase.sections.map((section, sectionIndex) => <div key={sectionIndex} className="admin-phase-custom-section">
                        <div className="admin-project-detail-section__toolbar">
                          <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Phase {index + 1} · section {sectionIndex + 1} of {phase.sections.length}</span>
                          <div className="flex items-center gap-1">
                            <Button type="button" variant="ghost" size="icon" aria-label={`Move phase ${index + 1} custom section ${sectionIndex + 1} up`} disabled={sectionIndex === 0} onClick={() => movePhaseSection(index, sectionIndex, -1)}><ChevronUp size={16} /></Button>
                            <Button type="button" variant="ghost" size="icon" aria-label={`Move phase ${index + 1} custom section ${sectionIndex + 1} down`} disabled={sectionIndex === phase.sections.length - 1} onClick={() => movePhaseSection(index, sectionIndex, 1)}><ChevronDown size={16} /></Button>
                            <Button type="button" variant="ghost" size="icon" aria-label={`Remove phase ${index + 1} custom section ${sectionIndex + 1}`} onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, sections: item.sections.filter((_, j) => j !== sectionIndex) } : item) } }))}><Trash2 size={16} /></Button>
                          </div>
                        </div>
                        <label className="block space-y-1 text-sm"><FieldLabel label={`Phase ${index + 1} section ${sectionIndex + 1} heading`} description="Choose any heading for this part of the phase." /><Input value={section.heading} aria-label={`Phase ${index + 1} custom section ${sectionIndex + 1} heading`} placeholder="Write your own heading" onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, sections: item.sections.map((entry, j) => j === sectionIndex ? { ...entry, heading: e.target.value } : entry) } : item) } }))} /></label>
                        <label className="block space-y-1 text-sm"><FieldLabel label={`Phase ${index + 1} section ${sectionIndex + 1} content`} description="Write freely. Separate paragraphs with a blank line." /><Textarea value={section.body} aria-label={`Phase ${index + 1} custom section ${sectionIndex + 1} content`} placeholder="Add the details for this section..." rows={3} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, sections: item.sections.map((entry, j) => j === sectionIndex ? { ...entry, body: e.target.value } : entry) } : item) } }))} /></label>
                      </div>)}
                      <Button type="button" variant="outline" size="sm" onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: f.detailContent.timeline.map((item, i) => i === index ? { ...item, sections: [...item.sections, { heading: "", body: "" }] } : item) } }))}><Plus size={15} className="mr-2" />Add custom section to phase</Button>
                    </div>
                  </div>)}
                  <Button type="button" variant="outline" onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, timeline: [...f.detailContent.timeline, { title: "", summary: "", detail: "", detail_heading: "", focus: [], focus_heading: "", outcome: "", outcome_heading: "", sections: [] }] } }))}><Plus size={16} className="mr-2" />Add timeline phase</Button>
                </div>
                </details>
                <details className="admin-editor-subsection">
                  <summary>Project FAQs <span>{form.detailContent.faqs.length} added</span></summary>
                <div className="space-y-3">
                  <div><h3 className="font-medium">Project FAQs</h3><p className="text-xs text-muted-foreground">These FAQs appear only on this project's page.</p></div>
                  {form.detailContent.faqs.map((faq, index) => <div key={index} className="admin-project-entry grid gap-3 sm:grid-cols-[1fr_1.5fr_auto]"><label className="space-y-1 text-sm"><FieldLabel label={`Question ${index + 1}`} description="A question visitors may ask about this project." /><Input aria-label={`Project FAQ ${index + 1} question`} placeholder="Ask a project-specific question" value={faq.question} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, faqs: f.detailContent.faqs.map((item, i) => i === index ? { ...item, question: e.target.value } : item) } }))} /></label><label className="space-y-1 text-sm"><FieldLabel label={`Answer ${index + 1}`} description="Answer the question with details about this project." /><Textarea aria-label={`Project FAQ ${index + 1} answer`} placeholder="Write the answer" value={faq.answer} onChange={(e) => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, faqs: f.detailContent.faqs.map((item, i) => i === index ? { ...item, answer: e.target.value } : item) } }))} /></label><Button type="button" variant="ghost" size="icon" aria-label={`Remove project FAQ ${index + 1}`} onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, faqs: f.detailContent.faqs.filter((_, i) => i !== index) } }))}><Trash2 size={16} /></Button></div>)}
                  <Button type="button" variant="outline" onClick={() => setForm((f) => ({ ...f, detailContent: { ...f.detailContent, faqs: [...f.detailContent.faqs, { question: "", answer: "" }] } }))}><Plus size={16} className="mr-2" />Add project FAQ</Button>
                </div>
                </details>
              </section>

              <div className="admin-project-setting space-y-2">
                <label className="text-sm font-medium text-foreground">
                  <FieldLabel label="Project URL slug" description="The URL ending for the project page, for example my-awesome-project. Use lowercase letters, numbers, and hyphens." />
                </label>
                <Input
                  placeholder="my-awesome-project"
                  value={form.slug}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      slug: generateSlug(e.target.value),
                    })
                  }
                  pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                  title="Use lowercase letters, numbers, and hyphens"
                />
                {editingId && originalSlug && form.slug !== originalSlug && (
                  <p role="status" className="text-xs font-medium text-amber-700 dark:text-amber-300">
                    Changing this slug will change the public URL. Existing links to /projects/{originalSlug} may stop working.
                  </p>
                )}
              </div>

              <div className="admin-project-setting space-y-2">
                  <label className="space-y-1 text-sm font-medium text-foreground">
                    <FieldLabel label="Project display order" description="Smaller numbers place this project earlier in the portfolio list." />
                </label>
                <Input
                  type="number"
                  value={form.sortOrder}
                  onChange={(e) =>
                    setForm({ ...form, sortOrder: Number(e.target.value) })
                  }
                />
              </div>

              <div className="admin-project-setting space-y-2">
                  <label className="space-y-1 text-sm font-medium text-foreground">
                    <FieldLabel label="Project card summary *" description="A concise summary used on the project card and short previews." />
                </label>
                <Textarea
                  placeholder="Brief project overview..."
                  value={form.description}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  required
                />
              </div>

              <div className="admin-project-setting space-y-2">
                  <label className="space-y-1 text-sm font-medium text-foreground">
                    <FieldLabel label="Project overview description" description="The main long-form overview shown on the project detail page. Leave blank to hide this description." />
                </label>
                <Textarea
                  placeholder="Full project details..."
                  value={form.detailedDescription}
                  onChange={(e) =>
                    setForm({ ...form, detailedDescription: e.target.value })
                  }
                  rows={5}
                />
              </div>

              {form.existingImages.length > 0 && (
                <div className="admin-project-media space-y-2">
                  <label className="text-sm font-medium text-foreground">
                    Current Images
                  </label>
                  <div className="flex flex-wrap gap-3">
                    {form.existingImages.map((url, i) => (
                      <div key={url} className="relative">
                        <img
                          src={url}
                          alt={`Project image ${i + 1}`}
                          className={`w-24 h-24 rounded-md object-contain bg-black/5 dark:bg-white/5 border-2 ${i === 0 ? "border-primary" : "border-transparent"}`}
                        />
                        {i === 0 && (
                          <span className="absolute bottom-1 left-1 text-[10px] px-1.5 py-0.5 rounded bg-primary text-primary-foreground">
                            Main
                          </span>
                        )}
                        <button
                          type="button"
                          aria-label="Remove image"
                          onClick={() => removeExistingImage(url)}
                          className="absolute -top-2 -right-2 bg-destructive text-destructive-foreground rounded-full p-1"
                        >
                          <X size={12} />
                        </button>
                        <div className="flex justify-between mt-1">
                          <button
                            type="button"
                            aria-label="Move left"
                            onClick={() => moveImage(i, -1)}
                            className="text-muted-foreground hover:text-primary disabled:opacity-30"
                            disabled={i === 0}
                          >
                            <ChevronLeft size={16} />
                          </button>
                          <button
                            type="button"
                            aria-label="Set as main image"
                            onClick={() => makeMain(i)}
                            className="text-muted-foreground hover:text-primary disabled:opacity-30"
                            disabled={i === 0}
                          >
                            <Star size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label="Move right"
                            onClick={() => moveImage(i, 1)}
                            className="text-muted-foreground hover:text-primary disabled:opacity-30"
                            disabled={i === form.existingImages.length - 1}
                          >
                            <ChevronRight size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="admin-project-media space-y-2">
                <label className="space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label={editingId ? "Add main picture (optional)" : "Main project picture"} description="The primary thumbnail and hero image for this project. Existing images can be reordered above." />
                </label>
                <div className="admin-project-upload">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setMainImage(e.target.files?.[0] || null)}
                    className="hidden"
                    id="main-image"
                  />
                  <label
                    htmlFor="main-image"
                    className="flex items-center gap-3 cursor-pointer text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Upload size={20} />
                    <span>
                      {mainImage ? mainImage.name : "Choose main image..."}
                    </span>
                  </label>
                  <p className="mt-2 text-xs text-muted-foreground">PNG, JPG, WEBP, GIF, or AVIF. Maximum file size: 20 MB. Full image resolution is preserved.</p>
                </div>
              </div>

              <div className="admin-project-media space-y-2">
                <label className="space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label="Additional project pictures" description="Upload extra screenshots or photos for the project's image gallery." />
                </label>
                <div className="admin-project-upload">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      const files = Array.from(e.target.files || []);
                      setOtherImages((prev) => [...prev, ...files]);
                    }}
                    className="hidden"
                    id="other-images"
                  />
                  <label
                    htmlFor="other-images"
                    className="flex items-center gap-3 cursor-pointer text-muted-foreground hover:text-foreground transition-colors"
                  >
                    <Upload size={20} />
                    <span>Add more images...</span>
                  </label>
                  <p className="mt-2 text-xs text-muted-foreground">You can add multiple full-resolution screenshots, up to 20 MB each.</p>
                  {otherImages.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-3">
                      {otherImages.map((file, i) => (
                        <span
                          key={i}
                          className="text-xs bg-secondary text-secondary-foreground px-2 py-1 rounded-full flex items-center gap-1"
                        >
                          {file.name}
                          <button
                            type="button"
                            onClick={() =>
                              setOtherImages(
                                otherImages.filter((_, idx) => idx !== i),
                              )
                            }
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="admin-project-links space-y-2">
                <label className="space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label="Live project URL" description="Public link where visitors can try the deployed project. Leave empty to hide the live link." />
                </label>
                <Input
                  placeholder="https://myproject.vercel.app"
                  value={form.liveUrl}
                  onChange={(e) =>
                    setForm({ ...form, liveUrl: e.target.value })
                  }
                />
                <label className="block space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label="Live demo button text" description="Visitors see this on the project button instead of the URL." />
                  <Input placeholder="View live project" value={form.detailContent.labels.live_link || ""} onChange={(e) => setForm((current) => ({ ...current, detailContent: { ...current.detailContent, labels: { ...current.detailContent.labels, live_link: e.target.value } } }))} />
                </label>
              </div>

              <div className="admin-project-links space-y-2">
                <label className="space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label="Source code repository URL" description="Public GitHub repository link for this project. Leave empty to hide the source code link." />
                </label>
                <Input
                  placeholder="https://github.com/..."
                  value={form.githubUrl}
                  onChange={(e) =>
                    setForm({ ...form, githubUrl: e.target.value })
                  }
                />
                <label className="block space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label="Source code button text" description="Visitors see this on the project button instead of the URL." />
                  <Input placeholder="View source code" value={form.detailContent.labels.source_link || ""} onChange={(e) => setForm((current) => ({ ...current, detailContent: { ...current.detailContent, labels: { ...current.detailContent.labels, source_link: e.target.value } } }))} />
                </label>
              </div>

              <div className="admin-project-links space-y-2">
                <label className="space-y-1 text-sm font-medium text-foreground">
                  <FieldLabel label="Project video URL (optional)" description="A public video URL for the hero showcase. Supported sources include YouTube, Cloudinary, and direct MP4/WebM links." />
                </label>
                <Input
                  type="url"
                  placeholder="YouTube, Cloudinary, or direct MP4/WebM link"
                  value={form.videoUrl}
                  onChange={(e) =>
                    setForm({ ...form, videoUrl: e.target.value })
                  }
                />
                <p className="text-xs text-muted-foreground">
                  Use a public Cloudinary video delivery URL
                  (res.cloudinary.com/.../video/upload/...) or Cloudinary
                  Player share URL. Direct video links need public access and
                  a browser supported format such as MP4 or WebM. Player links
                  play with controls; direct files also support scroll scrubbing.
                </p>
                {videoColumnStatus === "missing" && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-destructive"
                  >
                    This Supabase database is missing the video_url column.
                    Project updates cannot be saved until the video URL
                    migration is applied.
                  </p>
                )}
              </div>

              <div className="admin-project-stack space-y-2">
                <label className="text-sm font-medium text-foreground">
                  <FieldLabel label="Technology stack" description="Add the technologies used to build this project. These appear as tags on the project detail page; choose a suggestion or type a custom value." />
                </label>
                <div className="flex gap-2">
                  <Input
                    aria-label="Add a technology to this project"
                    placeholder="e.g. React"
                    value={techInput}
                    onChange={(e) => setTechInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addTech();
                      }
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => addTech()}
                    aria-label="Add technology"
                    title="Add technology"
                  >
                    <Plus size={18} />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">{techSuggestions.length ? "Suggestions · type to search the full catalog" : "No matching suggestion · press Enter to add your custom value"}</p>
                <div className="admin-preset-list admin-preset-list--catalog" aria-label="Technology stack suggestions">
                  {techSuggestions.map((tech) => <button key={tech} type="button" className="admin-preset" aria-label={`Add ${tech} to technology stack`} onClick={() => addTech(tech)}>{tech}</button>)}
                </div>
                {form.techStack.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {form.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="px-3 py-1 text-sm rounded-full bg-secondary text-primary flex items-center gap-1"
                      >
                        {tech}
                        <button type="button" onClick={() => removeTech(tech)} aria-label={`Remove ${tech}`}>
                          <X size={14} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <Button
                type="submit"
                variant="default"
                className="w-full"
                disabled={submitting}
              >
                {submitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {editingId ? "Saving..." : "Adding Project..."}
                  </>
                ) : editingId ? (
                  "Save Changes"
                ) : (
                  "Add Project"
                )}
              </Button>
            </form>
          </motion.div>
          <aside
            className="admin-project-preview"
            id="project-preview-panel"
            hidden={projectEditorView !== "preview"}
            aria-label="Live project detail preview"
          >
            <header className="admin-project-preview__header">
              <div><p className="eyebrow">Live preview</p><h2>{form.title || "Untitled project"}</h2><p>Updates as you edit · links are disabled here</p></div>
              <span className="admin-project-preview__status" aria-label="Preview updates automatically"><span />Live</span>
            </header>
            <div className="admin-project-preview__frame">
              <ProjectDetail previewProject={previewProject} previewMode />
            </div>
          </aside>
          </div>
        </main>
      </div>
    </div>
  );
};

export default Admin;
