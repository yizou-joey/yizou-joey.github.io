import React from "react";
import { getVenueConfig, normalizeInlineText, renderInlineMarkdown, renderNewsInline } from "@site/components/shared/render";
import { formatIsoDateLabel } from "@site/components/shared/date";
import { EntryMedia, type EntryPhoto } from "@site/components/react";
import publications from "../../contents/publications.js";

export interface NewsEntry {
  [key: string]: unknown;
  date?: string;
  dateLabel?: string;
  mascot?: string;
  mascotAlt?: string;
  mascotCaption?: string;
  note?: string;
  photos?: EntryPhoto[];
}

export function Bio({ paragraphs }: { paragraphs: string[] }) {
  return <>{(Array.isArray(paragraphs) ? paragraphs : []).map((line) => line.trim()).filter(Boolean).map((line, index) =>
    <span key={index} className={`bio-paragraph${index > 0 ? " bio-paragraph--spaced" : ""}`} dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(line, { preserveLineBreaks: false }) }} />
  )}</>;
}

const newsInlineOptions = { linkClasses: new Map<string, string>() };
for (const { projectUrl, venueKey } of publications) {
  const venue = getVenueConfig(venueKey);
  if (projectUrl && venue) newsInlineOptions.linkClasses.set(projectUrl, `news-project-link ${venue.className}`);
}

export function NewsItem({ entry = {} }: { entry: NewsEntry }) {
  const month = entry.date?.slice(0, 7);
  const displayDate = normalizeInlineText(entry.dateLabel) || formatIsoDateLabel(month);
  const note = normalizeInlineText(entry.note);
  return <li className="news-entry editorial-news-row">
    <time className="editorial-date-start" dateTime={month}>{displayDate}</time>
    <div className="editorial-news-content">
      <div className="news-copy" dangerouslySetInnerHTML={{ __html: renderNewsInline(entry, newsInlineOptions) }} />
    </div>
    <EntryMedia label={displayDate} sticker={entry.mascot} alt={entry.mascotAlt}
      caption={entry.mascotCaption} note={note} photos={entry.photos} />
  </li>;
}

const RECENT_NEWS_COUNT = 3;

export function newestFirst<T extends NewsEntry>(items: T[]) {
  const dateValue = (date = "") => Date.parse(date.length === 4 ? `${date}-01-01` : date.length === 7 ? `${date}-01` : date) || 0;
  return [...items].sort((a, b) => dateValue(b.date) - dateValue(a.date));
}

export function NewsSection({ items, instanceId }: { items: NewsEntry[]; instanceId: string }) {
  if (!items.length) return null;
  const headingId = `${instanceId}-heading`;
  const older = items.slice(RECENT_NEWS_COUNT);
  return <section id={`recent-${instanceId}`} className="page-section page-gutter" aria-labelledby={headingId}>
    <div className="section-rail-l1 section-stack section-stack--center">
      <div id={instanceId} className="section-heading-row"><h2 id={headingId} className="type-title-section">Recent News</h2></div>
      <div className="section-rail-l2">
        <ul id={`${instanceId}-list`} className="news-list" data-content-rendered="static">
          {items.slice(0, RECENT_NEWS_COUNT).map((entry, index) => <NewsItem key={index} entry={entry} />)}
        </ul>
        {older.length > 0 && <details className="news-history">
          <summary className="inline-link type-body-sm">
            <span>Show Older News <span aria-hidden="true">↓</span></span>
            <span>Show Less <span aria-hidden="true">↑</span></span>
          </summary>
          <ul className="news-list">{older.map((entry, index) => <NewsItem key={index} entry={entry} />)}</ul>
        </details>}
      </div>
    </div>
  </section>;
}

interface TeachingEntry {
  date?: string;
  dateLabel?: string;
  role?: string;
  courseCode?: string;
  courseName?: string;
  detail?: string;
  institution?: string;
  instructors?: { name?: string; url?: string }[];
}

export function TeachingItem({ entry = {} }: { entry: TeachingEntry }) {
  const date = normalizeInlineText(entry.dateLabel) || formatIsoDateLabel(entry.date);
  const instructors = (Array.isArray(entry.instructors) ? entry.instructors : [])
    .map((instructor) => ({ name: normalizeInlineText(instructor?.name || ""), url: normalizeInlineText(instructor?.url || "") }))
    .filter(({ name }) => name);
  const hasCourse = Boolean(entry.courseCode || entry.courseName || entry.detail);
  const hasMeta = hasCourse || instructors.length > 0;
  return <div className="editorial-grid-row">
    <div className="editorial-date-column"><div className="editorial-date-start">{date}</div></div>
    <div className="editorial-detail-column">
      <h3 className="editorial-item-title">{entry.role || ""}</h3>
      {(hasMeta || entry.institution) && <div className="editorial-item-subtitle">
        {hasMeta && <div className="teaching-meta-grid">
          {hasCourse && <div className="teaching-course">
            {entry.courseCode && entry.courseName
              ? <><span className="teaching-course-code">{entry.courseCode}</span><span className="teaching-course-name">{entry.courseName}</span></>
              : entry.courseCode || entry.courseName
                ? <span className="teaching-course-detail">{entry.courseCode || entry.courseName}</span>
                : <span className="teaching-course-detail" dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(entry.detail || "") }} />}
          </div>}
          {instructors.length > 0 && <div className="teaching-instructor">
            <span className="teaching-instructor-label">{instructors.length === 1 ? "Instructor" : "Instructors"}</span>
            <span className="teaching-instructor-names">{instructors.map(({ name, url }, index) => <React.Fragment key={index}>
              {index > 0 && ", "}<span className="teaching-instructor-name">{!url || /^javascript:/i.test(url) ? name
                : <a href={url} className="inline-link" {...(/^https?:\/\//i.test(url) ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{name}</a>}</span>
            </React.Fragment>)}</span>
          </div>}
        </div>}
        {entry.institution && <div className="editorial-inst-sub" dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(entry.institution) }} />}
      </div>}
    </div>
  </div>;
}
