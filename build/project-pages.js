const fail = (message) => {
  throw new Error(message);
};

export const getProjectEntries = (publications) => {
  const entries = publications.filter((entry) => entry.projectUrl);
  const pages = entries.map((entry) => entry.projectUrl);
  if (pages.some((fileName) => !/^[a-z0-9-]+\.html$/.test(fileName))
    || new Set(pages).size !== pages.length) {
    fail("Project URLs must be unique root-level .html filenames.");
  }
  return entries;
};

export const validateProjectEntry = (entry) => {
  const fileName = entry.projectUrl;
  const { project, preview } = entry;
  if (!project?.name || !project.description || !project.abstract
    || !project.abstractVerifiedOn || !entry.doi || !preview?.src || !preview.alt) {
    fail(`${fileName} requires project metadata, an abstract with verification date, DOI, and preview image.`);
  }
  if (project.detailsHtml !== undefined && typeof project.detailsHtml !== "string") {
    fail(`${fileName}: project.detailsHtml must be an authored HTML string.`);
  }
  const { citation } = entry;
  if (project.detailsMdx !== undefined && (project.detailsHtml?.trim() ||
    typeof project.detailsMdx !== "string" || !/^[a-z0-9-]+\.mdx$/.test(project.detailsMdx))) {
    fail(`${fileName}: use a single detailsMdx filename or detailsHtml.`);
  }
  const doi = entry.doi.replace(/^https?:\/\/(?:dx\.)?doi\.org\//i, "");
  const citationDoi = typeof citation?.bibtex === "string"
    ? citation.bibtex.match(/\bdoi\s*=\s*\{([^}]+)\}/i)?.[1] : undefined;
  if (typeof citation?.bibtex !== "string" || !citation.bibtex.trim() || !citation.source
    || !/^\d{4}-\d{2}-\d{2}$/.test(citation.confirmedOn || "")
    || !citationDoi || citationDoi.toLowerCase() !== doi.toLowerCase()) {
    fail(`${fileName} requires a BibTeX citation with source, confirmation date, and matching DOI.`);
  }
  return entry;
};

export const renderProjectPage = async (entry) => {
  validateProjectEntry(entry);
  const { renderPage } = await import("./react-pages.tsx");
  return renderPage(entry.projectUrl, entry);
};
