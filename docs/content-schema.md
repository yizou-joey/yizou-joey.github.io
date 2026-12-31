# Content Guide

## Articles

Copy `html/articles/article-template.html` and `contents/articles/article-template.mdx`
to `html/articles/<slug>.html` and `contents/articles/<slug>.mdx`. Use a unique
lowercase kebab-case slug. Replace the metadata, text, and placeholder figure.
Restart Vite when adding or removing entries. Link to `/blog/<slug>/`; the build
writes `dist/blog/<slug>/index.html`. Use root-relative links to other pages.
The guide's `article-template` slug alone gets `noindex`. Keep this example out
of the Blog list when the first post goes live.
MDX runs as code during the build. Only use trusted repository sources.

```mdx
---
title: A Short Note
description: A worked example.
author: Yi Zou
date: 2026-12-25
toc: true
mobileToc: false
references:
  example:
    title: How to Create a Distill Article
    source: Distill
    url: https://distill.pub/guide/
---

## A Section

A paragraph with a footnote[^detail] and a source. <Cite id="example" />

<Figure width="wide" src="files/generated/projects/dodgeui.webp" alt="A window avoids an obstacle." caption="DodgeUI in motion." />

[^detail]: This note can be referenced more than once.
```

Supply `date` as `YYYY-MM-DD`. Only the publication date appears on the line
below the description. Keep `author` in the front matter for document metadata.

`toc: true` shows a static outline in the left margin when both margins fit.
For long articles, set `mobileToc: true` to add a collapsed Contents list on narrower screens, after
the introduction and before the first `##` heading. These independent options
default to false. Both lists use the same `##` anchors. References are optional.

Use `##` and `###` for sections,
GFM tables, fenced code, `$...$` inline and `$$` on separate lines for
display math. Figures accept `body` (default), `wide` or `page` and can wrap
custom React illustrations registered in `build/react-pages.tsx`. Write
acknowledgments and appendices as sections.

Use `[^detail]` at the phrase a note explains. Define it once with
`[^detail]: ...`. Cite sources with `<Cite id="example" />`. Footnotes and
references have separate numbering and share one list in first-mention order.
Wide standalone articles with JavaScript show the list in the right margin.
On narrow screens, in project pages and without JavaScript, the list follows
the article text. A mixed list uses “Notes and References”. A single type
uses its own heading, “Footnotes” or “References”.
Only the number links back. Markdown links and source titles keep their own destinations.
Reuse the same footnote label or citation ID for repeated mentions. Each
entry has one return number that links to the most recently followed mention
or, without JavaScript, to the first mention.

With JavaScript, the return number highlights the sentence containing its
marker. A marker after closing punctuation belongs to the preceding sentence. Inline links,
emphasis and math stay intact. For a phrase, several sentences, or an ambiguous
abbreviation, wrap the exact passage and its marker together within a paragraph:

```mdx
<Passage>Here is one detail. The same note covers this sentence too.[^detail]</Passage>
```

For a project, set `project.detailsMdx` to a filename such as `method.mdx`
in `contents/articles/`, omitting the standalone HTML entry. Only references
need front matter here. Choose either `detailsMdx` or `detailsHtml`.

## Site Sections

Content lives in `contents/*.js`. Each section is one ES module that exports its
content as the default value. There is no general field whitelist: React components use the
fields they recognize and ignore the rest.

Published page structure is authored in `src/pages/`, with shared components in
`src/components/` and `packages/site-components/`. Root HTML files are Vite
entry markers; edit data or TSX rather than putting content in those files.
Build-time rendering produces readable HTML. Only explicit interactive islands
hydrate, so content authoring does not require a client-side page application.

## Lists

News, publications, education, services, and teaching export arrays of plain
objects:

```js
export default [
  {
    date: "2026-03-25",
    text: "Natural-language copy with **bold** and [links](https://example.com/).",
  },
];
```

Biography content exports an array of paragraph strings. Supported inline
formatting remains intentionally small: `**bold**`, `*italic*`, and
`[label](url)`.

