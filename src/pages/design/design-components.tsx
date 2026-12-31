import { Citation } from "@site/components/citation/react";
import news from "../../../contents/news.js";
import publications from "../../../contents/publications.js";
import { STICKER_PRINTS } from "../../../js/sticker-prints.js";
import { NewsItem } from "../../components/content";
import { Island } from "../../components/island";
import { PublicationSection } from "../../components/publications";

export const metadata = {
  preloadByline: true,
  title: "Academic Components | Design Guide | Yi Zou",
  description: "Academic Components in the design guide of Yi Zou's academic website.",
};

const selectedPublications = publications.filter((item) => item.selected).slice(0, 2);
const citationEntry = publications.find((entry) => entry.projectUrl === "dodgeui.html");
const stickerExamples = ["koala", "otter"].map(id => {
  const print = STICKER_PRINTS.find(item => item.id === id);
  const entry = print && news.find(item => item.mascot === print.src);
  if (!entry) throw new Error(`Missing News example for ${id}.`);
  return entry;
});

export default function DesignComponentsPage() {
  if (!citationEntry) throw new Error("Project citation specimen is missing from project publications.");

  return <>
    <header className="design-hero">
      <p className="design-eyebrow">Guide</p>
      <h1 className="type-title-hero" lang="en">Academic Components</h1>
      <p className="design-lede type-body-bio">Try the homepage components with two selected projects, the Koala and Sudal news items, a single photo and a gallery. See <a className="inline-link" href="/design-links.html#service-annotation">Service Annotation</a> for the service row.</p>
    </header>
    <section className="design-section" id="components">
      <div className="design-example">
        <p className="design-eyebrow">SELECTED PROJECTS</p>
        <PublicationSection id="design-publications" items={selectedPublications} />
        <p className="design-rule">
          For the <a className="inline-link" href="https://fontsinuse.com/uses/27239/politische-texte-series" target="_blank" rel="noopener noreferrer">Politische Texte series on Fonts In Use</a>, August Bachmeier set Paul Levi’s name in italics above the upright title, both in Stempel Garamond at the same size. Here, EB Garamond Italic sets Yi Zou apart. Its letters appear smaller, so we use 17.25px to balance the coauthors’ upright 16px Noto Serif SC. All names share the same weight.
        </p>
      </div>
      <div className="design-example">
        <p className="design-eyebrow">RECENT NEWS</p>
        <ul id="design-news" className="news-list" data-content-rendered="static">
          {stickerExamples.map(entry => <NewsItem key={entry.mascot} entry={entry} />)}
        </ul>
        <p className="design-rule">Hover over or tap the date or text to reveal the thumbnail. Open the sticker, then tap it to turn it over. Move the pointer across the viewer or drag to change the light. Enter or Space switches sides directly. The artwork name and handwritten note stay below the sticker. If the note overflows, Tab to it and scroll with the arrow keys. The corner credit applies to both sides.</p>
        <p className="design-rule">Project links open in this tab. Their text and underline take the publication’s venue color on hover, focus or press.</p>
      </div>
      <div className="design-example" id="photo-preview">
        <p className="design-eyebrow">SINGLE PHOTO</p>
        <ul className="news-list">
          <NewsItem entry={{ dateLabel: "Demo", text: "Portrait of **Yi Zou**", photos: [{
            src: "files/generated/about-profile-400.jpg", alt: "Yi Zou", caption: "Profile portrait · Yi Zou",
          }] }} />
        </ul>
        <p className="design-rule">One image opens directly. Use the circular close button, press Escape, or tap the backdrop to return.</p>
      </div>
      <div className="design-example" id="gallery-preview">
        <p className="design-eyebrow">MULTIPLE PHOTOS</p>
        <ul className="news-list">
          <NewsItem entry={{
            dateLabel: "Demo",
            text: "Website imagery sampler for [DodgeUI](/dodgeui.html) and [Contextual Recovery](/contextual-recovery.html).",
            note: "Sampled from existing profile and project preview assets.",
            photos: [
              {
                src: "files/generated/about-profile-400.jpg",
                alt: "Portrait of Yi Zou",
                caption: "About profile portrait",
              },
              {
                src: "files/generated/projects/dodgeui.webp",
                alt: "DodgeUI project preview",
                caption: "DodgeUI project preview",
              },
              {
                src: "files/generated/projects/contextual-recovery.webp",
                alt: "Contextual Recovery project preview",
                caption: "Contextual Recovery project preview",
              },
            ],
          }} />
        </ul>
        <p className="design-rule">Open the stack to see all images, then select a print to bring it into focus. Try the <a className="inline-link" href="/design-links.html#service-annotation">sticker and certificate pair</a> in Services. The same 44px circle stays in place. Press it once to return to the gallery and again to return to the row.</p>
      </div>
    </section>
    <section className="design-section" id="icon-buttons" aria-labelledby="icon-buttons-title">
      <h2 id="icon-buttons-title" className="type-heading-sm">Icon Buttons</h2>
      <p className="design-intro">A quiet, square control for a single action. The citation below uses the same copy button as the project pages: select it to copy the original BibTeX and see the icon confirm success.</p>
      <p className="design-rule">Center a 16px Lucide icon in a 24px square with 4px on every side. The default surface is transparent and borderless. Hover fills the 8px rounded surface without moving the icon; keyboard focus outlines it. Touch targets grow to 44px. Give each action an accessible name.</p>
      <div className="design-example"><p className="design-eyebrow">PROJECT CITATION</p><Island id="design-citation" name="citation" props={{ bibtex: citationEntry.citation.bibtex, headingLevel: "h3", instanceId: "project-citation" }}><Citation bibtex={citationEntry.citation.bibtex} headingLevel="h3" instanceId="project-citation" /></Island><p className="design-rule">The code frame places its copy button at the upper right with a 4px inset; placement belongs to the frame, not the button. Long lines wrap visually without changing copied text. A visible message reports failure. Without JavaScript, the citation remains selectable.</p></div>
    </section>
  </>;
}
