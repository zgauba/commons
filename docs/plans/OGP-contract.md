# OGP — a picture for shared links — contract

Status: plan, 2026-12-25
Plan: ROADMAP R7, "RBR follow-up: a picture for shared links" (asked by Zeeshan 2026-12-24)

When a commons.ae link is pasted into WhatsApp, it shows a picture with the title and description. Only the front page
(`commons/index.html`) gets the tags. No screen changes. The same change adds three small pictures for Commons emails,
which need a public address before an email can show them.

Zeeshan's words:
- 2026-12-25: "1. Light" (which link picture: the light one or the dark one)
- 2026-12-25: "A" (which place the picture shows once other communities join; A = "Jubail Island for now": "It's the only
  community today, and the picture has no place name on it. When a second one joins, we replace it with one that suits
  everyone"; B was a neutral picture from the start)

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | The front page's link preview names the light picture by its full address, `https://commons.ae/assets/link-preview-light.jpg`, and that file is in the repo at that path; the preview also carries the page's address, type and a description of the picture | `app-manifest.spec.js` "OGP the link picture …"; it must fail with the file missing and with a relative address | Pass |
| 2 | The picture is a 1200 × 630 JPG, its real size matches its tags, and it is within WhatsApp's documented limits: under 600 KB, at least 300 px wide, at most 4:1 | Same test; it must fail with a wrong height in the tag | Pass |
| 3 | The picture is the light Jubail Island illustration with the repo's own ring and drawn English wordmark, in the light colours of `docs/brand.md` (name and centre dot `#1C6B52`, dots `#3E9B76`); the whole logo stays inside a centred square crop, the name can be read at 80 px, and the description in the tag matches what the picture shows | The picture looked at full width, as a 300 px square and as an 80 px square; findings in `docs/qa/ogp-review-2026-12-25.md` | Pass |
| 4 | The three pictures for Commons emails are served as `image/png` at twice the size they show at: `assets/email/ring.png` 112 × 112, `wordmark-en.png` 292 × 44, `icon-tools.png` 36 × 36 | Same test; it must fail with one of them missing | Pass |
| 5 | Nothing on the site stops WhatsApp fetching the page or a picture: the live page and an existing picture answer 200 to WhatsApp's and Facebook's crawler names, `robots.txt` has no Disallow line, and `commons/_headers` blocks only framing | Live requests, with the answers noted in the review | Pass |
| 6 | Help pages: none change, because no Help text mentions link previews or their picture | Search of `commons/help/*.js`, noted in the review | Pass |
| 7 | Of the handoff pictures, only the finished light link picture is in the change; the dark one is not | The PR's file list | Pass |
| 8 | The proof RBR's contract still needs (its row 12) is saved: the live front door in EN and AR | `docs/qa/rbr/live-front.png`, with what it shows noted in the review | Pass |
| 9 | Post-merge: the link picture and the three email pictures each answer 200 at their `https://commons.ae/assets/…` address, as `image/jpeg` and `image/png` | Live fetch of the four addresses, with status and type | after merge |
| 10 | Post-merge: a real `https://commons.ae` link pasted into WhatsApp shows the picture, title and description. For `https://commons.ae/?s=wa`, tapping the preview shows whether the page opens with `?s=wa` still in the address | Check on a phone, with a screenshot | after merge |

Decided (Claude): JPG, not WebP: WhatsApp's page names no accepted formats, and JPG is the safe choice.
Decided (Claude): the picture's description names no community, in line with the page's own rule that commons.ae is the platform.
Decided by Zeeshan ("A", above): the link picture shows Jubail Island for now, and is replaced when a second community joins. The
ROADMAP line in `OGP-shared-changes.md` keeps that as open work.
Not in this change: link pictures for any other page. A link to an event or a pet still shows no picture.
