const colorHex = (element) => {
  const values = getComputedStyle(element).backgroundColor.match(/\d+/g);
  return values && values.length >= 3
    ? `#${values.slice(0, 3).map((part) => Number(part).toString(16).padStart(2, "0")).join("")}`
    : "";
};

const colors = [];
function colorValue(element, className) {
  const value = document.createElement("code");
  value.className = className;
  colors.push({ element, value });
  return value;
}

for (const swatch of document.querySelectorAll(".design-swatch")) {
  swatch.querySelector("small").before(colorValue(swatch.querySelector(".design-fill"), "design-color-value"));
  const source = swatch.querySelector(".design-source");
  if (source) source.append(colorValue(source.querySelector("i"), "design-source-value"));
}
if (colors.length) {
  const update = () => {
    for (const { element, value } of colors) value.textContent = colorHex(element);
  };
  update();
  new MutationObserver(update).observe(document.documentElement, { attributeFilter: ["data-theme", "class"] });
}

// Specimens are static. Create the labels once and only refresh their values.
function addMetric(metrics, label) {
  const field = document.createElement("span");
  const heading = document.createElement("span");
  field.className = "design-type-metric";
  heading.className = "design-type-metric-label";
  heading.textContent = label;
  field.append(heading, document.createTextNode(""));
  metrics.append(field);
  return field;
}

const samples = Array.from(document.querySelectorAll(".design-type-row"), (row) => {
  const metrics = document.createElement("div");
  metrics.className = "design-type-metrics";
  row.append(metrics);
  const [size, weight, line, font] = ["Size", "Weight", "Line", "Preferred font"].map((label) => addMetric(metrics, label));
  return () => {
    const style = getComputedStyle(row.children[1]);
    size.lastChild.data = style.fontSize;
    weight.lastChild.data = style.fontWeight;
    line.lastChild.data = style.lineHeight;
    font.lastChild.data = style.fontFamily.split(",")[0].trim().replace(/^"|"$/g, "");
    font.title = `Computed font stack (rendered font may differ): ${style.fontFamily}`;
  };
});
if (samples.length) {
  const update = () => samples.forEach((refresh) => refresh());
  update();
  window.addEventListener("resize", update);
  document.fonts.ready.then(update);
  document.fonts.addEventListener("loadingdone", update);
}
