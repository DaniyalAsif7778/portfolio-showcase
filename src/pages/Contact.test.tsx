import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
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
vi.mock('framer-motion', () => ({ motion: new Proxy({}, { get: (_target, tag) => tag }), useReducedMotion: () => false }));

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

  it('submits contact details and reports success', async () => {
    let resolveSend!: (response: { status: number }) => void;
    send.mockImplementation(() => new Promise((resolve) => {
      resolveSend = resolve;
    }));
    setAnalyticsConsent('granted');
    render(<Contact />);
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } });
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Hello' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /send message/i }));
      await Promise.resolve();
    });

    await waitFor(() => expect(send).toHaveBeenCalledTimes(1));
    expect(
      (window.dataLayer || []).filter(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          (item as { event_name?: string }).event_name === 'contact_form_success',
      ),
    ).toHaveLength(0);

    await act(async () => {
      resolveSend({ status: 200 });
    });
    expect(await screen.findByText('Message sent successfully!')).toBeInTheDocument();
    expect(send).toHaveBeenCalledWith('service_4pjt1o8', 'template_j070jzr', expect.objectContaining({ from_name: 'Ada', from_email: 'ada@example.com', message: 'Hello', to_name: 'Daniyal Asif' }), 'd7-qXzSLUnT7xVTbY');
    const analyticsEvents = (window.dataLayer || []).filter(
      (item) =>
        typeof item === 'object' &&
        item !== null &&
        (item as { event?: string }).event === 'portfolio_analytics_event',
    );
    expect(analyticsEvents).toContainEqual(
      expect.objectContaining({
        event_name: 'contact_form_success',
        traffic_type: 'external',
      }),
    );
    expect(JSON.stringify(analyticsEvents)).not.toContain('ada@example.com');
    expect(JSON.stringify(analyticsEvents)).not.toContain('Hello');
  });

  it('reports oversized attachments inline and clears the error for a valid file', () => {
    const { container } = render(<Contact />);
    const input = container.querySelector<HTMLInputElement>('#attachment');
    expect(input).not.toBeNull();
    const oversized = new File(['x'], 'large.pdf', { type: 'application/pdf' });
    Object.defineProperty(oversized, 'size', { value: 5 * 1024 * 1024 + 1 });
    fireEvent.change(input, { target: { files: [oversized] } });
    expect(screen.getByRole('alert')).toHaveTextContent(/less than 5mb/i);

    fireEvent.change(input, { target: { files: [new File(['ok'], 'resume.pdf', { type: 'application/pdf' })] } });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('resume.pdf')).toBeInTheDocument();
  });

  it('keeps the hidden honeypot and input length limits in place', () => {
    const { container } = render(<Contact />);
    expect(container.querySelector('input[name="website_url"]')).toHaveAttribute('tabindex', '-1');
    expect(screen.getByLabelText('Name')).toHaveAttribute('maxLength', '120');
    expect(screen.getByLabelText('Email')).toHaveAttribute('maxLength', '254');
    expect(screen.getByLabelText('Message')).toHaveAttribute('maxLength', '5000');
  });

});
