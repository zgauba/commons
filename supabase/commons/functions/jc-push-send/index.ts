// Jubail Commons — web push sender (WP-c). Deploy to JubailCommons with verify_jwt=false: the caller is pg_cron (no
// user), so the gate is the x-jc-cron header, a single-use nonce minted by the jc-push-send cron command and spent here
// via jc_cron_nonce_use (unused, < 10 min old), exactly as jc-photo-purge. Malformed headers are refused before any
// database call. Logic in push.ts; contract docs/plans/WP-c-contract.md.
//
// Every run past the gate ends in jc_push_done, which writes jc_maintenance_log (push_send) with the first error.
// Runtime logs are not SQL-queryable, so a failure that only reached console.error would be invisible to App Health.
//
// Web Push library: @block65/webcrypto-web-push, pinned. Web Crypto only (RFC 8291 aes128gcm + RFC 8292 VAPID); it
// builds the request, push.ts sends it (manual redirects, timeout, body never read). tests/push/ pins the same version.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { encryptNotification, vapidHeaders } from "npm:@block65/webcrypto-web-push@2.0.0";
import { handle } from "./push.ts";

Deno.serve((req: Request) =>
  handle(req, {
    db: createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    }),
    lib: { encryptNotification, vapidHeaders },
    fetch,
  })
);
