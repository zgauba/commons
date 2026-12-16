# MT: Map tile provider research (R8)

Research only, no code. Written 2026-12-16 (Lane E). Every number below was read on 2026-12-16 from the URL beside it. **Verified** = read from the source named; **Inferred** = my reasoning, not read from a source. Closes the two R8 lines "Map tile provider chosen for event-night load" and "No third parties vs map tiles".

## 1. Bottom line

- **Recommendation:** move both layers (satellite and street) to **one Esri ArcGIS Location Platform account with a referrer-restricted API key**. Free allowance: 2,000,000 basemap tiles a month; above that $0.15 per 1,000.
- **Fallback:** keep today's setup (Esri keyless satellite + OpenStreetMap street), fix the wording only.
- **Rejected for launch:** self-hosting. Satellite cannot be self-hosted, so it would not remove the third party, and the street layer is not worth the moving parts.
- **Wording:** "no third parties" cannot stay true on any option that keeps satellite. See section 6.
- Confidence: 0.6. The unverified part is whether the Location Platform serves **raster tiles that Leaflet can load directly** with the key (section 7, spike S1).

## 2. Inventory today (Verified from the repo, commit 79216e6)

| Item | Finding |
|---|---|
| Satellite layer | `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`, no key, `maxNativeZoom` 19, `maxZoom` 20. `commons/assets/map.js` lines 4-6 |
| Street layer | `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, `maxZoom` 19, `referrerPolicy: "strict-origin"` because pages are `no-referrer` and OSM blocks tile requests with no Referer. `map.js` lines 7-10 |
| Default | Satellite first (`jcMapLayers`, `map.js` line 38), street is the toggle |
| Attribution | Satellite: "Imagery (c) Esri, Maxar, Earthstar Geographics". Street: "(c) OpenStreetMap contributors" |
| Other tile users | Small pin-preview maps (`.ptmini`, `map.js` ~line 340-370) use the satellite layer, built only when scrolled into view |
| CSP | `img-src` lists `https://server.arcgisonline.com https://tile.openstreetmap.org` in 7 pages: `admin`, `bookings`, `cats`, `community`, `events`, `home`, `pets` (checked with grep). `commons/_headers` carries only `frame-ancestors`, so no change there |
| One shared place | Both URLs live only in `jcTiles` in `map.js`; the CSP lines are the other touch point |

## 3. Event-night load (Inferred estimate, not measured)

Assumptions, all mine: Leaflet 256 px tiles, no retina doubling (the code does not set `detectRetina`); phone map box about 390 x 400 px.

- Tiles per static view: (ceil(390/256)+1) x (ceil(400/256)+1) = 3 x 3 = 9, call it 10 with Leaflet's edge buffer.
- One map "open" = first view 10 + about 3 pan/zoom steps x 6 new tiles + one Street/Satellite toggle 10 = **about 40 tiles** (cold cache).
- Mini maps: 1 to 4 tiles each, on scroll only. Add about 10 per session.

| Scenario | Visitors | Map opens each | Tiles |
|---|---|---|---|
| Low | 150 | 3 | 150 x 3 x 50 = 22,500 |
| Base | 300 | 5 | 300 x 5 x 50 = 75,000 |
| High (everyone on at once, repeated opens) | 500 | 10 | 500 x 10 x 50 = 250,000 |

Basis for the visitor counts: 124 homes (memory note); 300 to 500 people is my guess for a household-plus-guests turnout, not a figure from the project. Haq al Laila is about 23 Jan 2027 (ROADMAP). Browser caching lowers all rows; a burst matters more than the total, because one provider rate-limit or outage hits everyone at the same minute.

## 4. Providers compared

