import type { ComponentProps, ReactNode } from "react";
import type { MDXComponents } from "mdx/types";
import { publicAssetPath } from "@site/components/shared/asset";
import type { compileArticle } from "../../build/articles.js";

export type Article = Awaited<ReturnType<typeof compileArticle>> & { illustrations?: MDXComponents };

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
    {src ? <img src={publicAssetPath(src)} alt={alt} loading="lazy" /> : children}
    <figcaption>{caption}</figcaption>
  </figure>;
}

function ListItem(props: ComponentProps<"li"> & {
  "data-note-number"?: string; "data-note-return"?: string; "data-source"?: boolean;
}) {
  const { "data-note-number": number, "data-note-return": href, "data-source": citation } = props;
  if (!number || !href) return <li {...props} />;
  return <li id={props.id} className="article-note">
    <a data-backlink="" className="inline-link" href={href}
      aria-label={`Return to ${citation ? "citation" : "footnote"} ${number} in the text`}>
      <sup>{citation ? `[${number}]` : number}</sup>
    </a>
    <div>{props.children}</div>
  </li>;
}

const components: MDXComponents = {
  Figure,
  img: ({ src, ...props }) => <img {...props} src={typeof src === "string" ? publicAssetPath(src) : src} />,
  Passage: ({ children }: { children: ReactNode }) => <span className="article-passage">{children}</span>,
  a: (props) => {
    const link = <a {...props} className="inline-link" />;
    return "data-cite" in props ? <sup>{link}</sup> : link;
  },
  li: ListItem,
  table: (props) => <div className="article-table" role="region" aria-label="Data table">
    <table {...props} />
  </div>,
  pre: (props: ComponentProps<"pre">) => <pre {...props} role="region" aria-label="Code sample" />,
};

export function ArticleBody({ article, embedded = false }: { article: Article; embedded?: boolean }) {
  const { Body, illustrations, headings } = article;
  const mobileToc = !embedded && article.meta.mobileToc === true;
  function SectionHeading(props: ComponentProps<"h2">) {
    return <>
      {mobileToc && props.id === headings[0]?.id && <ArticleOutline headings={headings} mobile />}
      <h2 {...props} className={embedded ? "type-heading-sm" : "type-heading-lg"} />
    </>;
  }
  function SubsectionHeading(props: ComponentProps<"h3">) {
    return <h3 {...props} className={embedded ? "type-heading-sm text-muted" : "type-heading-md"} />;
  }
  return <div className="article-body type-body-bio">
    <Body components={{ ...components, h2: SectionHeading, h3: SubsectionHeading, ...illustrations }} />
  </div>;
}
