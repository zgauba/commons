// Jubail Commons: the email with the 6-digit code (DIG-b3, docs/plans/DIG-b3-contract.md row 11). A code in, an email out: no web
// calls, no clock. The look is the digest's (digest.ts); the code is never in the subject. Plain erasable TypeScript only.
import { FROM, REPLY_TO, SITE, type Lang } from "./digest.ts";

export interface CodeEmail { from: string; to: string[]; reply_to: string; subject: string; html: string; text: string; tags: { name: string; value: string }[] }

const TEXT = {
  en: {
    dir: "ltr", start: "left", brand: "Commons", subject: "Your code for the Commons email",
    head: "Your code", what: "Use this code to turn on the email from Commons. Type it on the screen where you asked for it.",
    how: "It works for 24 hours, once.", ignore: "If you didn't ask for this, ignore this email.",
    reply: "Reply to this email to reach a person.", address: "Commons · Jubail Island, Abu Dhabi · hello@commons.ae",
  },
  ar: {
    dir: "rtl", start: "right", brand: "كومنز", subject: "رمزك لبريد كومنز",
    head: "رمزك", what: "استخدم هذا الرمز لتفعيل بريد كومنز. اكتبه في الشاشة التي طلبته منها.",
    how: "يعمل لمدة 24 ساعة، ولمرة واحدة.", ignore: "إن لم تطلب هذا الرمز، فتجاهل هذه الرسالة.",
    reply: "رُدّ على هذه الرسالة للتواصل مع شخص حقيقي.", address: "كومنز · جزيرة الجبيل، أبوظبي · hello@commons.ae",
  },
};

// images: where the pictures are; only the script that makes screenshots says something else
export function codeEmail(address: string, code: string, lang: Lang, images = SITE + "/assets/email/"): CodeEmail {
  if (!/^\d{6}$/.test(code) || !Object.hasOwn(TEXT, lang)) throw new Error("code email: not a code or a language");      // never says which value
  const t = TEXT[lang], word = lang === "ar" ? { file: "wordmark-ar", w: 71, h: 27 } : { file: "wordmark-en", w: 146, h: 22 };
  const font = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const html = `<!DOCTYPE html>
<html lang="${lang}" dir="${t.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>${t.brand}</title>
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme:dark){
.bg{background-color:#141210!important}
.card{background-color:#1F1C17!important;border-color:#3B352C!important}
.ink{color:#F6F2E9!important}
.muted{color:#A9A294!important}
}
</style></head>
<body class="bg" style="margin:0;padding:0;background-color:#FBF7EF;-webkit-text-size-adjust:100%">
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBF7EF" style="background-color:#FBF7EF"><tr><td align="center" style="padding:28px 20px 32px">
<!--[if mso]><table role="presentation" width="520" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td width="520"><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 10px"><img src="${images}ring.png" width="56" height="56" alt="" style="display:block;border:0"></td></tr>
<tr><td align="center" style="padding:0 0 28px;${font}"><img src="${images}${word.file}.png" width="${word.w}" height="${word.h}" alt="${t.brand}" style="display:block;border:0;color:#3E9B76;font-size:22px;line-height:${word.h}px;font-weight:800;text-align:center"></td></tr>
<tr><td class="ink" dir="${t.dir}" align="${t.start}" style="${font};color:#1B1A16;font-size:24px;line-height:32px;font-weight:800;text-align:${t.start};padding:0 0 8px">${t.head}</td></tr>
<tr><td class="ink" dir="${t.dir}" align="${t.start}" style="${font};color:#1B1A16;font-size:16px;line-height:24px;text-align:${t.start};padding:0 0 20px">${t.what}</td></tr>
<tr><td class="card ink" dir="ltr" align="center" bgcolor="#FFFFFF" style="background-color:#FFFFFF;border:1px solid #E2D8C6;border-radius:16px;padding:22px 12px;${font};color:#1B1A16;font-size:34px;line-height:40px;font-weight:700;letter-spacing:6px;text-align:center">${code}</td></tr>
<tr><td class="ink" dir="${t.dir}" align="${t.start}" style="${font};color:#1B1A16;font-size:16px;line-height:24px;text-align:${t.start};padding:20px 0 4px">${t.how}</td></tr>
<tr><td class="ink" dir="${t.dir}" align="${t.start}" style="${font};color:#1B1A16;font-size:16px;line-height:24px;text-align:${t.start};padding:0 0 28px">${t.ignore}</td></tr>
<tr><td class="muted" dir="${t.dir}" align="${t.start}" style="${font};color:#6A6456;font-size:14px;line-height:20px;text-align:${t.start}">${t.reply}<br>${t.address}</td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`;
  const text = `${t.brand}\n\n${t.what}\n\n${code}\n\n${t.how}\n${t.ignore}\n\n${t.reply}\n${t.address}\n`;
  // the tag is the mark: Resend sends it back when this email bounces, and jc-email-hook reads it. It says only "code"
  return { from: FROM, to: [address], reply_to: REPLY_TO, subject: t.subject, html, text, tags: [{ name: "kind", value: "code" }] };
}
