# React Migration: Static Pages And Interaction Boundaries

## Implemented Architecture

Unified React components author the existing static multi-page site,
preserving its visual output and interactions. React is a build-time rendering
tool for static content, not a prerequisite for reading it.

- The build renders shared shell, content sections, project pages, and guide specimens from
  reusable React components into complete HTML during development/build.
- Keep native document URLs, links, refresh, history, and browser scroll
  restoration. Do not introduce a CSR SPA, client router, or new UI library.
- Static page compositions ship HTML, not their runtime React or whole-page
  hydration. Explicit publication, entry preview, service, and citation islands hydrate
  their interactive components and own controller initialization/cleanup.
  Publications use a behavior-only sibling island; the list itself stays static.
- Preserve `contents/*.js` as content data and existing public component
  contracts. Use one component implementation per shared fragment; avoid a
  parallel string-renderer implementation that can drift from JSX.
- Preserve existing CSS families, exact wrapper structure, heading levels,
  IDs, classes, data attributes, accessible names, resource paths, and page
  script scope. This is an architecture migration, not a design revision.

`DESIGN.md` governs visual acceptance; `css/styles.css` remains the styling
implementation. No UI library or CSS redesign is part of this migration.
`docs/technical-notes.md` and `docs/component-contracts.md` describe the current
pipeline. Publication/news/citation specimens live on `design-components.html`
and service specimens on `design-links.html`. Retained CV/Publications archives
are not production entries; deferred Chinese-site work is outside this migration.

### Current Source Map

- `build/react-pages.tsx`: page registry, metadata composition, bootstrap
  source loading, and full document `renderToString` serialization with doctype.
- `src/components/site.tsx`: shared document/head/header/footer and page-type
  ancestry/resource variants.
- `src/pages/*.tsx`, `src/pages/design/*.tsx`: real React page compositions.
  `index.html` and published `html/` files are Vite entry markers, not templates to edit.
- `src/components/content.tsx` and focused `@site/components/*/react` exports:
  shared content components; inline helpers use browser-safe package entries.
- `src/components/island.tsx`: static island container and serialized props.
  `src/client/islands.tsx`: per-kind imports and boundary hydration.
- React effects own preview controller lifecycles and service/citation
  behavior. The original DOM controllers expose cleanup-aware initialization;
  the historical top-level module limitations below describe the baseline,
  not the migrated lifecycle.
- `js/theme.js` and `js/project-transition.js` remain document-level early
  scripts with their existing behavior. Their prepaint/reveal responsibilities
  justified retention; it was not a blanket decision to keep all interaction
  code outside React.

The package commands use `node --import tsx` and Vite `--configLoader runner`;
`npm run check` now includes TypeScript. Do not import server string adapters or
filesystem/build modules into islands. React serialization can hoist resources
and insert image preloads: inspect final output, not only TSX source order,
when checking bootstrap timing and asset scope.

### Hydration And Development Details

- The browser's `template.content` is an inert document fragment, not ordinary
  React child nodes. Publication preview templates use a narrowly escaped image
  payload through `dangerouslySetInnerHTML`, allowing the controller to prepare
  nearby images only when hover previews fit. Direct interaction also starts
  decoding if needed. The final list stays outside hydration:
  `PublicationSection` renders the list and a hidden sibling controller boundary.
  Native `pagereveal` may mark titles before the controller mounts without an
  attribute-ownership conflict. No hydration warnings are suppressed.
- Hydrated service images use `publicAssetPath`, giving SSR and client the
  same root-relative URL spelling after Vite's development HTML transform.
- `IslandData` types connect server props and browser loaders. Props are JSON
  encoded in a React-escaped attribute; do not construct inline JavaScript from
  authored content.
- A services island inside the centered homepage section uses the existing
  `.section-rail-l2` primitive. This prevents its boundary from shrink-wrapping
  the inner service component; the shared service component still owns its rows.
- Vite's configuration runner tracks imported page, content, and package files
  and restarts the configuration when they change. The reload therefore receives
  freshly evaluated static components, not stale config module state. Bootstrap
  scripts and critical CSS read from disk are separately watched for full reload.
