# Local site fonts

The published shared-shell pages use local Google Fonts subsets: Noto Serif SC
(variable weights 400–600), Shantell Sans (400) and EB Garamond Italic (400).
Each ships with its SIL Open Font License. The shell preloads Noto Serif SC.
The homepage, project pages and Components guide also preload the 1,584-byte
byline subset at low priority. Where a note is within 320px of the viewport,
the preview controller loads Shantell Sans ahead of opening the viewer. On
slow connections or with data saving enabled it loads on use. Keep Inter as
a CSS fallback: systems with a preferred local face can skip the 352,240-byte
font. Legacy entries retain their own font links.

To regenerate Noto Serif SC and Shantell Sans after copy or generated UI text changes, run
`node scripts/prepare-site-fonts.mjs` with network access. This adapts the
separate Chinese typography worktree's Google Fonts `text`-subset approach;
it reads this checkout only and requests ASCII, extended Latin, and characters
in the current content, HTML, styles and rendering scripts. Google Fonts may
update its source versions, so regeneration is repeatable but not guaranteed
byte-identical over time. Review the resulting WOFF2 files and licenses, and
run `npm run check`. New characters require regeneration; unsupported glyphs
fall back to the next font rather than triggering a remote font request.

## Publication bylines

`public/files/fonts/site/folio-study-01-italic.woff2` is a 1,584-byte subset of
[EB Garamond Italic 1.003](https://github.com/google/fonts/blob/ba5b6e57f9ba58c967fbe54dafb5eaa12fcc77c9/ofl/ebgaramond/EBGaramond-Italic%5Bwght%5D.ttf).
Keep the renamed family **Folio Study 01** and its [copyright and OFL 1.1](../public/files/fonts/site/folio-study-01-OFL.txt)
together. It covers only `Yi Zou` (U+0020, U+0059, U+005A, U+0069, U+006F,
U+0075). Adding papers needs no font processing.

If the marked name changes, prepare a new subset offline. With FontTools 4.69.1
and Brotli 1.2.1, instantiate the italic source at `wght=400`, save and reopen
the static TTF, then subset the exact name including its space. Keep layout
features `kern,liga,clig,calt,ccmp,locl,rlig`, remove hints and `STAT,DSIG,meta`,
and retain the copyright, version and license records. Use `Italic` as the
style and `FolioStudy01-Italic` as the PostScript name. Save as WOFF2 with
timestamp recalculation disabled. Compare glyph advances and offsets with
the full instance before replacing the file.

At 17.25px the italic shares a 24px line with 16px Noto Serif SC. The ascent
and descent overrides scale Noto’s 115.1% and 28.6% by `16 / 17.25` to align
the baseline. `font-size-adjust: 0.4` uses EB Garamond’s x-height (400 units
per 1,000) to keep the fallback close in width while the italic loads.
`from-font` would use the fallback’s own proportions during that wait.
Disabling synthesis keeps the fallback upright if the italic is unavailable.

## Validation (2026-11-14)

- `npm run check` and `git diff --check` passed.
- Headless Chromium checked the built homepage, both project pages and 404 at
  1280, 820, 390 and 320 CSS pixels, including coarse-pointer emulation at the
  three smaller widths, reduced motion, theme switching and a 32px root font.
- Independent contact/resource/navigation targets were at least 24px, or 44px
  with a coarse pointer. No target overlap, horizontal page overflow, broken
  loaded images or JavaScript errors were found in these cases.
- The browser loaded local Noto Serif SC, Shantell Sans and Inter on the home
  page, with no Google Fonts requests across the published routes. Only Noto
  was preloaded in this run. Noto is 37,936 bytes; Shantell is 57,972 bytes.
- Local evidence: `/tmp/opencode/touch-font-audit/report.json` and desktop/mobile
  homepage screenshots alongside it. Browser checks used machine-local port
  5187; HTTP checks of the Tailscale origin confirmed font/image responses.
  This is not verification in a physical touch device or the remote Mac.
- The existing 5186 development process returned 404 for generated images that
  existed on disk. A separate built preview on 5187 was used for final checks;
  current preview assignments are in the workspace README.
