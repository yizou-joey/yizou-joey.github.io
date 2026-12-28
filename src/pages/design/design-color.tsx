import DesignNavigation from "./navigation";

export const metadata = {
  title: "Color | Design Guide | Yi Zou",
  description: "Site palette, text selection and venue colors on Yi Zou’s academic website.",
};

export default function DesignColorPage() {
  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <DesignNavigation currentId="color" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Foundations</p>
          <h1 className="type-title-hero" lang="en">Color</h1>
          <p className="design-lede type-body-bio">Warm paper and ink form the foundation, with accents reserved for meaning.<br />Switch the theme to see the live values change.</p>
        </header>
        <section className="design-section" id="palette">
          <div className="section-heading-row"><h2 className="type-title-section">Color Palette</h2></div>
          <p className="design-intro">Warm paper and ink form the foundation. Accent colors carry meaning, not decoration.</p>
          <div className="design-palette">
            <div className="design-swatch"><div className="design-fill design-fill-page"></div><div><strong className="type-title-section">Paper</strong><code>--color-page-bg</code><small className="type-body-sm">Page background</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-ink"></div><div><strong className="type-title-section">Ink</strong><code>--color-ink</code><small className="type-body-sm">Headings and text</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-link-hover"></div><div><strong className="type-title-section">Link Hover</strong><code>--color-link-hover</code><small className="type-body-sm">Ordinary and external links on hover, keyboard focus, or press; text and underline</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-focus"></div><div><strong className="type-title-section">Focus Ring</strong><code>--color-apple-blue</code><small className="type-body-sm">Keyboard focus outline in both themes</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-muted"></div><div><strong className="type-title-section">Muted</strong><code>--color-muted</code><small className="type-body-sm">Supporting information</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-line"></div><div><strong className="type-title-section">Line</strong><code>--color-line</code><small className="type-body-sm">Subtle dividers</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-border"></div><div><strong className="type-title-section">Warm Border</strong><code>--color-border-warm</code><small className="type-body-sm">Edges and dividers</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-award"></div><div><strong className="type-title-section">Award</strong><code>--color-award-text</code><small className="type-body-sm">Award text</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-resource"></div><div><strong className="type-title-section">Resource</strong><code>--color-resource-link</code><small className="type-body-sm">Research resources</small></div></div>
          </div>
        </section>
        <section className="design-section" id="selection">
          <div className="section-heading-row"><h2 className="type-title-section">Text Selection</h2></div>
          <p className="design-intro">Select a few words to see both colors together: “The thinner the strip, the more precisely each tap had to land.”</p>
          <div className="design-palette">
            <div className="design-swatch"><div className="design-fill design-fill-selection-highlight"></div><div><strong className="type-title-section">Selection Background</strong><code>--color-selection-highlight</code><small className="type-body-sm">Fill behind selected text</small></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-selection-ink"></div><div><strong className="type-title-section">Selected Text</strong><code>--color-selection-ink</code><small className="type-body-sm">Ink over the selection</small></div></div>
          </div>
          <p className="design-caption">Open the <a className="inline-link" href="/pointing.html#reference-1">first reference</a> and follow its number back to this sentence. The same colors briefly mark the passage without selecting it.</p>
        </section>
        <section className="design-section" id="venues">
          <div className="section-heading-row"><h2 className="type-title-section">Venue Colors</h2></div>
          <p className="design-intro">Theme-aware text colors identify each venue. Source colors are shown for reference, not as general-purpose accents.</p>
          <div className="design-palette">
            <div className="design-swatch"><div className="design-fill design-fill-vr"></div><div><strong className="type-title-section">IEEE VR</strong><code>--color-venue-ieee-vr-text</code><small className="type-body-sm">Conference text and links</small><span className="design-source type-body-sm"><i className="design-source-vr" aria-hidden="true"></i>Source <code>--color-venue-ieee-vr</code></span></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-ismar"></div><div><strong className="type-title-section">ISMAR</strong><code>--color-venue-ismar-text</code><small className="type-body-sm">Conference text and links</small><span className="design-source type-body-sm"><i className="design-source-ismar" aria-hidden="true"></i>Source <code>--color-venue-ismar</code></span></div></div>
            <div className="design-swatch"><div className="design-fill design-fill-mmsys"></div><div><strong className="type-title-section">MMSys</strong><code>--color-venue-mmsys-text</code><small className="type-body-sm">Conference text and links</small><span className="design-source type-body-sm"><i className="design-source-mmsys" aria-hidden="true"></i>Source <code>--color-venue-mmsys</code></span></div></div>
          </div>
          <p className="design-caption">Colors follow CSS theme variables. The <a className="inline-link" href="/design.html#implementation-reference">implementation reference</a> lists the light and dark values.</p>
        </section>
      </div>
    </main>
  );
}
