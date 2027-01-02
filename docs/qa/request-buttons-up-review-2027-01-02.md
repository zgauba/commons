# Ask buttons above the lists (RQT): review note (2027-01-02)

Look-and-feel change with button code: pictures, affected specs, one `code-reviewer` pass. No database change.

- Events, Bookings, Cats, Pets, The Community → Info: the ask button is above the list, and under the empty line when nothing is listed.
- Community Cats: a button at the top opens the first Protocols page residents can read, and Back returns to Cats.
- Report a Stray Cat and Volunteer share one row, equal widths. "Want to Help? Volunteer" became "Volunteer" so both fit on one line at 320 px.

## Code review: 0 critical, 0 high, 1 medium, 1 low

| Severity | Finding | Disposition |
|---|---|---|
| Medium | No test would fail if a programme-only or hidden page reached the new button | Fixed: new test in `cats.spec.js`, with such pages first in the order, and with no readable page |
| Low | Help didn't mention the new button | Fixed, EN and AR |

The review read the code before these two fixes, which touch a test and a Help line only.

## Found by GitHub's first full run

`button-case.spec.js`: `#caProFirst` has no label string, because its words are a page's stored title. Listed with the other stored-text
buttons in `button-labels.js`. Test list only, the app is unchanged.

## Looked at

Community Cats for a resident at 390 and 320 px, EN and AR: the two buttons side by side, labels on one line, nothing touching.
Events at 390 px, EN and AR: the button above the first event.

## Supabase Auth limits

`docs/architecture.md` records the three limits Zeeshan raised on 2027-01-02.
