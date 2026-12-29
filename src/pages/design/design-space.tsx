import DesignNavigation from "./navigation";

export const metadata = {
  title: "Spacing & Shape | Design Guide | Yi Zou",
  description: "Spacing & Shape in the design guide of Yi Zou's academic website.",
};

export default function DesignSpacePage() {
  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <DesignNavigation currentId="space" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Foundations</p>
          <h1 className="type-title-hero" lang="en">Spacing &amp; Shape</h1>
          <p className="design-lede type-body-bio">A small spacing scale supports a generous reading rhythm. Corners follow the role of each element, not a universal card style.</p>
        </header>
        <section className="design-section" id="space">
          <div className="design-space-heading"><h3 className="type-heading-sm text-muted">Spacing Scale</h3><p>Blocks shown at 2× their token width</p></div>
          <div className="design-scale"><div><span className="design-bar-8"></span><code>xs</code><small>8px</small></div><div><span className="design-bar-12"></span><code>sm</code><small>12px</small></div><div><span className="design-bar-16"></span><code>md</code><small>16px</small></div><div><span className="design-bar-24"></span><code>lg</code><small>24px</small></div><div><span className="design-bar-32"></span><code>xl</code><small>32px</small></div><div><span className="design-bar-48"></span><code>2xl</code><small>48px</small></div></div>
          <p className="design-caption">Preview labels only; existing CSS tokens remain unchanged.</p>
          <div className="design-space-heading"><h3 className="type-heading-sm text-muted">Space In Use</h3><p>Empty space shown at 1:1</p></div>
          <div className="design-gap-samples"><figure><div className="design-gap-example design-gap-section"><span></span><span></span></div><figcaption>Between Sections <code>48px</code></figcaption></figure><figure><div className="design-gap-example design-gap-heading"><span></span><span></span></div><figcaption>Heading To Content <code>32px</code></figcaption></figure><figure><div className="design-gap-example design-gap-item"><span></span><span></span></div><figcaption>Between List Items <code>24px</code></figcaption></figure></div>
          <p className="design-caption">Page gutters: 16–32px fluid · Column gap: 20–56px fluid · Centered rails: 1100px / 1060px maximum, not fixed screen widths.</p>
          <div className="design-space-heading"><h3 className="type-heading-sm text-muted">Shapes &amp; Corners</h3><p>Radius follows responsibility</p></div>
          <div className="design-radii"><figure><div className="design-radius-box design-radius-open">0</div><figcaption>Open Layout<br /><code>0px</code></figcaption></figure><figure><div className="design-radius-box design-radius-focus">2</div><figcaption>Fine Focus<br /><code>2px</code></figcaption></figure><figure><div className="design-radius-box design-radius-control">4</div><figcaption>Compact Control<br /><code>4px</code></figcaption></figure><figure><div className="design-radius-box design-radius-media">8</div><figcaption>Media / Citation / Swatch<br /><code>8px</code></figcaption></figure><figure><div className="design-radius-box design-radius-badge">∞</div><figcaption>Badge<br /><code>999px</code></figcaption></figure></div>
        </section>
      </div>
    </main>
  );
}
