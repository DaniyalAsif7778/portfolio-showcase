# Portfolio UI/UX and Accessibility Audit

**Status:** Source-only audit; recommendations are documented for approval. No application code was changed during this audit.

## Scope and method

Reviewed the active route map and source for the home page, project details, profiles, contact, admin shell, privacy/terms, not-found state, shared navigation/footer/feedback/loading components, global tokens, and responsive styles. Also checked the unregistered `About`, `Skills`, and `Projects` page components for routing drift.

This review used the `interface-review`, `better-interface` and `oil-ui` guidance, with their accessibility, layout, typography, writing, color, UI and motion rules. The separate `ux-ui-agent-skills` install did not complete. The user asked for no browser use, so **no browser, Chrome, screenshots, dev server, keyboard walk, assistive technology, rendered contrast measurement, zoom test, or automated accessibility scan was used**. Findings that depend on rendered behavior are marked as risks to confirm. An independent review was not run.

The app already has useful foundations: React Router pages generally use `<main>`, form fields have visible labels, a global `:focus-visible` rule exists, light/dark design tokens are defined, and many long-running animations are gated for reduced motion.

## High impact

### 1. The home navigation points to an element that does not exist

**Evidence:** `src/components/Navbar.tsx:8,118,132` links to `/#top`; the homepage hero is `id="home"` at `src/pages/Index.tsx:505` and no `id="top"` exists. `handleSectionLink` looks up the hash directly at `src/components/Navbar.tsx:108-113`.

**Impact:** The Home identity and Home menu item do not have a matching in-page target. On the home route, the click handler can find no element to scroll to; elsewhere the URL points at a nonexistent fragment.

**Plan:** Choose one canonical top target (`top` or `home`) and use it consistently in desktop, mobile, footer, and cross-route home links. Confirm section links after navigation from every route.

### 2. Long About copy is converted back into HTML with `innerHTML`

**Evidence:** `src/pages/Index.tsx:262-275` reads paragraph text, splits it, interpolates each piece into an HTML string, then assigns that string to `element.innerHTML`. About paragraphs are populated from site settings at `src/pages/Index.tsx:762-765`.

**Impact:** Admin-managed text containing markup characters is parsed as HTML when the reveal animation runs. This can execute injected markup and also replaces React-owned paragraph children, making content behavior harder to reason about.

**Plan:** Keep the paragraph content as text and animate existing text nodes or create spans with DOM APIs and `textContent`. Avoid inserting settings through HTML strings. Verify the reveal still works for punctuation, multiple sentences, and markup-like text.

### 3. Keyboard users have no skip link past repeated navigation

**Evidence:** `src/App.tsx:29-41` mounts route pages with repeated navigation, but there is no skip link before route content. `src/index.css:86` styles focus indicators, but does not provide a bypass link.

**Impact:** Keyboard users must tab through the site navigation on each page before reaching its main content. This is a WCAG 2.2 **2.4.1 Bypass Blocks (A)** issue for repeated blocks.

**Plan:** Add a first-focusable “Skip to content” link to the shared page shell, target the route’s main landmark, and ensure the focused destination is visible below any sticky navigation.

## Medium impact

### 4. The mobile hero title can exceed the viewport

**Evidence:** `src/App.css:710` sets the hero title to `white-space: nowrap` and `width: max-content`; the narrowest rule at `src/App.css:738-741` raises the minimum font size to `2.1rem`. The hero itself clips overflow at `src/App.css:699`.

**Impact:** At narrow widths, zoom, or when the title font is wider than expected, the title may extend past the hero and be clipped. The CSS constrains `max-width`, but `nowrap` prevents the text from using that width. This is a source-derived risk; the actual clipping was not rendered or measured.

**Plan:** Let the title wrap intentionally on narrow screens or reduce it using available inline space, then verify 320, 360, 390, and 430 CSS-pixel widths plus 200% text zoom. Keep the portrait/title layering and existing wording.

### 5. The mobile navigation dialog lacks complete modal focus behavior

**Evidence:** `src/components/Navbar.tsx:92-105` focuses the close button and closes on Escape. The menu is marked `role="dialog" aria-modal="true"` at lines 149-152, but there is no focus containment or focus restoration to the menu trigger after close.

