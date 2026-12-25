# PRE — the password reset email gets the Commons look — contract

Status: live, 2026-12-25. Zeeshan approved the pictures; the subject and template were saved live and read back; he ran a reset from his phone and it works. Row 7 (the copied text link) is still open.
Plan: ROADMAP R8, "Password reset email gets the new email design: after the feedback email is approved, before residents join"

The reset email is sent by Supabase Auth (project JubailCommons) through the custom SMTP sender `Commons <account@commons.ae>`.
Today it is Supabase's default: black text on white, no logo. This change replaces the subject and the template with the look
of the feedback email (FBM). No code, no migration, no screen: one subject line and one HTML template in Supabase's Auth settings.

Zeeshan's words:
- 2026-12-25 (ROADMAP): "Agree" (the reset email gets the new email design, after the feedback email is approved)
- 2026-12-25: "Feedback email is great"
- 2026-12-25: he wants to see pictures before anything live changes

## What changes

| | Today | Proposed |
|---|---|---|
| Subject | Reset your password | Reset your Commons password |
| Look | Supabase's default: a heading, two sentences, a blue text link | Ring over wordmark, heading, white card on sand, one green button, footer; a dark version |
| Template | Appendix A below | `docs/plans/PRE-password-reset-email.html` |

The words, in full:

- Hidden preview line: Use the button inside to choose a new password.
- Heading: Reset Your Password
- Under it: We got a request to reset the password for your Commons account.
- In the card: Tap the button to choose a new one. Open it in the same browser you asked from.
- Button: Choose a New Password
- Under the button: The link works once. If it has stopped working, ask for a new one.
- Then: Button not working? Copy this link into that browser: (the link, as text)
- Under the card: Didn't ask for this? Ignore this email. Your password stays the same.
- Footer: **Run by the people who live here.** You get this email only when someone asks to reset the password for this address.

## What does not change

- The sender, `Commons <account@commons.ae>`, and the SMTP setup.
- The link. The template uses `{{ .ConfirmationURL }}`, the same variable as today's default, so the link is built by Supabase
  exactly as before and lands on the same page. The button and the text link are the same address.
- The Site URL and the redirect allowlist.
- How long the link lasts and how often one can be asked for.
- The app: `commons/account/account.js` and its strings are untouched.
- Every other Auth email (invite, email change and the rest) keeps its template.

## Done when

| # | Check | Proof | Pass/Fail |
|---|---|---|---|
| 1 | Zeeshan has seen the before and after pictures and said yes | His words, with the date, recorded here. Pictures: `docs/qa/pre-password-reset-email/` | **Pass**: Zeeshan, 2026-12-25, after seeing before-390, after-390 and after-390-dark: "Yes approve of the design for password reset" |
| 2 | The new email has the feedback email's look: ring over drawn wordmark in `#3E9B76`, heading, white card on sand, one green button, footer under a thin rule; a dark version; no tagline, no web font, no inline SVG | `after-390.png`, `after-390-dark.png`, `after-desktop.png`, `after-desktop-dark.png` beside `docs/qa/fbm/email-phone-light.png` | Pass (draft): looked at side by side 2026-12-25 |
| 3 | It reads at 320, 390 and 700 px with nothing cut or scrolling sideways, a long link wraps inside the card, and it still reads with pictures blocked | `after-320.png`, `after-images-blocked.png`, `after-images-blocked-dark.png`; page width = window width in every picture (table below) | Pass |
| 4 | The only template variable is `{{ .ConfirmationURL }}`, spelled as Supabase's docs spell it, in the button, the text link and the link's text | `grep -o "{{[^}]*}}" docs/plans/PRE-password-reset-email.html \| sort \| uniq -c` gives that one variable, three times | Pass |
| 5 | The subject and template are saved live, and reading them back gives this file's text | The read-back after the save (dashboard, or the `GET` in "Apply") | **Pass**: 2026-12-25, saved through the Management API on Zeeshan's yes ("Yes", to "use the Mac's saved Supabase sign-in to save the new password reset subject and template"). Read back: subject `Reset your Commons password`; template equals this file, 5,446 characters, `{{ .ConfirmationURL }}` 3 times |
| 6 | A real reset email arrives from `Commons <account@commons.ae>` with the new look and its pictures, and the link works end to end: ask on the sign-in screen, open the link in the same browser, choose a new password, sign in with it | Zeeshan's inbox and his word, in Gmail and Apple Mail, light and dark where the app shows it | **Pass** on his word, 2026-12-25, after running the reset from his phone: "password reset email works!". He did not say which mail apps or light and dark he looked at |
| 7 | The text link works too when copied into the same browser | Same test, second reset, link copied instead of tapped | Not tested as far as recorded: his message covered the reset working, not a second reset with the copied link. Open |
| 8 | Help pages: Getting Started → "If you forget your password" still matches | Read on 2026-12-25: it says "Open the reset link we send you, in the same browser" and "Links expire after a while", and names no button in the email. Nothing to change | Pass |

