import DesignNavigation from "./navigation";

export const metadata = {
  title: "Design Guidelines | Yi Zou",
  description: "The design language of Yi Zou's academic website, with its guide pages.",
};

export default function DesignPage() {
  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <DesignNavigation currentId="overview" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Design Guide</p>
          <h1 className="type-title-hero" lang="en">Design Language.</h1>
          <p className="design-lede type-body-bio">A quiet personal academic archive: warm paper, editorial typography, and clear hierarchy.</p>
        </header>
        <section className="design-section" id="overview">
          <div className="section-heading-row"><h2 className="type-heading-sm">Overview</h2></div>
          <p className="design-overview-lede type-body-bio">Editorial serif for titles, quiet sans-serif for the interface, and one accent kept for venues and awards.</p>
          <p className="design-intro">The site sits on warm off-white paper with near-black ink. It uses no default cards, heavy shadows, or decorative motion. Research and personal writing lead; the interface only organizes them, and color appears only where it carries meaning.</p>
          <ul className="design-characteristics">
            <li><strong className="type-heading-sm">Paper and ink</strong><span>Warm paper and near-black ink in both themes, with muted text for supporting information.</span></li>
            <li><strong className="type-heading-sm">Editorial hierarchy</strong><span>Serif type carries names, research titles and prose. Three shared sans-serif heading sizes mark chapters, sections and smaller groups.</span></li>
            <li><strong className="type-heading-sm">Meaningful accent</strong><span>Color identifies venues and awards, marks selected text and helps readers find a passage after a jump.</span></li>
            <li><strong className="type-heading-sm">Reflow over breakpoints</strong><span>Content adapts to available width rather than device names, and never clips to keep a composition.</span></li>
          </ul>
          <p className="design-intro">Best suited to a research archive, publication list, and long-form personal writing. For the rules behind each idea, see <a className="inline-link" href="/design-principles.html">Design Principles in Practice</a>.</p>
        </section>
        <section className="design-section" id="implementation-reference" aria-labelledby="implementation-reference-heading">
          <div className="section-heading-row"><h2 className="type-heading-sm" id="implementation-reference-heading">Implementation Reference</h2></div>
          <p className="design-intro">Download the companion Markdown file, which records the design tokens, layout rules, and interaction states used across the site.</p>
          <div className="publication-bracket-links"><a href="/DESIGN.md" download>[<span className="bracket-text">DESIGN.md</span>]</a></div>
        </section>
      </div>
    </main>
  );
}
