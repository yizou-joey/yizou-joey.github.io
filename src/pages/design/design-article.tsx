import DesignNavigation from "./navigation";

export const metadata = {
  title: "Article | Design Guide | Yi Zou",
  description: "Reading width, figures, notes and references in articles and project pages.",
};

export default function ArticleGuide() {
  return <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
    <DesignNavigation currentId="article" />
    <div className="design-doc-main">
      <header className="design-hero">
        <p className="design-eyebrow">Guide</p>
        <h1 className="type-title-hero">Article</h1>
        <p className="design-lede type-body-bio">A research note and a project abstract share the same reading column.</p>
      </header>
      <section className="design-section">
        <div className="section-heading-row"><h2 className="type-title-section">Reading Width</h2></div>
        <p className="design-intro">Open <a className="inline-link" href="/pointing.html">How Far Is A Small Target?</a> to see the complete article at its intended width.</p>
        <ul className="design-characteristics">
          <li><strong>Body</strong><span>Use the project abstract column and its 18px narrative type for prose, lists and equations.</span></li>
          <li><strong>Wide</strong><span>Extend a diagram halfway from the body edge to the page edge.</span></li>
          <li><strong>Page</strong><span>Use the full 1060px rail for a sequence or a large comparison.</span></li>
          <li><strong>Aside</strong><span>Align a short note with the paragraph it follows. Below 60em, it returns to the reading order.</span></li>
          <li><strong>Contents</strong><span>Keep the outline beside the title on wide screens. On narrow screens, reserve a collapsed list before the first section for longer articles.</span></li>
        </ul>
      </section>
      <section className="design-section">
        <div className="section-heading-row"><h2 className="type-title-section">Notes And References</h2></div>
        <p className="design-intro">Use a superscript for a footnote and a bracketed number for a source. Hover or focus to preview either. Follow the number to the full entry, then select its number to return to your place in the text.</p>
        <p className="design-caption">See the <a className="inline-link" href="/pointing.html#references">numbered references</a> in the specimen. The project BibTeX block serves readers citing the project itself.</p>
      </section>
    </div>
  </main>;
}
