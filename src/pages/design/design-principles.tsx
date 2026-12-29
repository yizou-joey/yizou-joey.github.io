import DesignNavigation from "./navigation";

export const metadata = {
  title: "Design Principles In Practice | Design Guide | Yi Zou",
  description: "Design Principles In Practice in the design guide of Yi Zou's academic website.",
};

export default function DesignPrinciplesPage() {
  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <DesignNavigation currentId="accessibility" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Guide</p>
          <h1 className="type-title-hero" lang="en">Design Principles In Practice</h1>
        </header>
        <section className="design-section" id="accessibility">
          <div className="design-principle-notes">
            <div><h3 className="type-heading-sm">Content First</h3><p>Let meaning, not decoration, set priority.</p></div>
            <div><h3 className="type-heading-sm">Clear Hierarchy</h3><p>Use typography, alignment, and whitespace to guide reading.</p></div>
            <div><h3 className="type-heading-sm">Meaningful Color</h3><p>Choose a color for its role. To draw more attention to a passage, try extending the highlight around the words before changing the color.</p></div>
            <div><h3 className="type-heading-sm">Clear Feedback</h3><p>A subtle tint can confirm which title is under the pointer. After a jump, highlight the passage so readers can find it at a glance. Keep keyboard focus visible and respect reduced motion.</p></div>
            <div id="responsive"><h3 className="type-heading-sm">Flexible Layout</h3><p>Let content wrap and reflow without clipping as space narrows or text grows. On wide screens, the portrait and contacts are centered beside the biography. On smaller screens, the name, portrait frame and contacts share an equal-height row until the name wraps onto its own row.</p></div>
            <div><h3 className="type-heading-sm">Shared Rules</h3><p>Match the design to the reading task. Project abstracts and articles share the same type. On wide screens the abstract sits beside a key image, while the article stays centered.</p></div>
          </div>
          <div className="design-implementation"><h3 className="type-heading-sm text-muted">Implementation Contract</h3><p>CSS is the implementation source of truth; keep this visual reference and its companion guide aligned.</p></div>
        </section>
      </div>
    </main>
  );
}
