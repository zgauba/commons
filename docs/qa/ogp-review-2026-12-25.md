# OGP, a picture for shared links — review (2026-12-25)

Contract: `docs/plans/OGP-contract.md`. Cosmetic tier: tags in one page's head, one link picture and three email pictures. The build lane's own review comes first; the code-reviewer's is at the end.

## What changed
- `commons/index.html`: `og:type`, `og:url`, `og:image` with its type, size and description, and `twitter:card` (asks X for the large card).
- `commons/assets/link-preview-light.jpg`: new, 1200 × 630, 121,423 bytes. **Zeeshan chose the light picture on 2026-12-25** ("1. Light") from a light and a dark candidate; the dark one is not used.
- `commons/assets/email/ring.png` (112 × 112), `wordmark-en.png` (292 × 44), `icon-tools.png` (36 × 36): new, the pictures for Commons emails.
- `tests/e2e/specs/app-manifest.spec.js`: one new test, covering the link picture and the email pictures.

## Limits looked up (2026-12-25)
| Fact | Source |
|---|---|
| Picture under 600 KB, at least 300 px wide, width to height 4:1 or less; full address; tags in the head, within the page's first 300 KB; title, description and `og:url` not empty; `og:url` without tracking parameters | [Meta, WhatsApp link previews](https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews) |
| `og:title`, `og:type`, `og:image` and `og:url` are the four basic tags; a page with `og:image` should also have `og:image:alt` | [ogp.me](https://ogp.me/) |

Could not confirm:
- Which formats WhatsApp accepts: its page lists none. JPG used.
- A 300 KB limit that several third-party sites report. Both candidates are far below it anyway (70 KB and 121 KB).
- When WhatsApp shows the small square instead of the wide picture, how long it remembers a preview, and which address a tapped preview opens.
- X's rules for `twitter:card`: its documentation page refused the request.

## Pictures looked at
Rendered once in headless Chromium from the 1536 × 1024 originals (scaled to 1200 wide, top 630 px kept), with `JC_RING` and `JC_WORDMARK.en` read out of `nav.js`. Ring 198 px, name 494 × 72 px: about the front door's proportions. No web font, nothing redrawn.
- Dark: ring and name in the dark colours (`#6FCF8F`, dots `#3E9B76`). Light: centre dot and name `#1C6B52`, dots `#3E9B76`.
- The logo spans x = 353 to 847; a centred square crop keeps x = 285 to 915, so nothing is cut. It sits in the sky, clear of the trees.
- The tag's description, "The Commons logo over a wooden boardwalk through mangroves", matches the light picture.
- The three email pictures: the ring, the drawn name and the Organizer Tools dots icon, all in the mid green on a see-through background. Clean edges, nothing cut.
- At 80 px square the name can still be read in both. The dark scene mostly fades to black at that size; the light one keeps its scene and stands out more.

## Can a crawler reach it?
- `commons/_headers` sends only `frame-ancestors 'none'` and `X-Frame-Options`: they stop framing, not fetching. The page's own security policy applies to browsers showing the page, which never load this picture.
- There is no `robots.txt` in the repo; the live one is Cloudflare's text about content signals, with no Disallow line.
- `noindex` on the page is an instruction to search engines. The parts of WhatsApp's page read here do not mention it; row 10 is the real proof.
- Live requests as `WhatsApp/2.23.20.0` and `facebookexternalhit/1.1`: `/`, `/?s=wa`, `/events/` and an existing PNG each answered 200. These came from this Mac, so they show no block by crawler name, not by network.

## Other pages
- `https://commons.ae/?s=wa` is the same front page, so it gets the picture.
- No other page has link-preview tags, so links to events (`/events/?event=…`), pets or join pages show no picture. An event's own title would need the server to write the tags, because crawlers don't run scripts.
- `og:url` is the plain address, as Meta asks. If WhatsApp opens that instead of the pasted link, `?s=wa` would be lost and those joins would count as "direct". Contract row 10 checks it.

## Tests
- `app-manifest.spec.js` with the light picture and the email pictures, 2 workers: 15 / 15 (10 in Chromium, 5 in WebKit). The OGP test reads files and headers, not a screen, so like the spec's other file checks it runs once, in the Chromium set.
- The OGP test fails, as it should, with the link picture missing, with an email picture missing, with a wrong height in the tag, and with a relative address. Each was put back afterwards.
- `.claude/verify.sh`: green. The full suite has not been run locally; GitHub (`e2e`, `e2e-webkit`) runs it on the PR.

**One unrelated test fixed on this branch** (`rcn.spec.js` row 11, 1 line). GitHub's first run: 925 passed, 1 failed in e2e shard 2.
On a slow machine a late `jc_home_for_me` from the page after sign-in was counted for the next page. The test now waits for that
page's requests to finish before it counts. Proof: with that request held back 500 ms, the old test fails and the fixed one passes,
in Chromium and WebKit; the whole spec passes in Chromium (19 / 19). No app file changed.

## Help
Searched `commons/help/*.js` for "preview", «معاينة», "link picture", "shared link" and "WhatsApp". The WhatsApp mentions are about phone numbers, groups and share messages; none mentions a link's preview or picture. Nothing to change.

## RBR contract row 12: the live front door
`docs/qa/rbr/live-front.png`: https://commons.ae signed out, 2026-12-25, headless Chromium at 375 px, English and Arabic side by side. Seen in both:
- Ring over the drawn name ("Commons" / «كومنز»), with "Everything your community / has in common." on two lines and «كل ما يجمع مجتمعنا» on one.
- Sign Up and Sign In directly under it; seven sections in two columns; the Jubail Island card with its picture and "Opens Soon".
- "Run by the people who live here." / «يديره أهل المكان» above the credit. Arabic is mirrored; nothing is cut and there is no sideways scroll.

The live page matches what RBR describes. `RBR-contract.md` itself is not edited here.

## Code review (code-reviewer, at 9f6134e)
0 critical, 0 high, 1 medium, 3 low.

| Severity | Finding | Disposition |
|---|---|---|
| Medium | The ROADMAP question about the picture once a second community joins was decided by Claude, not asked (the intent check said the same) | Fixed: asked on 2026-12-25; Zeeshan chose "A", Jubail Island for now. Quoted in the contract; the later swap is in the ROADMAP line |
| Low | The contract's status line was out of date | Fixed |
| Low | This note said no reviewer agent was run | Fixed: this section |
| Low | The test reads PNG sizes itself, because `pngSize()` refuses see-through pictures | Accepted: three lines, and splitting the shared helper isn't worth it here |

Contract rows 1 to 8 FOLLOWED; 9 and 10 are post-merge.
