import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Citation } from "../packages/site-components/src/citation/components.tsx";
import config from "../vite.config.js";
import publications from "../contents/publications.js";
import services from "../contents/services.js";
import { getProjectEntries, renderProjectPage } from "../build/project-pages.js";
import { renderProjectCitationHtml } from "@site/components/citation/render";
import { copyCitationText } from "@site/components/citation/behavior";
import { renderPublicationItemHtml, renderProjectVideoHtml } from "../js/utils.js";
import {
  renderProjectHeadingHtml as renderPackageProjectHeadingHtml,
  renderPublicationItemHtml as renderPackagePublicationItemHtml,
  renderSelectedPublicationsHtml as renderPackageSelectedPublicationsHtml,
} from "@site/components/publication/render";
import { renderNewsInline as renderPackageNewsInline } from "@site/components/shared/render";
import { renderNewsItemHtml, renderSelectedPublicationsHtml, renderServicesItemHtml } from "../js/renderers.js";
import { renderServiceItemHtml as renderPackageServiceItemHtml } from "@site/components/service/render";

const plugin = config.plugins.find((item) => item.name === "react-pages");
assert(plugin, "The page renderer is registered.");
const projects = publications.filter((entry) => entry.projectUrl);
const render = (entry) => plugin.transformIndexHtml.handler("", { filename: entry.projectUrl });
const entry = projects[0];
const decodeAttribute = (value) => value.replace(/&quot;/g, '"').replace(/&#x27;/g, "'")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const islandProps = (html, name) => {
  const tag = html.match(new RegExp(`<[^>]+data-island="${name}"[^>]*>`))?.[0];
  assert(tag, `${name} has a hydration boundary`);
  const encoded = tag.match(/data-island-props="([^"]*)"/)?.[1];
  assert(encoded, `${name} has serialized props`);
  return JSON.parse(decodeAttribute(encoded));
};
const headingFixture = {
  venue: "IEEE VR",
  venueKey: "ieee-vr",
  venueUrl: "https://example.test/venue?a=1&b=2",
  type: "W",
  workshopLabel: "VR & UX",
  typeLink: "https://example.test/type?a=1&b=2",
  award: "Best <Paper> & Demo",
  title: 'A **bold** <title> & [link](https://example.test/?a=1&b=2)',
  authors: "A. Author\\*",
  projectUrl: "sample.html",
  paperUrl: "https://example.test/paper?a=1&b=2",
};
assert.equal(renderPackageProjectHeadingHtml(headingFixture),
  '<div class="project-heading-copy"><div class="project-labels"><div class="publication-eyebrow venue-ieee-vr"><span class="publication-eyebrow-venue"><a href="https://example.test/venue?a=1&amp;b=2" class="inline-link news-venue-link news-venue-token venue-ieee-vr" data-venue="ieee-vr" target="_blank" rel="noopener noreferrer">IEEE VR</a></span><span class="publication-eyebrow-group"><span class="publication-eyebrow-separator" aria-hidden="true"></span><span>Workshop<span class="publication-eyebrow-dash">·</span><a href="https://example.test/type?a=1&amp;b=2" target="_blank" rel="noopener noreferrer" class="inline-link news-venue-link venue-ieee-vr">VR &amp; UX</a></span></span><span class="publication-eyebrow-group"><span class="publication-eyebrow-separator" aria-hidden="true"></span><span class="publication-eyebrow-status publication-eyebrow-award">BEST &lt;PAPER&gt; &amp; DEMO</span></span></div></div><h1 class="project-title">A <strong>bold</strong> &lt;title&gt; &amp; <a href="https://example.test/?a=1&amp;b=2" class="inline-link" target="_blank" rel="noopener noreferrer">link</a></h1><p class="publication-authors-serif">A. Author<sup>*</sup></p></div><nav class="project-resources" aria-label="Project resources"><div class="publication-bracket-links"><a href="https://example.test/paper?a=1&amp;b=2" target="_blank" rel="noopener noreferrer">[<span class="bracket-text">Paper</span>]</a></div></nav>',
  "Migrated project-heading renderer preserves the approved legacy reference fixture exactly");
