/**
 * Public images use the same URL in static markup and the first client render,
 * before Vite can rewrite relative HTML asset attributes.
 */
export const publicAssetPath = (value) => {
  const path = String(value || "");
  if (!path || /^(?:[a-z][a-z\d+.-]*:|\/|#|\?)/i.test(path)) return path;
  return `/${path.replace(/^(?:\.\/)+/, "")}`;
};
