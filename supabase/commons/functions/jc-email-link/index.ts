// Jubail Commons: the buttons on commons.ae/email/ (DIG-b2). Deploy to JubailCommons with verify_jwt=false: the reader is
// signed out, and the code from their own email is the gate. Logic in link.ts; contract docs/plans/DIG-b2-contract.md.
import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { handle } from "./link.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
Deno.serve((req: Request) => handle(req, { db }));