Page width against window width, Chromium, 2026-12-25:

| Picture | Window | Page |
|---|---|---|
| `before-390.png`, `before-390-dark.png` | 390 | 390 |
| `before-desktop.png` | 700 | 700 |
| `after-390.png`, `after-390-dark.png` | 390 | 390 |
| `after-desktop.png`, `after-desktop-dark.png` | 700 | 700 |
| `after-320.png` | 320 | 320 |
| `after-images-blocked.png`, `after-images-blocked-dark.png` | 390 | 390 |

The pictures use a made-up link of a real link's length. The "before" pictures are Supabase's default template drawn in a
browser. A mail app adds its own margins and font, so the real email looks a little different.

## Apply (later, only after row 1)

Two ways. Both are in Supabase's docs ("Email templates"). The dashboard way is recommended: one screen, no access token.

**A. Dashboard**

1. Open `https://supabase.com/dashboard/project/qrpxfssdeeuzmsmlbtbu/auth/templates`.
   - By hand: project JubailCommons → Authentication → Emails → Templates. (Address and menu names are not confirmed
     against today's dashboard and may have moved; Supabase's docs only say "Email Templates" under Authentication.)
2. Pick **Reset Password**.
3. Before changing anything, copy the subject and the whole template text that is there now. Compare with appendix A.
   If they differ, stop and save what is there into appendix A first.
4. Subject: `Reset your Commons password`
5. Body: switch to the source view, select all, paste the whole of `docs/plans/PRE-password-reset-email.html`.
6. Look at the preview, then **Save**.
7. Open the template again and check the body still holds `{{ .ConfirmationURL }}` three times.
8. Send yourself a reset from `https://commons.ae/account/` (rows 6 and 7).

**B. Management API** (needs a personal access token from `https://supabase.com/dashboard/account/tokens`; keep it out of the repo)

```bash
export SUPABASE_ACCESS_TOKEN="…"        # never commit, never paste into a file
export PROJECT_REF="qrpxfssdeeuzmsmlbtbu"

# 1. read what is there now: these two fields only (the full answer holds other settings)
curl -s "https://api.supabase.com/v1/projects/$PROJECT_REF/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  | jq '{mailer_subjects_recovery, mailer_templates_recovery_content}'

# 2. save the new subject and template: these two fields only
jq -n --rawfile html docs/plans/PRE-password-reset-email.html \
  '{mailer_subjects_recovery: "Reset your Commons password", mailer_templates_recovery_content: $html}' \
| curl -s -X PATCH "https://api.supabase.com/v1/projects/$PROJECT_REF/config/auth" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" -H "Content-Type: application/json" -d @- \
  | jq '{mailer_subjects_recovery, mailer_templates_recovery_content}'

# 3. read back as in step 1 and compare with the file
```