- `npm run check:browser` uses Playwright Chromium against an already-running
  build (`BASE_URL`, default development-machine-only `http://127.0.0.1:5193`).
  Install its browser with `npx playwright install chromium` when needed.
  External embeds and analytics are stubbed in this deterministic first-party
  check; it is not an external-service or physical-device acceptance test.
  Use comma-separated `ROUTES` and `SCENARIOS` for focused follow-up checks
  instead of repeating the full matrix after a localized fix.

## Historical Source Audit And Integration Rationale

Source audit baseline: `df18f7c` on `codex/react-architecture-review`.
The following theme/navigation/favicon/news/preview subsections describe that
pre-migration revision and its proposed integration boundaries. References to
the former shell/template injection and top-level modules are historical
evidence, not instructions to restore that architecture. The current source
map above supersedes those implementation locations. The audit itself did not
run browser tests, capture screenshots, or verify a physical Mac/phone/tablet.

### Theme: Separate First-Paint State From Control Binding

In `js/theme.js`, the first IIFE reads the entry-time system preference and
valid stored preference, then calls `applyTheme()` synchronously before binding
controls. `build/site-shell.js` emits the bootstrap after charset/viewport;
`vite.config.js` inlines it as a classic script before stylesheets.
That ordering is deliberate: `html[data-theme]` must exist when the initial
styles are applied. A component effect, even a layout effect, cannot promise
execution before the browser's first paint of already-delivered static HTML.
Hydration must not overwrite that attribute with a server-assumed light theme.

The remainder does not have the same first-paint requirement:
`bindControls()` runs at `DOMContentLoaded` (or immediately if parsed),
updates labels/titles, binds clicks, and reveals `[data-theme-toggle]`.
The document service owns `data-theme`, `data-theme-transition`, preference
storage, the active view transition, and the controls' action labels/visibility.
The static header component owns the button/SVG structure and hidden fallback.

Preserve these existing semantics when separating initialization:

- `site-theme` stores `{ theme, expiresAt }`, expiring two hours after a manual
  toggle. Navigation does not renew it. Invalid/expired records use the
  entry-time system preference; an open page does not automatically expire.
- There is no live system-theme listener. Storage events synchronize tabs;
  blocked storage still permits local toggles.
- Pointer clicks may use `startViewTransition`; keyboard, reduced motion,
  initial state, and storage updates apply immediately. Repeated clicks skip
  the pending transition. Deferred callbacks read the latest preference.
- The temporary document click handler routes hits inside the visible
  button's snapshot bounds to the same toggle operation. Replacing this with
  only a React button handler would lose that interruption behavior.

**Boundary:** retain synchronous preference resolution/application in a small
head bootstrap. A document-scoped theme service can expose the existing
toggle/subscription behavior to a control island after parsing. Do not create
independent bootstrap and island theme stores. Keeping the existing combined
script for the parity pass is valid, but its control code is not inherently
prepaint-critical.

### Navigation: Register Before Reveal, Capture Before Awaiting Ready

`js/project-transition.js` has three responsibilities with different timing:

1. **Native cross-document transitions:** the head script registers
   `pageswap` and `pagereveal` listeners synchronously. The reveal handler sets
   `project-arriving` or `project-return-arriving`, and marks the return title,
   before awaiting `transition.ready`. Those classes select snapshot names in
   the critical CSS: `dodgeui-image` and `project-title`. Assigning them after
   capture, or registering the listener in a deferred component mount, can
   miss the reveal/snapshot boundary. After `ready`, the handler animates title
   pseudo-elements using measured font-size ratio/height; this is intentionally
   later work. The bootstrap CSS also opts into native navigation transitions
   before the external stylesheet loads.
2. **Compatibility veil:** only without native swap/reveal support, the
   bootstrap reads the incoming `dodgeui-veil` handoff and sets the covering
   classes synchronously. Arrival then waits for DOM readiness and two animation
   frames before uncovering. Moving the initial covering state to an island
   effect risks painting the destination uncovered first. Outgoing delegated
   clicks and timer management can be a later document service: cover after
   150ms, replace the cover with progress after 1s, clear after 10s, and clear on
   BFCache restoration. Preserve ordering if these responsibilities are split.
3. **Touch press feedback:** the last IIFE adds/removes `is-touch-pressed` on
   `.publication-bracket-links a`, cancelling after movement over 8px,
   pointer release/cancel, blur, pagehide, or scroll. It neither needs prepaint
   execution nor owns page navigation. It can be a shared delegated
   post-parse enhancement with passive pointer listeners.

