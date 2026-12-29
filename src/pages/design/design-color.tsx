export const metadata = {
  title: "Color | Design Guide | Yi Zou",
  description: "Site palette, text selection and venue colors on Yi Zou’s academic website.",
};

function Swatch({ name, fill, token, source, children }: {
  name: string; fill: string; token: string; source?: string; children: string;
}) {
  return <div className="design-swatch">
    <div className={`design-fill design-fill-${fill}`} />
    <div>
      <strong className="type-heading-sm">{name}</strong>
      <code>{token}</code>
      <small className="type-body-sm">{children}</small>
      {source && <span className="design-source type-body-sm">
        <i className={`design-source-${fill}`} aria-hidden="true" />Source <code>{source}</code>
      </span>}
    </div>
  </div>;
}

export default function DesignColorPage() {
  return <>
    <header className="design-hero">
      <p className="design-eyebrow">Foundations</p>
      <h1 className="type-title-hero" lang="en">Color</h1>
      <p className="design-lede type-body-bio">Warm paper and ink form the foundation, with accents reserved for meaning.<br />Switch the theme to see the live values change.</p>
    </header>
    <section className="design-section" id="palette">
      <div className="section-heading-row"><h2 className="type-heading-sm">Color Palette</h2></div>
      <p className="design-intro">Warm paper and ink form the foundation. Accent colors carry meaning, not decoration.</p>
      <div className="design-palette">
        <Swatch name="Paper" fill="page" token="--color-page-bg">Page background</Swatch>
        <Swatch name="Ink" fill="ink" token="--color-ink">Headings and text</Swatch>
        <Swatch name="Link Hover" fill="link-hover" token="--color-link-hover">Ordinary and external links on hover, keyboard focus, or press; text and underline</Swatch>
        <Swatch name="Focus Ring" fill="focus" token="--color-apple-blue">Keyboard focus outline in both themes</Swatch>
        <Swatch name="Muted" fill="muted" token="--color-muted">Supporting information</Swatch>
        <Swatch name="Line" fill="line" token="--color-line">Subtle dividers</Swatch>
        <Swatch name="Warm Border" fill="border" token="--color-border-warm">Edges and dividers</Swatch>
        <Swatch name="Award" fill="award" token="--color-award-text">Award text</Swatch>
        <Swatch name="Resource" fill="resource" token="--color-resource-link">Research resources</Swatch>
      </div>
    </section>
    <section className="design-section" id="selection">
      <div className="section-heading-row"><h2 className="type-heading-sm">Text Selection</h2></div>
      <p className="design-intro">Select a few words to see both colors together: “The thinner the strip, the more precisely each tap had to land.”</p>
      <div className="design-palette">
        <Swatch name="Selection Background" fill="selection-highlight" token="--color-selection-highlight">Fill behind selected text</Swatch>
        <Swatch name="Selected Text" fill="selection-ink" token="--color-selection-ink">Ink over the selection</Swatch>
      </div>
      <p className="design-caption">Open the <a className="inline-link" href="/pointing.html#reference-1">first reference</a> and follow its number back to this sentence. The same colors briefly mark the passage without selecting it.</p>
    </section>
    <section className="design-section" id="venues">
      <div className="section-heading-row"><h2 className="type-heading-sm">Venue Colors</h2></div>
      <p className="design-intro">Theme-aware text colors identify each venue. Source colors are shown for reference, not as general-purpose accents.</p>
      <div className="design-palette">
        <Swatch name="IEEE VR" fill="vr" token="--color-venue-ieee-vr-text" source="--color-venue-ieee-vr">Conference text and links</Swatch>
        <Swatch name="ISMAR" fill="ismar" token="--color-venue-ismar-text" source="--color-venue-ismar">Conference text and links</Swatch>
        <Swatch name="MMSys" fill="mmsys" token="--color-venue-mmsys-text" source="--color-venue-mmsys">Conference text and links</Swatch>
      </div>
      <p className="design-caption">Colors follow CSS theme variables. The <a className="inline-link" href="/design.html#implementation-reference">implementation reference</a> lists the light and dark values.</p>
    </section>
  </>;
}
