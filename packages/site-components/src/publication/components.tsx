import React from "react";
import { renderInlineMarkdown } from "../shared/inline-markdown.js";
import { renderNewsInline } from "../shared/news-inline.js";
import { getVenueConfig, normalizeVenueKey } from "../shared/venue.js";
import { normalizeInlineText } from "../shared/text.js";
import { escapeHtml } from "../escape-html.js";
import { publicAssetPath } from "../shared/asset.js";

export interface PublicationEntry {
  [key: string]: unknown;
  title?: string;
  authors?: string;
  authorPencil?: string;
  date?: string;
  type?: string;
  workshopLabel?: string;
  typeLink?: string;
  venue?: string;
  venueKey?: string;
  venueUrl?: string;
  award?: string;
  status?: string;
  projectUrl?: string;
  project?: { name: string; [key: string]: unknown };
  youtubeUrl?: string;
  youtubeLabel?: string;
  paperUrl?: string;
  videoUrl?: string;
  demoUrl?: string;
  arxivUrl?: string;
  pdfUrl?: string;
  slidesUrl?: string;
  posterUrl?: string;
  codeUrl?: string;
  doi?: string;
  selected?: boolean;
  preview?: { src?: string; alt?: string; fit?: string };
}
type EntryProps = { entry: PublicationEntry };
const typeLabels: Record<string, string> = { C: "Conference", J: "Journal", W: "Workshop", P: "Poster" };
const supplementFields = [
  ["paperUrl", "Paper"], ["youtubeUrl", "Video", "youtubeLabel"],
  ["videoUrl", "Video"], ["demoUrl", "Demo"], ["arxivUrl", "arXiv"],
  ["pdfUrl", "PDF"], ["slidesUrl", "Slides"], ["posterUrl", "Poster"],
  ["codeUrl", "Code"], ["doi", "DOI"],
];
export const renderPublicationTitleHtml = (entry: PublicationEntry) =>
  renderInlineMarkdown(String(entry.title || "").replace(/\s+/g, " ").trim(), { preserveLineBreaks: false });

