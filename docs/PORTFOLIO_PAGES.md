# Portfolio Pages Documentation

## Overview
This document describes all pages in the portfolio, their structure, animations, and key components.

---

## 1. Home Page (`/`) - `src/pages/Index.tsx`

### Sections
| Section | ID | Key Components | Animation |
|---------|-----|----------------|-----------|
| Hero | `#home` | Portrait, Title, Intro, CTAs, Social | `.hero-reveal` (GSAP + CustomEase) |
| Skills | `#skills` | Skill groups (4 categories) | `.home-reveal` (staggered) |
| Projects | `#projects` | Horizontal scroll carousel | Pin + horizontal scrub (GSAP ScrollTrigger) |
| **About** | `#about` | **Profile + Bio + Education + Goals + Languages** | **`.home-reveal` (GSAP + CustomEase)** |
| Contact | `#contact` | CTA panel with links | `.home-reveal` |

### About Section Structure (Current)
```html
<section id="about" class="about-section">
  <div class="container about-grid">
    <!-- Left Column: Profile -->
    <div class="about-profile-col home-reveal">
      <div class="about-profile">
        <h2 class="section-heading">About<br><span class="text-[#0C6869]">Name.</span></h2>
        <div class="about-photo-wrap">
          <img class="about-profile-img" src="..." />
        </div>
      </div>
    </div>

    <!-- Right Column: Content -->
    <div class="about-copy-col home-reveal">
      <div class="about-copy">
        <h3>Who I Am</h3>
        <p>Paragraphs...</p>
        <div class="about-facts">
          <div><MapPin /> Location</div>
          <div><Mail /> Email</div>
        </div>
        <div class="about-subsection">
          <p class="eyebrow">Education</p>
          <div class="education-row">...</div>
        </div>
        <div class="about-languages">
          <p class="eyebrow">Goals</p>
          <ul class="about-goals"><li>...</li></ul>
        </div>
        <div class="about-languages">
          <p class="eyebrow">Languages</p>
          <div><span>...</span></div>
        </div>
      </div>
    </div>
  </div>
</section>
```

### Current Animations (Home Page)
- **GSAP + CustomEase**: `'editorial'` ease (`M0,0 C0.16,1 0.3,1 1,1`)
- **Reveal**: `.home-reveal` elements animate from `autoAlpha: 0, y: 25` → `autoAlpha: 1, y: 0`
- **Timing**: `duration: 0.85`, `delay: (index % 3) * 0.07`, `start: 'top 88%'`
- **Projects**: Horizontal pin + scrub with snap

---

## 2. About Page (`/about`) - `src/pages/About.tsx`

### Structure
- Two-column grid (Personal Info | Education/Goals/Languages)
- Uses `glass-card` components
- Custom GSAP animations with `ScrollTrigger`

### Animations
- Staggered reveal (`.about-reveal` class)
- Profile image parallax (`yPercent: 15`, scrub: 1)
- Respects `prefers-reduced-motion`

---

## 3. Projects Page (`/projects`) - `src/pages/Projects.tsx`

### Animations
- Page reveal with `editorial` ease
- Individual project card reveals on scroll

---

## 4. Other Pages
- `/skills` - Skills categories with glass cards
- `/contact` - Contact form with glass card
- `/github` - GitHub repos with glass cards
- `/profile` - Profile page
- Admin pages (`/admin/*`)

---

## GSAP Setup Pattern (Used Across Pages)
```typescript
useEffect(() => {
  gsap.registerPlugin(CustomEase, ScrollTrigger);
  CustomEase.create('editorial', 'M0,0 C0.16,1 0.3,1 1,1');

  const context = gsap.context(() => {
    // Animation logic here
  }, pageRef);

  return () => context.revert();
}, []);
```

---

## Animation Classes Reference
| Class | Used In | Behavior |
|-------|---------|----------|
| `.hero-reveal` | Home hero | Delayed start (0.1s + index*0.05), starts at 95% |
| `.home-reveal` | Home sections | Standard stagger (index%3*0.07), starts at 88% |
| `.about-reveal` | About page | Staggered 0.08s delay, starts at 85% |
| `.projects-reveal` | Projects page | Stagger 0.07s, starts at 88% |
| `.project-reveal` | Project cards | ScrollTrigger per element |

---

## CSS Custom Properties (Relevant)
```css
:root {
  --blue: #0c6869;
  --green: #a34e38;
  --surface: #ffffff;
  --surface-alt: #e8f1ee;
  --text-soft: #53666a;
  --line: #d8e2df;
}
```

---

## Responsive Breakpoints (App.css)
- `max-width: 860px` - Skills, About grid stacks
- `max-width: 767px` / `max-height: 559px` - Projects unpin, About mobile
- `max-width: 600px` - Hero, Skills, Contact adjustments
- `prefers-reduced-motion` - Disables all animations
