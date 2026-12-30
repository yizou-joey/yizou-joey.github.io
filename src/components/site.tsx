import React, { type ReactNode } from "react";

export const siteOrigin = "https://yizou.info";

export type PageType = "home" | "project" | "document" | "article" | "notFound";
export interface SiteDocumentProps {
  pageType: PageType;
  title: string;
  description: string;
  children: ReactNode;
  head?: ReactNode;
  scripts: string[];
  preloadByline?: boolean;
  bootstrap: { theme: string; transition: string; criticalCss: string };
  analytics?: boolean;
}

const rays = "M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7";
const iconProps = {
  xmlns: "http://www.w3.org/2000/svg", viewBox: "0 0 24 24", fill: "none",
  stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const, "aria-hidden": true as const, focusable: "false" as const,
};

export function SiteHeader({ pageType }: { pageType: PageType }) {
  return <header className="site-header" lang={pageType === "document" ? "en" : undefined}>
    <div className="site-header-frame"><div className="site-header-inner">
      <div className="site-header-brand"><span className="type-brand text-ink">Yi</span></div>
      <nav className="site-header-nav type-nav" aria-label="Primary">
        {pageType === "home" ? <span className="site-header-link" aria-current="page">Home</span> : <a className="site-header-link" href="/">Home</a>}
        {/* Tabler Outline icons; license: files/icons/tabler-LICENSE.txt */}
        <button className="site-theme-toggle" type="button" data-theme-toggle="" hidden aria-label="Switch to dark mode" title="Switch to dark mode">
          <svg className="site-theme-icon site-theme-icon--moon" {...iconProps}><path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454l0 .008" /></svg>
          <svg className="site-theme-icon site-theme-icon--sun" {...iconProps}><path d="M8 12a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" /><path d={rays} /></svg>
          <svg className="site-theme-morph" {...iconProps}><path className="site-theme-disc" /><path className="site-theme-rays" d={rays} /></svg>
        </button>
      </nav>
    </div></div>
    <div className="site-header-rule" />
  </header>;
}

export function SiteFooter({ pageType }: { pageType: PageType }) {
  const decorated = pageType === "home" || pageType === "notFound";
  return <footer className="site-footer site-footer--colophon" data-site-footer="true" lang={pageType === "document" ? "en" : undefined}>
    <div className="page-colophon"><div className={`page-colophon-inner${decorated ? "" : " page-colophon-inner--text-only"}`}>
      <p className="site-footer-note page-colophon-copyright">© 2026 Yi Zou</p>
      {decorated && <span className="halftone-colophon" aria-hidden="true" />}
      <p className="site-footer-note page-colophon-updated">Updated <time dateTime="2026-09">Sep 2026</time></p>
    </div></div>
  </footer>;
}

export function SiteDocument({ pageType, title, description, children, head, scripts, bootstrap, analytics = false,
  preloadByline = pageType === "home" || pageType === "project" }: SiteDocumentProps) {
  return <html lang="en">
    <head>
      <meta charSet="UTF-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1.0" />
      <meta name="text-scale" content="scale" />
      <script data-theme-bootstrap="" dangerouslySetInnerHTML={{ __html: bootstrap.theme }} />
      <style dangerouslySetInnerHTML={{ __html: bootstrap.criticalCss }} />
      <script dangerouslySetInnerHTML={{ __html: bootstrap.transition }} />
      {pageType === "home" && <link rel="expect" href="#publications-list" blocking="render" />}
      {pageType === "project" && <link rel="expect" href="#project-image" blocking="render" />}
      <title>{title}</title>
      <meta name="description" content={description} />
      {head}
      <link rel="icon" href="/files/favicon.svg" type="image/svg+xml" data-dynamic-favicon=""
        data-active-icon="/files/favicon.svg" data-idle-icon="/files/favicon-idle.svg"
        data-active-light-icon="/files/favicon.svg" data-idle-light-icon="/files/favicon-idle.svg"
        data-active-dark-icon="/files/favicon-light.svg" data-idle-dark-icon="/files/favicon-idle-light.svg" />
      {pageType === "project" && <link rel="preconnect" href="https://www.youtube-nocookie.com" />}
      <link rel="preload" href="/files/fonts/site/noto-serif-sc.woff2" as="font" type="font/woff2" crossOrigin="" />
      {preloadByline && <link rel="preload" href="/files/fonts/site/folio-study-01-italic.woff2" as="font"
        type="font/woff2" crossOrigin="" fetchPriority="low" />}
      <link rel="stylesheet" href="/src/styles.css" />
      <script type="speculationrules" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        prerender: [{ where: { and: [{ href_matches: "/*" }, { not: { href_matches: "/files/*" } }, { not: { href_matches: "/DESIGN.md" } }] }, eagerness: "moderate" }],
      }) }} />
      {pageType === "document" && <link rel="expect" href="#design-content" blocking="render" />}
      {pageType === "article" && <link rel="expect" href="#article-content" blocking="render" />}
    </head>
    <body className="text-ink">
      <div className="site-shell">
        {pageType === "notFound"
          ? <div className="site-page-stack site-page-stack--screen"><SiteHeader pageType={pageType} />{children}<SiteFooter pageType={pageType} /></div>
          : <><SiteHeader pageType={pageType} />{children}</>}
      </div>
      {pageType !== "notFound" && <SiteFooter pageType={pageType} />}
      {analytics && <script data-goatcounter="https://joeyzou.goatcounter.com/count" async src="https://gc.zgo.at/count.js" />}
      {scripts.map((src) => <script key={src} type="module" src={src} />)}
    </body>
  </html>;
}
