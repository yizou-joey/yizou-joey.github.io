# Component Contracts

The site uses one React component architecture for static HTML and explicit
interactive islands. This document maps ownership; CSS remains in
`css/styles.css`, data in `contents/*.js`, and visual rules in `DESIGN.md`.
There is no client router, whole-page hydration, or new UI library.

## Component Map

| Responsibility | Source / consumers | Browser ownership |
| --- | --- | --- |
| Published document, head, header, footer | `src/components/site.tsx`; all routes in `build/react-pages.tsx` | Static structure. Early theme/navigation scripts own document state and button updates; no shell hydration. |
| Homepage and content sections | `src/pages/home.tsx`, `src/components/content.tsx`; homepage and guide specimens | Biography, teaching and `NewsSection` are static. News uses native `details` for history. |
| Row media | `EntryMedia` from `@site/components/react`; News and Services | One behavior-only `entryPreviews` island per document handles the optional sibling control, supplement and photo viewer. |
| Publication rows and project opening/resources/video | `@site/components/publication/react`; home, project, Components guide | `PublicationSection` renders static rows and a sibling behavior-only island. `src/client/publication-preview.tsx` owns the scoped preview controller lifecycle; native reveal owns title markers. Rows, project opening, and video are never hydrated. |
| Service rows and rail | `@site/components/service/react`; home and Links guide | `ServiceList` owns `.service-list` and its tooltip lifecycle. `ServiceRows` is rows only, for a caller that already owns the rail. |
| Citation text and copy control | `@site/components/citation/react`; project pages and Components guide | `Citation` owns its copy lifecycle. Text is rendered statically and remains selectable without JavaScript. |
| Page registration/serialization | `build/react-pages.tsx`, `build/html-entries.js`, `vite.config.js` | Server/build only. `index.html` and published `html/` files are Vite entry markers; source folders do not change public URLs. |
| Island boundary/loader | `src/components/island.tsx`, `src/client/islands.tsx` | Serializes props, dynamically imports the matching component kind, and hydrates only that boundary. |

Guide pages in `src/pages/design/` provide their own header and sections.
`DesignLayout` renders the main landmark, navigation and content column.
The registry enables the entry preview controller and island loader together
on the Links and Components pages. Both reuse the homepage components.
Legacy `*/render` entry points are server string adapters for compatibility;
they must not enter browser imports. Browser-safe inline helpers are
`@site/components/shared/render` and `@site/components/shared/date`.
Avoid `js/utils.js` in an island: its compatibility exports can pull in server
rendering code.

## Document Versus Component Lifetime

`SiteDocument` accepts `pageType` (`home`, `article`, `project`, `document`, `notFound`),
title, description, additional head content, children, script URLs, bootstrap
source, and an optional analytics flag. Page children provide the main content.
The error footer stays inside `.site-page-stack--screen`; other footers sit
outside `.site-shell`. Header/footer variants, resource scope, and heading
semantics are deliberate contracts.

The theme bootstrap sets `html[data-theme]` synchronously before stylesheets.
The navigation bootstrap registers native `pageswap`/`pagereveal` handlers
before capture and sets incoming fallback veil state before paint. These remain
document-level scripts with their existing behavior after the timing audit;
React effects are not a replacement. See `docs/react-migration.md` for the
specific evidence and separable post-parse responsibilities.

Favicon visibility/system-scheme handling remains a small document enhancer.
Page-level 404 and design-atlas behavior remains scoped by registry script
selection.

## Island Integration

`Island` renders its children once and serializes props into escaped
`data-island-props`, with `data-island` identifying the client loader. Prefer
an existing layout container.
An intentional wrapper must not duplicate a component's own rail.

- Hover input: `@site/components/shared/preview-pointer` samples non-touch
  viewport coordinates once per document, including inside the dialog. Each
  consumer releases its subscription on teardown. News, Services annotations
  and Selected Projects keep separate display state. A boundary event can
  cancel stale work; only movement can begin a hover. WebKit can send a
  same-position move after scrolling, and a first real move can have zero
  `movementX` and `movementY`. Preserve keyboard focus and explicit taps.
  Clear entry previews and service annotations on `pagehide`: a page can
  enter the back/forward cache without losing focus or scrolling.