| | Cost at 75k / 250k tiles | Free limit | SLA | Satellite | Key in a public static site | Who sees visitor IP + tile coords | Attribution | Leaflet |
|---|---|---|---|---|---|---|---|---|
| **OSM standard tiles** (today) | $0 | No numeric limit; "heavy use" may be blocked without notice | **None**, "best-effort"; commercial or donation-seeking services may lose access | No | No key. Needs a valid Referer and a stable User-Agent naming the app | OSMF (policy points to the OSMF privacy policy) | "(c) OpenStreetMap contributors", clearly visible, not behind a toggle | Native |
| **Esri keyless World_Imagery** (today) | $0 | Not stated anywhere I found | None found | Yes | No key | Esri | Esri, Vantor, Earthstar Geographics | Native |
| **Esri ArcGIS Location Platform** (recommended) | $0 / $0 | 2,000,000 tiles/month, then $0.15 per 1,000 | Not verified | Yes (listed as a basemap style) | Key goes in the tile URL. Esri says keys are "typically embedded directly into client applications" and supports referrer restrictions, "a security enhancement, not a complete safeguard" | Esri | Esri attribution per their page | Raster endpoint named on the pricing page; Leaflet use **not verified** |
| **MapTiler** | $0 / $30 | Free: 100k requests/month, then service pauses; Flex $30/month for 500k | 99.9% only on Custom (sales) | "Satellite" preset exists; which plan includes it **not shown** | Keys exist; domain restriction **not mentioned** on pages I read | MapTiler | "(c) MapTiler" plus logo on Free; plus OSM | Raster tiles work |
| **Stadia Maps** | $0 free is non-commercial / $80 for satellite | Free 200k credits, "Commercial use not allowed". Starter $20 (1M credits) has no satellite. Satellite starts at Standard $80 | Not verified | Standard and up only | Domain auth **not mentioned** | Stadia | Stadia + OSM | Raster tiles work |
| **Thunderforest** | $0 / $125 | 150k tiles/month free ("Hobby"); next plan $125 for 1.5M | Not verified | Not mentioned | Not mentioned | Thunderforest | OSM + Thunderforest | Native |
| **Carto basemaps** | $0 / $0 | Key required. Free key: 5M tiles/month non-commercial, 1M/month commercial | Not verified | **No** (not offered in what I read) | Key in URL; no key shows a watermark | Carto | Carto + OSM | Native |
| **Self-hosted PMTiles on Cloudflare R2** | $0 / $0 | R2 free: 10 GB storage, 1M Class A and 10M Class B operations/month, egress free | Cloudflare's, not verified | **Not possible** (see below) | No key at all | Cloudflare only, which already serves commons.ae | OSM data credit | Raster archive: `pmtiles` `leafletRasterLayer`. Vector: protomaps-leaflet, which Protomaps calls "maintenance mode" |

Sources, all read 2026-12-16:
- OSM policy: https://operations.osmfoundation.org/policies/tiles/ (page shows no date; says it may change at any time)
- Esri pricing: https://location.arcgis.com/pricing/ (tile-based 2M free then $0.15/1,000; session-based 1,000 free then $4/1,000). The page does not say imagery is billed the same as other tiles, and does not mention keys. A web search result said basemap layers "such as streets, satellite imagery" are billed per tile request on developers.arcgis.com/pricing; I could not open that page.
- Esri keys: https://developers.arcgis.com/documentation/security-and-authentication/api-key-authentication/
- Esri World Imagery item (licence): https://www.arcgis.com/sharing/rest/content/items/10df2279f9684e4a9f6a7f08febac2a9?f=json
- MapTiler: https://www.maptiler.com/cloud/pricing/ and https://www.maptiler.com/terms/ (Free page text: "Suitable for testing, PoC, prototyping, personal, or non-commercial use"; the commercial-use tick in the table did not render, so Commons' status is unconfirmed; terms do not define non-commercial)
- Stadia: https://stadiamaps.com/pricing/
- Thunderforest: https://www.thunderforest.com/pricing/
- Carto: https://github.com/CartoDB/basemap-styles (terms link: https://carto.com/legal/basemap-terms/, not read)
- PMTiles on Leaflet: https://docs.protomaps.com/pmtiles/leaflet ; hosting: https://docs.protomaps.com/pmtiles/cloud-storage
- R2 pricing: https://developers.cloudflare.com/r2/pricing/

### Why self-hosting does not fix the satellite layer
- Verified: the Esri World Imagery item says the layer "is not meant for exporting tiles for offline use". The OSM policy prohibits bulk download, pre-seeding and tile archives from its servers. So neither current source may be copied into our own archive.
- Inferred: no free, high-resolution (sub-metre) imagery of Jubail exists that we may host. Free sources I know of (Sentinel-2, 10 m per pixel) are too coarse for pins on individual villas at zoom 17 to 19. I did not search for one; Zeeshan could ask the developer for licensed drone/aerial imagery (open question Q4).
- So self-hosting could remove OpenStreetMap, never Esri.

