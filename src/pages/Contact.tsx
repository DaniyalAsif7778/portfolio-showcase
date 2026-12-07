import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  AlertCircle,
  BriefcaseBusiness,
  CheckCircle,
  Github,
  HeartHandshake,
  Loader2,
  Mail,
  Send,
  User,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SEO from '@/components/SEO';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { sendPortfolioEmail } from '@/lib/portfolioEmail';
import { trackEvent } from '@/lib/analytics/analytics';

type ContactIntent = 'hire' | 'collaborate';
type ContactStatus = 'idle' | 'loading' | 'success' | 'error';

interface ContactFormData {
  name: string;
  email: string;
  role: string;
  company: string;
  github: string;
  linkedin: string;
  message: string;
}

const CONTACT_COOLDOWN_KEY = 'portfolio-contact-last-sent';
const CONTACT_COOLDOWN_MS = 60_000;
const DEFAULT_MESSAGES: Record<ContactIntent, string> = {
  hire: "Hi Daniyal, I’m reaching out about a role on our team that may suit your full-stack experience. It involves React, Node.js, and MongoDB. I’d be happy to share the role details and next steps.",
  collaborate: "Hi Daniyal, I’d like to explore a collaboration on a product idea. I can share the project context, goals, and what I’m hoping we can build together.",
};
const EMPTY_FORM: ContactFormData = {
  name: '',
  email: '',
  role: '',
  company: '',
  github: '',
  linkedin: '',
  message: '',
};

