import React from "react";
import { publicAssetPath } from "./asset.js";

export interface EntryPhoto {
  src: string;
  thumbnail?: string;
  alt: string;
  caption?: string;
}

function normalizePhoto(item: EntryPhoto): EntryPhoto[] {
  const src = publicAssetPath(item?.src?.trim());
  const alt = item?.alt?.trim();
  if (!src || !alt) return [];
  return [{ src, alt, thumbnail: publicAssetPath(item.thumbnail?.trim()) || undefined, caption: item.caption?.trim() }];
}

/** Static supplement. The focus target is a sibling, never a wrapper around links. */
export function EntryMedia({ label, sticker, alt, caption, note, certificate, photos, deferSticker }: {
  label: string;
  sticker?: string;
  alt?: string;
  caption?: string;
  note?: string;
  certificate?: EntryPhoto;
  photos?: EntryPhoto[];
  deferSticker?: boolean;
}) {
  const images = (Array.isArray(photos) ? photos : []).flatMap(normalizePhoto);
  const hasPhotos = images.length > 0;
  const cleanNote = note?.trim() || "";
  if (!hasPhotos && sticker?.trim()) {
    images.push({ src: publicAssetPath(sticker.trim()), alt: alt?.trim() || "Conference sticker", caption: caption?.trim() });
    if (certificate) images.push(...normalizePhoto(certificate));
  }
  if (!images.length && !cleanNote) return null;

  const firstImage = images[0];
  const paired = !hasPhotos && images.length === 2;
  const deferred = deferSticker && !hasPhotos;
  const previewClass = paired ? "entry-preview--photo entry-preview--certificate" : hasPhotos ? "entry-preview--photo" : "";
  const photoLabel = images.length > 1 ? `${images.length} photos` : "photo";
  const triggerLabel = !firstImage ? `Show note: ${label}` : paired
    ? `View images: ${firstImage.alt} and ${images[1].alt}`
    : `View ${hasPhotos ? photoLabel : "image"}: ${firstImage.alt}`;

  return <>
    <button
      type="button"
      className="entry-trigger"
      aria-haspopup="dialog"
      aria-label={triggerLabel}
    >
      {firstImage ? (
        <span className={`entry-preview ${previewClass}`.trim()} aria-hidden="true">
          {images.slice(0, 3).map((item, index) => {
            const preview = item.thumbnail || item.src;
            const isSticker = !hasPhotos && index === 0;
            return <img
              key={index}
              src={deferred ? undefined : preview}
              data-preview-src={deferred ? preview : undefined}
              data-full-src={item.thumbnail ? item.src : undefined}
              alt={item.alt}
              className={hasPhotos ? undefined : isSticker ? "entry-sticker" : "entry-certificate"}
              data-caption={item.caption}
              loading="lazy"
              fetchPriority="low"
              decoding="async"
              draggable={false}
              width={hasPhotos ? 60 : isSticker ? 80 : 113}
              height={80}
            />;
          })}
        </span>
      ) : (
        <span className="entry-preview entry-preview--note" aria-hidden="true">Note</span>
      )}
    </button>
    {images.slice(0, paired ? 2 : 1).map((item) => (
      <a key={item.src} className="entry-fallback" href={item.src}>{paired ? `View image: ${item.alt}` : triggerLabel}</a>
    ))}
    {cleanNote && <div className="news-note" hidden>{cleanNote}</div>}
    {images.length > 3 && (
      <template className="entry-media">
        {images.slice(3).map((item, index) => (
          <img
            key={index}
            src={item.src}
            alt={item.alt}
            loading="lazy"
            decoding="async"
            width={60}
            height={80}
            data-caption={item.caption}
          />
        ))}
      </template>
    )}
  </>;
}
