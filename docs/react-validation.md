# React Migration Validation

## Scope And Baseline

- Baseline: `df18f7c`, preserved under `/tmp/opencode/react-baseline`.
- Baseline `npm ci && npm run check`: passed before comparison.
- Migration: static React multi-page output on `codex/react-architecture-review`.
- Production preview: `http://100.97.164.37:5193/`.
- Development preview: `http://100.97.164.37:5192/`.
- These are server-side/browser-automation results, not physical Mac acceptance.

## Automated Checks

`npm run check` passed: TypeScript, theme state, preview placement, service
interaction/lifecycle, native-transition simulation, project metadata and
clipboard fallback, shared shell, production build, and local asset references.
`git diff --check` passed.

`BASE_URL=http://100.97.164.37:5193 npm run check:browser` passed all 60
route/scenario combinations: 12 published pages at desktop light, desktop
dark/reduced motion, mobile light/reduced motion, 320px mobile dark, and
JavaScript-disabled mobile. It checks hydration and first-party failures,
overflow, static content, inert preview payloads, citation feedback/copy
fallback, and mobile news control state. The current two-item news dataset
does not require expansion, so these runs do not establish expand/collapse
coverage with a longer dataset. External analytics and embeds are stubbed.

The shared Tailscale HTTP origin is not a secure context. Its browser runs
exercise selection-based copying with mocked `execCommand` outcomes, even when
the fixture mode is named `success`; mocking `navigator.clipboard` does not
make the secure API branch reachable. `scripts/check-project-pages.mjs` separately
covers Clipboard API success/rejection using a simulated secure context.
Running the browser check on a secure origin would exercise the mocked API
branch, not real clipboard permissions. These results do not establish real
Clipboard API/permission acceptance or YouTube delivery.

The development-origin audit also passed all 12 routes and connected the Vite
WebSocket. Its network graph contained no page compositions, filesystem/build
modules, or React server renderer. An isolated runner fixture demonstrated
updated static HTML and reload after both TSX and imported content edits.
The repository's service-rail edit was subsequently visible through the shared
development origin (the measured host expanded from 465px to 770px at an
819px viewport).

## Visual And Navigation Comparison

The pre-final-boundary production build passed 96 cases (12 pages × two
viewports × two themes × two motion preferences). All cases had matching
document dimensions and behavior, no hydration/page/request errors, and no
overflow. Glyph text/geometry was identical in 88 cases; the remaining eight
are the intentional guide wording update from “renderers” to “components.”
76 screenshots were byte-identical; remaining pixel differences were that
wording, the external YouTube play button, and tiny theme-icon rasterization
differences. Native home/project/return/history sequences matched baseline.

Development-mode navigation exposed two additional ownership differences:
Vite's root-relative image attributes and early return-title markers. The final
implementation normalizes image URLs and leaves publication rows outside
hydration, activating a sibling preview controller instead. Focused development
checks then passed homepage/Components-guide initialization, preview open/
dismiss, native entry/return/back/forward and reduced motion, with no hydration
warnings or page errors and no duplicate controllers. One reduced-motion dev
arrival was classified as reload rather than push; subsequent navigation
behavior matched. The full screenshot matrix was not redundantly repeated
after these boundary-only fixes.

The final `npm run check` passed again after those fixes. A focused production
run (`ROUTES=/,/design-components.html SCENARIOS=desktop-light`) passed both
changed routes. Final emitted client chunks contain neither biography/teaching
markup nor project-heading/video renderers; the publication chunk contains only
the controller and its placement algorithm. Homepage HTML reduced from 49.10 KB
in the intermediate build to 43.07 KB (11.17 KB gzip) after removing serialized
publication data from the behavior-only boundary.

Headless navigation runs did not establish real BFCache restores (`persisted`
remained false); simulated BFCache coverage in the source checks is separate.

## Loading Cost Sample (Before Final Boundary Narrowing)

A small diagnostic compared the homepage using fresh Chromium contexts at
402 × 874, reduced motion, 4× CPU throttling, loopback HTTP, no network
throttling, and stubbed external requests. Three runs per build:

| Metric | Baseline | React |
| --- | ---: | ---: |
| Median observed LCP | 240 ms | 284 ms |
| Observed CLS | 0 in all runs | 0 in all runs |
| Median total long-task duration | 118 ms | 162 ms |
| Loaded external JS, decoded bytes | 19,023 | 258,113 |

This is a local diagnostic, not field Core Web Vitals, INP, or a mobile-network
benchmark. Inline bootstrap scripts are not included in the external-JS count.
React adds real runtime bytes to interactive pages; static guide/error pages do
not load the island entry. The final boundary narrowing removes publication
rendering/data and biography/teaching implementations from the client graph.
The measurements above predate that reduction and were not rerun as a redundant
benchmark. Content remains readable before the runtime loads and without
JavaScript.

The emitted CSS asset is unchanged from the baseline
(`favicon-2l-j4Vgl.css`, 86.98 KB / 16.51 KB gzip).

## Follow-up: JSX Services And Multiple Instances

Service links and descriptions now render as JSX instead of HTML-string
replacement. Citation, Service, and News use explicit composition-supplied
instance IDs; news controllers are scoped to their container and coordinate
space reservations when a profile layout is shared. News CSS also targets
`[data-news-list]`, retaining archived ID selectors. Consequently the CSS hash
reported for the original migration above no longer describes this follow-up.

All checks in `npm run check` passed across the initial run and its continuation:
the initial run stopped at an outdated service-props assertion, which was updated;
the remaining project, shell, build and dist checks then passed. Already-passing
checks were not redundantly repeated. `git diff --check` passed.

The dedicated `check-component-instances.mjs` fixture passed six hydrated
islands: independent citation text/feedback/timers, service ARIA/focus behavior,
and independent mobile news expansion. The scoped news audit additionally
checked shared-layout reservations and cleanup/remount. A focused production
browser run passed eight cases (home, Components, Links, DodgeUI at desktop light
and mobile light/reduced motion). No full screenshot matrix was repeated.

## Follow-up: Organized HTML Entries

Secondary HTML sources now live under `html/design/`, `html/projects/`, and
`html/archive/`, with the error entry at `html/404.html`; only `index.html`
remains at the repository root. Development middleware serves the original
public URLs; the build emits the same root-level HTML names through `emitFile`.

Type, behavior, project and shell checks passed. The initial build exposed a
Rolldown asset-emission incompatibility and an old source-path assertion; both
were fixed, then the production build and dist-reference checks passed.
All 12 development routes passed the single desktop browser scenario; the
three archived URLs also loaded without first-party HTTP or page errors.
No visual matrix was repeated for this source-only organization change.
Browser reports, results and blob artifacts are ignored; reusable checks stay
tracked. This checkpoint is intended for local branch storage, not deployment.

## Remaining Device Acceptance

Mac Safari and physical touch devices still need review: native transition
snapshots, browser history gestures, real text/zoom preferences, clipboard
permissions, and visual viewport behavior. Use the production preview above;
do not equate these automated checks with physical-device acceptance.
