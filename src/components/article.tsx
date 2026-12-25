import type { ComponentProps, ReactNode } from "react";
import type { MDXComponents } from "mdx/types";
import type { readArticle } from "../../build/articles.js";

export type Article = Awaited<ReturnType<typeof readArticle>> & { illustrations?: MDXComponents };

function Figure({ children, src, alt, caption, width = "body" }: {
  children?: ReactNode; src?: string; alt?: string; caption: string; width?: "body" | "wide" | "page";
}) {
  if (src && alt === undefined) throw new Error(`Missing figure alt: ${src}`);
  return <figure className="article-figure" data-width={width}>
    {src ? <img src={src} alt={alt} loading="lazy" /> : children}
    <figcaption>{caption}</figcaption>
  </figure>;
}

const components: MDXComponents = {
  Figure,
  Sidenote: ({ children }: { children: ReactNode }) => <aside className="article-aside">{children}</aside>,
  h2: (props) => <h2 {...props} className="type-title-section" />,
  h3: (props) => <h3 {...props} className="type-title-subsection" />,
  a: (props) => <a {...props} className="inline-link" />,
  table: (props) => <div className="article-table" tabIndex={0} role="region" aria-label="Data table">
    <table {...props} />
  </div>,
  pre: (props: ComponentProps<"pre">) => <pre {...props} tabIndex={0} role="region" aria-label="Code sample" />,
};

interface Reference {
  number: number;
  title: string;
  source: string;
  url: string;
  links: string[];
}

export function ArticleBody({ article }: { article: Article }) {
  const { Body, references, illustrations } = article;
  return <div className="article-body type-body-bio">
    <Body components={{ ...components, ...illustrations }} />
    {references.length > 0 && <section className="article-references">
      <h2 className="type-title-section" id="references">References</h2>
      <ol>{references.map(({ number, title, source, url, links }: Reference) =>
        <li key={number} id={`reference-${number}`}>
          <a className="inline-link" href={url}>{title}</a>. {source}
          {links.map((link, i) => <a key={link} data-backlink="" className="inline-link"
            aria-label={`Back to citation ${number}, occurrence ${i + 1}`} href={`#${link}`}>
            {" "}↩{i > 0 && <sup>{i + 1}</sup>}
          </a>)}
        </li>)}</ol>
    </section>}
  </div>;
}
