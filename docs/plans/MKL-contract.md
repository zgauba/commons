# MKL — Marketplace "My Listings", labelled filters, Bottom Bar anchor — contract

Asked by Zeeshan, 2026-12-15 (session, verbatim):
> Within Marketplace, instead of "Mine" shouldnt it be My Listings? Within the Buy & Sell Page, there are two sets of
> filters, one is for type and hte other for category, but they are not visually grouped so it looks like a mistake
> when someone sees two "All" filters checked... please fix.
>
> When someone clicks "My Home -> Account" at the bottom of homepage to edit the bottom bar, when we land on that page,
> we should anchor it to the Bottom Bar section. Right now it loads to the top of the page and the user has to scroll down...

Tier 2 (screen logic): no schema, RPC, auth or PII change. No plan doc: three small fixes.

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Marketplace's own-listings tab reads **My Listings** in English (Arabic stays إعلاناتي), and the Commons home lines that send people there name it the same way in both languages | `marketplace.spec`, `marketplace-borrow.spec`, `marketplace-moderation.spec` tab-text assertions pass; `/shot` sweep picture of Buy & Sell (EN) and the Arabic Marketplace test | PASS: specs green (136/136 affected, mobile; full suite below); pictures show "My Listings" (EN) / إعلاناتي (AR); `home-v2.spec` asserts the Commons home lines in EN ("Marketplace → My Listings") and AR ("السوق ← إعلاناتي") |
| 2 | On Buy & Sell the two filter rows each carry their own visible label, **Type** and **Category** (Arabic النوع / الفئة), so two pressed "All" pills read as two separate filters; Borrow's single category row is labelled the same way | `marketplace.spec` "browsing" test asserts both visible legends and a "Category" group; sweep pictures EN, AR and Borrow | PASS: browsing test green; pictures show Type / Category (EN), النوع / الفئة (AR), Category on Borrow |
| 3 | The Commons home's "My Home → Account" link opens the Account tab with the **Bottom bar and start page** section at the top of the screen (not the page top), and the `#bar` is dropped from the address once | `home.spec` "#bar" test (fails without the fix: section starts 557px down; passes with it) + `home-v2.spec` link href `home/?tab=account#bar`; `/shot` of `home/?tab=account#bar` | PASS: fails without the fix (557px), passes with it on mobile + webkit; picture shows the section at the top |
| 4 | Nothing else broke | Full local suite once (all browser projects) + CI green | Local PASS: 2212 passed, 5 skipped (strings-parity, Chromium-only by design), 0 failed (9.8m). CI: pending |
| 5 | The Commons home's "What You Can Do Here" line for The Community reads **Find a neighbour's home and get directions, helpful contacts, and other community info.** (Arabic: …والأرقام المفيدة ومعلومات أخرى عن المجتمع.) | `home-v2.spec` explainer assertions in EN and AR | PASS (local: home-v2.spec 64/64, mobile + webkit) |

Re-agreed 2026-12-15 (self): #1: the Proof adds `home-v2.spec` assertions of the Commons home For You lines in EN and AR ("Marketplace → My Listings", "السوق ← إعلاناتي"), which the first Proof did not name (evaluator round 1).
Re-agreed 2026-12-15 (self): #5 added: Zeeshan, same session: "The What You Cna Do Here copy for the community should have \"get directions, helpful contacts, and other community info\"" (replaces "plus buses and helpful contacts").