function PublicationEyebrow({ entry, linkMetadata = false }: EntryProps & { linkMetadata?: boolean }) {
  const rawType = String(entry.type || "").trim().toUpperCase();
  const type = Object.hasOwn(typeLabels, rawType) ? rawType : "W";
  const workshop = String(entry.workshopLabel || "").trim();
  const venue = getVenueConfig(normalizeVenueKey(entry));
  const venueClass = venue ? ` ${venue.className}` : "";
  const award = normalizeInlineText(entry.award);
  const status = award || normalizeInlineText(entry.status);
  const typeLink = String(entry.typeLink || "").trim();
  return <div className={`publication-eyebrow${venueClass}`}>
    {linkMetadata && entry.venueUrl
      ? <span className="publication-eyebrow-venue" dangerouslySetInnerHTML={{ __html: renderNewsInline({ ...entry, text: entry.venue, award: "", awardText: "" }) }} />
      : <span className="publication-eyebrow-venue">{entry.venue || ""}</span>}
    <span className="publication-eyebrow-group"><span className="publication-eyebrow-separator" aria-hidden="true" /><span>{typeLabels[type]}{type === "W" && workshop && <><span className="publication-eyebrow-dash">·</span>{linkMetadata && typeLink
      ? <a href={typeLink} target="_blank" rel="noopener noreferrer" className={`inline-link news-venue-link${venueClass}`}>{workshop.toUpperCase()}</a>
      : workshop.toUpperCase()}</>}</span></span>
    {status && <span className="publication-eyebrow-group"><span className="publication-eyebrow-separator" aria-hidden="true" /><span className={`publication-eyebrow-status${award ? " publication-eyebrow-award" : ""}`}>{status.toUpperCase()}</span></span>}
  </div>;
}
function PublicationAuthors({ entry }: EntryProps) {
  const token = "__CORR_STAR__";
  const escaped = (entry.authors || "").replace(/\\\*/g, token)
    .replace(/\*+/g, (stars) => stars === "**" ? stars : token.repeat(stars.length));
  const html = renderInlineMarkdown(escaped).replace(new RegExp(token, "g"), "<sup>*</sup>");
  return <p className="publication-authors-serif" data-pencil={entry.authorPencil} dangerouslySetInnerHTML={{ __html: html }} />;
}
function supplementLinks(entry: PublicationEntry, excludeYoutube: boolean) {
  const seen = new Set<string>();
  return supplementFields.flatMap(([key, label, customKey]) => {
    const href = String(entry[key] || "").trim();
    if (!href || seen.has(href)) return [];
    seen.add(href);
    if (excludeYoutube && href === entry.youtubeUrl?.trim()) return [];
    return [{ href, label: (customKey && String(entry[customKey] || "").trim()) || label }];
  });
}
function PublicationLinks({ entry, excludeYoutube = false }: EntryProps & { excludeYoutube?: boolean }) {
  const links = supplementLinks(entry, excludeYoutube);
  return links.length ? <div className="publication-bracket-links">{links.map(({ href, label }) =>
    <a key={href} href={href} target="_blank" rel="noopener noreferrer">[<span className="bracket-text">{label}</span>]</a>)}</div> : null;
}
export function ProjectResources({ entry }: EntryProps) {
  return supplementLinks(entry, true).length
    ? <nav className="project-resources" aria-label="Project resources"><PublicationLinks entry={entry} excludeYoutube /></nav> : null;
}
export function ProjectHeading({ entry }: EntryProps) {
  return <><div className="project-heading-copy"><div className="project-labels"><PublicationEyebrow entry={entry} linkMetadata /></div><h1 className="project-title" dangerouslySetInnerHTML={{ __html: renderPublicationTitleHtml(entry) }} /><PublicationAuthors entry={entry} /></div><ProjectResources entry={entry} /></>;
}
export function PublicationRow({ entry = {} }: EntryProps) {
  const title = renderPublicationTitleHtml(entry);
  // Template descendants live in template.content, outside React's normal child
  // hydration traversal. Keep this inert payload opaque on server and client.
  const preview = entry.preview?.src
    ? `<img${entry.preview.fit === "contain" ? ' class="publication-preview-image--contain"' : ""} src="${escapeHtml(publicAssetPath(entry.preview.src))}" alt="${escapeHtml(entry.preview.alt || String(entry.title || "").replace(/\s+/g, " ").trim())}" decoding="async" />`
    : "";
  return <article className="editorial-publication-item"><div className="publication-summary"><PublicationEyebrow entry={entry} /><h3 className="publication-title-serif">{entry.projectUrl
    ? <span className="publication-title-highlight"><a className="publication-project-link" href={entry.projectUrl} dangerouslySetInnerHTML={{ __html: title }} /></span>
    : <span className="publication-title-highlight" dangerouslySetInnerHTML={{ __html: title }} />}</h3><PublicationAuthors entry={entry} /></div><PublicationLinks entry={entry} />
    {preview && <template className="publication-preview-source" dangerouslySetInnerHTML={{ __html: preview }} />}
  </article>;
}
export function PublicationList({ items = [], selectedOnly = false }: { items?: PublicationEntry[]; selectedOnly?: boolean }) {
  return <>{items.filter((entry) => !selectedOnly || entry?.selected === true).map((entry, index) => <PublicationRow key={index} entry={entry || {}} />)}</>;
}
export function ProjectVideo({ entry }: EntryProps) {
  if (!entry.youtubeUrl?.trim()) return null;
  const url = new URL(entry.youtubeUrl);
  const host = url.hostname.replace(/^www\./, "");
  const videoId = host === "youtu.be" ? url.pathname.slice(1)
    : host === "youtube.com" ? (url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/embed\/([^/]+)$/)?.[1]) : "";
  if (url.protocol !== "https:" || !/^[A-Za-z0-9_-]{11}$/.test(videoId || "")) throw new Error("Project youtubeUrl must identify an HTTPS YouTube video.");
  const embed = new URL(`https://www.youtube-nocookie.com/embed/${videoId}`);
  embed.searchParams.set("playsinline", "1");
  embed.searchParams.set("rel", "0");
  const timestamp = url.searchParams.get("start") || url.searchParams.get("t");
  if (timestamp) {
    const parts = timestamp.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
    const seconds = /^\d+$/.test(timestamp) ? Number(timestamp)
      : parts ? Number(parts[1] || 0) * 3600 + Number(parts[2] || 0) * 60 + Number(parts[3] || 0) : 0;
    if (Number.isSafeInteger(seconds) && seconds > 0) embed.searchParams.set("start", String(seconds));
  }
  const label = entry.youtubeLabel?.trim() || "Video";
  return <section className="project-section project-video-section" aria-labelledby="project-video-title"><h2 id="project-video-title" className="type-title-section">{label}</h2><div className="project-video project-section-content"><iframe src={embed.href} title={`${entry.project?.name || ""} — ${label}`} width="770" height="433" loading="eager" referrerPolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div></section>;
}
