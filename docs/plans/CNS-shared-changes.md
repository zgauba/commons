# CNS — shared changes (protected files and other lanes' files), for Zeeshan's review
Lane CNS (`feat/cns-consent`). Everything else this lane adds to a protected file sits inside its own `/* === CNS … === */`
block (`api.js`, `stub.js`). None of the rows below is applied on the branch.

**Approved by Zeeshan 2026-12-19** ("agree with CNS shared changes"): C1–C4, applied at integration. The optional follow-ups C3 adds to the ROADMAP (server-side gate, catch-up screen) are recorded, not approved for building.

| # | File | Location | Before → after | Why | Proving test |
|---|---|---|---|---|---|
| C1 | `tests/e2e/specs/stub.js` | `stubBackend`'s default handlers (`rpcHandlers = Object.assign({ … }`), after `jc_join_source_note` | add `jc_consent_record: () => ({ status: 204, body: null }),`; then delete the CNS block's wrapper (`const cnsStubBackend = stubBackend; stubBackend = function …`) | The wrapper exists only because a lane may not touch the defaults; the default belongs with the others | full e2e suite (every join / claim / invite spec calls `jc_consent_record`) |
| C2 | `commons/assets/strings/leg.js` (LEG's pack) | EN and AR objects | delete `leg_join_before`, `leg_join_and`, `leg_join_after` (EN + AR) | Unused since the tick box replaced the "By joining, you agree" line; another lane's pack, so not removed here | `strings-parity.spec.js` (also checks every key the app asks for exists) |
| C3 | `docs/plans/ROADMAP.md` | R8 "Legal pack" → "Join screen" and "Home pin stays required" bullets; "Privacy Policy page" entry ("The required tick box + its log stay open …") | mark both built: "**Built in #<PR> (2026-12-18):** required tick box on the create-account and signed-in join-code steps; required acknowledgement on the claim and invite-accept steps; each logged in `jc_consents` (account, kind, version `2026-12-18`, time) via `jc_consent_record`; Terms intro + Privacy §7 back to tick-box wording; the Privacy Policy names the record." Replace "The required tick box + its log stay open (legal-pack DB lane); the Terms intro and Privacy section 7 go back to the tick-box wording when it ships." with "The required tick box + its log: built in #<PR>." Add under Legal pack: "Follow-ups (CNS, optional): a server-side gate (follow-up join / claim RPCs that check `jc_consents`); a one-time catch-up screen for members with no record." | Keep the plan of record in step | none (docs) |
| C4 | `docs/architecture.md` | Supabase layer (tables / RPCs) + applied-migrations list + LAST VERIFIED | add `jc_legal_versions` (kind, version, published; RLS on, no grants), `jc_consents` (user_id → auth.users cascade, kind, version FK, agreed_at; RLS on, no grants), RPC `jc_consent_record(text, text)` (authenticated), migration `20261219100000 cns_consent` with the live check counts once applied | Stack Manifest lists every table and RPC | none (docs); written at the live apply |

## Integration notes (order matters)
1. **Apply the migration before the page deploys.** `JC_CNS_VERSION = "2026-12-18"` must have its `jc_legal_versions` row
   live; a page without it fails every join and claim with `BAD_VERSION` ("This page is out of date").
2. Rehearsal here ran against live with INB-a already applied, using INB's test files from `origin/feat/inb-inbox`
   (`00_grants`, `s55`, `s60`, `s65`). After INB-b / #117 merge, rebase and re-run the dry run on `main`'s files; the
   `00_grants` CNS lane block is a plain addition after the MET block and may need a trivial merge next to INB's lines.
3. **Versions:** the first live apply should carry the final launch wording. Any later change to the Privacy Policy or
   Terms text (or the box / acknowledgement wording) = a new `jc_legal_versions` row (migration) + a new `JC_CNS_VERSION`
   + the pages' "Last updated" date.
