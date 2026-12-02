import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectDetail from './ProjectDetail';
import {
  initializeAnalytics,
  setAnalyticsConsent,
} from '@/lib/analytics/analytics';

const { single, on } = vi.hoisted(() => ({ single: vi.fn(), on: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => {
  const channel = { on, subscribe: vi.fn(() => channel) };
  const query = { select: vi.fn(() => query), eq: vi.fn(() => query), single };
  return { supabase: {
    from: vi.fn(() => query),
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(),
  } };
});
vi.mock('@/components/Navbar', () => ({ default: ({ projectMediaVisible }: { projectMediaVisible?: boolean }) => <nav className={`site-nav${projectMediaVisible ? ' is-media-hidden' : ''}`}>Navigation</nav> }));
vi.mock('@/components/Footer', () => ({ default: () => <footer>Footer</footer> }));
vi.mock('@/components/SEO', () => ({ default: () => null }));
vi.mock('@/components/ProjectVideoScrub', () => ({ default: () => <div>Project video</div> }));
vi.mock('framer-motion', () => ({ motion: new Proxy({}, { get: (_target, tag) => tag }) }));

const renderDetail = () => render(
  <MemoryRouter initialEntries={['/projects/demo']}>
    <Routes><Route path="/projects/:slug" element={<ProjectDetail />} /></Routes>
  </MemoryRouter>,
);

describe('ProjectDetail', () => {
  beforeEach(() => {
    single.mockReset();
    on.mockImplementation(function (this: unknown) { return this; });
    window.localStorage.clear();
    window.dataLayer = undefined;
    window.gtag = undefined;
    window.clarity = undefined;
    document
      .querySelectorAll(
        'script[data-portfolio-gtm="true"], script[data-portfolio-clarity="true"]',
      )
      .forEach((script) => script.remove());
    initializeAnalytics();
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: query === '(min-width: 1024px)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }) as unknown as MediaQueryList);
  });

  it('renders the project after a successful fetch', async () => {
    single.mockResolvedValue({ data: { id: '1', slug: 'demo', title: 'Demo project', description: 'A demo', tech_stack: [], images: [] }, error: null });
    renderDetail();
    expect(await screen.findByRole('heading', { name: 'Demo project' })).toBeInTheDocument();
  });

  it('records a project view after consent and only once', async () => {
    single.mockResolvedValue({
      data: {
        id: '1',
        slug: 'demo',
        title: 'Demo project',
        description: 'A demo',
        tech_stack: [],
        images: [],
      },
      error: null,
    });
    renderDetail();
    await screen.findByRole('heading', { name: 'Demo project' });
    expect(
      (window.dataLayer || []).filter(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          (item as { event_name?: string }).event_name ===
            'project_detail_view',
      ),
    ).toHaveLength(0);

    act(() => setAnalyticsConsent('granted'));
    await waitFor(() => {
      expect(
        (window.dataLayer || []).filter(
          (item) =>
            typeof item === 'object' &&
            item !== null &&
            (item as { event_name?: string }).event_name ===
              'project_detail_view',
        ),
      ).toHaveLength(1);
    });

    act(() => setAnalyticsConsent('granted'));
    expect(
      (window.dataLayer || []).filter(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          (item as { event_name?: string }).event_name ===
            'project_detail_view',
      ),
    ).toHaveLength(1);
  });

  it('reveals the video and pictures from the hero layer', async () => {
    single.mockResolvedValue({ data: { id: '1', slug: 'demo', title: 'Demo project', description: 'A demo', tech_stack: [], video_url: 'https://cdn.example.com/demo.mp4', images: ['/demo-1.png', '/demo-2.png'], detail_content: { labels: { unmute_video: 'Unmute video', mute_video: 'Mute video', media_controls: 'Project media', previous_media: 'Previous project image or video', next_media: 'Next project image or video', back_home: 'Back to home' } } }, error: null });
    setAnalyticsConsent('granted');
    const { container } = renderDetail();

    await screen.findByRole('heading', { name: 'Demo project' });
    expect(container.querySelector('.project-showcase__curtain')).toBeNull();
    const shade = container.querySelector('.project-showcase__shade');
    expect(shade).toHaveClass('is-muted');

    fireEvent.click(screen.getByRole('button', { name: 'Unmute video' }));
    expect(shade).not.toHaveClass('is-muted');
    expect(container.querySelector('.project-showcase__intro')).toHaveClass('is-media-view');
    expect(screen.getByText('Project video')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mute video' }));
    expect(shade).toHaveClass('is-muted');
    expect(container.querySelector('.project-showcase__intro')).not.toHaveClass('is-media-view');
    fireEvent.click(screen.getByRole('button', { name: 'Unmute video' }));
    expect(shade).not.toHaveClass('is-muted');

    fireEvent.click(screen.getByRole('button', { name: 'Next project image or video' }));
    expect(container.querySelector('.project-showcase__curtain')).toHaveClass('is-hidden');
    expect(container.querySelector('.project-showcase__intro')).toHaveClass('is-media-view');
    expect(screen.queryByRole('button', { name: /eye/i })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Open full-size Demo project image 1' }));
    expect(await screen.findByText('Demo project image 1 of 2')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(await screen.findByText('Demo project image 2 of 2')).toBeInTheDocument();
    expect(window.dataLayer).toContainEqual(
      expect.objectContaining({
        event: 'portfolio_analytics_event',
        event_name: 'project_media_interaction',
        project_slug: 'demo',
        media_action: 'gallery_next',
      }),
    );
  });

  it('lets desktop visitors close a revealed photo and restore the hero cover', async () => {
    single.mockResolvedValue({ data: { id: '1', slug: 'demo', title: 'Demo project', description: 'A demo', tech_stack: [], images: ['/demo-1.png'], detail_content: { labels: { close_media: 'Close image view' } } }, error: null });
    const { container } = renderDetail();
    await screen.findByRole('heading', { name: 'Demo project' });
    fireEvent.click(screen.getByRole('button', { name: 'Reveal Demo project image 1' }));
    expect(container.querySelector('.project-showcase__shade')).not.toHaveClass('is-photo-view');
    expect(container.querySelector('.site-nav')).toHaveClass('is-media-hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Close image view' }));
    expect(container.querySelector('.project-showcase__curtain')).not.toHaveClass('is-hidden');
    expect(container.querySelector('.project-showcase__intro')).not.toHaveClass('is-media-view');
    expect(container.querySelector('.site-nav')).not.toHaveClass('is-media-hidden');
  });

  it('hides project media on mobile and keeps the project intro readable', async () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }) as unknown as MediaQueryList);
    single.mockResolvedValue({ data: { id: '1', slug: 'demo', title: 'Demo project', description: 'A demo', tech_stack: [], video_url: 'https://cdn.example.com/demo.mp4', images: ['/demo-1.png', '/demo-2.png'], detail_content: { labels: { unmute_video: 'Unmute video', mute_video: 'Mute video', media_controls: 'Project media', previous_media: 'Previous project image or video', next_media: 'Next project image or video', back_home: 'Back to home' } } }, error: null });

    const { container } = renderDetail();
    await screen.findByRole('heading', { name: 'Demo project' });

    expect(screen.queryByText('Project video')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unmute video' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Project media' })).not.toBeInTheDocument();
    expect(container.querySelector('.project-showcase')).toHaveClass('project-showcase--text-only');
    expect(screen.getAllByRole('link', { name: 'Back to home' })).toHaveLength(2);
  });

  it('uses stable accessible media labels and renders technology without optional labels', async () => {
    single.mockResolvedValue({
      data: {
        id: '1',
        slug: 'demo',
        title: 'Demo project',
        description: 'A demo',
        tech_stack: ['React', 'TypeScript'],
        video_url: 'https://cdn.example.com/demo.mp4',
        images: ['/demo-1.png'],
        detail_content: {},
      },
      error: null,
    });
    renderDetail();

    await screen.findByRole('heading', { name: 'Demo project' });
    expect(screen.getByRole('button', { name: 'Unmute video' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Project media' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous project media' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next project media' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Technology' })).toBeInTheDocument();
  });

  it('distinguishes a failed request from an unknown project and lets the visitor retry', async () => {
    single.mockResolvedValueOnce({ data: null, error: { code: '500', message: 'database unavailable' } });
    single.mockResolvedValueOnce({ data: { id: '1', slug: 'demo', title: 'Demo recovered', description: 'A demo', tech_stack: [], images: [] }, error: null });
    renderDetail();

    expect(await screen.findByText(/could not load this project/i)).toBeInTheDocument();
    expect(screen.queryByText('Project not found')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByRole('heading', { name: 'Demo recovered' })).toBeInTheDocument();
    await waitFor(() => expect(single).toHaveBeenCalledTimes(2));
  });

  it('clamps the preview timeline selection when phases are removed', async () => {
    const phase = {
      title: 'Planning',
      summary: 'Plan the work',
      detail: '',
      focus: [],
      outcome: '',
    };
    const initialProject = {
      id: 'preview',
      slug: 'preview',
      title: 'Preview',
      description: 'Preview description',
      detailed_description: null,
      tech_stack: [],
      github_url: null,
      live_url: null,
      video_url: null,
      images: [],
      detail_content: {
        timeline: [
          phase,
          { ...phase, title: 'Build', summary: 'Build the result' },
        ],
      },
    };
    const shortenedProject = {
      ...initialProject,
      detail_content: { timeline: [phase] },
    };
    const view = render(
      <MemoryRouter>
        <ProjectDetail previewProject={initialProject} previewMode />
      </MemoryRouter>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Build/i }));
    expect(screen.getByRole('button', { name: /Build/i })).toHaveAttribute('aria-current', 'step');

    view.rerender(
      <MemoryRouter>
        <ProjectDetail previewProject={shortenedProject} previewMode />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('button', { name: /Planning/i })).toHaveAttribute('aria-current', 'step');
  });
});
