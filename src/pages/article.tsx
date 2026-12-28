import { ArticleBody, ArticleOutline, type Article } from "../components/article";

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
        {meta.toc === true && <ArticleOutline headings={headings} />}
      </header>
      <ArticleBody article={article} mobileToc={meta.mobileToc === true} />
    </article>
  </main>;
}