assert.equal(renderPackageNewsInline({
  text: 'Award & **MMSys** <tag>', venue: "MMSys", venueKey: "mmsys",
  venueUrl: "https://example.test/?a=1&b=2", award: "Not present",
}), 'Award &amp; <strong><a href="https://example.test/?a=1&amp;b=2" class="inline-link news-venue-link news-venue-token venue-mmsys" data-venue="mmsys" target="_blank" rel="noopener noreferrer">MMSys</a></strong> &lt;tag&gt;',
"Migrated shared news-inline renderer preserves escaping and venue-link output");
assert.equal(renderNewsItemHtml({ date: "2026-11-16", text: "MMSys & news", venue: "MMSys", venueKey: "mmsys", venueUrl: "https://example.test/news" }),
  '<li class="news-entry editorial-news-row"><time class="editorial-date-start" dateTime="2026-11">Nov. 2026</time><div class="editorial-news-content"><div class="news-copy"><a href="https://example.test/news" class="inline-link news-venue-link news-venue-token venue-mmsys" data-venue="mmsys" target="_blank" rel="noopener noreferrer">MMSys</a> &amp; news</div></div></li>',
  "News shows month precision and preserves the shared venue link and escaping");
const serviceFixture = {
  date: "2026-11-16", role: "Program Chair", event: "[MMSys](https://example.test)",
  eventEdition: "2026", eventFullName: "ACM Multimedia Systems", location: "Somewhere",
  venueKey: "mmsys",
};
assert.equal(renderServicesItemHtml(serviceFixture), renderPackageServiceItemHtml(serviceFixture),
  "Service list caller and package public service renderer produce identical rows");
const citationHtml = renderProjectCitationHtml(entry.citation.bibtex);
assert(citationHtml.includes(`<pre class="project-citation-code"><code>${entry.citation.bibtex}</code></pre>`),
  "Shared citation output preserves the canonical BibTeX text exactly");
assert(citationHtml.includes('aria-label="Copy BibTeX" hidden') && citationHtml.includes('role="status"'),
  "Shared citation retains progressive enhancement and accessible status markup");
assert(renderProjectCitationHtml('<&"').includes("&lt;&amp;&quot;"),
  "Shared citation escapes special characters");
assert.throws(() => renderProjectCitationHtml("text", { headingLevel: "h1" }), /Unsupported project citation heading level/);
assert.match(citationHtml, /aria-labelledby="project-citation-title"/);
assert.match(citationHtml, /<h2 id="project-citation-title"/,
  "The compatibility renderer retains the established default heading ID.");
const citationInstances = [
  { bibtex: "First citation", instanceId: "citation-first" },
  { bibtex: "Second citation", instanceId: "citation-second", headingLevel: "h3" },
];
const citationPair = renderToStaticMarkup(createElement("main", null,
  citationInstances.map((props) => createElement(Citation, { ...props, key: props.instanceId }))));
assert.deepEqual([...citationPair.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]),
  ["citation-first-title", "citation-second-title"], "Same-page citations have distinct explicit heading IDs.");
