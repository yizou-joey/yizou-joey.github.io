# Repository Guidelines

## Project Structure & Module Organization

This repository is a Vite-powered static multi-page academic website authored in React TSX. `index.html` and published files under `html/` are Vite entry markers, not page templates. `html/design/` groups guide entries, `html/projects/` groups project entries, and `html/404.html` is the error entry. `build/html-entries.js` maps these sources to root-level public URLs. Blog entries in `html/articles/<slug>.html` pair with `contents/articles/<slug>.mdx` and publish at `/blog/<slug>/`. `html/archive/` holds development-only CV, publications and spatial-study documents. `build/react-pages.tsx` registers and renders `src/pages/*.tsx` and `src/pages/design/*.tsx`; `src/components/site.tsx` owns the document, head, header, and footer. Edit section data in `contents/*.js`; authoring conventions are in `docs/content-schema.md`. Reusable React components live in `src/components/` and `packages/site-components/`. Design tokens and component styles remain in `css/styles.css`; `src/styles.css` is the Vite CSS entry point. Put deployable files in `public/files/` and image sources in `assets/original-images/`. Build output is generated in `dist/` and must not be committed.

Static page composition does not hydrate or ship its React code. Only explicit `Island` boundaries (`src/components/island.tsx`) hydrate through `src/client/islands.tsx`: publication previews, entry previews, service tooltips, and citation copying. Recent News uses static rows and native disclosure. One behavior-only `entryPreviews` island per participating page handles News and Services media. Keep navigation and the service underline/full-name interaction independent of row previews. Keep browser imports on focused component/helper exports, never server render wrappers. `js/theme.js` and `js/project-transition.js` remain early document scripts for prepaint and native reveal timing; do not move them into component effects. Preserve native MPA navigation, existing CSS, and useful no-JavaScript HTML; do not introduce a client router or UI library. See `docs/react-migration.md` for timing evidence and acceptance limits.

Publication rows remain outside hydration: `PublicationSection` renders them statically and mounts a sibling behavior-only island scoped by `rootId`. Native `pagereveal` owns temporary title attributes, so do not hydrate that title subtree or suppress its warnings. Normalize hydrated image URLs with `publicAssetPath` to match Vite's root-relative dev output. Keep dynamic entries narrow so build-only components do not enter client chunks.

`tools/sticker/` must also work when copied and opened via `file://`. The site shares `caption.css` and the classic caption, sheet, flip, lighting and renderer scripts. Keep the standalone controls, source images and generation code out of client bundles. `js/sticker-prints.js` maps the print IDs to paper and material paths; `scripts/sticker-images.mjs` uses the source locations documented in `docs/sticker-preview.md` and checks the offline captions, notes and font. Preserve the offline copies.

## Build, Test, and Development Commands

- `npm ci` installs the exact dependencies from `package-lock.json` (CI uses Node 26).
- `npm run dev` optimizes images, then starts the Vite development server.
- `npm run check:types` checks the TypeScript component/build contracts.
- `npm run check` runs type, behavior, structure, complete production build, and rendered-reference checks.
- `npm run build` optimizes images, creates the production site in `dist/`, and verifies generated pages and local asset references.
- `npm run preview` rebuilds and serves the production output locally.
- `npm run optimize:images` regenerates optimized assets under `public/files/generated/`.
- For changes to shared stickers, run `npm run check:stickers`, then use `BASE_URL` for the corresponding server with `npm run check:sticker-viewer` (site) or `node tools/sticker/scripts/check-interaction.mjs` (standalone). Both browser checks accept `BROWSER=chromium`, `firefox` or `webkit`. Verify offline opening if shared files or loading paths change.

Use the package scripts: Vite runs with `node --import tsx` and `--configLoader runner` so the configuration can import TSX page components. Node checks that import render wrappers also require the `tsx` loader.

## Remote Preview and UI Verification

- Follow `docs/remote-preview.md`. Default to direct HTTP via the server's Tailscale IP and explicit port; label loopback URLs as development-machine-only. Serve HTTPS was rolled back after Mac-side access/resource issues; do not reintroduce it without a request.
- Run Vite with `--host 0.0.0.0` in a named tmux session and a fixed `--strictPort` port. Use separate ports for concurrent worktrees; page resources and WebSocket hot updates share that origin.
- Before reusing a port, inspect its process and working directory. Keep the requested preview running; do not stop other sessions' servers. Record current machine/port assignments in `/home/joey/dev/website/README.md`.
- Confirm page routes, assets and hot updates through the shared remote URL. Distinguish server-side verification from actual Mac browser verification; a localhost HTTP 200 is not sufficient.
- Before tuning UI spacing, inspect computed styles and element bounds. Check baselines, image occupancy and the entire surrounding row at desktop/mobile widths, rather than judging an icon or label in isolation.

## Coding Style & Naming Conventions

Use ES modules, two-space indentation, semicolons, and double quotes in JavaScript. Prefer `camelCase` for functions and variables, `UPPER_SNAKE_CASE` for exported constants, and kebab-case for semantic CSS classes. Before changing UI, inspect and reuse the tokens and semantic class families in `css/styles.css`, the implementation source of truth. `design.html` is an independently composed visual reference, not generated from Markdown; keep it and the companion `DESIGN.md` implementation guide aligned with CSS. Do not add inline styles, arbitrary Tailwind values, or raw layout utility classes to HTML. Content modules export plain arrays or strings; use ISO `YYYY`, `YYYY-MM`, or `YYYY-MM-DD` dates and public-relative asset paths such as `files/materials/paper.pdf`.

