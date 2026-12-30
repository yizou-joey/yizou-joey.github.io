# Technical Notes

This document describes the stable architecture and build pipeline. Visual
implementation belongs in `css/styles.css`; the shared design guide belongs in
`DESIGN.md`; content conventions belong in `docs/content-schema.md`.

## Architecture

The site is a React-authored, statically rendered Vite multi-page application.
`build/react-pages.tsx` is the published page registry and document renderer:

- `index.html`: homepage and selected research.
- `404.html`: not-found page.
- `design.html` and the `design-*.html` entries registered there: independently
  composed guide pages, including Color, Typography, Space, Material, Links,
  Components, Article, and Principles. Guide content is not generated from Markdown.
- `/blog/<slug>/`: `html/articles/<slug>.html` selects `contents/articles/<slug>.mdx`.
  Vite serves the directory URL directly and writes `blog/<slug>/index.html`.
  The guide links to the short, non-indexed template. Long-form layout checks
  load `scripts/fixtures/article.mdx` through Playwright only, outside the build.
- Project URLs declared in `contents/publications.js`: currently `dodgeui.html`
  and `contextual-recovery.html`, rendered by `src/pages/project.tsx`.

`publications.html` remains a development-only archive shell; it is not built
or populated with publication content. `cv.html` is also a development-only
archive associated with the Education section moved off the homepage and
`contents/education.js`. Neither archive is linked from production navigation
or included in `pageFiles`. Retained archive development handling is separate
from published page rendering; verify it explicitly when changing that support.
Experimental pages are also outside the published registry.

Section content is stored in single-purpose ES modules under `contents/*.js`.
`src/components/content.tsx` and focused `@site/components/*/react` components
render those values. The content modules have no general runtime schema or
field whitelist; components consume recognized fields, while project
validation remains in `build/project-pages.js`. Shared inline-formatting
helpers are available through `@site/components/shared/render` and
`@site/components/shared/date`. Legacy render exports adapt React components
where retained callers need strings; they are not a second page implementation.

`src/styles.css` is the Vite stylesheet entry. It loads Tailwind and then the
shared visual implementation in `css/styles.css`.

## Static Content Pipeline

Published HTML source files are entry markers. Vite's pre-HTML transform calls
`renderPage(fileName)` from `build/react-pages.tsx`, replacing the marker with a
complete document before Vite processes assets. Page structure lives in
`src/pages/*.tsx` and `src/pages/design/*.tsx`, not in root HTML or string
templates. The document is serialized with `renderToString` and an explicit
doctype; this preserves text boundaries needed by the islands' first render.

`build/project-pages.js` selects/validates unique project URLs and metadata;
`src/pages/project.tsx` composes the opening, optional authored details, video,
and citation island. `src/components/site.tsx` composes the common document.
The former template-slot and static-container injection pipeline is removed
from published rendering. Static sections retain useful output markers where
checks or consumers need them.

Content is therefore present in the deployed HTML before browser JavaScript
runs. Crawlers and readers do not need to fetch or interpret source content.
The content modules remain outside `public/` and are not deployed separately.

Guide academic examples use the same data and React components as the homepage;
publication/news/citation specimens live on `design-components.html`, and service
specimens on `design-links.html`. `DESIGN.md` is the companion
implementation guide, emitted as `/DESIGN.md` for download; development serves
it directly and reloads pages when it changes. CSS remains the implementation
source of truth.

## Shared Site Shell

`SiteDocument`, `SiteHeader`, and `SiteFooter` in `src/components/site.tsx`
own the document structure, static theme button, shared resources, copyright,
and explicit update date. The document accepts page type, metadata, additional
head elements, script URLs, bootstrap source, and an analytics option.
`build/react-pages.tsx` reads the theme/transition source and critical CSS,
then supplies them to the document component. Page components supply their
main content, not a second shell. JSX escapes ordinary content; raw HTML is
limited to trusted scripts/styles, inline formatting, and the retained authored
project-details compatibility field.