for (const props of citationInstances) {
  const standalone = renderToStaticMarkup(createElement(Citation, props));
  assert(citationPair.includes(standalone),
    "A citation rendered in a full document matches its independent hydration-root markup.");
  assert(standalone.includes(`aria-labelledby="${props.instanceId}-title"`),
    "Each citation references its own heading.");
  assert.equal(renderProjectCitationHtml(props.bibtex, props), standalone,
    "The compatibility renderer forwards explicit instance IDs.");
}
for (const instanceId of [undefined, null, "", " ", "citation first", "citation\tfirst", "citation\nfirst", "citation\u0000first"]) {
  assert.throws(() => renderToStaticMarkup(createElement(Citation, { bibtex: "text", instanceId })),
    /instanceId must be a non-empty HTML token/, "The core component requires a valid explicit instance ID.");
  if (instanceId !== undefined) {
    assert.throws(() => renderProjectCitationHtml("text", { instanceId }),
      /instanceId must be a non-empty HTML token/, "The compatibility renderer rejects invalid explicit instance IDs.");
  }
}
assert.equal(await copyCitationText("SSR"), false, "Clipboard helper is safe without a DOM.");
for (const [project, key, pages] of [
  [projects[0], "11489759", "1100--1101"],
  [projects[1], "11489824", "368--372"],
]) {
  assert(project.citation.bibtex.startsWith(`@INPROCEEDINGS{${key},\n`));
  assert(!/^\s*(volume|number|keywords)\s*=/m.test(project.citation.bibtex));
  assert(project.citation.bibtex.includes(`  pages={${pages}},`));
  assert(project.citation.bibtex.endsWith("}\n}"), "Final entry brace has its own line");
  assert.equal(project.citation.source, "edited-user-confirmed-export");
  assert.equal(project.citation.confirmedOn, "2026-11-14");
}
assert.deepEqual(getProjectEntries([...projects, { title: "No project page" }]), projects);
assert.throws(() => getProjectEntries([entry, { ...entry }]), /unique root-level/);
assert.throws(() => getProjectEntries([{ ...entry, projectUrl: "nested/project.html" }]), /unique root-level/);
for (const field of ["name", "description", "abstract", "abstractVerifiedOn"]) {
  await assert.rejects(renderProjectPage({ ...entry, project: { ...entry.project, [field]: "" } }),
    /requires project metadata/, `Missing project.${field} must still fail`);
}
for (const incomplete of [
  { ...entry, doi: "" },
  { ...entry, preview: { ...entry.preview, src: "" } },
  { ...entry, preview: { ...entry.preview, alt: "" } },
]) {
  await assert.rejects(renderProjectPage(incomplete), /requires project metadata/);
}
for (const citation of [undefined, { ...entry.citation, bibtex: "" },
  { ...entry.citation, bibtex: entry.citation.bibtex.replace(".00233", ".00072") },
  { ...entry.citation, source: "" },
  { ...entry.citation, confirmedOn: "" }]) {
  await assert.rejects(renderProjectPage({ ...entry, citation }), /requires a BibTeX citation/);
}
const escapedCitation = { ...entry.citation, bibtex: entry.citation.bibtex.replace("DodgeUI:", "DodgeUI: <tag> & text") };
assert((await renderProjectPage({ ...entry, citation: escapedCitation })).includes("&lt;tag&gt; &amp; text"), "Citation text must be HTML escaped");
const original = { ...entry.project };
const baseline = await render(entry);
assert(!baseline.includes('class="project-details'));
try {
  entry.project.detailsHtml = "   ";
  assert.equal(await render(entry), baseline, "Empty details must not change the page");
  entry.project.detailsMdx = "article-template.mdx";
  const article = await render(entry);
  assert(article.includes("article-body") && article.includes("data-footnote-ref") && article.includes("article-notes.ts"));
  assert(article.includes("project-image") && article.includes("project-citation"));
  assert.match(article, /<h2 [^>]*class="type-heading-md">Section Heading<\/h2>/);
  assert.match(article, /<h3 [^>]*class="type-heading-sm">Subsection Heading<\/h3>/);
  assert.doesNotMatch(article, /name="robots" content="noindex"/);
  assert.equal((article.match(/<h1\b/g) || []).length, 1);
  delete entry.project.detailsMdx;
  const details = '<section aria-labelledby="method"><h2 id="method" class="type-heading-md">Method</h2><p>Text with <em>emphasis</em> &amp; a figure.</p></section>';
  entry.project.detailsHtml = details;
  const extended = await render(entry);
  assert(extended.includes(details), "Authored details retain semantic markup");
  assert.equal(extended.replace(`<div class="project-details type-body-bio">${details}</div>`, ""), baseline,
    "Adding details must preserve the shared opening and navigation");
  for (const other of projects.slice(1)) {
    assert(!(await render(other)).includes(details), "Details belong only to their project");
  }
  entry.project.description = 'A "quoted" <description> & metadata';
  assert((await render(entry)).includes("A &quot;quoted&quot; &lt;description&gt; &amp; metadata"));
  entry.project.detailsHtml = {};
  await assert.rejects(render(entry), /detailsHtml must be an authored HTML string/);
} finally {
  entry.project = original;
}

