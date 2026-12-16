// WP-c contract row 10: CPU for one full batch (100 people × 2 devices: payload, encryption, VAPID signing) against the
// Edge Functions limit of 2 s CPU per request. Network sends are async I/O (not CPU) and are not run here.
// Run: (cd tests/push && node bench.mjs). Node's Web Crypto is OpenSSL-backed, like Deno's: an estimate, not the live figure.
import { webcrypto } from "node:crypto";
import * as lib from "@block65/webcrypto-web-push";
import * as push from "../../supabase/commons/functions/jc-push-send/push.ts";

const subtle = webcrypto.subtle;
const b64u = (b) => Buffer.from(b).toString("base64url");
const kp = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
const vapid = { subject: push.SUBJECT, publicKey: b64u(await subtle.exportKey("raw", kp.publicKey)),
                privateKey: (await subtle.exportKey("jwk", kp.privateKey)).d };
const origins = ["https://fcm.googleapis.com/fcm/send/", "https://web.push.apple.com/", "https://updates.push.services.mozilla.com/wpush/v2/"];
const devices = [];
for (let i = 0; i < 200; i++) {
  const d = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  devices.push({ id: String(i), endpoint: origins[i % 3] + i, lang: i % 2 ? "ar" : "en",
                 p256dh: b64u(await subtle.exportKey("raw", d.publicKey)), auth: b64u(webcrypto.getRandomValues(new Uint8Array(16))) });
}
const item = [{ id: 1, kind: "event_open", ref: "6f1c2a3b-4d5e-4f60-8a7b-9c0d1e2f3a4b", n: 1, title_en: "Haq al Laila", title_ar: "حق الليلة" }];
for (let run = 0; run < 3; run++) {
  const before = process.cpuUsage(); const t0 = performance.now();
  const auth = new Map();
  for (const d of devices) await push.buildRequest(lib, d, push.buildPayload(item, d.lang), vapid, auth);
  const cpu = process.cpuUsage(before);
  console.log(`run ${run + 1}: 100 people × 2 devices — CPU ${((cpu.user + cpu.system) / 1000).toFixed(1)} ms, wall ${(performance.now() - t0).toFixed(1)} ms`);
}