Static page/component/content edits trigger full-page reloads, not whole-page
React Refresh. Browser islands must receive HTML and props from the same source
generation. No server rendering implementation belongs in a browser import graph.

The homepage marks Home as current. Project, document and error pages link to Home.
Home and error footers include the illustration; project and document footers use the
text-only class. Components preserve the original layout ancestry, including the
404 screen-height stack; other page footers sit outside `.site-shell`.
Only project pages preconnect to YouTube. Metadata and script selection are
composed by the registry and page head components. Render-blocking expectation
hints target homepage publications, project media, and guide content as applicable.
The bootstrap stays before stylesheets to preserve initial theme selection.

## Build and Verification

Responsive design and viewport verification rules are in [DESIGN.md](../DESIGN.md).

- `npm run dev` optimizes source images and starts Vite.
- `npm run build` optimizes images, builds all entry pages, and verifies the
  generated output.
- `npm run check:types` runs `tsc --noEmit`.
- `npm run check` runs type, theme, interaction, project-page, and shared-shell checks,
  then the complete production build. `npm run check:theme` runs theme state
  checks separately. `scripts/check-site-shell.mjs` checks shared structure,
  page variants, resource scope, footer ancestry, and document/component contracts.
- `npm run check:dist` verifies expected pages, static content markers,
  rendered local HTML/CSS references, and the synchronous theme bootstrap and
  toggle in each production page.
- `npm run preview` rebuilds before serving `dist/`.

Build output is written to ignored `dist/`. The deployment workflow runs the
same production build used locally.

Use package scripts rather than invoking bare Vite: TSX configuration imports
require `node --import tsx` and Vite `--configLoader runner`. Node-based checks
that import React render wrappers also use `--import tsx`. Successful type/build
checks do not establish browser hydration, native transition, or real-device
parity; see `docs/react-migration.md` for the acceptance matrix.

## Assets

Deployable files live under `public/files/` and use public-relative references
such as `files/materials/paper.pdf`. Editable image sources live under
`assets/original-images/`.

`scripts/optimize-images.mjs` generates web-ready variants under the ignored
`public/files/generated/` directory before development and production builds.
The distribution check catches rendered references whose target files are
missing from the final output.

## Browser Runtime

Static page composition and noninteractive content have no browser-side React
runtime requirement. Interactive regions use explicit React islands:

- `src/components/island.tsx` marks an existing container (or deliberate
  component boundary) with `data-island` and escaped JSON `data-island-props`,
  rendering its children once on the server.
- `src/client/islands.tsx` dynamically loads the matching component kind and
  calls `hydrateRoot` on that boundary. It reports recoverable hydration errors.
  Only pages with islands request this entry; there is no client router or
  whole-page hydration.
- The publication preview effect initializes its DOM controller and returns
  cleanup. `ServiceList` and `Citation` own their respective behavior lifecycles.
- `PublicationSection` leaves its list static and hydrates only an adjacent
  hidden controller boundary. This preserves native reveal ownership of title
  markers and avoids downloading publication rendering/data just to attach
  preview behavior.

Document-level enhancements remain:

- `js/theme.js` is a classic script emitted by `SiteDocument` after
  charset/viewport and before stylesheets. It sets `html[data-theme]` before
  the first paint, then binds a native icon button at DOM ready.
  `localStorage["site-theme"]` stores `{ theme, expiresAt }` for the user's
  explicit `light` or `dark` choice, valid for two hours after the last manual
  toggle. Navigation and reloads do not extend the expiry. Missing, expired,
  invalid, or legacy plain-string values read the browser's preference on entry.
  Expiry is checked on page initialization and incoming storage events; an open
  page does not change merely because two hours pass. There is no live
  system-theme listener or third mode in the UI. Other tabs synchronize through
  storage events; blocked storage
  does not prevent local changes. Without JavaScript the page stays light
  and the button stays hidden.
- `js/favicon.js` swaps active/idle favicon assets and follows the browser color
  scheme independently of the website appearance preference.
- `js/project-transition.js` is an early document script for native
  `pageswap`/`pagereveal`, incoming compatibility veil state, and shared press
  feedback. The timing audit retained its behavior rather than moving native
  capture into a component effect.