All site and design-guide content must follow `DESIGN.md`. Before adding or changing text, markup, or styles, find the matching rule there and use its named class. If no rule covers the role, do not invent a local style in the page: propose the rule and its class to the user, then record it in `DESIGN.md` together with the change, so the CSS, the guide pages, and the spec stay consistent.

Before changing a style, inventory its semantic behavior family across source entries, renderers, shared styles and overrides, and final build pages. Promote an accepted experiment back to its shared primitive and remove temporary scopes; document exceptions by responsibility rather than copying states into each page. See `DESIGN.md` for the link family map.

## Design Decisions And Communication

- Distinguish explicit user requirements and confirmations, choices made by the assistant, and inferred preferences. State which aspects of an external reference apply. Keep inferred preferences provisional and promote only confirmed general principles to shared guidance. Approval of one implementation leaves its parameters local to that context.
- Record material trade-offs as they arise: the reader's task, the choice and its scope, why it fits, and the alternatives actually considered. Distinguish experiments, discussion, user rejections and later suggestions. Keep the reasons for rejected options and revisit them only when the constraints change.
- Keep progress updates to meaningful changes. At delivery, briefly list each unprompted design decision with its alternatives and rationale. Separate the intended outcome from current parameters and exceptions, and distinguish automated browser checks from physical-device verification.

## Testing Guidelines

There is no unit-test framework or coverage threshold. Run `npm run check` before merging; it includes `npm run build`, so a separate build is unnecessary unless subsequent changes require another validation. For visual or interaction changes, inspect all published pages at desktop and mobile widths, test light/dark favicon behavior when relevant, and verify `prefers-reduced-motion: reduce` states. Confirm generated `dist/*.html` contains the expected static content.

For a shared behavior, verify each kind of instance across affected pages, single and wrapped lines, input methods, themes, and reduced motion as applicable; a screenshot of the current page alone is not family-wide acceptance.

### Interaction Intent And State Restoration

For each interaction, identify the action that warrants feedback and the state that should persist. Follow `DESIGN.md` under Accessibility And Motion. Include regression checks for unintended triggers as well as successful activation:

- Check first load, ordinary reload and reload immediately after an action. Open a shared fragment link, scroll away, then reload the same URL. Preserve the fragment and native scroll restoration; the site must not repeat the jump or highlight.
- Exercise Back and Forward between fragments and across pages. For example, follow a reference, return via its number, then use Back and Forward. Neither history step should replay the highlight. Check the back/forward cache where available and distinguish a confirmed restore (`pageshow.persisted`) from a fresh load or a simulation.
- Keep the pointer still while closing an overlay, loading fonts, resizing and reflowing content. Check that layout changes and restored focus cannot independently open a preview or replay feedback.
- Observe the transition as well as the settled page for brief highlights, unexpected focus changes, scripted scrolling or stale confirmations. Verify the first deliberate pointer, touch and keyboard actions after restoration still work, with visible keyboard focus. Never suppress focus indicators globally to pass these checks.

## Commit & Pull Request Guidelines

Use short-lived branches for delivery goals, not for individual requests, conversation turns, or independently reviewable steps. Before editing, inspect the current branch, working tree, and commits relative to `main`. Reuse the current branch when a task continues its unmerged goal or depends on its changes. Record meaningful development steps as separate commits within that branch. Conversation boundaries do not determine branch boundaries.

Create a new branch only when a goal needs to be merged, deferred, or abandoned independently, or when the user explicitly requests one. Start independent goals from the latest `main` using `codex/<goal>` names; check remote updates before branching. Do not create branches from unmerged feature branches by default. If dependent changes require separate delivery stages, first establish their dependencies and merge order. If unrelated work must proceed before the current goal is ready, isolate it in a separate worktree.

Chinese-site work is deferred. Preserve `codex/chinese-typography` for future reference, but do not resume it, merge its changes, or include Chinese-site updates in ordinary tasks unless the user explicitly requests them. The deferred branch is not a starting point for new work.

Read-only tasks do not require branches. Do not automatically discard, stash, or commit existing changes just to switch tasks. Small text or link fixes may go directly to `main`; fixes that continue the current branch's goal should remain on that branch.

Before merging, run the required checks and optionally consolidate trial-and-error commits while preserving meaningful development steps. Merge with `git merge --no-ff <branch>` and name the delivery goal in the merge message. Delete completed branches after confirming they are merged. Start the next goal from the updated `main`; do not rewrite existing `main` history for visual consistency. Use `git log --first-parent --oneline main` to review delivery milestones. A long-lived `develop` branch and a PR for every change are not required.

Recent history uses short, imperative summaries such as `Add Sharp image optimization pipeline` and `fix animation in reduce motion settings`. Keep each commit focused and describe the observable change; avoid vague messages such as `refine`. Pull requests should explain the intent and affected pages, link any issue, report `npm run check` results (including the production build), and include before/after screenshots for visual changes. Do not commit `node_modules/`, `dist/`, temporary files, or generated images outside the designated generated directory.
