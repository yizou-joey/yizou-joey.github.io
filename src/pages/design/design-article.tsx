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
        <div className="section-heading-row"><h2 className="type-heading-sm">Reading Width</h2></div>
        <p className="design-intro">Open <a className="inline-link" href="/pointing.html">How Far Is A Small Target?</a> to see the complete article at its intended width.</p>
        <ul className="design-characteristics">
          <li><strong className="type-heading-sm">Body</strong><span>Align the title and prose within a centered 708px column. Keep the 18px narrative type used in project abstracts.</span></li>
          <li><strong className="type-heading-sm">Headings</strong><span>The serif title grows from 28px to 32px on wide screens. Chapters and subsections use the large (24px) and medium (20px) sizes from the <a className="inline-link" href="/design-typography.html#type">shared heading scale</a>. Project sections use the small size (16px).</span></li>
          <li><strong className="type-heading-sm">Wide</strong><span>Extend diagrams up to 88px beyond each edge of the text, for a width of 884px.</span></li>
          <li><strong className="type-heading-sm">Page</strong><span>Use the full 1060px width for a sequence or a large comparison.</span></li>
          <li><strong className="type-heading-sm">Notes and References</strong><span>Place each entry beside its first marker in the right margin, with the number on its own line. On narrow screens or without JavaScript, keep one list at the end.</span></li>
          <li><strong className="type-heading-sm">Contents</strong><span>Keep the outline in the left margin. On narrow screens, reserve a collapsed list before the first section for longer articles.</span></li>
        </ul>
      </section>
      <section className="design-section">
        <div className="section-heading-row"><h2 className="type-heading-sm">Notes And References</h2></div>
        <p className="design-intro">Set both markers in the same serif face as the text. Raise the numbers and include brackets around sources. Follow a marker to highlight its entry. Select the entry’s number to return to the sentence it explains. Links inside the entry keep their own destinations.</p>
        <p className="design-intro">The highlight uses the site’s <a className="inline-link" href="/design-color.html#selection">text selection colors</a> and follows the sentence across lines. The passage’s center settles just above the middle of the screen when space allows. If the whole passage is already in view near that point, the page stays still.</p>
        <p className="design-caption">Try the <a className="inline-link" href="/pointing.html#reference-1">first reference</a> in the specimen. The project BibTeX block serves readers citing the project itself.</p>
      </section>
    </div>
  </main>;
}
