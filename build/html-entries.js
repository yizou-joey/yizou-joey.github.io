// Source organization is independent of the site's public root-level URLs.
export const archiveFiles = ["cv.html", "publications.html", "spatial-study.html"];

import { articleFiles } from "./articles.js";

export function htmlEntryPath(fileName) {
  if (fileName === "index.html") return fileName;
  if (archiveFiles.includes(fileName)) return `html/archive/${fileName}`;
  if (fileName === "404.html") return `html/${fileName}`;
  if (fileName === "design.html" || fileName.startsWith("design-")) return `html/design/${fileName}`;
  if (articleFiles.includes(fileName)) return `html/articles/${fileName}`;
  return `html/projects/${fileName}`;
}
