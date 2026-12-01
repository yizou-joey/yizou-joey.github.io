import React from "react";

export const notFoundMetadata = {
  title: "404 Not Found | Yi Zou",
  description: "Page not found. Return to Yi Zou's homepage.",
};

export function NotFoundHead() {
  return <>
    <meta name="author" content="Yi Zou" />
    <meta property="og:title" content="404 Not Found | Yi Zou" />
    <meta property="og:description" content="The page cannot be found. Navigate back to the homepage of Yi Zou." />
    <meta property="og:type" content="website" />
  </>;
}

export function NotFoundPage() {
  return <main className="error404-main" aria-labelledby="error404-title" aria-describedby="error404-message">
    <section className="error404-shell page-gutter">
      <article className="error404-container">
        <p className="error404-kicker type-label text-muted">Page Not Found</p>
        <h1 id="error404-title" className="error404-display">404</h1>
        <p id="error404-message" className="error404-copy type-body-bio">This page may have moved or no longer exists.</p>
        <nav className="error404-actions" aria-label="Error recovery">
          <a href="/" className="error404-link">Take me home</a>{" "}
          <span className="error404-separator" aria-hidden="true">/</span>{" "}
          <a href="/" id="error404-back" className="error404-link">Go back</a>
        </nav>
      </article>
    </section>
  </main>;
}

export default NotFoundPage;
