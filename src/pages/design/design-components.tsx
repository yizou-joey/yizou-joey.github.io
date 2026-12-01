import { Citation } from "@site/components/citation/react";
import news from "../../../contents/news.js";
import publications from "../../../contents/publications.js";
import { NewsItem } from "../../components/content";
import { Island } from "../../components/island";
import { PublicationSection } from "../../components/publications";
import DesignNavigation from "./navigation";

export const metadata = {
  title: "Academic Components | Design Guide | Yi Zou",
  description: "Academic Components in the design guide of Yi Zou's academic website.",
};

const selectedPublications = publications.filter((item) => item.selected).slice(0, 1);
const citationEntry = publications.find((entry) => entry.projectUrl === "dodgeui.html");

export default function DesignComponentsPage() {
  if (!citationEntry) throw new Error("Project citation specimen is missing from project publications.");

  return (
    <main id="design-content" className="design-page design-doc page-gutter section-rail-l1">
      <DesignNavigation currentId="components" />
      <div className="design-doc-main">
        <header className="design-hero">
          <p className="design-eyebrow">Guide</p>
          <h1 className="type-title-hero" lang="en">Academic Components</h1>
          <p className="design-lede type-body-bio">Publication and news rows use the homepage data and components. The news example omits the homepage scroll container. See <a className="inline-link" href="/design-links.html#service-annotation">Service Annotation</a> for the service row.</p>
        </header>
        <section className="design-section" id="components">
          <div className="design-example"><p className="design-eyebrow">SELECTED PUBLICATIONS</p><PublicationSection id="design-publications" items={selectedPublications} /></div>
          <div className="design-example"><p className="design-eyebrow">NEWS</p><ul id="design-news" className="news-bullet-list" data-content-rendered="static">{news.slice(0, 1).map((entry, index) => <NewsItem key={index} entry={entry} />)}</ul></div>
          <div className="design-example"><p className="design-eyebrow">PROJECT CITATION</p><p className="design-intro">A live BibTeX citation from DodgeUI, rendered with the same markup and copy control as the project page. Long lines wrap visually; copying preserves the original text.</p><Island id="design-citation" name="citation" props={{ bibtex: citationEntry.citation.bibtex, headingLevel: "h3", instanceId: "project-citation" }}><Citation bibtex={citationEntry.citation.bibtex} headingLevel="h3" instanceId="project-citation" /></Island><p className="design-rule">A warm border and quiet surface frame the citation. The icon confirms a successful copy; a visible message reports failure. Without JavaScript, the citation remains selectable.</p></div>
        </section>
      </div>
    </main>
  );
}
