# DIG-b5: the day of the key (2027-01-01)
The steps are in `docs/plans/DIG-b4-contract.md` (K0 to K6) and `docs/plans/DIG-b5-gaps-go-live.md`. The digest is off everywhere and on hold throughout. No addresses, ids or codes here.

| Step | Result |
|---|---|
| Key in Vault | `jc_resend_digest_key`, 07:32 UTC; looks like a Resend key, not the same as the feedback key |
| Ten quiet minutes | 10 runs, 0 failed, no call to Resend, 0 alarms |
| K0 | `news.commons.ae` verified, open and click tracking off. Zeeshan saw the same on Resend's page |
| Date of a list | 1 segment, 1 with a date the program reads: pass |
| K1, with Zeeshan's yes | Sent through the live program's own `sendCode`. An address that isn't blocked: 404 as expected. Sent: 200. It arrived. The answer carries the daily count, but it said 0 right after this email: one behind, or slow. Harmless for the limit: the program stops at 70 of 100 |
| K2, with Zeeshan's yes | One code email to Resend's returned-mail address. The message came back within seconds and was stored as a returned **code** (`what = code`), to be kept 32 days; nobody held, no alarm. The daily count said 1, so it holds the emails before this one |
| K3 | Resend doesn't block its own test address after a bounce, so it was blocked by hand, looked up, and unblocked: 200 while blocked, 404 after. The program's own `sendCode` answered "blocked" and sent nothing |
| K4 | An address that has a contact: 201, the same contact, and the new mark shows in the look-up and in the full list. Deleted and made again: the old id comes back, as seen in b1; the program expects that (`run.ts`, `morning.test.mjs`) |
| K5 | 31 of 31 values written, 31 of 31 cleared. The 31 value names now exist at Resend, as the program needs |
| Afterwards | 0 contacts at Resend; on our side 0 contacts, 0 runs, no new alarm |
| Taken off a list, still gets it? With Zeeshan's yes, two addresses of their own | **Pass.** A list of two, a draft, one taken off, then sent (07:55 UTC). Resend's own list shows one email, to the address that stayed. Zeeshan: "i got the test commons email in" the one that stayed, "but nothing in" the one that left. No "Test 2" needed. A list can be deleted while a draft uses it (200). Cleared up: 0 contacts, only Resend's own list, no unsent draft |
| K6 | **Open**, on the day of the first real digest |
