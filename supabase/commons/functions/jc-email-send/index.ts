// Jubail Commons: the program that sends the digest's emails. DIG-b3: the 6-digit codes only; DIG-b4 adds the morning's run. Deploy to
// JubailCommons with verify_jwt=false: the caller is the database (jc_private.digest_wake), so the gate is the x-jc-cron header, a
// single-use number spent through jc_cron_nonce_use, as in jc-push-send. The key (jc_resend_digest_key in Vault) is read by this function only.
// Logic in codes.ts and code-email.ts; contract docs/plans/DIG-b3-contract.md.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { handle } from "./codes.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve((req: Request) => handle(req, { db, fetch }));
