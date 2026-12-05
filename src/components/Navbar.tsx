import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Link, NavLink as RouterNavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useTheme } from 'next-themes';
import { useSiteSettings } from '@/hooks/useSiteSettings';

const navItems = [
  { path: '/#top', label: 'Home', section: true },
  { path: '/#skills', label: 'Skills', section: true },
  { path: '/#projects', label: 'Projects', section: true },
  { path: '/#about', label: 'About', section: true },
  { path: '/profiles', label: 'Profiles', section: false },
  { path: '/contact', label: 'Contact', section: false },
];

const Navbar = ({ projectMediaVisible = false }: { projectMediaVisible?: boolean }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isNavHidden, setIsNavHidden] = useState(false);
  const [isHomeHeroVisible, setIsHomeHeroVisible] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const menuTriggerRef = useRef<HTMLButtonElement>(null);
  const menuLayerRef = useRef<HTMLDivElement>(null);
  const { settings } = useSiteSettings();
  const { theme, setTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const isDark = theme === 'dark';

  useEffect(() => {
    const isHomePage = location.pathname === '/';

    if (!isHomePage) {
      setIsHomeHeroVisible(false);
      return;
    }

    const hero = document.getElementById('home');
    if (!hero || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(([entry]) => {
      setIsHomeHeroVisible(entry.isIntersecting);
    }, { threshold: 0.01 });
    observer.observe(hero);
    return () => observer.disconnect();
  }, [location.pathname]);

  useEffect(() => {
    let previousY = window.scrollY;
    let directionTravel = 0;
    let direction = 0;
    let frame = 0;

    const updateHeader = () => {
      frame = 0;
      const currentY = window.scrollY;
      const delta = currentY - previousY;
      const nextDirection = Math.sign(delta);
      previousY = currentY;

      if (currentY <= 72 || isOpen) {
        setIsNavHidden(false);
        directionTravel = 0;
        direction = 0;
        return;
      }
      if (!nextDirection) return;
      directionTravel = nextDirection === direction ? directionTravel + Math.abs(delta) : Math.abs(delta);
      direction = nextDirection;
      const threshold = window.innerWidth >= 768 ? 30 : 18;
      if (directionTravel >= threshold) {
        setIsNavHidden(nextDirection > 0);
        directionTravel = 0;
      }
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(updateHeader);
    };
    const onResize = () => {
      setIsNavHidden(false);
      previousY = window.scrollY;
      directionTravel = 0;
      direction = 0;
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = menuTriggerRef.current ?? (
      document.activeElement instanceof HTMLElement ? document.activeElement : null
    );
    const inertedSiblings: Array<{ element: HTMLElement; wasInert: boolean }> = [];
    let branch: HTMLElement | null = menuLayerRef.current;
    while (branch?.parentElement) {
      const parent = branch.parentElement;
      Array.from(parent.children).forEach((child) => {
        if (child === branch || !(child instanceof HTMLElement)) return;
        inertedSiblings.push({ element: child, wasInert: child.inert });
        child.inert = true;
      });
      if (parent === document.body) break;
      branch = parent;
    }

    const frame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const closeOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && setIsOpen(false);
    const containTabFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const layer = menuLayerRef.current;
      const focusable = layer
        ? Array.from(layer.querySelectorAll<HTMLElement>(
            'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
          )).filter((element) => getComputedStyle(element).visibility !== 'hidden')
        : [];
      if (!focusable.length) {
        event.preventDefault();
        closeButtonRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !layer?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !layer?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    window.addEventListener('keydown', containTabFocus);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('keydown', containTabFocus);
      document.body.style.overflow = previousOverflow;
      inertedSiblings.forEach(({ element, wasInert }) => {
        element.inert = wasInert;
      });
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isOpen]);

  const handleSectionLink = (event: MouseEvent<HTMLAnchorElement>, path: string) => {
    setIsOpen(false);
    if (location.pathname !== '/' || !path.startsWith('/#')) return;
    event.preventDefault();
    navigate(path);
    document.getElementById(path.split('#')[1])?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  return (
    <>
      <nav className={`site-nav sticky inset-x-0 top-0 z-50 hidden md:block${location.pathname === '/' ? ' is-home-route' : ''}${isNavHidden && !isOpen ? ' is-hidden' : ''}${isHomeHeroVisible ? ' is-hero-hidden' : ''}${projectMediaVisible ? ' is-media-hidden' : ''}`} onMouseEnter={() => setIsNavHidden(false)} onFocusCapture={() => setIsNavHidden(false)}>
      <div className="container flex min-h-[76px] items-center justify-between">
        <Link to="/#top" aria-label={`${settings.name}, home`} onClick={(event) => handleSectionLink(event, '/#top')} className="flex items-center gap-3">
          <span className="site-mark">DA</span>
          <span><span className="block font-semibold leading-tight tracking-tight">{settings.name}</span><span className="eyebrow mt-1 block text-[9px]">{settings.badge}</span></span>
        </Link>
        <div className="flex items-center gap-7">
          {navItems.map((item) => item.section ? <Link key={item.path} to={item.path} onClick={(event) => handleSectionLink(event, item.path)} className="nav-link text-[13px] font-medium">{item.label}</Link> : <RouterNavLink key={item.path} to={item.path} className={({ isActive }) => `nav-link text-[13px] font-medium ${isActive ? 'active' : ''}`}>{item.label}</RouterNavLink>)}
        </div>
        <button type="button" className="theme-toggle" onClick={() => setTheme(isDark ? 'light' : 'dark')} aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`} aria-pressed={isDark} title={`Switch to ${isDark ? 'light' : 'dark'} theme`}>
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
      </nav>

      <nav className={`mobile-nav-dock md:hidden${isNavHidden && !isOpen ? ' is-hidden' : ''}${isHomeHeroVisible ? ' is-hero-hidden' : ''}`} aria-label="Mobile navigation" onFocusCapture={() => setIsNavHidden(false)}>
        <Link to="/#top" onClick={(event) => handleSectionLink(event, '/#top')} className="mobile-nav-identity">
          <span className="site-mark mobile-nav-mark" aria-hidden="true">DA</span>
          <span className="mobile-nav-copy">
            <strong>{settings.name}</strong>
            <span>{settings.badge}</span>
          </span>
        </Link>
        <div className="mobile-nav-actions">
          <button type="button" className="theme-toggle" onClick={() => setTheme(isDark ? 'light' : 'dark')} aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`} aria-pressed={isDark} title={`Switch to ${isDark ? 'light' : 'dark'} theme`}>
            {isDark ? <Sun size={16} /> : <Moon size={16} />}
          </button>
      <button ref={menuTriggerRef} type="button" aria-label="Open navigation menu" aria-expanded={isOpen} aria-controls="site-navigation-menu" onClick={() => { setIsNavHidden(false); setIsOpen(true); }} className="mobile-menu-toggle md:hidden">
            <Menu size={18} />
          </button>
        </div>
      </nav>

      <div ref={menuLayerRef} id="site-navigation-menu" className={`site-menu-layer${isOpen ? ' is-open' : ''}`} aria-hidden={!isOpen}>
        <button type="button" className="site-menu-backdrop" onClick={() => setIsOpen(false)} tabIndex={isOpen ? 0 : -1} aria-label="Dismiss navigation overlay" />
        <aside className="site-menu-sheet" role="dialog" aria-modal="true" aria-labelledby="site-menu-title">
          <div className="site-menu-wave" aria-hidden="true" />
          <div className="site-menu-content">
            <div className="site-menu-head">
              <p id="site-menu-title" className="eyebrow">Navigate</p>
              <button ref={closeButtonRef} type="button" className="site-menu-close" onClick={() => setIsOpen(false)} aria-label="Close navigation menu" aria-expanded={isOpen} tabIndex={isOpen ? 0 : -1}><X size={18} /></button>
            </div>
            <div className="site-menu-links">
              {navItems.map((item) => item.section ? (
                <Link key={item.path} to={item.path} onClick={(event) => handleSectionLink(event, item.path)} className="site-menu-link">{item.label}</Link>
              ) : (
                <RouterNavLink key={item.path} to={item.path} onClick={() => setIsOpen(false)} className="site-menu-link">{item.label}</RouterNavLink>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
};

export default Navbar;