News shows the month but sorts on the full date. After three entries, older
news goes into a native disclosure. Put all essential information in `text`.
Link a project only once its page exists. Use its exact `projectUrl` from
`contents/publications.js`, e.g. `**[DodgeUI](dodgeui.html)**`. A joint
announcement can link each work separately by type. Each link takes its
accent from the publication's `venueKey` and opens in the same tab.

Optional fields determine the preview automatically:

- `note`: plain text in the full viewer only. When used alone, a small Note control takes the place of the thumbnail.
- `mascot` and `mascotAlt`: transparent sticker path and description. Services
  use `logo` and `logoAlt`. Set `wideLogo: true` for a landscape sticker like MMSys (68 × 48px instead of 48 × 48px). Preserve `eventFullName` and `eventEdition` for
  the conference link’s expanding underline.
- `mascotCaption` (News) and `logoCaption` (Services): optional plain-text
  sticker captions in the viewer, falling back to the image description.
  Write only `Conference Year Artwork`, e.g. `IEEE VR 2026 Sudal`,
  `ISMAR 2026 Rooster` or `MMSys 2026 Logo`. The gallery uses that name.
  The viewer keeps this caption on both sides and adds a separate corner
  credit for the five adapted stickers. Finish names belong in the standalone study.
  Leave locations in the entry and personal reflections in `note`. Keep
  `mascotAlt` and `logoAlt` descriptive; they also label the native link.
  For prints in `js/sticker-prints.js`, keep `caption` and `message` in
  `tools/sticker/js/samples.js` aligned with the matching entry's caption and
  note. The image build checks the offline copy by print ID. The Components
  guide uses the `koala` and `otter` entries even after they move into history.
- `certificate` (Services): `{ src, alt, caption?, thumbnail? }` pairs a landscape image with `logo`. Use a flattened public image with signatures and metadata removed. Keep the original PDF private.
- `photos`: array of `{ src, alt, caption?, thumbnail? }` with public-relative sources.
  Entries with a blank source or alt are skipped. Valid photos replace the
  sticker. The first three form the small fan; all appear in the gallery.
  One image opens directly. Captions are plain text. For large photos, supply
  a smaller `thumbnail` for the fan. The viewer and native fallback link use
  `src`; without a thumbnail the same image is reused at both sizes.

No mode flag or separate page is needed. A bare entry has no viewer. See the
single and multiple image examples in `src/pages/design/design-components.tsx`.

Teaching entries may add an `instructors` array. Each instructor has a required
`name` and an optional `url`; the renderer labels one entry as `Instructor` and
multiple entries as `Instructors`:

```js
instructors: [
  {
    name: "Prof. Margaret Minsky",
    url: "https://example.com/faculty/margaret-minsky/",
  },
],
```

## Dates

Machine-readable dates use the available ISO precision: `YYYY`, `YYYY-MM`, or
`YYYY-MM-DD`.

- Publications, news, services, and teaching use `date`.
- Education uses `startDate` and an optional `endDate`. Omit `endDate` for an
  ongoing entry.
- Use `dateLabel` or `periodLabel` only when the displayed wording should differ
  from the automatically formatted ISO value.

List order is preserved except for news, which is sorted newest first by `date`.
The retained full-publications archive is not a production page. Homepage publications set `selected: true`
with a boolean value.

## Assets and venues

Services pair `role` and `event` on the first line and show `location`
below. Leave the spacing to the component. Keep `event` as the short conference link, for example
`**[ISMAR 2026](https://www.ieeeismar.net/2026/)**`. Optional plain-text
`eventFullName` and `eventEdition` (for example `25th`) provide the complete
conference identity in a right-hand note below an extended underline on link
hover or keyboard focus. The note does not reserve layout space. The edition
precedes the full name; omit it when unknown. Descriptions remain in static HTML
and are associated with the link for assistive technology. Touch devices,
viewports below 64em and detail columns below 32rem hide the visual description, without adding a button or
changing the conference link. Without JavaScript, the short link and location
remain available and no visual note opens.

