import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Contact from './Contact';
import {
  initializeAnalytics,
  setAnalyticsConsent,
} from '@/lib/analytics/analytics';

const { send } = vi.hoisted(() => ({ send: vi.fn() }));
vi.mock('@emailjs/browser', () => ({ default: { send } }));
vi.mock('@/hooks/useSiteSettings', () => ({ useSiteSettings: () => ({ settings: { name: 'Daniyal Asif', about: { email: 'hello@example.com' } } }) }));
vi.mock('@/components/Navbar', () => ({ default: () => <nav>Navigation</nav> }));
vi.mock('@/components/Footer', () => ({ default: () => <footer>Footer</footer> }));
vi.mock('@/components/SEO', () => ({ default: () => null }));
vi.mock('@/components/SectionHeader', () => ({ default: () => <h1>Contact</h1> }));
vi.mock('framer-motion', () => ({
  motion: new Proxy({}, { get: (_target, tag) => tag }),
  AnimatePresence: ({ children }: { children: ReactNode }) => children,
  useReducedMotion: () => false,
}));

const beginHiring = () => fireEvent.click(screen.getByRole('button', { name: 'Discuss a role' }));
const advanceToDetails = () => fireEvent.click(screen.getByRole('button', { name: 'Continue to details' }));

describe('Contact page', () => {
  beforeEach(() => {
    send.mockReset();
    window.localStorage.clear();
    window.dataLayer = undefined;
    window.gtag = undefined;
    document
      .querySelectorAll('script[data-portfolio-gtm="true"]')
      .forEach((script) => script.remove());
    initializeAnalytics();
  });

  it('submits a hiring message after collecting contact and role details', async () => {
    let resolveSend!: (response: { status: number }) => void;
    send.mockImplementation(() => new Promise((resolve) => {
      resolveSend = resolve;
    }));
    setAnalyticsConsent('granted');
    const { container } = render(<Contact />);
    beginHiring();
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: 'Ada' } });
    advanceToDetails();
    fireEvent.change(screen.getByLabelText(/Role title/), { target: { value: 'MERN Stack Developer' } });
    fireEvent.change(screen.getByLabelText(/Company/), { target: { value: 'Example Studio' } });
    fireEvent.change(screen.getByLabelText(/A few details about the role/), { target: { value: 'The product team is hiring.' } });

    await act(async () => {
      fireEvent.submit(container.querySelector('form')!);
      await Promise.resolve();
    });

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(
      (window.dataLayer || []).filter(
        (item) => typeof item === 'object' && item !== null && (item as { event_name?: string }).event_name === 'contact_form_success',
      ),
    ).toHaveLength(0);

    await act(async () => resolveSend({ status: 200 }));
    expect(await screen.findByRole('heading', { name: 'Thanks, Ada.' })).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith('service_4pjt1o8', 'template_j070jzr', expect.objectContaining({
      from_name: 'Ada',
      from_email: 'ada@example.com',
      to_name: 'Daniyal Asif',
      message: expect.stringContaining('The product team is hiring.'),
    }), 'd7-qXzSLUnT7xVTbY');
    expect(send.mock.calls[0][2].message).toContain('Role: MERN Stack Developer');
    expect(send.mock.calls[0][2].message).toContain('Company: Example Studio');

    const analyticsEvents = (window.dataLayer || []).filter(
      (item) => typeof item === 'object' && item !== null && (item as { event?: string }).event === 'portfolio_analytics_event',
    );
    expect(analyticsEvents).toContainEqual(expect.objectContaining({ event_name: 'contact_form_success', traffic_type: 'external' }));
    expect(JSON.stringify(analyticsEvents)).not.toContain('ada@example.com');
    expect(JSON.stringify(analyticsEvents)).not.toContain('The product team is hiring.');
  });

  it('keeps collaboration identity and project fields when moving back a step', () => {
    render(<Contact />);
    fireEvent.click(screen.getByRole('button', { name: 'Discuss a project' }));
    const email = screen.getByLabelText(/Email address/);
    const name = screen.getByLabelText(/Your name/);
    expect(email).toBeRequired();
    expect(name).toBeRequired();
    fireEvent.change(email, { target: { value: 'ada@example.com' } });
    fireEvent.change(name, { target: { value: 'Ada' } });
    advanceToDetails();

    const github = screen.getByLabelText(/GitHub repo or project link/);
    const linkedin = screen.getByLabelText(/LinkedIn profile/);
    expect(github).toBeRequired();
    expect(linkedin).toBeRequired();
    fireEvent.change(github, { target: { value: 'https://github.com/ada/sample' } });
    fireEvent.change(linkedin, { target: { value: 'https://linkedin.com/in/ada' } });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText(/Your name/)).toHaveValue('Ada');
    advanceToDetails();
    expect(screen.getByLabelText(/GitHub repo or project link/)).toHaveValue('https://github.com/ada/sample');
    expect(screen.getByLabelText(/LinkedIn profile/)).toHaveValue('https://linkedin.com/in/ada');
  });

  it('keeps the honeypot and length limits on the two-step form', () => {
    const { container } = render(<Contact />);
    beginHiring();
    expect(container.querySelector('input[name="website_url"]')).toHaveAttribute('tabindex', '-1');
    expect(screen.getByLabelText(/Your name/)).toHaveAttribute('maxLength', '120');
    expect(screen.getByLabelText(/Email address/)).toHaveAttribute('maxLength', '254');
    fireEvent.change(screen.getByLabelText(/Email address/), { target: { value: 'ada@example.com' } });
    advanceToDetails();
    expect(screen.getByLabelText(/Role title/)).toHaveAttribute('maxLength', '120');
    expect(screen.getByLabelText(/Company/)).toHaveAttribute('maxLength', '160');
    expect(screen.getByLabelText(/A few details about the role/)).toHaveAttribute('maxLength', '5000');
  });
});
