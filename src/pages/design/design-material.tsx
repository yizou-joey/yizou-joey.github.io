import DesignNavigation from "./navigation";

export const metadata = {
  title: "Images & Surfaces | Design Guide | Yi Zou",
  description: "Images & Surfaces in the design guide of Yi Zou's academic website.",
};

export default function DesignMaterialPage() {
  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <DesignNavigation currentId="material" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Foundations</p>
          <h1 className="type-title-hero" lang="en">Images &amp; Surfaces</h1>
          <p className="design-lede type-body-bio">Images serve the content. Stickers retain their silhouette, while borders and shadows stay understated.</p>
        </header>
        <section className="design-section" id="material">
          <div className="design-demo-grid design-material">
            <figure className="design-demo">
              <img className="news-mascot-sticker" src="/files/generated/logos/ieee-vr-26-mascot-sticker.webp" width="80" height="80" alt="IEEE VR otter mascot sticker" />
              <figcaption><strong>Sticker</strong><br />This enlarged, static sample shows the white edge and soft paper shadow. <a className="inline-link" href="/design-components.html#design-news">Try the News preview</a>.</figcaption>
            </figure>
            <figure className="design-demo"><img src="/files/generated/projects/dodgeui.webp" width="960" height="540" alt="Illustration of the DodgeUI research project" /><figcaption><strong>Research Image</strong><br />Imagery supports the research narrative</figcaption></figure>
            <div className="design-demo"><span className="design-award">Best Poster Award</span><p>Semantic emphasis, not a decorative accent.</p></div>
          </div>
          <p className="design-rule">News photos take priority over a sticker. A <a className="inline-link" href="/design-links.html#service-annotation">service certificate and sticker</a> appear together in one gallery. Open one print directly or pick a print from the <a className="inline-link" href="/design-components.html#gallery-preview">gallery</a>. The translucent backdrop keeps the original page in view. <a className="inline-link" href="/design-components.html#photo-preview">Try the single photo preview</a>.</p>
        </section>
      </div>
    </main>
  );
}
