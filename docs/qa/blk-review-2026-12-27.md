# BLK — build notes, 2026-12-27 (rows 7 and 8)

Written by the build lane. Not an independent code review: that is still to be done.

## Pictures (row 7)
`docs/qa/blk/blk-{en,ar}-{320,375}.png`: the two existing For You states beside the new ones. Looked at all four sizes on
the first pass. Found: on the Commons home the message sat about 6 px under the logo. Fixed (12 px more, `wait.css`),
pictures retaken, and the test now measures at least 12 px under the logo on every page.
- Same grey help line, same amber box and button. `.fyfail` moved from `home.css` to `wait.css`: one copy, unchanged.
- The longer sentences put Try Again on a second line, as "Couldn't load your updates." already does at 320 px.

## Help pages (row 8)
Searched `commons/help/content*.js`, EN and AR, for signing in or out, loading, connection, reload and try again.
| Line | About | Change |
|---|---|---|
| `content-start.js` "Signing in" (EN, AR) | The email and password; the Home Screen app has its own sign-in | None |
| `content-start.js` "If you forget your password" (EN, AR) | Reset links | None |
| `content-start.js` notifications, "Sign in again." (EN, AR) | The Home Screen app after installing | None |
| `content-organizers.js` admins | The email a new admin signs in with | None |

No line is about a page not opening or being signed out, so nothing disagrees with the new behaviour.
