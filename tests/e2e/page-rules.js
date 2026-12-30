// The security rules (Content-Security-Policy) every Commons page must be sent with, written out on purpose instead of
// read from commons/_headers: specs/page-rules.spec.js holds the test server to this list, and
// `node check-headers.js <address>` holds Cloudflare to it (docs/plans/CSPH-contract.md).
const fs = require("fs");
const path = require("path");
const COMMONS = path.resolve(__dirname, "..", "..", "commons");

const DB = "https://qrpxfssdeeuzmsmlbtbu.supabase.co";
const TILES = " https://server.arcgisonline.com https://tile.openstreetmap.org";
const PHOTOS = " " + DB + "/storage/v1/object/sign/pet-photos/";
const set = (img) => "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:" + img +
  "; connect-src 'self' " + DB + " wss://qrpxfssdeeuzmsmlbtbu.supabase.co; base-uri 'self'; form-action 'self'; object-src 'none'; frame-ancestors 'none'";
const BASE = set(""), MAP = set(TILES), MAP_PHOTOS = set(TILES + PHOTOS), PHOTO = set(PHOTOS);

const HELP = ["", "bookings/", "cats/", "community/", "events/", "getting-started/", "home/", "install/", "marketplace/",
  "notifications/", "organizers/", "organizers/community/", "organizers/events/", "pets/", "privacy/"];
/* address on commons.ae → its set */
const PAGES = Object.assign({
  "/": BASE, "/account/": BASE, "/email/": BASE, "/legal/privacy/": BASE, "/legal/terms/": BASE,
  "/bookings/": MAP, "/community/": MAP, "/events/": MAP, "/home/": MAP,
  "/admin/": MAP_PHOTOS, "/admin/metrics/": MAP_PHOTOS, "/cats/": MAP_PHOTOS, "/pets/": MAP_PHOTOS,
  "/marketplace/": PHOTO,
}, Object.fromEntries(HELP.map((h) => ["/help/" + h, BASE])));

/* every page file but the page-not-found one, as an address */
function pageFiles(dir = COMMONS) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return pageFiles(p);
    if (!d.name.endsWith(".html") || p === path.join(COMMONS, "404.html")) return [];
    return ["/" + path.relative(COMMONS, p).replace(/index\.html$/, "")];
  }).sort();
}

module.exports = { BASE, PAGES, COMMONS, pageFiles };
