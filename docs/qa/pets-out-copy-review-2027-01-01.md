# Pets "out on their own" line: review note (2027-01-01)

Tier 1, copy only. No reviewer agent.

| Where | Was | Now | Why |
|---|---|---|---|
| A pet's page, `pt_out_none` (EN, AR) | Only the household sees these reports | The household and the community's pet admins see them | `jc_pet_sight_from` also returns them to anyone with `jc_admin_has('pets')` |
| Help, Organizers: Community, Requests (AR) | "all of the above", with one more line below it | "all the other requests" | Matches the English |

Tests: `pets.spec` and `hlp-help`, Chromium, 204 passed. `pets.spec` holds the new English line.

## LGH row 11 (post-merge), zgauba/commons#311

Merge `0f32c834`: the 12 changed files on commons.ae are identical to `main`; `compare_live.sh` PASS, 2578 the same, 0 unexplained.

## Safari on the Mac mini, full run on `0f32c834`

26.7 min, 3,056 passed, 1 failed: `pin-row` row 4, Community Cats, Arabic. Cause: the test widens the tabs, then measured the bar
once, before the app's ResizeObserver redrew it. The failure's 0.4477 is exactly the old width's share minus the new one's.
The app redraws correctly; the test now waits for it. Row 4's four bar tests, 25 times each on the mini: 100 passed.

## Manifest (2027-01-02)

`docs/architecture.md`: #311's migration added. Live re-read: 121 migrations, newest `20270109100000`; 121 files in the repo.

## Help and "?" texts checked against the app (2027-01-02)

Zeeshan asked for the "?" help of every section, Events included. There are no help pop-ups: each "?" opens the Help site, so the
check covered where each "?" lands and the help lines on the screens. Three read-only reviewers, one per group of sections; the main claims
were then checked against the code and the live functions before any edit.

- About 55 texts corrected, EN and AR (the diff of `commons/assets/strings/` lists them).
- Organizer Tools: each screen's "?" opens its own Help section. Bookings and Pets screens have none, so they open the Organizers page.
- New texts: the note on a one-place event (neighbours never get it), the residents' cat search (no old IDs), a free listing's contact
  line (no price), and a message of its own for changing the join code (it takes nobody's access away).
- Dropped: "the Privacy and Terms step has no Help link". It has one (`api.js`, `JC_HELP_PAGE.terms`).

Code review (`code-reviewer`, working tree on `a39fa4f3`): 0 critical, 1 high, 2 medium. All fixed.

| Severity | Finding | Done |
|---|---|---|
| High | 13 places in the tests still held the old wording | Updated |
| Medium | An admin without the Events tab got the Events "?" until they tapped a tab | The "?" is set after the screen is drawn; test added in `hlf-help.spec.js` |
| Medium | The photo confirmation left out community admins | Fixed, EN and AR |

Admin Log: 19 actions showed their code name (`admin_unlock`, `entry_withdraw` and others). All named, EN and AR; a test reads the actions from the migrations.

Tests: the affected specs (digest settings, cats, marketplace, admin, community, metrics, help, events, photo rule), Chromium: 1,058 passed.

## Digest trial finished (2027-01-02)

The morning run sent 1 email by itself (09:01 to 09:02, 0 failed). The mail app's own Unsubscribe removed the reader in Commons, and the
contact at the sending service went minutes later. Then: switched off in `e2e`, sending hold back on, 0 readers, 0 contacts, no alarms.
Help now names the mail app's Unsubscribe, EN and AR.

## 18 or over on the join tick box (2027-01-02, Zeeshan)

The required box now starts "I am 18 or over." (EN, AR; also where members agree again). The Terms already said it, so their version is unchanged.
Held by `cns-consent`, `rcn` and `sgn-signup`. Help › Getting started says the same.
