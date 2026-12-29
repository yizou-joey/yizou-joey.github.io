import { Citation } from "@site/components/citation/react";
import { ProjectHeading, ProjectVideo, type PublicationEntry } from "@site/components/publication/react";
import { Island } from "../components/island";
import { ArticleBody, type Article } from "../components/article";

export interface ProjectEntry extends PublicationEntry {
  projectUrl: string;
  doi: string;
  project: {
    name: string;
    description: string;
    abstract: string;
    abstractVerifiedOn: string;
    detailsHtml?: string;
    detailsMdx?: string;
  };
  preview: { src: string; alt: string; fit?: string };
  citation: { bibtex: string; source: string; confirmedOn: string };
}

// Content remains repository-owned; validation is performed before rendering.
export default function ProjectPage({ entry, details }: { entry: ProjectEntry; details?: Article }) {
  const { project, preview } = entry;
  return <main className="project-page page-gutter">
    <div className="project-opening">
      <header id="project-heading" className="project-heading" data-content-rendered="static">
        <ProjectHeading entry={entry} />
      </header>
    </div>
    <section className="project-intro" aria-labelledby="project-overview">
      <div className="project-copy">
        <h2 id="project-overview" className="type-title-section">Abstract</h2>
        <p className="type-body-bio" data-abstract-doi={entry.doi} data-abstract-verified-on={project.abstractVerifiedOn}>{project.abstract}</p>
      </div>
      <div className="project-media">
        <figure className="project-figure">
          <div id="project-image" className="project-image-frame">
            <img className={preview.fit === "contain" ? "project-image--contain" : undefined} src={preview.src}
              width="320" height="200" alt={preview.alt} decoding="sync" fetchPriority="high" />
          </div>
        </figure>
      </div>
    </section>
    {project.detailsHtml?.trim() && <div className="project-details type-body-bio" dangerouslySetInnerHTML={{ __html: project.detailsHtml }} />}
    {details && <ArticleBody article={details} embedded />}
    <ProjectVideo entry={entry} />
    <Island name="citation" props={{ bibtex: entry.citation.bibtex, instanceId: "project-citation" }}>
      <Citation bibtex={entry.citation.bibtex} instanceId="project-citation" />
    </Island>
  </main>;
}