for (const project of projects) {
  const html = await render(project);
  for (const id of ["project-overview", "project-video-title", "project-citation-title"]) {
    assert(html.includes(`<h2 id="${id}" class="type-heading-md">`), `${project.projectUrl}: ${id} uses the medium heading`);
  }
  const heading = html.slice(html.indexOf('id="project-heading"'), html.indexOf('<section class="project-intro"'));
  assert(heading.includes('aria-label="Project resources"'), "Paper resources belong to the project heading");
  const resourcesStart = html.indexOf('aria-label="Project resources"');
  const videoStart = html.indexOf('aria-labelledby="project-video-title"');
  const citationStart = html.indexOf('aria-labelledby="project-citation-title"');
  const resources = html.slice(resourcesStart, html.indexOf('</nav>', resourcesStart));
  assert(html.indexOf('class="project-copy"') < html.indexOf('class="project-media"'), "Reading order matches the narrow layout: abstract before figure");
  assert(resourcesStart < heading.length + html.indexOf('id="project-heading"'), "Resources remain within the project heading");
  assert(resourcesStart < videoStart, "Resources precede the video");
  assert(citationStart > videoStart && citationStart < html.indexOf("</main>"), "Citation follows video inside main");
  assert(html.includes(`<code>${project.citation.bibtex}</code>`), "Static citation preserves canonical text");
  assert.deepEqual(islandProps(html, "citation"), { bibtex: project.citation.bibtex, instanceId: "project-citation" },
    "Citation hydration receives the authored text and the explicit server-rendered instance ID.");
  assert(html.includes('<pre class="project-citation-code"><code>') && html.includes('aria-label="Copy BibTeX" hidden'), "Wrapped citation needs no scroll tab stop and copy is progressively enhanced");
  assert(resources.includes(project.posterUrl || project.slidesUrl));
  assert(resources.includes(project.doi));
  assert(!resources.includes(project.youtubeUrl), "Video link belongs to its own section");
  assert(html.includes(`>${project.youtubeLabel}</h2>`));
   assert.match(html, /<iframe\b[^>]*loading="eager"[^>]*allowfullscreen(?:="")?/i);
   assert.match(html, /<link\b[^>]*rel="preconnect"[^>]*href="https:\/\/www.youtube-nocookie.com"\s*\/?>/i);
   assert.match(html, /referrerpolicy="strict-origin-when-cross-origin"/i);
  assert(html.includes('youtube-nocookie.com/embed/') && !html.includes('autoplay=1'));
  assert(!html.includes('Watch on YouTube'), "No standalone link below the player");
  assert.equal(renderPublicationItemHtml(project), renderPackagePublicationItemHtml(project),
    "js/utils.js compatibility export delegates to the public package publication renderer");
  assert(renderPublicationItemHtml(project).includes(project.youtubeUrl.replaceAll('&', '&amp;')), "Homepage retains its original video link");
}
assert((await render(projects[1])).includes('start=1'), "Existing video timestamp survives embedding");
assert.equal(renderProjectVideoHtml({}), "", "Missing video produces no empty section");
assert.throws(() => renderProjectVideoHtml({ youtubeUrl: "https://example.com/watch?v=6GY7u8pQ9s8" }), /YouTube video/);

const photoNews = renderNewsItemHtml({
  date: "2026-11", text: "A photo", mascot: "files/fallback.webp", note: "Thank you!",
  photos: [
    { src: "files/missing-alt.jpg", alt: " " },
    { src: "files/photo.jpg", thumbnail: "files/small.jpg", alt: "At the venue", caption: "One & two" },
    { src: "files/second.jpg", alt: "Second" },
    { src: "files/third.jpg", alt: "Third" },
    { src: "files/later.jpg", alt: "Later" },
  ],
});
assert.match(photoNews, /href="\/files\/photo.jpg"/, "First described photo is a native link without scripts");
assert.match(photoNews, /<img src="\/files\/small.jpg"[^>]*data-full-src="\/files\/photo.jpg"/,
  "Only the thumbnail is an initial image source");
assert.match(photoNews, /One &amp; two/);
assert.match(photoNews, /Thank you!/);
assert.doesNotMatch(photoNews, /fallback.webp|missing-alt.jpg/, "Valid photos replace the sticker");
assert.match(photoNews, /<template[^>]*entry-media[^>]*>.*later\.jpg.*<\/template>/s, "The full set survives static rendering");

const design = await plugin.transformIndexHtml.handler("", { filename: "design-components.html" });
const homepage = await plugin.transformIndexHtml.handler("", { filename: "index.html" });
const designLinks = await plugin.transformIndexHtml.handler("", { filename: "design-links.html" });
assert.deepEqual(islandProps(design, "citation"), { bibtex: entry.citation.bibtex, headingLevel: "h3", instanceId: "project-citation" });
for (const html of [homepage, designLinks]) {
  assert.deepEqual(islandProps(html, "services"), { items: services, instanceId: "service-event" });
  assert.match(html, /class="service-list"/, "Service islands retain their shared semantic rail.");
  for (const [index, service] of services.entries()) {
    assert(html.includes(`aria-describedby="service-event-description-${index}"`));
    assert(html.includes(service.eventFullName), "Annotations remain available in static HTML.");
  }
}
for (const html of [homepage, design, designLinks, baseline]) {
  assert.match(html, /^<!DOCTYPE html><html\b/i, "The renderer emits a complete document without a slot template.");
  assert.match(html, /<script\b[^>]*src="\/src\/client\/islands\.tsx"/,
    "Interactive static documents load their shared hydration entry.");
  assert.doesNotMatch(html, /src="\/js\/(?:project-citation|service-tooltip)\.js"/,
    "Hydrated citation/service regions do not also load legacy behavior owners.");
}
const selectedRows = publications.filter((item) => item.selected);
// Hydratable documents include text-boundary comments and hoist image hints.
// Compare actual article markup independently of these serialization details.
const publicationRows = (html) => (html.match(/<article class="editorial-publication-item">[\s\S]*?<\/article>/g) || [])
  .map((row) => row.replace(/<!-- -->/g, ""));