### Self-hosted street layer, if we ever want it
- Inferred code size: vendor `pmtiles` (and protomaps-leaflet if vector) into `commons/assets/vendor/`, about 25 lines in `map.js` for a third layer type, a CSP `connect-src` entry for the R2 domain (new: today `connect-src` is not used for tiles), and an R2 bucket with CORS (GET, HEAD, `range`, `if-match`; docs above). A one-off extract of Jubail's bounding box from a Protomaps build with the `pmtiles` command-line tool. Not verified by me: tool flags, archive size, and whether the Cloudflare Pages 25 MiB file limit would force R2 instead of shipping it in `commons/`.
- Cost $0 at our load (R2 numbers above). The real cost is a refresh step every time OSM data changes (villa roads, new phases) and a vector style we would own.

## 5. Is the satellite imagery over Jubail recent? (Verified live, 2026-12-16)

I queried Esri's own World_Imagery metadata layers (`MapServer/2` and `/3`, "High Resolution 60cm / 30cm Imagery") by point:

| Point | Capture date | Resolution | Source label | Valid zoom range |
|---|---|---|---|---|
| 24.53 N, 54.43 E (`JC_MAP_HOME` default centre) | **2025-11-16** | 0.34 m | Vivid Advanced, Vantor | 12 to 19 |
| 24.52 N, 54.45 E | 2025-11-16 | 0.34 m | Vivid Advanced, Vantor | 12 to 19 |
| 24.54 N, 54.48 E (the point in the brief) | 2024-11-10 | 0.34 m | Vivid Advanced, Vantor | 12 to 19 |

- Verified: the main Commons area is about 13 months old at event time (Nov 2025 to Jan 2027 is 14 months). A z19 tile request returned HTTP 200.
- Not verified: whether villas finished after Nov 2025 appear on the image, and whether Esri refreshes before 23 Jan 2027. I did not look at the pictures; Zeeshan should check the pins against the image for the newest phase. The 24.54 N, 54.48 E point is probably the mainland side, not the island, which is why it is older.
- Side finding: the metadata calls the imagery vendor **Vantor**, while the attribution string in `map.js` says "Maxar". The Esri item credits "Esri, Vantor, Earthstar Geographics, and the GIS User Community". Update the string in whichever option wins (one line).
- Other vendors' imagery dates: not checked. MapTiler and Stadia pages do not say.

## 6. Licence and privacy findings

- **Keyless Esri tiles (today):** Verified: the item is "licensed under the Esri Master License Agreement". I could not find a statement that the keyless `server.arcgisonline.com` endpoint may be used in a public app, with or without a rate limit; an Esri Community thread asking exactly that showed no answer. Treat today's use as tolerated, not granted. This is the real risk behind "Esri imagery unverified".
- **OSM:** Verified: allowed for normal interactive viewing; no SLA; needs Referer and User-Agent; "commercial or donation-seeking services may lose access at any time". Commons is a community app, not commercial, but the policy gives no guarantee on event night.
- **Privacy wording consequence:** every option except self-hosted street sends the visitor's IP address and the map squares viewed (which reveals roughly where on the island they are looking) to the provider. Self-hosting street still leaves Esri for satellite, and satellite is the default view. So the honest sentence is, in plain words for `join_privacy` and `help_join_3`: *"The map pictures come from Esri (satellite) and OpenStreetMap (street). To draw them, your phone asks their servers for the squares you are looking at, so they can see your internet address and which part of the island you view. They never see your name, account or home."* If the recommendation lands, replace "and OpenStreetMap" with nothing: Esri only. This replaces "no third parties" for maps only; the rest of the promise (no ad-tech, no analytics) can stay.
- **Option, not recommended without Esri's consent (Inferred):** proxy Esri tiles through a Cloudflare Pages Function so Esri sees Cloudflare, not residents. That is caching or relaying Esri imagery, which their terms may forbid, and it adds a request-per-tile load on our hosting. Do not do this unless Esri confirms in writing.

## 7. Recommendation

