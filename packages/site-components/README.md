# `@site/components`

Private React workspace for shared site components. React and React DOM 19 are
peer dependencies supplied by the application. Source exports include TSX; use
Vite for browser/server builds and `tsx` for Node-side legacy rendering scripts.

## React API: `@site/components/react`

Focused imports are also available from `@site/components/citation/react`,
`@site/components/publication/react`, and `@site/components/service/react`.
Prefer these in island browser entries to keep component ownership explicit.

- `Citation({ bibtex, headingLevel = "h2" })`: selectable static BibTeX with a
  hydration-ready copy button. Supports `h2` and `h3`; the button is hidden until
  mounted. React owns feedback, announcement, request ordering, and timer cleanup.
  The selection-preserving clipboard fallback is a standalone browser utility.
  Fixed title IDs retain the single-citation-per-page contract.
- `PublicationRow({ entry })`, `PublicationList({ items, selectedOnly = false })`:
  publication article(s), without an additional list wrapper.
- `ProjectHeading({ entry })`, `ProjectResources({ entry })`,
  `ProjectVideo({ entry })`: shared project metadata/resources and validated,
  privacy-enhanced YouTube embedding, including authored start timestamps.
- `ServiceRow({ entry, index = 0 })`, `ServiceRows({ items })`: static row(s).
- `ServiceList({ items, id?, className = "service-list" })`: owns the list's
  existing semantic div and scopes one tooltip controller to it. Mounting,
  changing items, and unmounting attach/clean up listeners, timers, and frames.
  Preserve the `service-list` class when supplying additional classes.
- `PublicationEntry` and `ServiceEntry`: flexible content types.

Hydrate the same component and props used for server rendering. React is the sole
citation lifecycle owner; `ServiceList` owns the service controller. `ServiceRow` alone
does not attach a controller: use `ServiceList` for an interactive region.
Service description IDs use row indices, retaining the one-service-list-per-page
contract.

## Compatibility exports

- `citation/render`: `renderProjectCitationHtml(bibtex, { headingLevel }?)`.
- `publication/render`: `renderPublicationItemHtml`, `renderPublicationListHtml`,
  `renderSelectedPublicationsHtml`, `renderPublicationTitleHtml`,
  `renderProjectHeadingHtml`, `renderProjectResourcesHtml`, `renderProjectVideoHtml`.
- `service/render`: `renderServiceItemHtml(entry, index?)`,
  `renderServiceListHtml(items)` (rows only, as before).

The HTML renderers are thin React static-render adapters, not separate markup
implementations. Inline Markdown/news helpers remain trusted, escaped inline
renderers during migration.

- `citation/behavior`: `copyCitationText(text)`, an SSR-safe browser utility
  returning a promise of copy success. It owns no listeners or feedback state.
- `service/behavior`: `initializeServiceTooltip({ root?, ...environment }?)`,
  returning cleanup when attached. `root` scopes row discovery; document/window
  retain dismissal listeners. Existing injectable browser dependencies remain.
- `escape-html`, `shared/render`, and `shared/date` retain their existing APIs.

CSS remains site-owned in `css/styles.css`. No-JavaScript citations and service
descriptions remain readable. Clipboard selection fallback, tooltip pointer and
keyboard gating, and reduced-motion CSS behavior are retained.
