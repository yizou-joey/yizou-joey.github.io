import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { renderPage, pageFiles } from "../build/react-pages.tsx";
import publications from "../contents/publications.js";
import { htmlEntryPath } from "../build/html-entries.js";
import { compileArticle } from "../build/articles.js";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ArticlePage from "../src/pages/article.tsx";

const projects = publications.filter((entry) => entry.projectUrl).map((entry) => entry.projectUrl);
const interactive = ["index.html", "design-links.html", "design-components.html", ...projects];
let sharedToggle;
for (const file of pageFiles) {
  const html = await renderPage(file);
  if (file === "pointing.html") {
    assert.match(html, /<math [^>]*display="block"/);
    assert.equal((html.match(/<sup><a [^>]*data-footnote-ref=/g) || []).length, 3);
    assert.doesNotMatch(html, /data-footnote-backref|↩/);
    assert.equal((html.match(/data-cite=/g) || []).length, 4);
    assert.equal((html.match(/<sup><a [^>]*data-cite=/g) || []).length, 4);
    assert.doesNotMatch(html, /\s<sup><a [^>]*data-cite=/);
    assert.equal((html.match(/data-backlink[^>]*><sup>\[\d+\]<\/sup>/g) || []).length, 2);
    assert.equal((html.match(/data-backlink=/g) || []).length, 4);
    assert.equal((html.match(/class="article-notes"/g) || []).length, 1);
    assert.equal((html.match(/class="article-passage"/g) || []).length, 7);
    assert.match(html, /wider bar\. <span class="article-passage">Your hand travels the same distance<sup>.*?<\/sup> both times, but the second movement gives you more room to stop\.<\/span>/);
    assert.match(html, /with a stylus\. <span class="article-passage">He varied both the gap and the width of the strips\.<sup>.*?<\/sup><\/span> <span class="article-passage">The thinner/);
    assert.match(html, /<span class="article-passage">Fitts used a different formula.*?id="cite-1-2".*?<\/sup><\/span> The layout follows/);
    assert.match(html, /Notes and References<\/h2><ol role="list">/);
    assert.match(html, /data-backlink[^>]+href="#user-content-fnref-distance"[^>]*><sup>1<\/sup>/);
    assert.match(html, /data-backlink[^>]+href="#user-content-fnref-width"[^>]*><sup>2<\/sup>/);
    for (const number of [1, 2]) {
      assert(html.includes(`href="#cite-${number}-1"`));
      assert(!html.includes(`href="#cite-${number}-2"`));
    }
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(new Set(ids).size, ids.length);
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) assert(ids.includes(target), target);
  }
  const head = html.match(/<head>([\s\S]*?)<\/head>/)?.[1];
  assert(head, `${file}: a complete document head`);
  assert(html.startsWith('<!DOCTYPE html><html lang="en">'));
  assert(!/<!--\s*site:|\{\{\w+\}\}/.test(html), `${file}: no template slots`);
  const headers = [...html.matchAll(/<header\b[^>]*\bclass="site-header"[^>]*>[\s\S]*?<\/header>/g)];
  const footers = [...html.matchAll(/<footer\b[^>]*>[\s\S]*?<\/footer>/g)];
  assert.equal(headers.length, 1, `${file}: one shared header`);
  assert.equal(footers.length, 1, `${file}: one shared footer`);
  const header = headers[0][0];
  if (file === "index.html") assert.match(header, /<span[^>]*aria-current="page"[^>]*>Home<\/span>/);
  else assert.match(header, /<a[^>]*href="\/"[^>]*>Home<\/a>/);
  const toggle = header.match(/<button\b[^>]*data-theme-toggle[^>]*>[\s\S]*?<\/button>/)?.[0];
  assert(toggle);
  sharedToggle ??= toggle;
  assert.equal(toggle, sharedToggle, `${file}: identical static theme control`);
  assert.equal(footers[0][0].includes("halftone-colophon"), ["index.html", "404.html"].includes(file));
  assert.match(footers[0][0], /<time dateTime="2026-09">Sep 2026<\/time>/i);
  // The 404 footer belongs inside the screen-height stack; others follow site-shell.
  const beforeFooter = html.slice(html.indexOf("<body"), footers[0].index);
  const stack = [];
  for (const [tag] of beforeFooter.matchAll(/<\/?div\b[^>]*>/g)) {
    if (tag.startsWith("</")) stack.pop();
    else stack.push(tag.match(/class="([^"]*)"/)?.[1] || "");
  }
  assert.deepEqual(stack, file === "404.html" ? ["site-shell", "site-page-stack site-page-stack--screen"] : []);
  assert.equal((head.match(/data-dynamic-favicon/g) || []).length, 1);
  assert(!/fonts\.(googleapis|gstatic)\.com/.test(head));
  assert.match(head, /rel="preload"[^>]*href="\/files\/fonts\/site\/noto-serif-sc\.woff2"/);
  assert.equal(head.includes("https://www.youtube-nocookie.com"), projects.includes(file));
  const bootstrap = [...head.matchAll(/<script\b([^>]*data-theme-bootstrap[^>]*)>([\s\S]*?)<\/script>/g)];
  assert.equal(bootstrap.length, 1);
  assert(!/\b(?:src|type|async|defer)\b/.test(bootstrap[0][1]));
  assert(bootstrap[0][2].trim());
  assert(head.indexOf('charSet="UTF-8"') >= 0 || head.indexOf('charset="UTF-8"') >= 0);
  assert(bootstrap[0].index < head.indexOf('rel="stylesheet"'));
  assert.equal(html.includes('src="/src/client/islands.tsx"'), interactive.includes(file));
  assert.equal(html.includes('data-goatcounter="https://joeyzou.goatcounter.com/count"'), ["index.html", "404.html"].includes(file));
  assert.equal(head.includes('rel="expect"'), file !== "404.html");
  assert(!html.includes('src="/js/project-citation.js"') && !html.includes('src="/js/service-tooltip.js"')
    && !html.includes('src="/js/publication-preview.js"') && !html.includes('src="/js/news-scroll.js"'),
  `${file}: no duplicate imperative initializers beside hydrated components`);
}