assert.equal(renderSelectedPublicationsHtml(selectedRows), renderPackageSelectedPublicationsHtml(selectedRows),
  "js/renderers.js forwards homepage/Design publication output to the same package API");
assert.deepEqual(publicationRows(homepage), publicationRows(renderPackageSelectedPublicationsHtml(selectedRows)),
   "Homepage output contains the package-rendered selected publication rows");
assert.deepEqual(publicationRows(design), publicationRows(homepage).slice(0, 2),
  "Design uses the same first two selected projects as the homepage");
const newsRows = (html) => html.match(/<li class="news-entry editorial-news-row">[\s\S]*?<\/li>/g) || [];
const guideNews = design.match(/<ul id="design-news"[^>]*>[\s\S]*?<\/ul>/)?.[0];
assert(guideNews && newsRows(homepage).length, "Recent News is available in static HTML");
assert.deepEqual(newsRows(guideNews), newsRows(homepage).slice(0, 2),
  "Design shows the same latest News rows, media and notes as the homepage");
const citationSection = (html) => html.match(/<section class="project-section project-citation"[\s\S]*?<\/section>/)?.[0];
const designCitation = citationSection(design);
assert(designCitation, "Design guide renders the project citation specimen");
assert.equal(designCitation, renderProjectCitationHtml(projects[0].citation.bibtex, { headingLevel: "h3" }),
  "Guide calls the shared renderer directly at its required heading level");
assert.equal(citationSection(await render(projects[0])), citationHtml,
  "Project template calls the shared renderer at its required heading level");
for (const mode of ["success", "insecure", "unavailable", "rejected", "failure", "throws"]) {
  let copied;
  let fallbackCalls = 0;
  let removed = false;
  let restoredFocus = false;
  let restoredRange = false;
  let selected = false;
  const range = { cloneRange: () => "saved range" };
  const selection = { rangeCount: 1, getRangeAt: () => range, removeAllRanges: () => {}, addRange: (value) => { restoredRange = value === "saved range"; } };
  const attributes = new Map();
  const field = {
    setAttribute: (name, value) => attributes.set(name, value),
    select: () => { selected = true; },
    remove: () => { removed = true; },
  };
  const environment = {
    document: {
      activeElement: { focus: (options) => { assert.deepEqual(options, { preventScroll: true }); restoredFocus = true; } },
      createElement: (tag) => { assert.equal(tag, "textarea"); return field; },
      body: { append: (element) => { assert.equal(element, field); } },
      execCommand: (command) => {
        assert.equal(command, "copy");
        assert.equal(selected, true);
        fallbackCalls++;
        if (mode === "throws") throw new Error("Denied");
        if (mode === "failure") return false;
        copied = field.value;
        return true;
      } },
    window: { isSecureContext: !["insecure", "failure", "throws"].includes(mode), getSelection: () => selection },
    navigator: { clipboard: mode === "unavailable" ? undefined : { writeText: async (text) => {
      assert(!["insecure", "failure", "throws"].includes(mode), "Insecure contexts use selection copying directly.");
      if (mode === "rejected") throw new Error("Denied");
      copied = text;
    } } },
  };
  const descriptors = Object.fromEntries(Object.keys(environment).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  try {
    for (const [key, value] of Object.entries(environment)) Object.defineProperty(globalThis, key, { configurable: true, value });
    const success = !["failure", "throws"].includes(mode);
    assert.equal(await copyCitationText(entry.citation.bibtex), success, `${mode} reports copy outcome`);
    assert.equal(copied, success ? entry.citation.bibtex : undefined, "Copied text preserves authored indentation.");
    assert.equal(fallbackCalls, mode === "success" ? 0 : 1);
    assert.equal(removed, mode !== "success", "Fallback always removes its temporary field.");
    assert.equal(restoredFocus, mode !== "success");
    assert.equal(restoredRange, mode !== "success");
    if (mode !== "success") {
      assert.equal(attributes.get("readonly"), "");
      assert.equal(attributes.get("aria-hidden"), "true");
      assert.equal(field.tabIndex, -1);
      assert.equal(field.className, "project-citation-temporary");
    }
  } finally {
    for (const [key, descriptor] of Object.entries(descriptors)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

console.log("Project page checks passed: metadata validation, optional details, shared React output, escaping, isolation, video and clipboard fallback.");