## Put the old one back

Dashboard: the same screen, subject `Reset your password`, body = appendix A, Save. (The screen may also offer a reset to
default; not checked.) API: the same `PATCH` with the two old values. Nothing else to undo: no data, no code.

## Decided (Claude), for Zeeshan to overrule

- **English only**, as the feedback email is. Supabase holds one reset template for everyone, and Commons keeps no language on
  the account (ROADMAP "Email language": "No account-wide language"), so the template cannot know the reader's language.
  This email goes to residents, which the feedback email does not. The other choice is one email with the English block
  and an Arabic block under it; it needs an Arabic wordmark picture and Arabic copy. Recommended: ship English now, since
  today's email is English too, and decide the two-language version with the digest's Arabic work.
- **No "expires in 1 hour" line.** Supabase's docs give 1 hour as the default for email links, but the project's own setting
  could not be read. The email says "The link works once. If it has stopped working, ask for a new one", which is true at
  any setting and matches Help ("Links expire after a while"). To add the hour: read Authentication → Sign In / Providers →
  Email → "Email OTP expiration" (3600 seconds = 1 hour) and tell Claude.
- **No date line** under the wordmark (the feedback email has one): a Supabase template has no date variable.
- **No small icon row** at the top of the card: the only email icon is the Organizer Tools one, which is wrong here.
- **"Open it in the same browser you asked from"** is in the email because the link only works there (the app's reset uses
  PKCE; the app and Help say the same).
- **Button "Choose a New Password"**: Title Case like the app's buttons, and the title of the screen the link opens
  (`recover_title`). Heading "Reset Your Password" is the app's own title (`forgot_title`).
- **Subject "Reset your Commons password"**: the sender name already says Commons, but the subject is what shows in a
  notification, and "Reset your password" alone could be any service.
- **No Outlook-only wrapper.** The feedback email wraps its 520 px column in Outlook conditional comments. Supabase runs
  templates through Go's HTML templating, which is understood to drop HTML comments (not confirmed in Supabase's docs), so
  this template gives the column `width="520"` with `max-width` instead. Outlook for Windows was not opened.

## Known limits and not verified

- **The live template was not read from Supabase.** The Supabase CLI has no command that reads Auth settings, and no access
  token was at hand. Instead: two real reset emails from `account@commons.ae` (2026-12-23 and 2026-12-25) show the subject
  "Reset your password" and the exact words of Supabase's current default template. Appendix A is that default from the
  docs. Step 3 of "Apply" closes this.
- **The link variable is inferred**, not read: the default uses `{{ .ConfirmationURL }}`, and the app has no code for the
  other kind of link (a token hash), so today's working reset can only be using it.
- **No plain-text part.** `docs/brand.md` asks for one in every email. Supabase's template is HTML only as far as its docs
  show, so the plain link in the card is the fallback.
- Dark mode shows only in mail apps that honour it; Gmail often does not (same as the feedback email).
- The pictures at `https://commons.ae/assets/email/` are already live (OGP) and shared with the feedback email. Never rename them.

## Appendix A: the template to go back to (Supabase's default, no secret in it)

Subject: `Reset your password`

```html
<h2>Reset your password</h2>

<p>We received a request to reset your password. Follow the link below to choose a new one.</p>
<p><a href="{{ .ConfirmationURL }}">Reset password</a></p>
<p>If you didn't request this, you can safely ignore this email.</p>
```

## Appendix B: what was actually saved before (read 2026-12-25, just before the change; no secret in it)

Not Supabase's default: a short custom template was already there. To go back, save this subject and body.

- Subject: `Reset your password`

```html
<h2>Reset your password</h2>

<p>We received a request to reset your password. Follow the link below to choose a new one.</p>
<p><a href="{{ .ConfirmationURL }}">Reset password</a></p>

<p>If you didn't request this, you can safely ignore this email.</p>
```