**Primary: ArcGIS Location Platform, both layers, one key.**
1. Why: it is the only option that (a) keeps satellite, the default view, over Jubail at 0.34 m from a vendor whose imagery date I verified, (b) is a terms-clean grant instead of "tolerated", (c) is $0 at every load I estimated (250,000 tiles is 12.5% of the 2,000,000 free), (d) gives one third party to name in the privacy text instead of two, and (e) turns the Esri key into a thing we can rotate and cap rather than an unauthenticated endpoint that can change.
2. Exact change size (Inferred): `map.js` `jcTiles` two URLs plus attribution strings (about 6 lines); drop `referrerPolicy: "strict-origin"` from the street layer (the hack OSM needed); CSP `img-src` swap in the 7 pages above (one host replaces two; Esri's new hostname must be read from the docs, **not verified**); `tests/` stubs that route `server.arcgisonline.com` and `tile.openstreetmap.org` need the new host; privacy strings EN + AR; about 12 files touched, most of them one-line CSP edits. Tier: screen logic with a data/privacy copy change, so `code-reviewer` plus the privacy wording check.
3. The key lives in `map.js` in the public repo. It is a public key by design but only with referrer restriction on (`commons.ae`, `*.pages.dev` previews, `localhost` for tests) and a monthly spending cap or the free tier with no payment method, so a scraper cannot run up a bill. Verified only that Esri recommends referrer URLs; I did not confirm how the free tier behaves without a card.

**Spikes before building (S1 to S3, about 1 hour, done by a build session, not now):**
- S1: confirm a raster tile URL for the satellite and street styles that plain `L.tileLayer` accepts with the key (the pricing page names a "static-map-tiles-api" endpoint; I could not read its docs; the docs URL I tried returned 404). If only vector or session-based endpoints work, this option needs `esri-leaflet-vector` and costs more code, and the fallback looks better.
- S2: read the Esri terms page for the free tier: public app, no payment method, key referrer rules, attribution text.
- S3: confirm imagery is billed as ordinary tiles.

**Fallback: keep today's tiles, fix the wording (section 6), add a page-load fallback.**
- Cost: $0, change: strings only. Risk stays: OSM can block without notice and the Esri keyless endpoint has no stated grant. Mitigation, Inferred: on tile `tileerror`, swap to the other layer so the map is never blank; about 10 lines in `jcMapLayers`.

**Rejected:** MapTiler (free plan wording says non-commercial and 100k/month, and the base case uses 75% of it; high case pauses the service on event night), Stadia (satellite costs $80 a month, free forbids commercial use), Thunderforest and Carto (no satellite found), self-hosted street (does not remove Esri, adds an extract step and a vector styling job).

## 8. Risks

| Risk | Severity | Note |
|---|---|---|
| Esri raster endpoint does not work with plain Leaflet + key | Medium | Spike S1; fallback exists |
| Key scraped from the public repo and spent elsewhere | Low to medium | Referrer restriction + free tier / cap. Referrer headers can be forged outside a browser (Esri says as much) |
| Burst on event night hits a throttle | Low | 250k is 12.5% of the free allowance; provider rate limits not published on pages I read. **Cannot confirm** |
| Imagery shows land, not finished villas, for the newest phase | Medium | Not verifiable from here; pins still work on any base |
| OSM or keyless Esri blocks us before 23 Jan (fallback case) | Medium | Cannot be predicted |
| Prices and free tiers change | Low | All numbers dated 2026-12-16; R2 storage price is already rising (Mar 2027) |

## 9. Open questions for Zeeshan

1. Approve moving to an Esri Location Platform account? It needs your signup on developers.arcgis.com (free; whether a card is required is unverified: spike S2) and the key added to `map.js`.
2. Are you comfortable naming Esri as a third party in the privacy text for the map (section 6 wording), rather than paying for or building a way to avoid it?
3. How many people do you expect on event night? My base case is 300 and is a guess. Even 5x my high case stays near the free allowance, so the answer holds; the number only tightens the estimate.
4. Does the Jubail developer or community have licensed drone/aerial imagery of the island that we may host? That is the only route to self-hosted satellite.
5. Do any phases finished after Nov 2025 matter on the map for the event? If yes, check the newest phase on the satellite view before deciding anything.
