import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Admin from './Admin';

const { getAdminLoginStatus, hasAdminSession, adminCall, adminLogin, toast, setTheme } = vi.hoisted(() => ({ getAdminLoginStatus: vi.fn(), hasAdminSession: vi.fn(), adminCall: vi.fn(), adminLogin: vi.fn(), toast: vi.fn(), setTheme: vi.fn() }));
vi.mock('@/lib/adminApi', () => ({ getAdminLoginStatus, hasAdminSession, adminCall, adminLogin, adminUpload: vi.fn(), clearAdminToken: vi.fn(), getProjectImagePath: vi.fn(() => null) }));
vi.mock('next-themes', () => ({ useTheme: () => ({ theme: 'light', setTheme }) }));
vi.mock('@/hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('@/components/admin/AdminHome', () => ({ default: () => null }));
vi.mock('@/components/admin/AdminAbout', () => ({ default: () => null }));
vi.mock('@/components/admin/AdminSkills', () => ({ default: () => null }));
vi.mock('@/integrations/supabase/client', () => {
  const query = { select: () => query, order: () => query, limit: () => query, then: (resolve: (value: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(resolve) };
  return { supabase: { from: () => query } };
});
vi.mock('framer-motion', () => ({ motion: new Proxy({}, { get: (_target, tag) => tag }) }));

describe('Admin page', () => {
  beforeEach(() => {
    getAdminLoginStatus.mockReset().mockResolvedValue(true);
    hasAdminSession.mockReset().mockResolvedValue(false);
    adminCall.mockReset().mockResolvedValue({});
    adminLogin.mockReset();
  });

  it('shows the sign-in form when there is no saved admin session', async () => {
    render(<Admin />);

    expect(await screen.findByText('Sign in to manage the content shown on your public portfolio.')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Username')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Password')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Login' })).toBeEnabled();
  });

  it('explains when Supabase admin credentials are not configured', async () => {
    getAdminLoginStatus.mockResolvedValue(false);
    render(<Admin />);

    expect(await screen.findByRole('alert')).toHaveTextContent(/credentials are missing or malformed/i);
  });

  it('lets the admin switch to dark mode from the sign-in screen', async () => {
    render(<Admin />);
    const themeButton = await screen.findByRole('button', { name: 'Switch to dark theme' });

    fireEvent.click(themeButton);

    expect(setTheme).toHaveBeenCalledWith('dark');
  });

  it('opens the project editor after authentication', async () => {
    adminLogin.mockImplementation(async () => { hasAdminSession.mockResolvedValue(true); });
    render(<Admin />);
    await screen.findByText('Sign in to manage the content shown on your public portfolio.');
    fireEvent.change(screen.getByPlaceholderText('Username'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    expect(await screen.findByRole('button', { name: /add your first project/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /add your first project/i }));
    expect(await screen.findByRole('heading', { name: 'Add a project' })).toBeInTheDocument();
    expect(screen.getByPlaceholderText('YouTube, Cloudinary, or direct MP4/WebM link')).toBeInTheDocument();
  });

  it('switches between the project editor and preview without losing edits', async () => {
    adminLogin.mockImplementation(async () => { hasAdminSession.mockResolvedValue(true); });
    render(<Admin />);
    await screen.findByText('Sign in to manage the content shown on your public portfolio.');
    fireEvent.change(screen.getByPlaceholderText('Username'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    fireEvent.click(await screen.findByRole('button', { name: /add your first project/i }));
    const titleInput = screen.getByPlaceholderText('My Awesome Project');
    fireEvent.change(titleInput, { target: { value: 'Editor preview test' } });

    expect(screen.getByRole('button', { name: 'Edit content' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Live preview' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: 'Live preview' }));

    expect(screen.getByRole('button', { name: 'Live preview' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(document.getElementById('project-preview-panel')!).getByRole('heading', { name: 'Editor preview test', level: 2 })).toBeInTheDocument();
    expect(document.getElementById('project-editor-panel')).toHaveAttribute('hidden');

    fireEvent.click(screen.getByRole('button', { name: 'Edit content' }));
    expect(screen.getByPlaceholderText('My Awesome Project')).toHaveValue('Editor preview test');
    expect(document.getElementById('project-preview-panel')).toHaveAttribute('hidden');
  });

  it('sends custom timeline headings with project content for database persistence', async () => {
    adminLogin.mockImplementation(async () => { hasAdminSession.mockResolvedValue(true); });
    render(<Admin />);
    await screen.findByText('Sign in to manage the content shown on your public portfolio.');
    fireEvent.change(screen.getByPlaceholderText('Username'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    fireEvent.click(await screen.findByRole('button', { name: /add your first project/i }));
    fireEvent.change(screen.getByPlaceholderText('My Awesome Project'), { target: { value: 'Timeline demo' } });
    fireEvent.change(screen.getByPlaceholderText('Brief project overview...'), { target: { value: 'A project used to confirm persistence.' } });
    fireEvent.click(screen.getByText('Project timeline', { selector: 'summary' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add timeline phase' }));
    fireEvent.change(screen.getByLabelText('Phase 1 title'), { target: { value: 'Planning' } });
    fireEvent.change(screen.getByLabelText('Phase 1 explanation heading'), { target: { value: 'Technical decisions' } });
    fireEvent.change(screen.getByLabelText('Phase 1 focus heading'), { target: { value: 'Key priorities' } });
    fireEvent.change(screen.getByLabelText('Phase 1 outcome heading'), { target: { value: 'Result' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add Project' }));

    await waitFor(() => expect(adminCall).toHaveBeenCalledWith(expect.objectContaining({
      action: 'project_create',
      project: expect.objectContaining({
        detail_content: expect.objectContaining({
          timeline: [expect.objectContaining({
            title: 'Planning',
            detail_heading: 'Technical decisions',
            focus_heading: 'Key priorities',
            outcome_heading: 'Result',
          })],
        }),
      }),
    })));
  });

  it('normalizes project slugs while editing', async () => {
    adminLogin.mockImplementation(async () => { hasAdminSession.mockResolvedValue(true); });
    render(<Admin />);
    await screen.findByText('Sign in to manage the content shown on your public portfolio.');
    fireEvent.change(screen.getByPlaceholderText('Username'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    fireEvent.click(await screen.findByRole('button', { name: /add your first project/i }));
    const slugInput = screen.getByPlaceholderText('my-awesome-project');
    fireEvent.change(slugInput, { target: { value: 'My / New  Project!' } });

    expect(slugInput).toHaveValue('my-new-project');
  });

  it('provides collapsible section menu navigation after authentication', async () => {
    adminLogin.mockImplementation(async () => { hasAdminSession.mockResolvedValue(true); });
    render(<Admin />);
    await screen.findByText('Sign in to manage the content shown on your public portfolio.');
    fireEvent.change(screen.getByPlaceholderText('Username'), { target: { value: 'admin' } });
    fireEvent.change(screen.getByPlaceholderText('Password'), { target: { value: 'correct-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Login' }));

    const menuButton = await screen.findByRole('button', { name: 'Open admin menu' });
    fireEvent.click(menuButton);
    expect(menuButton).toHaveAttribute('aria-expanded', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Skills' }));
    expect(await screen.findByRole('heading', { name: 'Skills' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Open admin menu' })).toHaveAttribute('aria-expanded', 'false');
  });
});
