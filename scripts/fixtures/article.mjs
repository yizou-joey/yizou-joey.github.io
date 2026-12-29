import { readFile } from "node:fs/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compileArticle } from "../../build/articles.js";
import ArticlePage from "../../src/pages/article.tsx";

// Exercise the production MDX pipeline without registering a public page.
const source = await readFile(new URL("./article.mdx", import.meta.url), "utf8");
export const articleFixture = renderToStaticMarkup(createElement(ArticlePage, {
  article: await compileArticle(source),
}));
