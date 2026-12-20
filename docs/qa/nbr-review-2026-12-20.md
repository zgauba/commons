# NBR — "a home in the community", never "a neighbour's home": review note (2026-12-20)

Tier 1 (copy only). Zeeshan 2026-12-20: "anywhere where we say "find a neighbor's home" -- we should change it to find a home in the community... when we say a neighbor's home, we imply a name... but that is never the case... no one knows where anyone lives, its just a list of home numbers.... so scan the site and ensure anywhere you think it could imply or seem like it, then we need to change it".

## Scan
Every EN + AR string file, the Help site (`commons/help/content*.js`), legal pages, landing / hub HTML: grep for neighbour's home / house, find you, who lives, منزل جارك, منزل أحد الجيران, يجدك.

## Changed (EN + AR)
| Key | Was | Now |
|---|---|---|
| `module_community_desc` | Find a neighbour's home and get directions — no addresses needed. | Find a home in the community and get directions — no addresses needed. |
| `hv2_tile_community` | Find a neighbour's home, get directions | Find a home in the community, get directions |
| `hv2_x_community_b` | Find a neighbour's home | Find a home in the community |
| `cm_empty` | …When neighbours join Commons and set their pin, their homes appear here. | …When a home joins Commons and sets its pin, it appears here. |
| `mh_pin_missing` | Not pinned yet — neighbors can't find you on the map. | Not pinned yet — your home isn't on the community map. |

## Looked at and kept (no link between a person and a home is implied)
- Help → The Community: already "Find homes", "Only homes are shown, never who lives there."
- "Neighbours see your home on your booking / your pet with your home": says what others see (a home number), the opt-in owner's own data.
- Events "that's how visitors find you" / `err_NO_PIN`: the household itself signs up to be visited on the night.
- `pin_step` ("so neighbors can find you"): being removed by SGN (#135, S1 approved).
- Pets "a neighbour's pet", Borrow "borrow a neighbour's": about people's things, not where they live.

## Help pages (standing rule)
Checked: no Help page uses the changed wording; the hub tiles' text reaches Help only through these keys. No Help change needed.

## Tests
`community`, `home-v2`, `home`, `strings-parity`, `landing` specs (mobile): 119 passed. The two specs that asserted the old wording now assert the new text, EN and AR.
