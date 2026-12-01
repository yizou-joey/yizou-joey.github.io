import React from "react";
import { normalizeInlineText, renderInlineMarkdown, renderNewsInline } from "@site/components/shared/render";
import { formatIsoDateLabel } from "@site/components/shared/date";
import { publicAssetPath } from "@site/components/shared/asset";

export interface NewsEntry {
  [key: string]: unknown;
  date?: string;
  dateLabel?: string;
  mascot?: string;
  mascotAlt?: string;
  note?: string;
}

export function Bio({ paragraphs }: { paragraphs: string[] }) {
  return <>{(Array.isArray(paragraphs) ? paragraphs : []).map((line) => line.trim()).filter(Boolean).map((line, index) =>
    <span key={index} className={`bio-paragraph${index > 0 ? " bio-paragraph--spaced" : ""}`} dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(line, { preserveLineBreaks: false }) }} />
  )}</>;
}

export function NewsItem({ entry = {} }: { entry: NewsEntry }) {
  const displayDate = normalizeInlineText(entry.dateLabel) || formatIsoDateLabel(entry.date);
  const match = normalizeInlineText(displayDate || "").match(/^(.*?)(,?)\s+(\d{4})$/);
  const note = normalizeInlineText(entry.note || "");
  return <li className="news-entry">
    <article className="editorial-news-row">
      <div className="editorial-date-column">
        {match ? <div className="editorial-date-start editorial-news-date"><span>{normalizeInlineText(match[1])}{match[2] && <span className="editorial-news-date-separator">{match[2]}</span>}</span>{" "}<span>{match[3]}</span></div>
          : <div className="editorial-date-start">{displayDate}</div>}
      </div>
      <div className="editorial-news-content">
        <div className="news-copy" dangerouslySetInnerHTML={{ __html: renderNewsInline(entry) }} />
        {note && <div className="news-note">{note}</div>}
      </div>
    </article>
    {entry.mascot && <div className="news-mascot-column"><img className="news-mascot-sticker" src={publicAssetPath(entry.mascot)} alt={entry.mascotAlt || "Conference mascot"} loading="eager" decoding="async" width="80" height="80" /></div>}
  </li>;
}

// The Island supplies the existing section; this fragment adds no layout wrapper.
export function NewsPanel({ items, instanceId }: { items: NewsEntry[]; instanceId: string }) {
  const headingId = `${instanceId}-heading`;
  const listId = `${instanceId}-list`;
  return <>
    <div id={instanceId} className="section-heading-row"><h2 id={headingId} className="type-title-section" data-news-heading="">Recent News</h2></div>
    <div className="news-scroll-shell" data-news-scroll-shell="">
      <div className="news-scroll-region" data-news-scroll-region="">
        <ul id={listId} className="news-bullet-list" data-news-list="" data-content-rendered="static">{items.map((entry, index) => <NewsItem key={index} entry={entry} />)}</ul>
      </div>
      <button className="news-scroll-control" type="button" aria-controls={listId} aria-label="Show older news" hidden data-news-scroll-control="">
        <svg className="news-scroll-chevrons" viewBox="0 0 24 24" aria-hidden="true">
          <polyline points="7 3 12 8 17 3" /><polyline points="7 9 12 14 17 9" /><polyline points="7 15 12 20 17 15" />
        </svg>
      </button>
    </div>
  </>;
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
