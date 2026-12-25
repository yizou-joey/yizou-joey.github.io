import { readFile } from "node:fs/promises";
import { renderToString } from "react-dom/server";
import { SiteDocument } from "../src/components/site";
import HomePage, { HomeHead } from "../src/pages/home";
import ArticlePage from "../src/pages/article";
import * as pointingFigures from "../src/pages/pointing-figures";
import { articleFiles, readArticle } from "./articles.js";
import NotFoundPage from "../src/pages/not-found";
import ProjectPage, { type ProjectEntry } from "../src/pages/project";
import Design, { metadata as designMetadata } from "../src/pages/design/design";
import ArticleGuide, { metadata as articleMetadata } from "../src/pages/design/design-article";
import Color, { metadata as colorMetadata } from "../src/pages/design/design-color";
import Typography, { metadata as typeMetadata } from "../src/pages/design/design-typography";
import Space, { metadata as spaceMetadata } from "../src/pages/design/design-space";
import Material, { metadata as materialMetadata } from "../src/pages/design/design-material";
import Links, { metadata as linksMetadata } from "../src/pages/design/design-links";
import Components, { metadata as componentsMetadata } from "../src/pages/design/design-components";
import Principles, { metadata as principlesMetadata } from "../src/pages/design/design-principles";
import publications from "../contents/publications.js";
import { getProjectEntries, validateProjectEntry } from "./project-pages.js";

const documents = {
  "design.html": { component: Design, ...designMetadata },
  "design-article.html": { component: ArticleGuide, ...articleMetadata },
  "design-color.html": { component: Color, ...colorMetadata },
  "design-typography.html": { component: Typography, ...typeMetadata },
  "design-space.html": { component: Space, ...spaceMetadata },
  "design-material.html": { component: Material, ...materialMetadata },
  "design-links.html": { component: Links, ...linksMetadata },
  "design-components.html": { component: Components, ...componentsMetadata },
  "design-principles.html": { component: Principles, ...principlesMetadata },
};
const projects = getProjectEntries(publications) as ProjectEntry[];
async function loadArticle(file: string, embedded = false) {
  const article = await readArticle(file, embedded);
  const illustrations = file.replace(/\.html$/, ".mdx") === "pointing.mdx" ? pointingFigures : undefined;
  return { ...article, illustrations };
}

export const pageFiles = ["index.html", "404.html", ...Object.keys(documents), ...projects.map((entry) => entry.projectUrl), ...articleFiles];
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
  let document;
  if (fileName === "index.html") {
    document = <SiteDocument pageType="home" title="Yi Zou"
      description="Academic homepage of Yi Zou (Joey), a first-year PhD student at HKUST (Guangzhou) researching Human-Computer Interaction (HCI), adaptive user interfaces, and extended reality (XR)."
      head={<HomeHead />} bootstrap={bootstrap} scripts={[...scripts, "/src/client/islands.tsx"]} analytics>
      <HomePage />
    </SiteDocument>;
  } else if (fileName === "404.html") {
    document = <SiteDocument pageType="notFound" title="404 Not Found | Yi Zou"
      description="Page not found. Return to Yi Zou's homepage." bootstrap={bootstrap}
      head={<>
        <meta name="author" content="Yi Zou" />
        <meta property="og:title" content="404 Not Found | Yi Zou" />
        <meta property="og:description" content="The page cannot be found. Navigate back to the homepage of Yi Zou." />
        <meta property="og:type" content="website" />
      </>} scripts={["/js/404.js", ...scripts]} analytics><NotFoundPage /></SiteDocument>;
  } else if (articleFiles.includes(fileName)) {
    const article = await loadArticle(fileName);
    const { title, description, author, date } = article.meta;
    document = <SiteDocument pageType="article" title={`${title} | Yi Zou`} description={description}
      bootstrap={bootstrap} scripts={[...scripts, "/src/client/article-notes.ts"]}
      head={<>
        <meta name="author" content={author} />
        <meta property="og:type" content="article" />
        <meta property="article:published_time" content={date} />
      </>}><ArticlePage article={article} /></SiteDocument>;
  } else if (Object.hasOwn(documents, fileName)) {
    const spec = documents[fileName as keyof typeof documents];
    const Page = spec.component;
    if (fileName === "design.html") scripts.push("/src/client/design-redirect.ts");
    if (["design-color.html", "design-typography.html"].includes(fileName)) scripts.unshift("/js/design-atlas.js");
    if (["design-links.html", "design-components.html"].includes(fileName)) scripts.push("/src/client/islands.tsx");
    document = <SiteDocument pageType="document"
      title={spec.title}
      description={spec.description} bootstrap={bootstrap} scripts={scripts}><Page /></SiteDocument>;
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
