import React from "react";
import { publicAssetPath } from "./asset.js";

export interface EntryPhoto {
  src: string;
  alt: string;
  caption?: string;
}

/** Static supplement. The focus target is a sibling, never a wrapper around links. */
export function EntryMedia({ label, sticker, alt, note, photos }: {
  label: string;
  sticker?: string;
  alt?: string;
  note?: string;
  photos?: EntryPhoto[];
}) {
  const validPhotos: EntryPhoto[] = (Array.isArray(photos) ? photos : [])
    .map((item) => ({
      src: publicAssetPath(item?.src?.trim()),
      alt: item?.alt?.trim() || "",
      caption: item?.caption?.trim() || undefined,
    }))
    .filter((item) => Boolean(item.src && item.alt));

  const hasPhotos = validPhotos.length > 0;
  const stickerSrc = !hasPhotos ? publicAssetPath(sticker?.trim()) : "";
  const stickerAlt = alt?.trim() || "Conference sticker";
  const cleanNote = note?.trim() || "";

  const images: EntryPhoto[] = hasPhotos
    ? validPhotos
    : stickerSrc
      ? [{ src: stickerSrc, alt: stickerAlt }]
      : [];

  if (!images.length && !cleanNote) return null;

  const firstImage = images[0];
  const previewImages = images.slice(0, 3);
  const triggerLabel = hasPhotos
    ? validPhotos.length > 1
      ? `View ${validPhotos.length} photos: ${firstImage.alt}`
      : `View photo: ${firstImage.alt}`
    : `View image: ${stickerAlt}`;

  return <>
    <button
      type="button"
      className="entry-trigger"
      aria-haspopup="dialog"
      aria-label={firstImage ? triggerLabel : `Show note: ${label}`}
    >
      {firstImage ? (
        <span className={`entry-preview${hasPhotos ? " entry-preview--photo" : ""}`} aria-hidden="true">
          {previewImages.map((item, index) => (
            <img
              key={index}
              src={item.src}
              alt={item.alt}
              className={hasPhotos ? undefined : "entry-sticker"}
              data-caption={item.caption}
              loading="lazy"
              decoding="async"
              draggable={false}
              width={hasPhotos ? 60 : 80}
              height={80}
            />
          ))}
        </span>
      ) : (
        <span className="entry-preview entry-preview--note" aria-hidden="true">Note</span>
      )}
    </button>
    {firstImage && <a className="entry-fallback" href={firstImage.src}>{triggerLabel}</a>}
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
