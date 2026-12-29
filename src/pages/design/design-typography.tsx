import DesignNavigation from "./navigation";

export const metadata = {
  title: "Typography | Design Guide | Yi Zou",
  description: "Typography in the design guide of Yi Zou's academic website.",
};

export default function DesignTypographyPage() {
  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <DesignNavigation currentId="type" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Foundations</p>
          <h1 className="type-title-hero" lang="en">Typography</h1>
          <p className="design-lede type-body-bio">Styles follow the role of the content. Serif type carries narrative and supporting prose; sans serif structures headings and labels. The examples report computed styles, not necessarily the font actually rendered.</p>
        </header>
        <section className="design-section" id="type" lang="en">
          <p className="design-caption"><strong>Heading Case:</strong> Capitalize every word, including short words; preserve names, acronyms, code, and published titles as supplied. Body text uses sentence case.</p>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-title-hero</code></div><div className="type-title-hero">Research &amp; Ideas</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-title-hero-sub</code></div><div className="type-title-hero-sub">A Thoughtful Practice</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.home-section-title</code><p>Homepage sections</p></div><div className="home-section-title">Selected Projects</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-title-section</code></div><div className="type-title-section">Selected Publications</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-title-subsection</code></div><div className="type-title-subsection">Research Resources</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.article-title</code></div><div className="article-title">How Far Is A Small Target?</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.article-section-title</code></div><div className="article-section-title">Measuring The Reach</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.article-subsection-title</code></div><div className="article-subsection-title">Three Possible Layouts</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-body-bio</code><p>Narrative prose · articles, biography, project abstracts, and error copy</p></div><div className="type-body-bio">I explore how interactive systems can help people navigate complex situations. My research brings together human-computer interaction, extended reality, and adaptive interfaces to support thoughtful experiences in context.</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-body-sm</code><p>Supporting information · profile contacts and guide explanations</p></div><div className="type-body-sm">Guangzhou, China · Email · GitHub · Scholar<br />Supporting text offers context without competing with the main narrative. Use the same compact serif style for the guide's explanations and notes.</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-label</code><p>Compact sans-serif labels</p></div><div className="type-label">RESEARCH / 2026</div></div>
          <p className="design-caption">Editorial text also belongs to its component: see the <a className="inline-link" href="#components">live News example</a>. Image captions and other small text may use different metrics; they are not automatically <code>.type-body-sm</code>.</p>
        </section>
      </div>
    </main>
  );
}
