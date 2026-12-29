import type { ComponentProps, ReactNode } from "react";
import type { MDXComponents } from "mdx/types";
import type { readArticle } from "../../build/articles.js";

export type Article = Awaited<ReturnType<typeof readArticle>> & { illustrations?: MDXComponents };

export function ArticleOutline({ headings, mobile = false }: { headings: Article["headings"]; mobile?: boolean }) {
  if (!headings.length) return null;
  const links = <ul>{headings.map(({ title, id }) =>
    <li key={id}><a className="inline-link" href={`#${id}`}>{title}</a></li>)}</ul>;
  return <nav aria-label="On this page" className="article-outline type-nav">
    {mobile ? <details>
      <summary className="type-label text-muted">Contents</summary>
      {links}
    </details> : <>
      <p className="type-label text-muted">On This Page</p>
      {links}
    </>}
  </nav>;
}

function Figure({ children, src, alt, caption, width = "body" }: {
  children?: ReactNode; src?: string; alt?: string; caption: string; width?: "body" | "wide" | "page";
}) {
  if (src && alt === undefined) throw new Error(`Missing figure alt: ${src}`);
  return <figure className="article-figure" data-width={width}>
    {src ? <img src={src} alt={alt} loading="lazy" /> : children}
    <figcaption>{caption}</figcaption>
  </figure>;
}

function NoteEntry({ id, number, href, footnote, children }: {
  id?: string; number: string | number; href: string; footnote?: boolean; children: ReactNode;
}) {
  return <li id={id} className="article-note">
    <a data-backlink="" className="inline-link" href={href}
      aria-label={`Return to ${footnote ? "footnote" : "citation"} ${number} in the text`}>
      <sup>{footnote ? number : `[${number}]`}</sup>
    </a>
    <div>{children}</div>
  </li>;
}

const components: MDXComponents = {
  Figure,
  Passage: ({ children }: { children: ReactNode }) => <span className="article-passage">{children}</span>,
  a: (props) => {
    const link = <a {...props} className="inline-link" />;
    return "data-cite" in props ? <sup>{link}</sup> : link;
  },
  li: (props: ComponentProps<"li"> & { "data-note-number"?: string; "data-note-return"?: string; "data-source"?: boolean }) =>
    props["data-note-number"] && props["data-note-return"]
      ? <NoteEntry id={props.id} number={props["data-note-number"]} href={props["data-note-return"]} footnote={!props["data-source"]}>
        {props.children}
      </NoteEntry>
      : <li {...props} />,
  table: (props) => <div className="article-table" role="region" aria-label="Data table">
    <table {...props} />
  </div>,
  pre: (props: ComponentProps<"pre">) => <pre {...props} role="region" aria-label="Code sample" />,
};

export function ArticleBody({ article, mobileToc = false, embedded = false }: {
  article: Article; mobileToc?: boolean; embedded?: boolean;
}) {
  const { Body, illustrations, headings } = article;
  function SectionHeading(props: ComponentProps<"h2">) {
    return <>
      {mobileToc && props.id === headings[0]?.id && <ArticleOutline headings={headings} mobile />}
      <h2 {...props} className={embedded ? "type-title-section" : "article-section-title"} />
    </>;
  }
  function SubsectionHeading(props: ComponentProps<"h3">) {
    return <h3 {...props} className={embedded ? "type-title-subsection" : "article-subsection-title"} />;
  }
  return <div className="article-body type-body-bio">
    <Body components={{ ...components, h2: SectionHeading, h3: SubsectionHeading, ...illustrations }} />
  </div>;
}