const Contact = () => {
  const { settings } = useSiteSettings();
  const reduceMotion = useReducedMotion() ?? false;
  const [intent, setIntent] = useState<ContactIntent | null>(null);
  const [step, setStep] = useState<1 | 2>(1);
  const [stepDirection, setStepDirection] = useState<1 | -1>(1);
  const [formData, setFormData] = useState<ContactFormData>(EMPTY_FORM);
  const [rateLimited, setRateLimited] = useState(false);
  const [status, setStatus] = useState<ContactStatus>('idle');
  const websiteFieldRef = useRef<HTMLInputElement>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const formStartedRef = useRef(false);

  const moveToStep = (nextStep: 1 | 2) => {
    setStepDirection(nextStep > step ? 1 : -1);
    setStep(nextStep);
  };

  const updateField = (field: keyof ContactFormData, value: string) => {
    setFormData((current) => ({ ...current, [field]: value }));
    if (status === 'error') {
      setStatus('idle');
      setRateLimited(false);
    }
  };

  useEffect(() => {
    if (!intent || status === 'success') return;
    const frame = window.requestAnimationFrame(() => stepHeadingRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [intent, step, status]);

  const startContact = (nextIntent: ContactIntent) => {
    setIntent(nextIntent);
    setStep(1);
    setStepDirection(1);
    setStatus('idle');
    setRateLimited(false);
    setFormData((current) => ({
      ...EMPTY_FORM,
      email: current.email,
      name: current.name,
      message: DEFAULT_MESSAGES[nextIntent],
    }));
  };

  const changeIntent = () => {
    setIntent(null);
    setStep(1);
    setStepDirection(1);
    setStatus('idle');
    setRateLimited(false);
  };

  const startAnotherMessage = () => {
    setIntent(null);
    setStep(1);
    setStepDirection(1);
    setStatus('idle');
    setRateLimited(false);
    setFormData(EMPTY_FORM);
    formStartedRef.current = false;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (websiteFieldRef.current?.value || status === 'loading' || !intent) return;

    // Step one validates contact details before revealing the intent-specific questions.
    if (step === 1) {
      moveToStep(2);
      return;
    }

    try {
      const lastSentAt = Number(window.localStorage.getItem(CONTACT_COOLDOWN_KEY) || 0);
      if (lastSentAt && Date.now() - lastSentAt < CONTACT_COOLDOWN_MS) {
        trackEvent('contact_form_rate_limited', {});
        setRateLimited(true);
        setStatus('error');
        return;
      }
    } catch {
      // Storage can be unavailable in privacy modes; submission remains usable.
    }

    setRateLimited(false);
    setStatus('loading');
    trackEvent('contact_form_submit_attempt', { has_attachment: false });

    try {
      const senderName = formData.name.trim() || 'Hiring contact';
      const contactType = intent === 'hire' ? 'Hiring' : 'Collaboration';
      const details = intent === 'hire'
        ? [
            `Contact type: ${contactType}`,
            `Name: ${formData.name.trim() || 'Not provided'}`,
            `Reply email: ${formData.email.trim()}`,
            `Role: ${formData.role.trim()}`,
            `Company: ${formData.company.trim()}`,
          ]
        : [
            `Contact type: ${contactType}`,
            `Name: ${formData.name.trim()}`,
            `Reply email: ${formData.email.trim()}`,
            `GitHub / repository: ${formData.github.trim()}`,
            `LinkedIn profile: ${formData.linkedin.trim()}`,
          ];
      const subject = intent === 'hire'
        ? `Hiring opportunity — ${formData.role.trim()}`
        : `Collaboration idea — ${formData.name.trim()}`;
      const templateParams: Record<string, string> = {
        from_name: senderName,
        from_email: formData.email.trim(),
        reply_to: formData.email.trim(),
        subject,
        message: `${details.filter(Boolean).join(' | ')}\n\nMessage: ${formData.message.trim()}`,
        to_name: settings.name,
      };
      await sendPortfolioEmail(templateParams);
      trackEvent('contact_form_success', {});
      try {
        window.localStorage.setItem(CONTACT_COOLDOWN_KEY, String(Date.now()));
      } catch {
        // EmailJS request limits still apply if storage is blocked.
      }
      setStatus('success');
    } catch {
      trackEvent('contact_form_error', { error_category: 'email_delivery' });
      setStatus('error');
    }
  };

  const intentName = intent === 'hire' ? 'hiring' : 'collaboration';
  const stepTitle = intent === 'hire' ? 'Which role is this for?' : 'What are we building?';

  return (
    <div className="bg-background">
      <SEO
        title="Hire or Collaborate with Daniyal Asif | MERN Stack Developer"
        description="Hire Daniyal Asif for MERN Stack and Full Stack JavaScript roles, or share a product collaboration idea. Contact a React and Node.js developer in Islamabad, Pakistan."
        path="/contact"
      />
      <Navbar />

      <main id="main-content" className="route-main contact-route" tabIndex={-1}>
        <section className="container contact-page">
          {!intent ? (
            <div className="contact-choice-layout">
              <header className="contact-page__intro" data-feedback-hide>
                <h1>Looking for a <em>MERN developer?</em></h1>
                <p className="contact-page__summary">
                  I build responsive products with React and Node.js. I’m open to full-time roles and focused product collaborations.
                </p>
                <ul className="contact-role-list" aria-label="Roles of interest">
                  {['MERN Stack Developer', 'Full Stack JavaScript', 'React / Frontend', 'Node.js / Backend'].map((role) => (
                    <li key={role}>{role}</li>
                  ))}
                </ul>
              </header>

              <div className="contact-intent-grid" role="group" aria-label="Choose how you would like to get in touch">
                <motion.article
                  className="contact-intent-card"
                  initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.45 }}
                  whileHover={reduceMotion ? undefined : { y: -4, transition: { type: 'spring', stiffness: 320, damping: 24 } }}
                  whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                >
                  <BriefcaseBusiness aria-hidden="true" className="contact-intent-card__icon" size={22} />
                  <p className="eyebrow">Hiring</p>
                  <h2>Bring me a role</h2>
                  <p>Share the position, team, and the best way to reach you.</p>
                  <button type="button" className="contact-intent-card__button" onClick={() => startContact('hire')}>Discuss a role</button>
                </motion.article>

                <motion.article
                  className="contact-intent-card"
                  initial={reduceMotion ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.45, delay: reduceMotion ? 0 : 0.08 }}
                  whileHover={reduceMotion ? undefined : { y: -4, transition: { type: 'spring', stiffness: 320, damping: 24 } }}
                  whileTap={reduceMotion ? undefined : { scale: 0.99 }}
                >
                  <HeartHandshake aria-hidden="true" className="contact-intent-card__icon" size={22} />
                  <p className="eyebrow">Collaboration</p>
                  <h2>Bring an idea</h2>
                  <p>Share the repository, your profile, and the problem you want to solve.</p>
                  <button type="button" className="contact-intent-card__button contact-intent-card__button--secondary" onClick={() => startContact('collaborate')}>Discuss a project</button>
                </motion.article>
              </div>
            </div>
          ) : status === 'success' ? (
            <motion.section
              className="contact-success"
              role="status"
              aria-live="polite"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.35 }}
            >
              <CheckCircle aria-hidden="true" size={26} />
              <p className="eyebrow">Message sent</p>
              <h2>Thanks{formData.name.trim() ? `, ${formData.name.trim()}` : ''}.</h2>
              <p>Your {intentName} note has been sent. I’ll reply to <strong>{formData.email}</strong>.</p>
              <button type="button" className="contact-text-button" onClick={startAnotherMessage}>Send another message</button>
            </motion.section>
          ) : (
            <motion.section
              className="contact-flow"
              initial={reduceMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduceMotion ? 0 : 0.35 }}
              aria-labelledby="contact-step-heading"
            >
              <div className="contact-flow__topline">
                <ol className="contact-step-indicator" aria-label="Contact form progress">
                  <li aria-current={step === 1 ? 'step' : undefined} className={step === 1 ? 'is-current' : 'is-complete'}>
                    <span className="contact-step-dot" aria-hidden="true">{step === 1 ? '' : '✓'}</span>
                    <span>Reply details<span className="sr-only">{step === 1 ? ' — current step' : ' — completed'}</span></span>
                  </li>
                  <li aria-current={step === 2 ? 'step' : undefined} className={step === 2 ? 'is-current' : ''}>
                    <span className="contact-step-dot" aria-hidden="true"></span>
                    <span>{intent === 'hire' ? 'Role details' : 'Project idea'}<span className="sr-only">{step === 2 ? ' — current step' : ' — next step'}</span></span>
                  </li>
                </ol>
              </div>

              <div className="contact-flow__heading">
                <h2 id="contact-step-heading" ref={stepHeadingRef} tabIndex={-1}>
                  {step === 1 ? 'Where should I reply?' : stepTitle}
                </h2>
                {step === 1 && <p>{intent === 'hire' ? 'Add an email so I can reply. Your name is optional for a hiring opportunity.' : 'Share your name and email so I know who to reply to.'}</p>}
              </div>

              <form
                onSubmit={handleSubmit}
                onFocusCapture={() => {
                  if (formStartedRef.current) return;
                  formStartedRef.current = true;
                  trackEvent('contact_form_start', {});
                }}
                className="contact-flow__form"
                data-clarity-mask="true"
              >
                <div aria-hidden="true" className="contact-honeypot">
                  <label htmlFor="website_url">Leave this field empty</label>
                  <input ref={websiteFieldRef} id="website_url" name="website_url" type="text" autoComplete="off" tabIndex={-1} />
                </div>

                <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={step}
                  initial={reduceMotion ? false : { opacity: 0, x: stepDirection * 30, filter: 'blur(3px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: stepDirection * -18, filter: 'blur(2px)' }}
                  transition={{ duration: reduceMotion ? 0 : 0.34, ease: [0.22, 1, 0.36, 1] }}
                >
                {step === 1 ? (
                  <div className="contact-fields">
                    <div className="contact-field">
                      <label htmlFor="email">Email address <span>Required</span></label>
                      <div className="contact-input-wrap">
                        <Mail aria-hidden="true" size={18} />
                        <input
                          type="email"
                          id="email"
                          name="email"
                          autoComplete="email"
                          required
                          maxLength={254}
                          value={formData.email}
                          onChange={(event) => updateField('email', event.target.value)}
                          placeholder="you@company.com"
                        />
                      </div>
                    </div>
                    <div className="contact-field">
                      <label htmlFor="name">Your name <span>{intent === 'hire' ? 'Optional' : 'Required'}</span></label>
                      <div className="contact-input-wrap">
                        <User aria-hidden="true" size={18} />
                        <input
                          type="text"
                          id="name"
                          name="name"
                          autoComplete="name"
                          required={intent === 'collaborate'}
                          pattern={intent === 'collaborate' ? '.*\\S.*' : undefined}
                          maxLength={120}
                          value={formData.name}
                          onChange={(event) => updateField('name', event.target.value)}
                          placeholder="Your name"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="contact-fields">
                    {intent === 'hire' ? (
                      <>
                        <div className="contact-field">
                          <label htmlFor="role">Role title <span>Required</span></label>
                          <input
                            type="text"
                            id="role"
                            name="role"
                            list="contact-role-suggestions"
                            required
                            pattern=".*\\S.*"
                            maxLength={120}
                            value={formData.role}
                            onChange={(event) => updateField('role', event.target.value)}
                            placeholder="e.g. MERN Stack Developer"
                          />
                          <datalist id="contact-role-suggestions">
                            <option value="MERN Stack Developer" />
                            <option value="Full Stack JavaScript Developer" />
                            <option value="React / Frontend Developer" />
                            <option value="Node.js / Backend Developer" />
                          </datalist>
                        </div>
                        <div className="contact-field">
                          <label htmlFor="company">Company <span>Required</span></label>
                          <input
                            type="text"
                            id="company"
                            name="company"
                            autoComplete="organization"
                            required
                            pattern=".*\\S.*"
                            maxLength={160}
                            value={formData.company}
                            onChange={(event) => updateField('company', event.target.value)}
                            placeholder="Company or team"
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="contact-field">
                          <label htmlFor="github">GitHub repo or project link <span>Required</span></label>
                          <div className="contact-input-wrap">
                            <Github aria-hidden="true" size={18} />
                            <input
                              type="url"
                              id="github"
                              name="github"
                              required
                              maxLength={500}
                              value={formData.github}
                              onChange={(event) => updateField('github', event.target.value)}
                              placeholder="https://github.com/you/project"
                            />
                          </div>
                        </div>
                        <div className="contact-field">
                          <label htmlFor="linkedin">LinkedIn profile <span>Required</span></label>
                          <input
                            type="url"
                            id="linkedin"
                            name="linkedin"
                            required
                            autoComplete="url"
                            maxLength={500}
                            value={formData.linkedin}
                            onChange={(event) => updateField('linkedin', event.target.value)}
                            placeholder="https://linkedin.com/in/you"
                          />
                        </div>
                      </>
                    )}

                    <div className="contact-field">
                      <label htmlFor="message">{intent === 'hire' ? 'A few details about the role' : 'Tell me about the idea'} <span>Required</span></label>
                      <textarea
                        id="message"
                        name="message"
                        required
                        rows={5}
                        maxLength={5000}
                        value={formData.message}
                        onChange={(event) => {
                          updateField('message', event.target.value);
                          event.currentTarget.setCustomValidity(event.currentTarget.value.trim() ? '' : 'Please enter a message.');
                        }}
                        placeholder="Add the context that would help me reply."
                      />
                    </div>
                  </div>
                )}
                </motion.div>
                </AnimatePresence>

                {status === 'error' && (
                  <p role="alert" aria-live="assertive" className="contact-form-status contact-form-status--error">
                    <AlertCircle aria-hidden="true" size={18} />
                    {rateLimited ? 'Please wait a minute before sending another message, or email me directly.' : 'Your message could not be sent. Please try again or email me directly.'}
                  </p>
                )}

                <div className="contact-flow__actions">
                  <button type="submit" className="contact-submit" disabled={status === 'loading'}>
                    {status === 'loading' ? <><Loader2 aria-hidden="true" className="contact-spinner" size={18} /><span role="status" aria-live="polite">Sending…</span></>
                      : step === 1 ? 'Continue to details'
                        : <><Send aria-hidden="true" size={17} /> Send {intentName} message</>}
                  </button>
                  <aside className="contact-direct">
                    <span>Prefer email?</span>
                    <a href={`mailto:${settings.about.email}`}>{settings.about.email}</a>
                  </aside>
                  <hr className="contact-flow__action-divider" />
                  <div className={`contact-flow__links${step === 1 ? ' is-first-step' : ''}`}>
                    {step === 2 && <button type="button" className="contact-back-button" onClick={() => moveToStep(1)} disabled={status === 'loading'}>Back</button>}
                    <button type="button" className="contact-text-button" onClick={changeIntent} disabled={status === 'loading'}>Change option</button>
                  </div>
                </div>
              </form>
            </motion.section>
          )}

        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Contact;
