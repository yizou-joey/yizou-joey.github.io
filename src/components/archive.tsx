import React from "react";
import { formatIsoDateLabel } from "@site/components/shared/date";
import { normalizeInlineText, renderInlineMarkdown } from "@site/components/shared/render";
import { PublicationList, type PublicationEntry } from "@site/components/publication/react";

interface EducationEntry {
  periodLabel?: string;
  startDate?: string;
  endDate?: string;
  degree?: string;
  major?: string;
  institution?: string;
  subAffiliation?: string;
  logo?: string;
  logoAlt?: string;
}

export function EducationItem({ entry = {} }: { entry: EducationEntry }) {
  const periodLabel = normalizeInlineText(entry.periodLabel);
  const startLabel = periodLabel ? "" : formatIsoDateLabel(entry.startDate);
  const endLabel = periodLabel || (entry.endDate ? formatIsoDateLabel(entry.endDate) : "Present");
  const isPresent = !periodLabel && !entry.endDate;
  const title = [entry.degree, entry.major].filter((value) => normalizeInlineText(value).length).join(", ");
  const logo = normalizeInlineText(entry.logo || "");
  const inline = (value: string) => ({ __html: renderInlineMarkdown(value, { preserveLineBreaks: false }) });
  return <article className="editorial-media-row editorial-education-row">
    <div className="editorial-date-column"><div className={`editorial-date-end${isPresent ? " editorial-date-present" : ""}`}>{endLabel}</div>{startLabel && <div className="editorial-date-start">{startLabel}</div>}</div>
    <div className="editorial-detail-column"><h3 className="editorial-item-title" dangerouslySetInnerHTML={inline(title || entry.institution || "")} />
      <div className="editorial-item-subtitle"><div className="editorial-inst-name" dangerouslySetInnerHTML={inline(entry.institution || "")} />{entry.subAffiliation && <div className="editorial-inst-sub" dangerouslySetInnerHTML={inline(entry.subAffiliation)} />}</div>
    </div>
    {logo && <div className="editorial-media-column editorial-logo-column"><img className="editorial-education-logo-mono" src={encodeURI(logo)} alt="" loading="lazy" decoding="async" /><img className="editorial-education-logo-color" src={encodeURI(logo)} alt={normalizeInlineText(entry.logoAlt || `${entry.institution || "Institution"} logo`)} loading="lazy" decoding="async" /></div>}
  </article>;
}

export function PublicationsByYear({ items = [] }: { items?: PublicationEntry[] }) {
  const groups = new Map<string, PublicationEntry[]>();
  items.forEach((entry) => {
    const year = (entry?.date || "").slice(0, 4) || "Unknown";
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year)!.push(entry);
  });
  return <>{[...groups.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([year, entries]) =>
    <section key={year} className="publication-year-section"><div className="section-heading-row"><h2 className="type-heading-sm text-muted">{year}</h2></div><div className="publication-year-items"><PublicationList items={entries} /></div></section>
  )}</>;
}
