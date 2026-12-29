import type { ReactNode } from "react";

export const metadata = {
  title: "Typography | Design Guide | Yi Zou",
  description: "Typography in the design guide of Yi Zou's academic website.",
};

function TypeSample({ className, usage, children }: {
  className: string; usage?: string; children: ReactNode;
}) {
  return <div className="design-type-row">
    <div className="design-type-meta"><code>{`.${className}`}</code>{usage && <p>{usage}</p>}</div>
    <div className={className}>{children}</div>
  </div>;
}

export default function DesignTypographyPage() {
  return <>
    <header className="design-hero">
      <p className="design-eyebrow">Foundations</p>
      <h1 className="type-title-hero" lang="en">Typography</h1>
      <p className="design-lede type-body-bio">Serif type carries names, titles and prose. Sans-serif headings in three sizes help readers find their way through an article, a list of projects or a guide.</p>
    </header>
    <section className="design-section" id="type" lang="en">
      <p className="design-caption"><strong>Heading Case:</strong> Capitalize every word, including short words; preserve names, acronyms, code, and published titles as supplied. Body text uses sentence case.</p>
      <TypeSample className="type-title-hero">Research &amp; Ideas</TypeSample>
      <TypeSample className="type-title-hero-sub">A Thoughtful Practice</TypeSample>
      <TypeSample className="article-title">How Far Is A Small Target?</TypeSample>
      <TypeSample className="type-heading-lg" usage="Article chapters and endnotes">Measuring The Reach</TypeSample>
      <TypeSample className="type-heading-md" usage="Homepage sections and article subsections">Selected Projects</TypeSample>
      <TypeSample className="type-heading-sm" usage="Project sections, guide groups and component headings">Research Resources</TypeSample>
      <p className="design-caption">All three sizes use weight 500. Add <code>.text-muted</code> to distinguish a secondary group. Choose the HTML heading level by its place in the document.</p>
      <TypeSample className="type-body-bio" usage="Narrative prose · articles, biography, project abstracts, and error copy">
        I explore how interactive systems can help people navigate complex situations. My research brings together human-computer interaction, extended reality, and adaptive interfaces to support thoughtful experiences in context.
      </TypeSample>
      <TypeSample className="type-body-sm" usage="Supporting information · profile contacts and guide explanations">
        Guangzhou, China · Email · GitHub · Scholar<br />Supporting text offers context without competing with the main narrative. Use the same compact serif style for the guide's explanations and notes.
      </TypeSample>
      <TypeSample className="type-label" usage="Compact sans-serif labels">RESEARCH / 2026</TypeSample>
      <p className="design-caption">The metrics show computed styles. Your browser may use a fallback for individual characters. Editorial components such as <a className="inline-link" href="/design-components.html#components">Recent News</a> have their own text styles.</p>
    </section>
  </>;
}