- Publications: `#publications-list` contains a static `PublicationList`; an
  adjacent hidden island mounts its controller using the list's `rootId`.
  Preserve selection props, row selectors, preview templates, and the native
  navigation transfer contract. Measure placement once for a decoded project
  image; recheck after an asynchronous decode. Idle scroll resets invalidate
  placement without toggling every entry's classes. Guide navigation is a
  hard placement boundary, both in the side rail and above the article.
  On eligible fine-pointer layouts prepare nearby previews at low priority,
  using the same decoded image on activation. Loading never marks a row active.
- Entry previews: mount one hidden `entryPreviews` island with empty props on
  home, Components and Links. `src/client/entry-previews.tsx` delegates to rows
  including newly disclosed history, with no per-row hydration in News. Never
  wrap a row or a link in a control. Use text bounds to start a preview and the
  full row to retain it. Anchor to the venue or role, independent of the
  trailing whitespace and expanded service annotation. The sibling `.entry-trigger` button owns the thumbnail
  and keyboard activation. Only a visible image (or the Note label for a
  text-only supplement) accepts pointer activation. A tap on the date or copy
  reveals the thumbnail; inline links always keep native navigation.
  `entry-preview-layout.ts` measures rendered text and resolves both photo sizes
  against one set of obstacles. Walk only reachable News siblings, stopping
  at the history disclosure. Guide examples use the same final-line anchor
  and protect their own dividers, labels and instructions. CSS owns resting
  sizes and the hover bridge gap.
  Pointer intent and leave delays come from `js/preview-timing.js`. CSS tokens
  shared with Web Animations use unitless milliseconds (`--entry-flight-ms`,
  `--publication-motion-ms`); CSS adds the unit to avoid minifier conversions.
  Keep `-webkit-backdrop-filter` before `backdrop-filter` on the viewer:
  reversing them drops the unprefixed blur from minified CSS. Verify the built
  page as well as the development preview when changing either motion or blur.
  The backdrop's entrance completion enables `data-backdrop-ready`. During
  sticker motion the stationary sections carry the same 7px blur independently,
  avoiding a full-viewport blur on each pointer update. Closing restores the
  original backdrop fade. Reduced motion keeps the backdrop throughout.
  Each request owns its input source and entry bias; sharing image decode work never grants
  an invalidated request permission to change the DOM.
  The service controller alone owns the full-name connector. `entry-viewer.ts`
  reads up to three thumbnails, any additional images from `template.entry-media`
  and the optional note. Optional `thumbnail` sources keep the originals out
  of the initial request set. A failed original can reuse a working thumbnail.
  News uses native lazy loading, including inside closed history. After hydration
  `@site/components/shared/preview-loading` gives service thumbnails, the note
  font, the sticker module and eligible project previews a 320px head start.
  With a hidden tab, data saving or a reported connection of 3G or slower,
  skip speculative requests. Direct activation resolves all its own resources.
  A visible single preview prepares its material or original, and opening
  the certificate gallery prepares both. `preview-images.ts` retains at most
  two such same-origin images, hands them to the viewer and releases unused
  ones on exit. Only a focused sticker allocates a rendering context.
  A caption and its note share the final `figcaption`;
  an identical caption replaces duplicate alt text only on the focused copy.
  One native dialog keeps the same circular button
  throughout. Its accessible name changes from `Close viewer` to `Back to gallery`
  for a selected print; the centered SVG is decorative.
  Every final dismissal restores trigger focus and calls the row controller
  with the landing row or `null`. Only a visible landing gets the return hold.
  Finish an in-flight dismissal on `pagehide` without a return hold. Keep
  an open selection or a return to the gallery inside the viewer.
  Repeated platform dismissals can produce a non-cancelable `cancel` event.
  Release the dialog immediately in that case. An interrupted flight must
  never close a new selection or leave its old thumbnail hidden.
  During the return hold, `data-entry-return` suppresses incidental pointer
  motion for both row and publication previews until deliberate movement.
  If a resize or font load invalidates a landing, recompute it once on close;
  fade out without scrolling if its row has left the viewport. Navigation keys,
  not modifiers or Escape, switch a pointer-opened viewer to keyboard focus.
  Omit failed prints, show one surviving image directly and retain notes when
  no image remains. `tools/sticker/js/caption.js` observes the figure and
  caption contents, including changes from font loading. It adds a tab stop
  only for overflow. With `data-scroll-print`, the dialog scrolls the whole
  print above its reserved footer. Disconnect on selection change or dismissal.
  The `entrypreview` event cancels an outstanding publication preview.
