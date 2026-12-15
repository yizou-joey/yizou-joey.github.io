# Yi ZOU (Joey) — Academic Homepage

Hi, I'm Yi ZOU, a first-year PhD student in the Computational Media and Arts Thrust at The Hong Kong University of Science and Technology (Guangzhou). My doctoral research is supervised by Prof. Pan HUI and co-supervised by Prof. Zhiming HU. I previously earned an MPhil in the same program under the supervision of Prof. Pan HUI and Prof. Hai-Ning LIANG. My research focuses on human behavior and adaptive user interfaces in extended reality.

## Development and remote preview

`design.html` is the independently composed visual reference. [DESIGN.md](DESIGN.md)
is the companion implementation guide and is available for download; `css/styles.css`
is the implementation source of truth. The visual page is not generated from Markdown.

The site uses React to generate a static Vite multi-page site, with native page
navigation and no client-side router or UI library. `index.html` and published
files under `html/` are entry markers. Design, project and development-archive
entries are grouped separately; see [HTML source entries](html/README.md).
Public URLs remain unchanged. Page composition lives in `src/pages/`, the shared document in
`src/components/site.tsx`, and the page registry in `build/react-pages.tsx`.
Content stays in `contents/*.js`. News uses native HTML disclosure. Only publication and entry previews, service
tooltips, and citation-copy islands hydrate; static sections need no runtime
React. Theme and navigation bootstraps retain their early document timing.

Run `npm ci`, then `npm run dev`. Use `npm run check` for type checks, behavior
checks, and the production build; `npm run preview` builds and serves the result.
The scripts include the required `tsx` Node loader and Vite `--configLoader runner`.
See [Technical notes](docs/technical-notes.md), [Component contracts](docs/component-contracts.md),
and the [migration audit and acceptance procedure](docs/react-migration.md).
Browser parity and real-device acceptance must be recorded separately from
successful builds; the migration audit does not claim complete Mac acceptance.

See [Remote preview and debugging](docs/remote-preview.md) for the direct Tailscale HTTP
workflow, service lifecycle, SSH fallback, and whole-page verification standard.

## Special thanks

- Publication previews are inspired by [Sanyam's Lab](https://sanyam.sh/lab), particularly its quiet text list and shared, on-demand preview window.
- Hover previews and in-place image viewing in Recent News and Services are inspired by [Danny Williams’ About page](https://dannyjpwilliams.com/about/).
- Visitor analytics powered by [GoatCounter](https://www.goatcounter.com/).
