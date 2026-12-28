import { ArticleBody, type Article } from "../components/article";

export default function ArticlePage({ article }: { article: Article }) {
  const { meta, headings } = article;
  const date = new Date(meta.date).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return <main id="article-content" className="article-page page-gutter">
    <article>
      <header className="article-header">
        <div>
          <h1 className="article-title">{meta.title}</h1>
          <p className="type-body-bio">{meta.description}</p>
          <p className="article-byline type-nav">{meta.author} · <time dateTime={meta.date}>{date}</time></p>
        </div>
        {meta.toc && headings.length > 0 && <nav aria-label="On this page" className="article-outline type-nav">
          <details>
            <summary className="type-label text-muted">On This Page</summary>
            <ul>{headings.map(({ title, id }) =>
              <li key={id}><a className="inline-link" href={`#${id}`}>{title}</a></li>)}</ul>
          </details>
        </nav>}
      </header>
      <ArticleBody article={article} />
    </article>
  </main>;
}