In publication `authors`, reserve `**Yi Zou**` for the site author at any
position. Keep commas and correspondence marks outside the emphasis, e.g.
`authors: "A. Author, **Yi Zou**\\*, B. Author"`. The shared byline keeps
the marked name together in [EB Garamond Italic](local-fonts.md#publication-bylines).

Publications can optionally include `preview: { src, alt }`. Use a public-relative
image path and a short description of the research scene. Previews appear on
paper hover or keyboard focus on an existing resource link, without adding images
or extra resource buttons to the static list. A subtle, line-wrapping title tint
identifies the paper whose image is displayed, with a tiny upward-right lift for
fine-pointer interaction only. The shared window crossfades images and moves for
250 ms between four positions adjacent to the active paper. Side positions take
priority; above/below positions prefer fewer overlaps with other paper titles,
resource links, and section headings. Its settled position avoids the entire active
entry, including resource links. Nonactive content may be partially covered, and
movement may briefly cross the new active entry. Keyboard and reduced-motion
interactions update position immediately, retaining source emphasis without lift.

The window uses `clamp(200px, 25vw, 320px)` width and an 8:5 aspect ratio, with no
size animation. Both figures share these dimensions. Below 480 px viewport width,
floating previews and their title emphasis are disabled for the entire list.
Otherwise the window must fit below the navigation and inside the viewport with
12 px horizontal margins. Each hovered or focused entry then needs a valid adjacent
position, separated from the complete entry by at least 12 px. If none fits, both
the preview and its title emphasis are hidden, including any previous entry's image.
Availability can differ between entries and scroll positions; a tall unrelated entry
does not disable other previews. Initialization, font loading, viewport resizing, and
observed layout size changes refresh the layout. Scrolling hides the preview; the
next pointer movement or new focus event checks placement again. Original resource
links and focus styles remain available; there is no additional touch interaction.
Entries without a preview remain plain text.

## Project pages

A publication with `projectUrl` has a same-tab title link and a project page.
Keep its page content in the same `contents/publications.js` entry:

```js
projectUrl: "dodgeui.html",
project: {
  name: "DodgeUI", // Short name for the browser title and social metadata.
  description: "A short plain-text page description.",
  abstract: "The verified paper abstract, as plain text.",
  abstractVerifiedOn: "2026-10-20",
},
```

The page reuses the entry's title, authors, venue, resource links, DOI, and
`preview: { src, alt, fit }`. Do not copy these values into page HTML.
`abstractVerifiedOn` records the original verification date; moving content does
not constitute a new verification. The generated HTML preserves the DOI and
verification date as `data-abstract-doi` and `data-abstract-verified-on`
attributes on the abstract.

`src/pages/project.tsx` owns shared project structure and figure markup.
`build/project-pages.js` validates project data; `build/react-pages.tsx` selects
the page and metadata and renders it through `SiteDocument` in
`src/components/site.tsx`. The document supplies navigation, theme controls,
resources, and footer. Published HTML source files are entry markers;
Vite replaces them with the rendered React document before processing assets. To add
a project, add its publication fields and an HTML entry in `html/projects/`
named by `projectUrl`. Build inputs and output checks derive project pages from that field.
Project URLs are root-level `.html` filenames. Project content, DOI, and preview
image are required; the build rejects missing values or duplicate page entries.

Each project publication also requires `citation: { bibtex, source, confirmedOn }`.
`bibtex` is canonical plain text, rendered as escaped static text and copied exactly;
its DOI must match the publication DOI. `source` identifies the provenance and
`confirmedOn` records the ISO confirmation date. The current entries were supplied
and confirmed by the user on 2026-11-14, associated with their publication DOI.
IEEE Xplore exports were inaccessible (HTTP 418) and were not independently verified.
Crossref DOI content negotiation corroborated bibliographic details, but is not the
source of the displayed text. The current `edited-user-confirmed-export` source
denotes a cleaned version of that supplied export: empty `volume` and `number`
fields and the optional mixed-quality `keywords` field are omitted, and page
ranges use BibTeX double hyphens. Entry types, citation keys, authors, titles,
proceedings names, years, and DOIs are preserved. The closing brace is placed on
its own line for readability. Formatting cleanup does not change `confirmedOn`.
The copy button is progressively enhanced. It uses the Clipboard API in secure
contexts and a selection-based fallback where needed, including remote HTTP; if
copying fails, the text remains selectable for manual copying. Citation text wraps
within the frame; the copy control stays visible and success is announced without
adding a visible label beside the checkmark.

### Project-specific details

The shared project component is the page shell, not a fixed outline for every project.
Keep the opening title, resources, abstract, and preview figure shared. Add optional
`project.detailsHtml` for the project's own sections after that opening. Omit it
for a short page; no empty details container is rendered.

`detailsHtml` is retained as an explicitly trusted authored-HTML compatibility
field, not a way to inject whole page templates or runtime React. A future
project-specific typed React details component can be selected by an explicit
registry when real content needs it; that extension is not required to author
the current data and must preserve the shared opening.

For an existing HTML-based longer project, put the authored HTML in its own content module, such as
`contents/dodgeui-details.js`, exporting a string. Import that string in
`contents/publications.js` and assign it to `project.detailsHtml`. Each project
can have a different number and order of sections, figures, lists, or videos.
For example, the details module could contain:

```js
export default `
  <section aria-labelledby="project-method">
    <h2 id="project-method" class="type-heading-md">Method</h2>
    <p>Describe this project's method here.</p>
  </section>
  <section aria-labelledby="project-results">
    <h2 id="project-results" class="type-heading-md">Results</h2>
    <p>Report the evidence and its limitations here.</p>
  </section>
`;
```

The shared `.project-details` container provides reading width, body typography,
section spacing, and responsive images/video. Use `.type-heading-md` for `h2`
and `.type-heading-sm` for `h3`. Use unique heading IDs, descriptive image alt text, and
public-relative asset paths. Details HTML is trusted repository-authored markup;
do not insert untrusted HTML. Metadata and abstract text remain escaped.

A project-specific diagram or interaction can use its own semantic class and
module within these details. Add such behavior only when the actual content needs it.
Keep styles in `css/styles.css` and reuse its tokens. Do not copy the whole page
component or add a layout registry for hypothetical future variants. Keep
`.project-title` and `#project-image` in the shared opening so navigation retains
its stable targets. If a real project later needs a different opening, make that
specific change then instead of forcing every page into a new abstraction.

During development, editing page/components or content triggers full-page
reloads so static HTML and serialized island props remain in sync.

### Navigation behavior

A ready preview can become the shared image during navigation. Clicking starts
navigation immediately. Cold images and unavailable placements use the default page fade instead of
the shared image. Keyboard and touch navigation use the same fade. Reduced
motion navigates immediately. Other same-site pages use the 200ms default
fade; native cross-document transitions are used where supported, and browsers
without them fade a page-background veil.

Native history and the browser own scroll restoration. When both the departing
project heading and destination publication title are visible, the native return
transition connects their snapshots; otherwise navigation uses the page fade.
Direct visits do not synthesize a saved return position. Transfer records are
short-lived and source/destination-checked. Unsupported browsers use the
document-level veil fallback, not a separate compatibility title animation.
Reduced motion skips animation. Without storage the ordinary links still work.

Returned previews and title hover emphasis remain suppressed until pointer
movement or keyboard navigation. CSS owns animation durations and curves;
`js/project-transition.js` reads the same values for native title animations.
Keep duration tokens in milliseconds. The implementation is the source of truth
for exact timing; this guide does not duplicate a frame-by-frame timeline.

Keep source images in `assets/original-images/files/projects/` and add their
optimized outputs to `scripts/optimize-images.mjs`. Images use bottom-centered
cover framing without stretching. Keep the subject in that crop. Set
`preview.fit: "contain"` for diagrams or multi-panel figures that must remain fully
visible; the outer window keeps the same dimensions.

Local assets use public-relative paths such as
`files/materials/paper.pdf`. A production build fails if a rendered local
reference is missing.

Venue accents use `venueKey`. Their small display registry lives beside the
shared package helpers in `packages/site-components/src/shared/venue.js`;
unregistered venues simply render without a
special accent.

Run `npm run build` or `npm run check` after editing content. Both commands build
the complete static site and verify its rendered local references.