- Services: the island container encloses `ServiceList`, which supplies exactly
  one `.service-list` rail. Do not put the same class on both. Service inline
  formatting uses tokens rendered as JSX; the first link and its tooltip
  description are explicit nodes, never HTML-string replacements.
- Citations: the boundary encloses `Citation`. `bibtex` and the deliberate
  `headingLevel` variant must match on server/client. Keep canonical text,
  status announcements, hidden-until-ready controls, and HTTP clipboard fallback.

The loader uses `hydrateRoot`, not `createRoot` to replace static content.
Its first component output must match the generated HTML and serialized props.
`Citation` and `ServiceList` require a stable, document-unique
`instanceId` supplied by the composition and repeated in the island props.
IDs and ARIA references derive from that namespace, not row indexes alone.
Do not generate these IDs randomly or with independent server/client counters.
An implicit React tree-path ID is unsuitable here: server rendering covers the
whole document while hydration starts at separate island roots.

The existing single-instance namespaces remain `project-citation`,
`service-event`, and `news`. Additional instances must use distinct names.
`NewsSection` also takes an `instanceId` to namespace the section, heading and list.
Legacy string-render adapters retain their historical default namespace for
single-instance compatibility; repeated adapter calls must supply distinct IDs.

Behavior initialization belongs in cleanup-aware effects; teardown must release
listeners, observers, frames, timers, overlays, and animations it owns.
Do not initialize a controller both through an island and a page module.
Do not rerender React over controller-managed mutations without an explicit
ownership handoff. A theme toggle must not remount content.

## Content And Rendering Contracts

1. Plain section data stays in `contents/*.js`. Project validation checks URLs,
   required metadata, DOI, preview and citation provenance.
2. Reusable structure is TSX, called directly by its consumers. Preserve heading
   levels, IDs, landmarks, native links/buttons, and CSS/data selectors.
3. JSX escapes ordinary values. Narrow inline formatting helpers and the
   repository-authored `project.detailsHtml` compatibility field are explicit
   exceptions, not permission to inject whole pages or untrusted HTML.
4. Static pages/sections do not hydrate. Interactive islands receive only the
   props and client code needed for their behavior; page registry, metadata,
   server rendering APIs, and filesystem access stay outside that graph.
5. Useful content is present without JavaScript. Enhancements must not be
   required to reveal biography, publications, news, service text, or citations.

For a reusable component, record inputs/variants, semantic states, accessible
names and relationships, fallback behavior, and representative page consumers.
Do not extract wrappers solely to rename a single static element or support
hypothetical variants.

## Verification

`npm run check` includes TypeScript checks, behavior/structure checks, the
production build, and output/reference verification. Use the package commands:
TSX imports require the `tsx` Node loader; Vite uses `--configLoader runner`.
`scripts/check-site-shell.mjs` retains its name but checks the React document
contract, not removed template slots.

Check shared consumers and variants, escaping, static text/whitespace,
accessible states, no-JavaScript output, and emitted module scope. Inspect
actual serialized HTML for React resource hoisting/preloads and text boundaries;
TSX source order alone is not an output-order guarantee.

In browsers, check hydration errors, single initialization and cleanup, native
navigation/BFCache, all interaction input modes, both themes, and reduced motion.
Build checks alone do not establish visual parity or real Mac/touch-device
acceptance. The pending device matrix is in `docs/react-migration.md`.

For instance isolation, run `node --import tsx scripts/check-component-instances.mjs`
against the running development server (`BASE_URL`, default port 5192 on the
shared preview host). It serves a temporary intercepted fixture with paired citation and service islands
and two static news sections, checking hydration, unique ARIA relationships, independent citation
feedback, service focus, and news expansion. Clipboard outcomes are mocked;
this does not validate system clipboard permissions.
