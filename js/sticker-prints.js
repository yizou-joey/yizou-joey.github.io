// Build and viewer share the same 400px-wide prints. Keep original artwork
// and the functions that generate the maps out of the browser's entry chunk.
export const STICKER_PRINTS = [
  { id: "koala", name: "ieee-vr-27-mascot-sticker", height: 304, finish: "color-shifting lenses" },
  { id: "otter", name: "ieee-vr-26-mascot-sticker", height: 331, finish: "pearlescent waves and goggles" },
  { id: "vr", name: "ieee-vr-26-logo-sticker", height: 203, finish: "blue foil lettering" },
  { id: "rooster", name: "ismar-2026-logo-sticker", height: 400, finish: "glazed ceramic" },
  { id: "bridge", name: "mmsys-2026-logo-sticker", height: 248, finish: "brushed silver" },
].map(({ name, ...print }) => ({
  ...print,
  src: `files/generated/logos/${name}.webp`,
  materialSrc: `files/generated/logos/${name}.material.webp`,
}));