The native service owns root transition classes/data attributes, temporary
`data-project-return-target`, transition animations, and session transfer
records. It reads static `.project-title`, `.project-image-frame`,
`.publication-project-link`, and `.publication-title-serif` nodes.
These nodes must already be present in generated HTML, with stable selectors.
Keep the shell's design-page `rel="expect"` / `blocking="render"` hint and
existing speculation rules; component hydration is not their replacement.

Transfers are valid for five seconds and checked against destination/source.
Only a click-prepared visible preview can supply the shared image; history
forward must not manufacture one. Return-title motion depends on both titles
being visible. Other eligible navigations use the root fade.
Generation checks and finished-transition cleanup protect BFCache state;
`pageshow` must not reset an active native reveal. Do not add unload handlers,
intercept browser history, or change `scrollRestoration`.

**Boundary:** keep early registration, incoming veil initialization, and
critical CSS in the document shell. Snapshot capture and its cleanup belong
to that document service, not to a component lifetime. Press feedback and
ordinary event binding may be extracted without making the entire file an
immutable exception.

### Favicon: Document Enhancement, Not Prepaint Theme Code

`js/favicon.js` finds the static head's `[data-dynamic-favicon]` and changes
only its `href`. It listens to `visibilitychange` and live browser
`prefers-color-scheme` changes, including the older `addListener` fallback.
This intentionally differs from the site's entry-time theme fallback:
website theme selection does not determine the favicon.

The existing module runs after parsing; there is no source evidence that it
requires parser-blocking execution. Keep the static icon and its data asset
mapping in the head component, with a small document-scoped enhancer.
A React-managed head must not reconcile over its `href` mutations.

### News: A Measured Island With An External Layout Dependency

`js/news-scroll.js` reads the profile layout/main column and owns news region
size, scroll position, scrollability classes, item `hidden` states, region
ARIA/tabindex, control labels/expanded state, and `--news-item-block-size`.
It also writes the enclosing `.profile-intro-layout` minimum block size:
the ownership boundary is wider than just the news button.

Initialization queues layout in `requestAnimationFrame`, remeasures after
fonts/images load, and observes the main column/list with `ResizeObserver`.
It uses the shared `56.25em` breakpoint. Desktop sizing preserves the leading
item across measurement, budgets against the biography column and
`--space-48`, and supports scrolling to older/latest items. Mobile starts with
two items and expands/collapses. This is post-layout work, not prepaint code.

`js/news-sticker.js` appends a `.news-sticker-stage` to the shell, clones and
decodes inline images, and owns stage children, hover/keyboard classes,
timeouts, and WAAPI animation state. Inline images remain the fallback until a
replacement decodes. It predicts a button-scroll destination and settles
manual scrolling via `scrollend` or an 80ms timer. Keyboard changes are
immediate; reduced motion still permits the existing opacity-only swap.
Do not silently substitute a different reduced-motion behavior during parity.

**Boundary:** use a static News component plus one measured enhancement
controller with explicit references to the layout/main column. The controller
can become an island initializer; do not hydrate the same list while it
mutates visibility, inline sizing, and appended stage children. A later
React-owned island must take over those writes atomically and provide cleanup
for observers, listeners, queued frames, timers, and animations. Theme toggles
must not remount news or reset position.

### Publication Preview: Dynamic Overlay And Navigation Handoff

`js/publication-preview.js` reads static publication rows and
`template.publication-preview-source`, creates one `aria-hidden` body overlay,
and owns cloned frames/images, active row classes, placement animation,
decoding caches, timers, and input mode. Its layout helper is separate in
`js/publication-preview-layout.js`. It measures header/rows/viewport and
responds to ResizeObserver/font events, scroll, blur, and visibility changes.
There is no first-paint requirement for this optional overlay.

Preserve 75ms initial pointer intent and 150ms leave delay, immediate keyboard
and reduced-motion presentation, Escape dismissal, eligibility/placement
checks, and protection of the active paper. Resource-link focus can show the
preview; do not reduce keyboard support to only the project link.

