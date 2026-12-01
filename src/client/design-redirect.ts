const followLegacyLinksAnchor = () => {
  if (location.hash === "#links") location.replace("/design-links.html#links");
};
followLegacyLinksAnchor();
window.addEventListener("hashchange", followLegacyLinksAnchor);
