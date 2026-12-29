import { readFile } from "node:fs/promises";
import { renderToString } from "react-dom/server";
import { SiteDocument } from "../src/components/site";
import HomePage, { HomeHead, homeMetadata } from "../src/pages/home";
import ArticlePage from "../src/pages/article";
import { articleEntries, compileArticle } from "./articles.js";
import NotFoundPage, { NotFoundHead, notFoundMetadata } from "../src/pages/not-found";
import ProjectPage, { type ProjectEntry } from "../src/pages/project";
import { designPages } from "../contents/design-navigation.js";
import DesignLayout from "../src/pages/design/layout";
import * as Design from "../src/pages/design/design";
import * as ArticleGuide from "../src/pages/design/design-article";
import * as Color from "../src/pages/design/design-color";
import * as Typography from "../src/pages/design/design-typography";
import * as Space from "../src/pages/design/design-space";
import * as Material from "../src/pages/design/design-material";
import * as Links from "../src/pages/design/design-links";
import * as Components from "../src/pages/design/design-components";
import * as Principles from "../src/pages/design/design-principles";
import publications from "../contents/publications.js";
import { getProjectEntries, validateProjectEntry } from "./project-pages.js";

const documents = {
  "design.html": Design,
  "design-article.html": ArticleGuide,
  "design-color.html": Color,
  "design-typography.html": Typography,
  "design-space.html": Space,
  "design-material.html": Material,
  "design-links.html": Links,
  "design-components.html": Components,
  "design-principles.html": Principles,
} satisfies Record<keyof typeof designPages, unknown>;
const projects = getProjectEntries(publications) as ProjectEntry[];

async function loadArticle(name: string, embedded = false) {
  const source = await readFile(new URL(`../contents/articles/${name}`, import.meta.url), "utf8");
  return compileArticle(source, embedded);
}

export const pageFiles = ["index.html", "404.html", ...Object.keys(documents),
  ...projects.map((entry) => entry.projectUrl), ...articleEntries.map((entry) => entry.fileName)];
if (new Set(pageFiles).size !== pageFiles.length) throw new Error("Duplicate published page");

async function readBootstrap() {
  const [theme, transition, css] = await Promise.all([
    readFile(new URL("../js/theme.js", import.meta.url), "utf8"),
    readFile(new URL("../js/project-transition.js", import.meta.url), "utf8"),
    readFile(new URL("../css/styles.css", import.meta.url), "utf8"),
  ]);
  const criticalCss = css.match(/\/\* Project transition bootstrap start \*\/([\s\S]*?)\/\* Project transition bootstrap end \*\//)?.[1];
  if (!criticalCss) throw new Error("Missing project transition bootstrap styles.");
  return { theme, transition, criticalCss };
}

export async function renderPage(fileName: string, projectOverride?: ProjectEntry) {
  const bootstrap = await readBootstrap();
  const scripts = ["/js/favicon.js"];
  const post = articleEntries.find((entry) => entry.fileName === fileName);
  let document;
  if (fileName === "index.html") {
    document = <SiteDocument pageType="home" {...homeMetadata}
      head={<HomeHead />} bootstrap={bootstrap} scripts={[...scripts, "/src/client/islands.tsx"]} analytics>
      <HomePage />
    </SiteDocument>;
  } else if (fileName === "404.html") {
    document = <SiteDocument pageType="notFound" {...notFoundMetadata} head={<NotFoundHead />}
      bootstrap={bootstrap} scripts={["/js/404.js", ...scripts]} analytics><NotFoundPage /></SiteDocument>;
  } else if (post) {
    const article = await loadArticle(`${post.slug}.mdx`);
    const { title, description, author, date } = article.meta;
    document = <SiteDocument pageType="article" title={`${title} | Yi Zou`} description={description}
      bootstrap={bootstrap} scripts={[...scripts, "/src/client/article-notes.ts"]}
      head={<>
        {post.slug === "article-template" && <meta name="robots" content="noindex" />}
        <link rel="canonical" href={`https://yizou-joey.github.io${post.href}`} />
        <meta name="author" content={author} />
        <meta property="og:type" content="article" />
        <meta property="article:published_time" content={date} />
      </>}><ArticlePage article={article} /></SiteDocument>;
  } else if (Object.hasOwn(documents, fileName)) {
    const key = fileName as keyof typeof documents;
    const { default: Page, metadata } = documents[key];
    const entryPreviews = key === "design-links.html" || key === "design-components.html";
    if (fileName === "design.html") scripts.push("/src/client/design-redirect.ts");
    if (["design-color.html", "design-typography.html"].includes(fileName)) scripts.unshift("/js/design-atlas.js");
    if (entryPreviews) scripts.push("/src/client/islands.tsx");
    document = <SiteDocument pageType="document" {...metadata} bootstrap={bootstrap} scripts={scripts}>
      <DesignLayout currentId={designPages[key]} entryPreviews={entryPreviews}><Page /></DesignLayout>
    </SiteDocument>;
  } else {
    const entry = projectOverride || projects.find((item) => item.projectUrl === fileName);
    if (!entry) throw new Error(`Unknown published page: ${fileName}`);
    validateProjectEntry(entry);
    const details = entry.project.detailsMdx ? await loadArticle(entry.project.detailsMdx, true) : undefined;
    if (details) scripts.push("/src/client/article-notes.ts");
    const title = `${entry.project.name} — Yi Zou`;
    const canonical = `https://yizou-joey.github.io/${fileName}`;
    document = <SiteDocument pageType="project" title={title} description={entry.project.description}
      bootstrap={bootstrap} scripts={[...scripts, "/src/client/islands.tsx"]}
      head={<>
        <meta name="author" content="Yi Zou (Joey)" />
        <meta name="keywords" content="Yi Zou, Joey Zou, Zou Yi, Yizou Joey, HKUST Guangzhou, academic homepage, HCI, human-computer interaction, XR, extended reality, adaptive user interfaces, context-aware systems, computational media and art" />
        <link rel="canonical" href={canonical} />
        <meta name="google-site-verification" content="mXlA4ZfyJgMSfTaaWP-c-G6PWju08kdNWCh7r_-6zgI" />
        <meta property="og:site_name" content="Yi Zou" />
        <meta property="og:url" content={canonical} />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={entry.project.description} />
        <meta property="og:type" content="website" />
        <meta name="twitter:card" content="summary" />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={entry.project.description} />
      </>}><ProjectPage entry={entry} details={details} /></SiteDocument>;
  }
  // Hydratable serialization is also used for the static document so React's
  // text boundaries within islands match their first browser render.
  return `<!DOCTYPE html>${renderToString(document)}`;
}
