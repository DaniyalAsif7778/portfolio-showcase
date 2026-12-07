# Daniyal Asif Portfolio

A responsive portfolio for MERN Stack Developer Daniyal Asif. The interface uses a portrait-inspired teal and warm neutral palette, with light and dark themes, an animated project showcase, and a profiles page connected to GitHub and LinkedIn.

## Stack

- React 18, TypeScript, and Vite
- Tailwind CSS and shadcn/ui
- GSAP and ScrollTrigger for page and project reveals
- Supabase for portfolio content and admin data

## Run locally

Requires Node.js 20 or newer and npm.

```sh
npm install
npm run dev
```

Vite serves the development app at `http://localhost:8080`.

The local Vite server also mounts the same-origin admin API used in production. Admin sessions are stored in a short-lived, HttpOnly, Secure, SameSite cookie and are not readable by page JavaScript.

## Other commands

```sh
npm run build       # production build
npm run build:dev   # development-mode build
npm run lint        # ESLint
npm run preview     # preview the production build
```

## Content and configuration

Project, skill, and site profile content is read from Supabase. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` for the frontend. The `/admin-panel` route is reserved for content administration. Keep service-role credentials out of browser code.

Copy `.env.example` to `.env` for local development and fill in the public Vite values. `.env` is ignored by Git. Every `VITE_` value is visible in the built browser app, so never put a database password, service-role key, or admin password in one.

## Rate limiting and deployment variables

The `admin-projects` Edge Function uses database-backed rate limits shared across function instances: 40 login attempts per IP per 15 minutes, 8 attempts per account per 15 minutes, 300 authenticated admin requests per 10 minutes, and 60 image uploads per hour. Rate-limit keys are HMACed with the admin session secret. Project table writes and project image writes are restricted to the service-role Edge Function.

Apply pending migrations to the same Supabase project configured by `VITE_SUPABASE_URL` with `npx supabase db push --linked`, then deploy the `admin-projects` function with `npx supabase functions deploy admin-projects`. Keep `ADMIN_USERNAME`, `ADMIN_PASSWORD_HASH`, and `ADMIN_SESSION_SECRET` in Supabase Edge Function secrets. Supabase provides the function API credentials; never add a secret or service-role key to Vercel's browser environment.

Project screenshots preserve their original dimensions and support PNG, JPG, WEBP, GIF, and AVIF files up to 20 MB each. Large images upload to a private staging bucket in resumable chunks. The authenticated Edge Function checks the file signature before copying validated bytes into the public `project-images` bucket. Both buckets require the Supabase project's global Storage file-size limit to allow at least 20 MB.

Abandoned uploads older than 24 hours are removed from the private staging bucket the next time an admin starts an image upload. Normal successful and cancelled uploads are removed immediately.

To reset the admin username and password on Windows, run `.\scripts\reset-admin-password.ps1` in PowerShell from the repository root. The script updates the password hash and session secret in the linked Supabase project. Updating the session secret also clears existing login rate-limit buckets and invalidates previous sessions.

In Vercel, open **Project Settings → Environment Variables** and add these for Production (and Preview/Development if you use those environments):

```text
VITE_SITE_URL=https://daniyal-porfolio-three.vercel.app
VITE_SUPABASE_URL=https://zoqinttgcnecepvzhsvj.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
```

Save the variables and redeploy so Vite rebuilds the client and sitemap with the configured values. Do not add the database connection string or password shown in Supabase's database connection panel to Vercel.

Apply pending database changes with `supabase db push` after linking the CLI to the Supabase project. This also refreshes the featured project records from the public GitHub repositories.

The resume PDF is served from `public/Daniyal_Asif_CV.pdf`. Set `VITE_SITE_URL` in the deployment environment to the public site origin; page canonical links and generated sitemap URLs use this setting.

## Search engine setup

### Agent resource discovery

The site publishes an Agentic Resource Discovery manifest at
`/.well-known/ard.json` and links to it with `rel="ard"`. The manifest lists
public resources that are actually available on the site, including the
portfolio, professional profiles, `llms.txt`, resume PDF, and public source
repository. Keep those entries and their representative queries aligned with
the current published resources; do not list private projects or claim the
portfolio exposes an agent, API, or executable tool.

Client-side page titles, descriptions, canonical links, social sharing tags, and route-specific structured data are managed by `src/components/SEO.tsx`. The production build writes initial HTML for the homepage, profiles, contact, privacy, terms, and each public project page. The homepage includes selected project names and summaries; each project page includes its heading, summary, technologies, screenshot, available links, and any saved detail sections, timeline phases, and FAQs. With the deployment Supabase variables configured, the build also embeds a safe JSON snapshot of the public project data. The homepage and project detail components use that snapshot for their first render, then refresh from Supabase, so crawlers and visitors do not start with an empty project area. When no project snapshot is available, the homepage and project views show accessible skeletons while fetching the database.

The homepage title and description are kept in sync between `index.html`, `src/pages/Index.tsx`, and the SEO asset generator. The current defaults are:

- **Title (58 characters):** `Daniyal Asif — MERN Stack Developer in Islamabad, Pakistan`
- **Description (142 characters):** `Daniyal Asif is a MERN Stack Developer in Islamabad, Pakistan. Explore full-stack projects built with React, Node.js, Express.js, and MongoDB.`

When the public name or location changes in Supabase, the build generator uses those settings in the initial homepage title, description, Open Graph tags, Twitter tags, and location copy. The client-side SEO component then applies the same values after hydration. Keep the HTML defaults aligned with the current fallback profile values.

The Open Graph site name is **Daniyal Asif Portfolio** and the default Open Graph and Twitter preview uses `public/portfolio-og.png`, a 1200 × 630 desktop capture of the portfolio. Project detail routes use their project image when available. `SEO_KEYWORD_PLAN.md` documents 32 relevance-based phrases and a two-device tracking scope; these are research targets, not volume or ranking claims. Use phrases only where they truthfully describe visible content.

### Focus search phrases

Primary role and location phrases:

- MERN Stack Developer in Islamabad, Pakistan
- Full Stack Developer in Islamabad
- Full Stack Developer with React and Node.js in Pakistan
- MERN Stack Developer in Pakistan

Supporting technology and project phrases:

- Full Stack JavaScript Developer
- React and Node.js Developer
- React.js Developer Pakistan
- Node.js Developer Pakistan
- React TypeScript Developer
- MERN Stack Projects
- MERN Stack Developer Portfolio Pakistan
- React Dashboard Developer
- REST API Developer

This list reflects qualitative search-results research, not measured search volume. The homepage and project content are the implementation surface for website SEO; README terms help describe the source repository and do not guarantee website rankings. Do not add a hidden `meta keywords` tag.

`public/robots.txt` points crawlers to `public/sitemap.xml`. The production build writes a **static** `dist/robots.txt` and `dist/sitemap.xml` for the configured `VITE_SITE_URL`. It includes the homepage, profiles, contact, privacy, terms, and project detail pages. At build time, public project slugs are read from Supabase so new and removed projects are reflected in the generated sitemap; when Supabase is unavailable, the committed sitemap provides a fallback list of the original project pages. Admin edits are reflected in the sitemap after the next build. No sitemap is generated or served dynamically per request. The admin and not-found routes are excluded from the sitemap and marked `noindex`.

The contact page offers separate hiring and collaboration paths with a two-step form, editable message starters, field length limits, a hidden honeypot, and a one-minute browser cooldown after successful sends. Hiring requires an email, role, company, and message; a name is optional. Collaboration requires name, email, GitHub/project link, LinkedIn profile, and message. Form details are sent through the existing EmailJS template. These browser checks reduce accidental repeats and simple bot submissions; they are not a server-side CAPTCHA. In the EmailJS dashboard, add the deployed portfolio domain under **Account → Security → Allowed Domains** and enable its provider rate controls. CAPTCHA requires a verified Turnstile site key and secret before it can be enforced end-to-end.

About, Skills, and the project showcase are homepage sections rather than separate indexable pages. Their fragment URLs are intentionally not listed in the sitemap. `/about`, `/skills`, and `/projects` redirect to those sections; `/github` redirects to `/profiles`.

The current production URL is `https://daniyal-porfolio-three.vercel.app`. Set `VITE_SITE_URL` to that URL in the deployment environment if it changes. After deploying, confirm that the homepage, `/robots.txt`, `/sitemap.xml`, and a project detail URL all load over HTTPS before submitting the sitemap to Google Search Console.

To request Google indexing:

1. Open [Google Search Console](https://search.google.com/search-console) and add the public domain as a URL-prefix property (or verify the domain with DNS).
2. Complete Google's ownership verification. The DNS method uses a TXT record at your domain provider; URL-prefix properties can also offer an HTML file or meta tag method.
3. Confirm `https://daniyal-porfolio-three.vercel.app/robots.txt` and `https://daniyal-porfolio-three.vercel.app/sitemap.xml` return HTTP 200 after deployment, then open **Sitemaps**, enter `sitemap.xml`, and submit it.
4. Use **URL inspection** on the homepage, profiles, contact, and selected project URLs. Check the rendered page and Google-selected canonical, then request indexing for important URLs.
5. Return to the Sitemaps and Pages reports to review fetch errors, discovered URLs, and indexing exclusions. Sitemap submission helps Google discover URLs; it cannot force crawling, indexing, or a ranking position. Google selects result titles and snippets and may take time to recrawl changes.

## Motion principles

The home and projects pages use GSAP with the `0.16, 1, 0.3, 1` ease, staggered entry timing, and ScrollTrigger reveals. Scroll animations respect `prefers-reduced-motion`. The motion reference for future work lives at `.claude/skills/motion-principles/SKILL.md`.