- `js/404.js` provides the 404-page interaction.

`NewsSection` is static. Native `details` exposes older rows without JavaScript;
the no-script fallback preserves access to the first image. `entryPreviews`
keeps thumbnails local to the hovered row, including links. Services reserve
the connector side for the full name. The same-page `entry-viewer.ts` opens
a modal dialog with theme-tinted backdrop blur, focus return and scroll lock.
The [preview loading policy](component-contracts.md) lets nearby rows prepare
the note font and `sticker-view.ts`. Opening one of the
[five paper stickers](sticker-preview.md) can reuse the material request
from its thumbnail or gallery. `entry-sticker.ts` keeps the static image
available until the first rendered frame. The archived spatial study has its
own scrolling controller and fixed sticker stage.

GoatCounter is loaded asynchronously for visitor analytics. None of these
scripts is required for reading the page content.

## Navigation transitions

Same-site navigation between published pages uses a 200ms root fade.
`SiteDocument` emits `js/project-transition.js` and its critical opt-in CSS in every
published page, so native `@view-transition` applies to all of them. Without
cross-document view transitions, a click on a same-origin link schedules a
`navigation-veil` state on the outgoing page: after 150ms a fixed `::after`
layer filled with `--color-page-bg` fades in. Fast navigations finish before
that and never flash it. After 1s the layer fades out and `navigation-progress`
draws a 2px ink hairline, so a slow load keeps the old page visible instead of
a blank surface. The next page starts covered and fades the layer out after its
first frames. The stored handoff and all timers stop after 10 seconds, and a
restored page from the back-forward cache clears the state. Reduced motion
never adds either layer.

Same-site published pages are listed in a `speculationrules` prerender
(`eagerness: "moderate"`) in the shared head, so supporting browsers usually
start the next page on hover. Design guide pages mark `#design-content` with
`<link rel="expect">` and `blocking="render"`, so native transitions capture
rendered content rather than a blank page. The `@view-transition` opt-in is
disabled under reduced motion.

## Theme implementation

The theme button uses Tabler Outline `sun` and `moon`, matching the existing
contact icons' 24px grid, 2px stroke, and rounded caps and joins. It shows the
destination theme: moon on a light page, sun on a dark page. The accessible
name and tooltip describe that action. The paths are inlined without a runtime
icon dependency; their MIT notice is in `public/files/icons/tabler-LICENSE.txt`.
Sources: https://github.com/tabler/tabler-icons/tree/main/icons/outline.

Hover changes only the icon color, without a background fill. Fine pointers
with hover support get a 0.97-scale press response (160ms in, 100ms out,
strong ease-out). Keyboard focus and reduced-motion preferences keep instant
feedback. On a pointer click, browsers with the View Transition API crossfade
the whole page to the new theme over 280ms, without a directional wipe. Matching
cubic segments derived from the Tabler circle and crescent interpolate over
240ms, while the sun rays contract/expand over 180ms and fade over 120ms.
A named button's live snapshot shows this SVG morph independently of the page
crossfade. Browsers without CSS path interpolation use the original icons with a
160ms fade/scale fallback. Only the 20px path repaints during interpolation;
no SVG runtime or animation library is used. Text and
artwork stay sharp and stationary; neither content nor assets are duplicated in
the DOM. The temporary `data-theme-transition` attribute scopes this motion.

Initial paint, storage synchronization, keyboard activation, reduced motion,
and unsupported browsers switch immediately. A second click during capture or
playback skips the transition and applies the latest preference. Deferred
capture callbacks read the current preference so they cannot restore stale
state. While captured elements are excluded from native hit testing, clicks
within the visible button's bounds route to the same toggle handler. Snapshot
failures fall back to the normal theme update.

Education logos keep their original colors on hover. Only the resting
grayscale layer becomes pale in dark mode; no light backing or alternate
artwork is added. The original navy can consequently remain subdued on dark
backgrounds. Reduced-motion mode disables the logo crossfade.
