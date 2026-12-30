// Jubail Commons: messages from Resend about the digest (DIG-b2). Deploy to JubailCommons with verify_jwt=false: Resend has
// no user, so the gate is its signature, checked over the untouched body with the secret in Vault (jc_resend_hook_secret).
// Logic in hook.ts; contract docs/plans/DIG-b2-contract.md.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { handle } from "./hook.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve((req: Request) => handle(req, { db }));
