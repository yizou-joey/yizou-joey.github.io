import { readFile } from "node:fs/promises";
import education from "../contents/education.js";
import { renderEducationItemHtml, renderListHtml } from "../js/renderers.js";

// Retained development archives are not published or migrated page compositions.
// Keep their existing theme and Education preview useful without another template system.
export async function renderArchive(html, fileName) {
  const theme = await readFile(new URL("../js/theme.js", import.meta.url), "utf8");
  html = html.replace(/<script\s+data-theme-bootstrap\s*>\s*<\/script>/,
    () => `<script data-theme-bootstrap>${theme}</script>`);
  if (fileName === "cv.html") {
    html = html.replace(/<div id="education-list"([^>]*)>\s*<\/div>/,
      (_match, attributes) => `<div id="education-list"${attributes} data-content-rendered="static">${renderListHtml(education, renderEducationItemHtml)}</div>`);
  }
  return html;
}
