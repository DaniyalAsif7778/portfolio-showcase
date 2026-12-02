import { Link } from 'react-router-dom';
import { ArrowUpRight, Github, Linkedin, Mail } from 'lucide-react';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { OPEN_ANALYTICS_SETTINGS_EVENT } from '@/lib/analytics/analytics.config';

const Footer = () => {
  const { settings } = useSiteSettings();

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__identity">
          <span className="site-mark" aria-hidden="true">DA</span>
          <p>© {new Date().getFullYear()} {settings.name}. All rights reserved.</p>
        </div>

        <nav className="site-footer__legal" aria-label="Legal information">
          <Link to="/privacy" className="site-footer__link">
            Privacy Policy <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link to="/terms" className="site-footer__link">
            Terms and Conditions <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <button
            type="button"
            className="site-footer__link site-footer__settings"
            onClick={() => window.dispatchEvent(new Event(OPEN_ANALYTICS_SETTINGS_EVENT))}
          >
            Privacy settings
          </button>
        </nav>

        <div className="site-footer__socials" aria-label="Social and contact links">
          <a
            href={settings.github_url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub profile"
          >
            <Github size={18} />
          </a>
          {settings.linkedin_url && <a
            href={settings.linkedin_url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="LinkedIn profile"
          >
            <Linkedin size={18} />
          </a>}
          {settings.about.email && <a
            href={`mailto:${settings.about.email}`}
            aria-label="Send email"
          >
            <Mail size={18} />
          </a>}
        </div>
      </div>
    </footer>
  );
};

export default Footer;
