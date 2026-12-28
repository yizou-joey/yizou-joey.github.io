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
        <p className="design-lede type-body-bio">The text sets the center of the page. Figures expand evenly, and notes sit in the margins when space allows.</p>
      </header>
      <section className="design-section">
        <div className="section-heading-row"><h2 className="type-title-section">Reading Width</h2></div>
        <p className="design-intro">Open <a className="inline-link" href="/pointing.html">How Far Is A Small Target?</a> to see the complete article at its intended width.</p>
        <ul className="design-characteristics">
          <li><strong>Body</strong><span>Align the title, prose and references within a centered 708px column. Keep the 18px narrative type used in project abstracts.</span></li>
          <li><strong>Wide</strong><span>Extend diagrams up to 88px beyond each edge of the text, for a width of 884px.</span></li>
          <li><strong>Page</strong><span>Use the full 1060px width for a sequence or a large comparison.</span></li>
          <li><strong>Footnotes</strong><span>Align each note with its first marker in the right margin. Put the number on its own line above the text. On narrow screens, collect the notes at the end.</span></li>
          <li><strong>Contents</strong><span>Keep the outline in the left margin. On narrow screens, reserve a collapsed list before the first section for longer articles.</span></li>
        </ul>
      </section>
      <section className="design-section">
        <div className="section-heading-row"><h2 className="type-title-section">Notes And References</h2></div>
        <p className="design-intro">Set both markers in the same serif face as the text. Raise the numbers and include brackets around sources. Select a note’s number to return to the passage you were reading. Links inside the note open their own destinations.</p>
        <p className="design-caption">See the <a className="inline-link" href="/pointing.html#references">numbered references</a> in the specimen. The project BibTeX block serves readers citing the project itself.</p>
      </section>
    </div>
  </main>;
}
