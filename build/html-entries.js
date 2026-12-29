import { articleEntries } from "./articles.js";

export const archiveFiles = ["cv.html", "publications.html", "spatial-study.html"];

export function htmlEntryPath(fileName) {
  if (fileName === "index.html") return fileName;
  if (archiveFiles.includes(fileName)) return `html/archive/${fileName}`;
  if (fileName === "404.html") return `html/${fileName}`;
  if (fileName === "design.html" || fileName.startsWith("design-")) return `html/design/${fileName}`;
  const article = articleEntries.find((entry) => entry.fileName === fileName);
  if (article) return `html/articles/${article.slug}.html`;
  return `html/projects/${fileName}`;
}