**Impact:** Tab can move into the page behind a dialog announced as modal, and closing the menu leaves focus at a removed/hidden control instead of a predictable trigger. This can make navigation confusing for keyboard and screen-reader users.

**Plan:** Use the project’s dialog primitive or make the custom dialog inert-background aware, keep focus within it while open, and restore focus to the opener on close. Verify Escape, Tab/Shift+Tab, link activation, and route changes.

### 6. Contact form fields omit autocomplete purpose tokens

**Evidence:** The Name and Email controls at `src/pages/Contact.tsx:194-226` have labels and types but no `autoComplete` values. Subject and Message controls at lines 240-270 also omit autocomplete/name metadata.

**Impact:** Browsers and assistive tools receive less programmatic context for common personal-information fields, and autofill may be less reliable. Name and email autocomplete are part of WCAG 2.2 **1.3.5 Identify Input Purpose (AA)**.

**Plan:** Add appropriate autocomplete tokens (for example, `name` and `email`) and stable `name` attributes to relevant controls. Preserve existing validation and submission behavior.

### 7. The attachment removal control has no accessible name

**Evidence:** `src/pages/Contact.tsx:310-316` renders a button containing only the X icon and does not set visible text or an `aria-label`.

**Impact:** The control’s purpose is not exposed to assistive technology, so a user may hear an unnamed button. This affects WCAG 2.2 **4.1.2 Name, Role, Value (A)**.

**Plan:** Give the button a concise action name such as “Remove attachment” and verify the announced name and focus state.

### 8. The initial loader uses a fixed timer, not application readiness

**Evidence:** `InitialLoadingScreen` is mounted globally at `src/App.tsx:26-28`. It starts a 2.7-second exit and unmounts at 3 seconds regardless of route/data readiness at `src/components/InitialLoadingScreen.tsx:9-16`; a separate generic “Loading page…” fallback is used for lazy routes at `src/App.tsx:28`.

**Impact:** A ready page can remain covered unnecessarily, while a slow route can outlast the branded loader and reveal a plain-text fallback. The loader therefore communicates elapsed time rather than actual readiness.

**Plan:** Coordinate the loader with the initial route and critical assets/data, retain a deliberate minimum only if it still feels intentional, and provide a route-appropriate fallback for later lazy navigation. Check first visit, repeat visit, slow network, and reduced-motion cases.

### 9. Contact entrance and status motion do not honor reduced motion

**Evidence:** `src/pages/Contact.tsx:164-168,303-306,345-362` use Framer Motion `y` movement without `useReducedMotion` or a motion-preference branch. The global CSS reset in `src/index.css:131-133` cannot override Framer Motion’s inline animation values.

**Impact:** People who request reduced motion still receive movement in this route. WCAG 2.2 AA does not make every entrance animation a failure, but honoring the system preference is an important accessibility and comfort requirement; WCAG 2.3.3 is the related AAA criterion.

**Plan:** Use the existing Framer Motion preference hook and replace travel with a simple opacity change or no entrance animation. Check the initial loader and all route-level motion for the same gap.

### 10. Client-side route changes do not move focus to the new page

**Evidence:** `src/App.tsx:29-41` swaps route elements through `Routes`; shared page components render their own `<main>` but there is no shared route-focus manager. `src/components/SEO.tsx` updates metadata but does not itself move focus.

**Impact:** After following a client-side link, keyboard and screen-reader users may retain focus at a control from the previous route while the page content and title have changed.

**Plan:** On successful route changes, move focus to the new page’s main heading (or main landmark with `tabIndex="-1"`) without disrupting normal in-page hash navigation. Verify back/forward navigation as well.

## Low impact / maintenance

### 11. Legacy page components are not registered as standalone routes

**Evidence:** `src/App.tsx:31-33` redirects `/about`, `/skills`, and `/projects` to homepage sections. Separate page components remain at `src/pages/About.tsx`, `src/pages/Skills.tsx`, and `src/pages/Projects.tsx` but are not imported by the route table.

**Impact:** Two versions of the same content can drift, and future UI work may be applied to a page users never reach. This is a maintenance risk rather than a current broken public route.

