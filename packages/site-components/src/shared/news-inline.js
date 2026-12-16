import { escapeHtml } from "../escape-html.js";
import { renderInlineMarkdown } from "./inline-markdown.js";
import { getVenueConfig, normalizeVenueKey } from "./venue.js";

/** @param {{ linkClasses?: ReadonlyMap<string, string> }} [inlineOptions] */
export const renderNewsInline = (entry, inlineOptions) => {
  let html = renderInlineMarkdown(String(entry?.text || ""), inlineOptions);
  const awardText = String(entry?.award || entry?.awardText || "").trim();
  if (awardText) html = html.replaceAll(awardText, `<span class="news-award-token">${escapeHtml(awardText)}</span>`);

  const venueKey = normalizeVenueKey(entry);
  const venueText = String(entry?.venueText || entry?.venue || "").trim();
  if (!venueKey || !venueText) return html;

  const venueUrl = String(entry?.venueUrl || "").trim();
  const classes = ["news-venue-token", getVenueConfig(venueKey)?.className].filter(Boolean).join(" ");
  const key = escapeHtml(venueKey);
  const label = escapeHtml(venueText);
  const venue = venueUrl
    ? `<a href="${escapeHtml(venueUrl)}" class="inline-link news-venue-link ${classes}" data-venue="${key}" target="_blank" rel="noopener noreferrer">${label}</a>`
    : `<span class="${classes}" data-venue="${key}">${label}</span>`;
  return html.replaceAll(venueText, venue);
};
