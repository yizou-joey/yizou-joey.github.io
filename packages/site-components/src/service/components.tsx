import React, { useEffect, useRef } from "react";
import { formatIsoDateLabel } from "../shared/date.js";
import { hasInlineLink, InlineMarkdown, InlineTokens, parseInlineTokens } from "../shared/inline-react";
import { getVenueConfig } from "../shared/venue.js";
import { normalizeInlineText } from "../shared/text.js";
import { initializeServiceTooltip } from "./behavior.js";
import { publicAssetPath } from "../shared/asset.js";

export interface ServiceEntry {
  [key: string]: unknown;
  venueKey?: string;
  dateLabel?: string;
  date?: string;
  event?: string;
  eventFullName?: string;
  eventEdition?: string;
  detail?: string;
  location?: string;
  role?: string;
  logo?: string;
  logoAlt?: string;
}
export function ServiceRow({ entry = {}, index = 0, instanceId }: { entry: ServiceEntry; index?: number; instanceId: string }) {
  const venue = getVenueConfig(entry.venueKey);
  const date = normalizeInlineText(entry.dateLabel) || formatIsoDateLabel(entry.date);
  const event = parseInlineTokens(entry.event);
  const fullName = normalizeInlineText(entry.eventFullName);
  const descriptionId = fullName && hasInlineLink(event) ? `${instanceId}-description-${index}` : undefined;
  const description = [normalizeInlineText(entry.eventEdition), fullName].filter(Boolean).join(" ");
  return <div className={`editorial-media-row editorial-service-row${venue ? ` ${venue.className}` : ""}`}>
    <div className="editorial-date-column"><div className="editorial-date-start">{date}</div></div>
    <div className="editorial-detail-column"><h3 className="editorial-item-title">{entry.role || ""}</h3>
      {(entry.event || entry.detail || entry.location) && <div className="editorial-item-subtitle">
        {entry.event ? <div className="editorial-inst-name service-event">
          <InlineTokens tokens={event} firstLinkDescriptionId={descriptionId} />
          {descriptionId && <span className="service-event-tooltip" id={descriptionId} role="tooltip"><span className="service-event-note">{description}</span></span>}
        </div>
          : entry.detail ? <div className="editorial-inst-name"><InlineMarkdown value={entry.detail} /></div> : null}
        {entry.location && <div className="editorial-inst-sub"><InlineMarkdown value={entry.location} /></div>}
      </div>}
    </div>
    {entry.logo && <div className="editorial-media-column service-mascot-column"><img className="service-mascot-sticker" src={publicAssetPath(entry.logo)} alt={entry.logoAlt || "Conference mascot"} loading="eager" decoding="async" width="80" height="80" /></div>}
  </div>;
}
/** Rows-only export for legacy callers that already provide the service-list rail. */
export function ServiceRows({ items = [], instanceId }: { items?: ServiceEntry[]; instanceId: string }) {
  return <>{items.map((entry, index) => <ServiceRow key={index} entry={entry || {}} index={index} instanceId={instanceId} />)}</>;
}
/** Owns the semantic rail and exactly one cleanup-aware tooltip controller. */
export function ServiceList({ items = [], instanceId, id, className = "service-list" }: { items?: ServiceEntry[]; instanceId: string; id?: string; className?: string }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => initializeServiceTooltip({ root: root.current }), [items, instanceId]);
  return <div id={id} className={className} ref={root}><ServiceRows items={items} instanceId={instanceId} /></div>;
}