const embedded = await compileArticle("## Title\n\nText.\n\n## Title", true);
assert.deepEqual(embedded.headings.map(({ id }) => id), ["section-title", "section-title-1"]);
const longArticle = await compileArticle(`---
title: Outline
description: Outline example
author: Design Guide
date: 2026-12-25
toc: true
mobileToc: true
---
Introduction.

## First

## Second`);
const outlines = renderToStaticMarkup(createElement(ArticlePage, { article: longArticle }));
assert.match(outlines, /<header[^>]*>.*On This Page.*<\/header>/);
assert.match(outlines, /Introduction\.<\/p>\s*<nav[^>]*><details><summary[^>]*>Contents<\/summary>.*<\/details><\/nav><h2 id="section-first"/);
for (const id of ["first", "second"]) {
  assert.equal(outlines.split(`href="#section-${id}"`).length - 1, 2);
}
await assert.rejects(compileArticle('Source <Cite id="missing" />', true), /Invalid article reference/);
await assert.rejects(compileArticle("No metadata"), /Missing article front matter/);

const mixed = await compileArticle(`---
references:
  source:
    title: A source
    source: Journal
    url: https://example.org/
---
First. <Cite id="source" /> Then a note.[^detail] Again. <Cite id="source" />

Before. A *link* to [a page](https://example.org/)[^detail] and
an inline $W$ in one sentence. <Cite id="source" /> After.

Before. <Passage>One sentence. Another sentence.[^detail]</Passage> After.

[^detail]: A note.`, true);
const mixedHtml = renderToStaticMarkup(createElement(ArticlePage, {
  article: { ...mixed, meta: longArticle.meta },
}));
assert.deepEqual([...mixedHtml.matchAll(/data-backlink[^>]*><sup>(.*?)<\/sup>/g)].map((m) => m[1]), ["[1]", "1"],
  "The static list follows first mention, including citations before footnotes");
assert.equal((mixedHtml.match(/class="article-passage"/g) || []).length, 5, "One range per marked sentence or explicit passage");
assert.match(mixedHtml, /Before\. <span class="article-passage">A <em>link<\/em> to <a [^>]+>a page<\/a><sup>.*?<\/sup> and\s+an inline <span class="katex">.*?in one sentence\.<sup>.*?<\/sup><\/span> After\./s);
assert.match(mixedHtml, /Before\. <span class="article-passage">One sentence\. Another sentence\.<sup>.*?<\/sup><\/span> After\./);

// Module registration and full reloads replace template-slot mutation.
const config = (await import("../vite.config.js")).default;
const plugin = config.plugins.find((item) => item.name === "react-pages");
const messages = [];
const sourceFile = new URL("../src/components/site.tsx", import.meta.url).pathname;
assert.deepEqual(plugin.handleHotUpdate({ file: sourceFile, server: { ws: { send: (m) => messages.push(m) } } }), []);
assert.equal(messages[0].type, "full-reload");
for (const file of pageFiles) {
  const source = await readFile(new URL(`../${htmlEntryPath(file)}`, import.meta.url), "utf8");
  assert(!source.includes('class="site-header"'), `${file}: entry must not duplicate component layout`);
}
console.log("React site shell checks passed: static documents, shared controls, early timing, resource scope and single behavior ownership.");
