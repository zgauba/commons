// Which section icon a photo's placeholder draws: its name in JC_ICONS ("pets" is the paw, "cats" the cat's head).
module.exports = (photo) => photo.locator("svg").evaluate((svg) => {
  const drawn = (kind) => { const s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.innerHTML = window.JC_ICONS[kind].body; return s.innerHTML; };
  return Object.keys(window.JC_ICONS).find((kind) => drawn(kind) === svg.innerHTML) || "none";
});