The delegated project-link click handler prepares a warm, placeable image,
writes `dodgeui-transition`, and performs native `location.assign`.
Cold/broken images, modifiers, keyboard activation, or ineligible layouts
retain normal navigation. `pageshow` clears the navigating lock and preview.
Return navigation suppresses preview until pointer movement or Tab clears
`project-returned`; that class is shared with the early transition service.

**Boundary:** static publication components own row/template markup. A preview
island owns the overlay and explicitly reserved row state classes. Its
handoff contract with the document transition service must remain intact.
React could own an isolated overlay root, but must not recreate the whole
publication list or erase transition state. Use one initializer per document;
the existing top-level modules do not provide teardown and cannot safely be
wrapped in repeatedly mounting effects without refactoring.

## Baseline And Acceptance Procedure

1. Preserve an immutable baseline at the audited commit in a separate checkout
   if needed. Record revision, dependency lock, browser/version, OS, fonts,
   viewport, DPR, input method, motion preference, storage state, and origin.
   Capture generated route inventory, static HTML, screenshots, computed
   styles, element bounds, and interaction recordings before comparing the
   migrated build. Normalize only known serialization differences; retain text
   whitespace, citation indentation, wrapper/layout structure, IDs and ARIA.
2. Run `npm run check` and `git diff --check` on the completed migration.
   The check includes theme, preview, tooltip, project-transition, project-page,
   shell, production build, and rendered-reference checks. Update
   implementation-coupled assertions to the new component boundary without
   deleting observable contracts. Source assertions/mocked events alone do
   not prove native snapshot timing or visual parity.
3. Inspect generated HTML with JavaScript disabled: all authored content,
   navigation, project media/citation text, and guide specimens must remain
   readable. Confirm hidden enhancement controls and static favicon fallback.
   Inspect emitted entry chunks/network requests: static content must not pull
   in React client runtime, hydration, or source content modules.
4. Compare every published page in light/dark and reduced-motion modes at
   402 × 874, 820 × 1180, and 1280 × 832; include 320px reflow and both sides of
   37.5em, 56.25em, and 64em where applicable. Inspect full rows, text baselines,
   wrapping, image occupancy, focus and overflow, not isolated icons.
   Include DESIGN's real default-font sizes 16/20/24/32px, page zoom
   125/150/200/400%, and text-spacing overrides.
5. Exercise theme first paint on cold/warm loads with stored light/dark,
   invalid/expired preferences, blocked storage, rapid pointer clicks,
   keyboard activation, and cross-tab storage changes. Verify independent
   active/idle favicon and live system-scheme changes.
6. Exercise project entry/return with visible and absent previews, wrapped
   titles, direct URLs, refresh, back/forward and BFCache, prerender activation,
   stale handoffs, storage failure, and slow navigation. Inspect snapshot
   names and transition diagnostic attributes during capture. Check both a
   native cross-document implementation and a genuinely unsupported browser;
   verify reduced motion, veil/progress deadlines, and preserved scroll.
7. Exercise native news expansion/collapse with and without JavaScript, resizing,
   image/font completion, sticker hover/focus and reduced motion.
   Exercise preview warm/cold/broken images, keyboard/Escape, touch versus
   fine pointers, placement near viewport edges, and return suppression.
   Also retain service-tooltip, citation-copy (including insecure HTTP
   fallback), guide controls, and 404 interactions in family-wide acceptance.

## Verification Status And Remaining Device Work

The source audit and React implementation mapping are recorded here.
Final build, browser checks, local loading-cost measurements, and their limits
are recorded in [React Validation](react-validation.md). The complete
`npm run check` and the 60-route/scenario Chromium check passed. Automated
results do not establish physical-device acceptance.

Real Mac browser verification and real touch phone/tablet verification remain
open, including browser back/forward gestures, touch press cancellation,
mobile chrome/visual viewport, real font/zoom settings, and tab favicon state.
Desktop viewport emulation does not settle these checks. Record browser
version, input, layout viewport and `visualViewport` for each device.

Follow `docs/remote-preview.md`: use direct HTTP over the server's Tailscale IP
and an inspected, worktree-specific strict port in a named tmux session.
Confirm resources and hot updates from the remote browser; an HTTP 200 or a
server-side screenshot is not Mac-side acceptance. Keep existing servers
running. Do not infer that the documented main preview serves this migration
branch, or reintroduce HTTPS/proxying as part of this work.
