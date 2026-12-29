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
          <p className="design-lede type-body-bio">Serif type carries names, titles and prose. Sans-serif headings in three sizes help readers find their way through an article, a list of projects or a guide.</p>
        </header>
        <section className="design-section" id="type" lang="en">
          <p className="design-caption"><strong>Heading Case:</strong> Capitalize every word, including short words; preserve names, acronyms, code, and published titles as supplied. Body text uses sentence case.</p>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-title-hero</code></div><div className="type-title-hero">Research &amp; Ideas</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-title-hero-sub</code></div><div className="type-title-hero-sub">A Thoughtful Practice</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.article-title</code></div><div className="article-title">How Far Is A Small Target?</div></div>
          <div className="design-type-row">
            <div className="design-type-meta"><code>.type-heading-lg</code><p>Article chapters and endnotes</p></div>
            <div className="type-heading-lg">Measuring The Reach</div>
          </div>
          <div className="design-type-row">
            <div className="design-type-meta"><code>.type-heading-md</code><p>Homepage sections and article subsections</p></div>
            <div className="type-heading-md">Selected Projects</div>
          </div>
          <div className="design-type-row">
            <div className="design-type-meta"><code>.type-heading-sm</code><p>Project sections, guide groups and component headings</p></div>
            <div className="type-heading-sm">Research Resources</div>
          </div>
          <p className="design-caption">All three sizes use weight 500. Add <code>.text-muted</code> to distinguish a secondary group. Choose the HTML heading level by its place in the document.</p>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-body-bio</code><p>Narrative prose · articles, biography, project abstracts, and error copy</p></div><div className="type-body-bio">I explore how interactive systems can help people navigate complex situations. My research brings together human-computer interaction, extended reality, and adaptive interfaces to support thoughtful experiences in context.</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-body-sm</code><p>Supporting information · profile contacts and guide explanations</p></div><div className="type-body-sm">Guangzhou, China · Email · GitHub · Scholar<br />Supporting text offers context without competing with the main narrative. Use the same compact serif style for the guide's explanations and notes.</div></div>
          <div className="design-type-row"><div className="design-type-meta"><code>.type-label</code><p>Compact sans-serif labels</p></div><div className="type-label">RESEARCH / 2026</div></div>
          <p className="design-caption">The metrics show computed styles. Your browser may use a fallback for individual characters. Editorial components such as <a className="inline-link" href="/design-components.html#components">Recent News</a> have their own text styles.</p>
        </section>
      </div>
    </main>
  );
}
