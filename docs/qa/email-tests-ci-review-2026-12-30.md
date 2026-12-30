# The email tests run on GitHub (DIG-b1 row 17). Review note, 2026-12-30

What changed: a new job, `email-tests`; one line in `.claude/auto-merge.json` so merge-check asks for it; the manifest, ROADMAP, lanes and RB3-f lines that were due. No app, database or function change.

| Check | Result |
|---|---|
| The tests pass locally | 30 of 30 |
| merge-check asks for the job on the digest's file, its tests, `push.ts`, a migration, an email picture and `home/home.js`; not on `commons/index.html` or a docs file | `conditionalRequired`, run on this branch's policy and workflow: as stated |
| The job runs on this PR | Run 52693912389: tests 30, pass 30 |
| One wrong sentence turns it red | Throwaway zgauba/commons#269 ("waiting" → "wating"), run 52693950974: tests 30, fail 1, "rows 1 and 2: the exact words of every kind, en". Closed, never merged |
| The policy file is valid | `validatePolicy`: no problems |
| Nothing is sent and no secret is used | No secrets in the workflow, `contents: read`; `node --test` doesn't start `send.mjs` (its own test says so) |

Wider than row 17 asks: the path covers every `jc-email-*` function, because b2 adds two with tests here. The tests also read the migrations, the pictures and `home/home.js`, so a new notification kind without its sentence, or a removed picture, is caught in the PR that causes it.
Not covered: removing a section's page that an email links to doesn't start the job by itself.
