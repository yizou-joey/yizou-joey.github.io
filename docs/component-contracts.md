# Component Contracts

The site uses one React component architecture for static HTML and explicit
interactive islands. This document maps ownership; CSS remains in
`css/styles.css`, data in `contents/*.js`, and visual rules in `DESIGN.md`.
There is no client router, whole-page hydration, or new UI library.

## Component Map

| Responsibility | Source / consumers | Browser ownership |
| --- | --- | --- |
| Published document, head, header, footer | `src/components/site.tsx`; all routes in `build/react-pages.tsx` | Static structure. Early theme/navigation scripts own document state and button updates; no shell hydration. |
| Homepage and content sections | `src/pages/home.tsx`, `src/components/content.tsx`; homepage and guide specimens | Biography/teaching are static. `NewsPanel` provides news island markup without an extra layout wrapper. |
| Publication rows and project opening/resources/video | `@site/components/publication/react`; home, project, Components guide | `PublicationSection` renders static rows and a sibling behavior-only island. `src/client/publication-preview.tsx` owns the scoped preview controller lifecycle; native reveal owns title markers. Rows, project opening, and video are never hydrated. |
| Service rows and rail | `@site/components/service/react`; home and Links guide | `ServiceList` owns `.service-list` and its tooltip lifecycle. `ServiceRows` is rows only, for a caller that already owns the rail. |
| Citation text and copy control | `@site/components/citation/react`; project pages and Components guide | `Citation` owns its copy lifecycle. Text is rendered statically and remains selectable without JavaScript. |
| News scrolling/stickers | `src/components/content.tsx`, `src/client/news.tsx`; homepage | News island effect initializes/cleans up `js/news-scroll.js`, which coordinates `js/news-sticker.js`. |
| Page registration/serialization | `build/react-pages.tsx`, `build/html-entries.js`, `vite.config.js` | Server/build only. `index.html` and published `html/` files are Vite entry markers; source folders do not change public URLs. |
| Island boundary/loader | `src/components/island.tsx`, `src/client/islands.tsx` | Serializes props, dynamically imports the matching component kind, and hydrates only that boundary. |

Guide page compositions live in `src/pages/design/`. They use the same academic
components as the homepage, not markup scraped from another rendered page.
Legacy `*/render` entry points are server string adapters for compatibility;
they must not enter browser imports. Browser-safe inline helpers are
`@site/components/shared/render` and `@site/components/shared/date`.
Avoid `js/utils.js` in an island: its compatibility exports can pull in server
rendering code.

## Document Versus Component Lifetime

`SiteDocument` accepts `pageType` (`home`, `project`, `document`, `notFound`),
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
an existing layout container; `as="section"` preserves the homepage news panel.
An intentional wrapper must not duplicate a component's own rail.

- News: the boundary is `section#recent-news.profile-news-panel`, containing
  `NewsPanel`. The controller also measures the static biography column and
  writes the surrounding profile minimum height. Preserve that external
  dependency, inline image fallback, scroll position, and managed item states.
- Publications: `#publications-list` contains a static `PublicationList`; an
  adjacent hidden island mounts its controller using the list's `rootId`.
  Preserve selection props, row selectors, preview templates, and the native
  navigation transfer contract.
- Services: the island container encloses `ServiceList`, which supplies exactly
  one `.service-list` rail. Do not put the same class on both. Service inline
  formatting uses tokens rendered as JSX; the first link and its tooltip
  description are explicit nodes, never HTML-string replacements.
- Citations: the boundary encloses `Citation`. `bibtex` and the deliberate
  `headingLevel` variant must match on server/client. Keep canonical text,
  status announcements, hidden-until-ready controls, and HTTP clipboard fallback.

The loader uses `hydrateRoot`, not `createRoot` to replace static content.
Its first component output must match the generated HTML and serialized props.
`Citation`, `ServiceList`, and `NewsPanel` require a stable, document-unique
`instanceId` supplied by the composition and repeated in the island props.
IDs and ARIA references derive from that namespace, not row indexes alone.
Do not generate these IDs randomly or with independent server/client counters.
An implicit React tree-path ID is unsuitable here: server rendering covers the
whole document while hydration starts at separate island roots.

The existing single-instance namespaces remain `project-citation`,
`service-event`, and `news`. Additional instances must use distinct names.
News islands additionally receive their actual container `rootId`; initialization
and cleanup stay within that container and its owning profile layout.
Panels sharing a profile layout reserve their desktop space jointly; removing
one controller releases only its reservation and preserves the other panels.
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
shared preview host). It serves a temporary intercepted fixture with two islands
of each kind, checking hydration, unique ARIA relationships, independent citation
feedback, service focus, and news expansion. Clipboard outcomes are mocked;
this does not validate system clipboard permissions.
