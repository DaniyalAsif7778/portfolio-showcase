import { useEffect, useState, FormEvent, useRef } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Send, Mail, User, MessageSquare, Loader2, CheckCircle, AlertCircle, FileText, Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SectionHeader from '@/components/SectionHeader';
import SEO from '@/components/SEO';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { sendPortfolioEmail } from '@/lib/portfolioEmail';
import { trackEvent } from '@/lib/analytics/analytics';

const CONTACT_COOLDOWN_KEY = 'portfolio-contact-last-sent';
const CONTACT_COOLDOWN_MS = 60_000;

const Contact = () => {
  const { settings } = useSiteSettings();
  const reduceMotion = useReducedMotion() ?? false;
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    subject: '',
    message: '',
  });
  const [attachment, setAttachment] = useState<File | null>(null);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const websiteFieldRef = useRef<HTMLInputElement>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const formStartedRef = useRef(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');

  const scheduleStatusReset = () => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => {
      setStatus('idle');
      setRateLimited(false);
      statusTimerRef.current = null;
    }, 5000);
  };

  useEffect(() => () => {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const allowedTypes = new Set(['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'image/png', 'image/jpeg']);
      if (!allowedTypes.has(file.type)) {
        setAttachment(null);
        setAttachmentError('Choose a PDF, Word document, text file, PNG, or JPG.');
        e.target.value = '';
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setAttachment(null);
        setAttachmentError('File size should be less than 5MB.');
        e.target.value = '';
        return;
      }
      setAttachmentError(null);
      setAttachment(file);
    }
  };

  const removeAttachment = () => {
    setAttachment(null);
    setAttachmentError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    // Hidden honeypot for basic bot filtering; humans never interact with it.
    if (websiteFieldRef.current?.value || status === 'loading') return;
    try {
      const lastSentAt = Number(window.localStorage.getItem(CONTACT_COOLDOWN_KEY) || 0);
      if (lastSentAt && Date.now() - lastSentAt < CONTACT_COOLDOWN_MS) {
        trackEvent('contact_form_rate_limited', {});
        setRateLimited(true);
        setStatus('error');
        scheduleStatusReset();
        return;
      }
    } catch {
      // Storage can be unavailable in privacy modes; submission remains usable.
    }
    setRateLimited(false);
    setStatus('loading');
    trackEvent('contact_form_submit_attempt', {
      has_attachment: Boolean(attachment),
    });

    try {
      const templateParams: Record<string, string> = {
        from_name: formData.name,
        from_email: formData.email,
        subject: formData.subject || 'No Subject',
        message: formData.message,
        to_name: settings.name,
      };

      // If there's an attachment, convert to base64
      if (attachment) {
        let base64: string;
        try {
          base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Could not read attachment.'));
            reader.onerror = () => reject(reader.error ?? new Error('Could not read attachment.'));
            reader.onabort = () => reject(new Error('Attachment reading was cancelled.'));
            reader.readAsDataURL(attachment);
          });
        } catch {
          trackEvent('contact_form_error', { error_category: 'attachment_read' });
          setStatus('error');
          scheduleStatusReset();
          return;
        }
        templateParams.attachment = base64;
        templateParams.attachment_name = attachment.name;
      }

      await sendPortfolioEmail(templateParams);
      trackEvent('contact_form_success', {});
      try {
        window.localStorage.setItem(CONTACT_COOLDOWN_KEY, String(Date.now()));
      } catch {
        // The EmailJS service's own request limits still apply if storage is blocked.
      }
      setStatus('success');
      setFormData({ name: '', email: '', subject: '', message: '' });
      setAttachment(null);
      setAttachmentError(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      
      scheduleStatusReset();
    } catch {
      trackEvent('contact_form_error', { error_category: 'email_delivery' });
      setStatus('error');
      scheduleStatusReset();
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Contact Daniyal Asif | MERN Stack Developer" description="Contact Daniyal Asif, a MERN Stack Developer in Islamabad, Pakistan, about React and Node.js roles, full-stack projects, and collaborations." path="/contact" />
      <Navbar />
      
      <main id="main-content" className="route-main pt-8 pb-16" tabIndex={-1}>
        <section className="container mx-auto px-6 py-16">
          <SectionHeader
            as="h1"
            title="Contact"
            subtitle="Let's work together on your next project"
            hideFeedbackOnView
          />

          <div className="max-w-2xl mx-auto">
            <motion.div
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 30 }}
              animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="glass-card p-8"
            >
              <form
                onSubmit={handleSubmit}
                onFocusCapture={() => {
                  if (formStartedRef.current) return;
                  formStartedRef.current = true;
                  trackEvent('contact_form_start', {});
                }}
                className="space-y-6"
                data-clarity-mask="true"
              >
                <div aria-hidden="true" className="contact-honeypot">
                  <label htmlFor="website_url">Leave this field empty</label>
                  <input ref={websiteFieldRef} id="website_url" name="website_url" type="text" autoComplete="off" tabIndex={-1} />
                </div>
                {/* Name Field */}
                <div>
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium text-foreground mb-2"
                  >
                    Name
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={20} />
                    <input
                      type="text"
                      id="name"
                      name="name"
                      autoComplete="name"
                      required
                      maxLength={120}
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full pl-12 pr-4 py-3 bg-secondary/50 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground"
                      placeholder="Your name"
                    />
                  </div>
                </div>

                {/* Email Field */}
                <div>
                  <label
                    htmlFor="email"
                    className="block text-sm font-medium text-foreground mb-2"
                  >
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={20} />
                    <input
                      type="email"
                      id="email"
                      name="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full pl-12 pr-4 py-3 bg-secondary/50 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground"
                      placeholder="your@email.com"
                    />
                  </div>
                </div>

                {/* Subject Field */}
                <div>
                  <label
                    htmlFor="subject"
                    className="block text-sm font-medium text-foreground mb-2"
                  >
                    Subject
                  </label>
                  <div className="relative">
                    <FileText className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={20} />
                    <input
                      type="text"
                      id="subject"
                      name="subject"
                      maxLength={160}
                      value={formData.subject}
                      onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                      className="w-full pl-12 pr-4 py-3 bg-secondary/50 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground"
                      placeholder="What's this about?"
                    />
                  </div>
                </div>

                {/* Message Field */}
                <div>
                  <label
                    htmlFor="message"
                    className="block text-sm font-medium text-foreground mb-2"
                  >
                    Message
                  </label>
                  <div className="relative">
                    <MessageSquare className="absolute left-3 top-4 text-muted-foreground" size={20} />
                    <textarea
                      id="message"
                      name="message"
                      required
                      rows={5}
                      maxLength={5000}
                      value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      className="w-full pl-12 pr-4 py-3 bg-secondary/50 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground resize-none"
                      placeholder="Your message..."
                    />
                  </div>
                </div>

                {/* Attachment Field */}
                <div>
                  <label
                    htmlFor="attachment"
                    className="block text-sm font-medium text-foreground mb-2"
                  >
                    Attachment <span className="text-muted-foreground">(optional, max 5MB)</span>
                  </label>
                  <div className="relative">
                    <input
                      type="file"
                      id="attachment"
                      ref={fileInputRef}
                      onChange={handleFileChange}
                      className="hidden"
                      accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg"
                    />
                    <button
                      type="button"
                      aria-label="Choose an attachment"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center gap-3 pl-12 pr-4 py-3 bg-secondary/50 border border-border rounded-lg hover:bg-secondary/70 focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-colors text-left"
                    >
                      <Paperclip className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={20} />
                      <span className="text-muted-foreground">
                        {attachment ? '' : 'Choose a file...'}
                      </span>
                    </button>
                    {attachment && (
                      <motion.div
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -10 }}
                        animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                        className="mt-2 flex items-center gap-2 p-2 bg-primary/10 rounded-lg border border-primary/20"
                      >
                        <Paperclip size={16} className="text-primary" />
                        <span className="text-sm text-foreground flex-1 truncate">{attachment.name}</span>
                        <button
                          type="button"
                          aria-label="Remove attachment"
                          onClick={removeAttachment}
                          className="p-1 hover:bg-destructive/20 rounded-full transition-colors"
                        >
                          <X size={16} className="text-destructive" />
                        </button>
                      </motion.div>
                    )}
                  </div>
                  {attachmentError && <p role="alert" className="mt-2 text-sm text-destructive">{attachmentError}</p>}
                </div>

                {/* Submit Button */}
                <Button
                  type="submit"
                  variant="hero"
                  className="w-full"
                  disabled={status === 'loading'}
                >
                  {status === 'loading' ? (
                    <>
                      <Loader2 className="animate-spin" size={20} />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send size={20} />
                      Send Message
                    </>
                  )}
                </Button>

                {/* Status Messages */}
                {status === 'success' && (
                  <motion.div
                    role="status"
                    aria-live="polite"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    className="flex items-center gap-2 text-green-500 justify-center"
                  >
                    <CheckCircle size={20} />
                    Message sent successfully!
                  </motion.div>
                )}

                {status === 'error' && (
                  <motion.div
                    role="alert"
                    aria-live="assertive"
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10 }}
                    animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                    className="flex items-center gap-2 text-destructive justify-center"
                  >
                    <AlertCircle size={20} />
                    {rateLimited ? 'Please wait a minute between messages, or email me directly.' : 'Failed to send message. Please try again or email directly.'}
                  </motion.div>
                )}
              </form>

              {/* Alternative Contact */}
              <div className="mt-8 pt-8 border-t border-border text-center">
                <p className="text-muted-foreground mb-2">
                  Or reach me directly at:
                </p>
                <a
                  href={`mailto:${settings.about.email}`}
                  className="text-primary hover:underline font-medium"
                >
                  {settings.about.email}
                </a>
              </div>
            </motion.div>

          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Contact;
