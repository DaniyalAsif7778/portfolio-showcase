import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Index from './Index';

const { horizontalTo } = vi.hoisted(() => ({
  horizontalTo: vi.fn(),
}));

vi.mock('@/lib/loadSupabaseClient', () => {
  const data = [
    { title: 'Project One', description: 'First project', tech_stack: ['React'], slug: 'one', images: [], video_url: null },
    { title: 'Project Two', description: 'Second project', tech_stack: ['Node'], slug: 'two', images: [], video_url: null },
    { title: 'Project Three', description: 'Third project', tech_stack: ['MongoDB'], slug: 'three', images: [], video_url: null },
  ];
  const query = {
    select: () => query,
    order: () => query,
    then: (resolve: (value: unknown) => unknown, reject: (reason: unknown) => unknown) => Promise.resolve({ data, error: null }).then(resolve, reject),
  };
  const channel = { on: () => channel, subscribe: () => channel };
  return { loadSupabaseClient: async () => ({ supabase: { from: () => query, channel: () => channel, removeChannel: vi.fn() } }) };
});
vi.mock('@/hooks/useSiteSettings', () => ({
  defaultAbout: { location: 'Islamabad, Pakistan', paragraphs: ['About Daniyal'], education: [], goals: [], languages: [] },
  useSiteSettings: () => ({ settings: { name: 'Daniyal Asif', badge: 'MERN Stack Developer', intro: 'Building useful web apps.', tagline: 'Full stack developer', github_url: 'https://github.com/DaniyalAsif7778', linkedin_url: '', profile_image: null, about: { heading: 'About', whoTitle: 'Who I am', location: 'Islamabad, Pakistan', email: 'hello@example.com', paragraphs: ['About Daniyal'], education: [], educationTitle: 'Education', goals: [], goalsTitle: 'Exploring', languages: [] } } }),
}));
vi.mock('@/hooks/useSkills', () => ({ useSkills: () => ({ skills: [{ id: '1', name: 'React', category: 'Frontend', featured: true }], loading: false }) }));
vi.mock('@/components/Navbar', () => ({ default: () => <nav>Navigation</nav> }));
vi.mock('@/components/Footer', () => ({ default: () => <footer>Footer</footer> }));
vi.mock('@/components/SEO', () => ({ default: () => null }));
vi.mock('@/components/ProjectVideoPreview', () => ({ default: () => null }));
vi.mock('gsap/CustomEase', () => ({ CustomEase: { create: vi.fn() } }));
vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { refresh: vi.fn() } }));
vi.mock('gsap', () => ({
  gsap: {
    registerPlugin: vi.fn(),
    context: (callback: () => void) => { callback(); return { revert: vi.fn() }; },
    utils: { toArray: () => [] },
    set: vi.fn(),
    fromTo: vi.fn(),
    matchMedia: () => ({ add: (_query: string, callback: () => void) => callback(), revert: vi.fn() }),
    to: horizontalTo,
  },
}));

describe('home page', () => {
  const defaultMatchMedia = window.matchMedia;

  beforeEach(() => {
    horizontalTo.mockReset();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    window.matchMedia = ((query: string) => ({
      matches: query.includes('(min-width: 768px)'),
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return this.classList?.contains('projects-viewport') ? 1000 : 0; } });
    Object.defineProperty(HTMLElement.prototype, 'scrollWidth', { configurable: true, get() { return this.classList?.contains('projects-track') ? 3000 : 0; } });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.matchMedia = defaultMatchMedia;
    Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth');
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollWidth');
  });

  it('renders the introduction, portrait, and each project in the horizontally pinned showcase', async () => {
    render(<MemoryRouter><Index /></MemoryRouter>);

    expect(screen.getByRole('img', { name: 'Portrait of Daniyal Asif' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /mern stack developer/i })).toBeInTheDocument();
    expect((await screen.findAllByText('Project One')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Project Two').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Project Three').length).toBeGreaterThan(0);
    await waitFor(() => expect(horizontalTo).toHaveBeenCalled());
    const config = horizontalTo.mock.calls.find(([, vars]) => vars.xPercent !== undefined)?.[1];
    expect(config).toBeDefined();
    expect(config.xPercent).toBe(-200);
    expect(config.scrollTrigger).toMatchObject({ scrub: 0.65, invalidateOnRefresh: true, pinSpacing: true });
    expect(config.scrollTrigger.end()).toBe('+=1767');
  });
});
