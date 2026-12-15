# MK-WA — share a listing to the community's WhatsApp classifieds group — plan

Asked by Zeeshan, 2026-12-15 (session): "For every listing for sale that goes on, we should allow the user to post it on
the classifieds sub-group of the comunnity... so in admin, we should have an area for the admin to add that whatsapp
group... similar to how we have for pets... I want to make it easy for people to share things on our whatsapp group so
it looks like it works hand in hand..."
Decisions (Zeeshan, same session, question tool): **build it next** (before web push); **For Sale + Free** listings
(not Borrow).

Scope tier: cross-layer (live DB + two screens). Split (Step 4 rule: a migration + > 2 layers):
**MK-WA-a** (DB, this contract) → **MK-WA-b** (app, its own contract once MK-WA-a is live).

## Prior art

| Building block | Existing version | Decision |
|---|---|---|
| Group link storage, members-only read, admin set, log fingerprint | `jc_communities.pets_group_link`, `jc_pets_group_get`, `jc_admin_pets_group_set` (`20261110090000_r5a_pets.sql`) | REUSE the pattern: own column `market_group_link`, same check and log rule |
| Link check in the app | `jcWaGroupOk` (`commons/assets/api.js:175`) | REUSE |
| Share block (copy, then open the group; "Send to Someone Else") | `jcWaShareHtml` / `jcWaShareWire` (`commons/assets/blocks.js:73`) | REUSE |
| Admin screen: what / how / who, link field, Save / Remove / Test | Organizer Tools → Pets → group (`commons/admin/admin.js:620-640`, `petsLinkSave` ~2075) | DEPART on place (Marketplace page, Reports tab), MATCH on look and copy pattern |
| SQL tests | `tests/sql/s21_pets_r5.test.sql` R08a–R08m; `tests/sql/00_grants.test.sql` callable list | REUSE (new slice, same cases) |

## Screens to match (MK-WA-b)

| New / changed screen | Must look like | MATCH / DEPART |
|---|---|---|
| Marketplace → Reports → Classifieds Group | Organizer Tools → Pets → group | MATCH |
| My own open For Sale / Free listing: share block | Pets → a missing pet's Sightings share block | MATCH |

## MK-WA-a (DB)

- `jc_communities.market_group_link text`, check: null or `^https://chat\.whatsapp\.com/[A-Za-z0-9]{16,40}$`.
- `jc_market_group_get()`: signed-in member of the community, Marketplace switched on (`jc_module_on(.., 'marketplace')`), returns `{ link }`.
- `jc_admin_market_group_set(p_link text)`: `jc_assert_admin('marketplace')` (Marketplace or community admins), trims, blank = clear,
  > 200 characters or not an invite link → `BAD_LINK`; admin log `market_group_set` with `set` and an 8-character md5 fingerprint, never the link.
- Grants: both revoked from public / anon, granted to authenticated. Callable `SECURITY DEFINER` count 168 → 170; anon stays 3.
- Rollback: drop both functions, drop the column, delete the `market_group_set` log rows.

## MK-WA-b (app, outline; contract written after MK-WA-a is live)

- Marketplace → Reports tab (Marketplace and community admins): a "Classifieds Group" sub-view matching the Pets group
  screen (what it does / how to get the link / who sees it / field / Save / Remove / Test Link).
- The poster's own **open For Sale or Free** listing page (where posting already lands) shows the shared share block:
  "Tell the Classifieds Group" (only when a link is set) and "Send to Someone Else". Message: "For sale: {title}, AED {price}.
  See it on Commons: {url}" / "Free: {title}. See it on Commons: {url}" (EN + AR). Never the phone number.
- Not on Borrow listings, other people's listings, or sold / closed / expired ones.

## Decided (Claude)

- Admin field on the Marketplace page (Reports tab), not Organizer Tools: Marketplace admins have no Organizer Tools
  door (`marketplace-moderation.spec` "a Marketplace admin gets no Organizer Tools button"), and MK kept moderation on
  the Marketplace page (A6 not applied). Same look as Pets so it reads as the same feature.
- The share goes to the poster's own listing page only ("allow the user to post it"); other residents don't get a share
  button on someone else's listing (it would spread a neighbour's item without them choosing to).
- Own column, not a key in `jc_communities.links`: a database check on the format and its own admin log action, like Pets.
- The group message carries the title, price and a Commons link only; never the poster's WhatsApp number.

## Premortem (main risks)

| Mode | Risk | Mitigation |
|---|---|---|
| #6 security / privacy | The invite link leaks to non-members, or a poster's number lands in a group | Read is members-only with Marketplace on; anon can't call either function (00_grants); log stores a fingerprint only; message never includes the number |
| #1 silent failure | Copy to clipboard fails (iOS) and the group opens empty | Reused `jcWaShareWire` fallback: "Couldn't copy… copy it from the box above" (MK-WA-b) |
| #2 contract drift | New functions change the callable count and break `00_grants` | `00_grants` updated in the same PR (168 → 170) |
| #2b config drift | Link set only in e2e; Jubail none | Jubail's Marketplace is off at launch; the admin sets it when switching Marketplace on (help copy says how) |
| #8 visual drift | The admin screen looks unlike Pets' | Screens-to-match row + side-by-side screenshot in MK-WA-b |