**Plan:** Decide whether these redirects are the intended information architecture. If so, label the components as legacy or remove them in a later approved cleanup; if standalone pages are intended, register them and update navigation consistently.

### 12. Global heading casing and global link transitions reduce local control

**Evidence:** `src/index.css:73` transforms every `h1`–`h6` to uppercase. Lines 81-84 set `transition: all` on nav links, and lines 89-93 apply 600ms transitions to all links and buttons.

**Impact:** Components cannot preserve natural title case without explicitly overriding a global rule, and unrelated controls inherit slow transitions even when only one property changes. This can make polish and reduced-motion behavior harder to audit consistently.

**Plan:** Define heading casing by component/role and use explicit transition properties and durations for interactive states. Preserve the current visual language where uppercase labels are intentional.

### 13. Not-found content is missing a main landmark

**Evidence:** `src/pages/NotFound.tsx:12-22` renders its heading and return link in a generic `div`, without `<main>`.

**Impact:** Landmark navigation is inconsistent on the fallback route.

**Plan:** Wrap the page content in one main landmark and retain its current clear return-home action.

## Positive observations to retain

- The document declares English and a scalable viewport in `index.html:2,5`; social metadata and descriptions are present.
- Global focus-visible styling exists in `src/index.css:86`.
- Dark and light palettes use semantic theme variables in `src/index.css:6-62`, with dark card overrides in `src/App.css:260`.
- The portrait renderer has a fallback image and its canvas is non-interactive (`src/App.css:704-709`).
- Many home scroll animations are already gated by `prefers-reduced-motion`; preserve that coverage when refining motion.
- The contact form’s visible labels, attachment type/size checks, and submit status feedback are already present.

## Recommended implementation order

1. **Core access and content safety:** replace the About `innerHTML` path, fix the home hash target, add a skip link, name the attachment removal button, and add contact autocomplete metadata.
2. **Keyboard interaction:** complete focus containment/restoration for the mobile navigation dialog and focus the new page after route changes.
3. **Responsive hierarchy:** make the hero title wrap/scale safely and inspect small phones, tablet, desktop, short landscape, and 200% zoom. Review the pinned project showcase with keyboard and reduced-motion settings.
4. **Loading and motion:** align the global loader with actual readiness and make Framer Motion entrances respect `prefers-reduced-motion`.
5. **Consistency and cleanup:** settle the legacy page/redirect plan, refine global heading casing and transitions, and add the missing 404 main landmark.
6. **Verification after approval:** run typecheck, lint, and production build; then conduct keyboard and screen-reader checks, contrast measurements in both themes, browser QA at representative widths, 320px reflow, 200% zoom, and reduced-motion checks. No such validation was run for this audit.

## Implementation follow-up

The user approved implementation on 2026-12-05. The following fixes have been applied in the current source:

- Home navigation now targets the existing hero; About animation keeps React-rendered text as text.
- Shared skip-to-content and route-focus behavior is wired to the route main landmark, including loading, admin, legal, project-detail, and not-found states.
- The mobile navigation now traps focus, inerts the background while open, handles Escape, and restores focus.
- The hero title can wrap below 1024px; contact fields expose their autocomplete purposes and the attachment controls have accessible names.
- The initial loader waits for the initial route to mount, preserves the requested three-second minimum, and has a ten-second failsafe. Lazy route transitions use a skeleton fallback.
- Framer Motion now follows the system reduced-motion preference; contact status and entrance animations also use an opacity-only reduced-motion path.
- Global headings retain their written case, common link/button transitions are shorter, and the 404 route has a main landmark.

**Deferred:** The unregistered About/Skills/Projects component files remain as test surfaces because existing page tests import them and the public route map intentionally redirects those paths to homepage sections. They were not deleted or made into standalone public pages, so the low-priority duplication risk remains documented rather than changing the information architecture or removing test coverage.

**Validation not run:** no browser, screenshot, Chrome, dev server, keyboard/assistive-technology walkthrough, automated accessibility scan, typecheck, lint, build, or tests were run. These should be completed in the follow-up QA pass before treating the changes as verified.
