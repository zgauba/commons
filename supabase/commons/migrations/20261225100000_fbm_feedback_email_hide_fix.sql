-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- FBM — the owner's feedback email in the Commons look, and three "is it theirs?" checks that a deleted account left
-- undecided (contract docs/plans/FBM-contract.md).
-- Four function BODIES only: same signatures, language, security definer, search_path, volatility; CREATE OR REPLACE
-- keeps their grants. No table, grant, policy or cron change. Bases = the live bodies read 2026-12-25; md5(prosrc):
--   jc_private.feedback_notify() 973c5be88c356beb2146472d186e5b4d · jc_cat_log_hide ddc0bb89cb8b4a0b153c7370ede4b303 ·
--   jc_cat_log_json ccfbba91c9b39013a9518e43d39fad9b · jc_market_get d6c963ec04f24745b038a3e13223523f. Re-read them just
--   before the apply: a different value means someone changed the function since, so rebase first.
--
-- ORDER: the three pictures go live first, with another PR (https://commons.ae/assets/email/{ring,wordmark-en,icon-tools}.png
-- must return 200, or the first email arrives with broken pictures); then this is applied; then its PR merges.
--
-- 1. jc_private.feedback_notify(): sender Commons <feedback@commons.ae> (commons.ae verified in Resend 2026-12-23; was
--    Resend's test sender), Reply-To hello@commons.ae, an HTML part beside the plain text, wording as the app says it now
--    (Organizer Tools → Community → Feedback Inbox, No home yet; "messages", as feedback includes requests and questions
--    since FBR). Home labels go through jc_clean_line, and a ";" inside one becomes ",".
--    Unchanged: who and how many, never the message text; one email an hour; a failed send found, logged once and sent
--    again; the batch; the Vault names; the 400-character cut of the home list (a cut list now ends in "…").
-- 2. jc_cat_log_hide / jc_cat_log_json: logged_by is null after the author deletes their account; an entry nobody owns is
--    now nobody's to hide but a coordinator's (can_hide reads false). And an author can no longer touch an entry a
--    coordinator hid, in either direction.
-- 3. jc_market_get: the same rule for an ad whose poster deleted their account: it is treated as any ad that isn't yours.
--
-- Rollback: re-run these CREATE OR REPLACE FUNCTION bodies from their last migrations and check md5(prosrc) against the
--   values above: feedback_notify 20261105090000, jc_cat_log_hide 20261208190000, jc_cat_log_json 20261217150000,
--   jc_market_get 20261215120000. The first one says `create function` there: change it to `create or replace function`,
--   or it stops with "already exists" and this version stays. The other three already say it. No data to undo.

-- ---------- 1. the owner's feedback email ----------
CREATE OR REPLACE FUNCTION jc_private.feedback_notify()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare v_key text; v_to text; v_new int; v_homes text; v_unread int;
        v_last_at timestamptz; v_last_ref bigint; v_status int; v_err text; v_found boolean; v_req bigint;
        v_what text; v_day text; v_html text;                                -- FBM
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'jc_resend_api_key';
  select decrypted_secret into v_to  from vault.decrypted_secrets where name = 'jc_feedback_to';
  if v_key is null or v_to is null then return 0; end if;               -- not set up: keep them for later

  -- did the last email go? pg_net only queues — a bad key / 4xx shows up in _http_response later
  select l.at, l.ref into v_last_at, v_last_ref from public.jc_maintenance_log l
   where l.job = 'feedback_notify' and l.ref is not null order by l.at desc limit 1;
  if v_last_ref is not null then
    select true, r.status_code, r.error_msg into v_found, v_status, v_err from net._http_response r where r.id = v_last_ref;
    if v_found and (v_status is null or v_status not between 200 and 299) then
      insert into public.jc_maintenance_log (job, affected, error)
      values ('feedback_notify', 0, left('email ' || v_last_ref || ' failed: ' || coalesce(v_status::text, '') || ' ' || coalesce(v_err, ''), 500));
      update public.jc_maintenance_log set ref = null where job = 'feedback_notify' and ref = v_last_ref;   -- checked once
      update public.jc_feedback set notified_at = null where notified_at = v_last_at;                  -- that batch again
      v_last_at := null;
    end if;
  end if;
  if v_last_at > now() - interval '1 hour' then return 0; end if;       -- one email an hour at most

  with n as (
    update public.jc_feedback set notified_at = now() where notified_at is null
    returning coalesce(replace(public.jc_clean_line(home_label), ';', ','), 'No home yet') as h)   -- FBM: '; ' separates homes
  select count(*), string_agg(distinct h, '; ') into v_new, v_homes from n;
  if v_new = 0 then return 0; end if;
  select count(*) into v_unread from public.jc_feedback where read_at is null;
  -- the message text stays in Commons: the email says who and how many, not what
  -- FBM: the brand's email look (docs/brand.md "Email"), HTML plus the same words as plain text. v_homes is the only
  -- value people can influence (they type the home number and the building name): cleaned above, cut here, then for the
  -- HTML escaped, given an invisible break after . / @ (and the wide dots) so mail apps don't make links of it, and one home per line.
  v_what := v_new || case when v_new = 1 then ' new message' else ' new messages' end;
  v_day  := to_char(now() at time zone 'Asia/Dubai', 'FMDay FMDD FMMonth');
  v_homes := left(v_homes, 400) || case when length(v_homes) > 400 then '…' else '' end;
  v_html := replace(v_homes, '; ', E'\n');
  v_html := replace(replace(replace(replace(replace(v_html, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;');
  v_html := regexp_replace(v_html, '([./@．。｡])', '\1&#8203;', 'g');
  v_html := replace(v_html, E'\n', '</div><div>');
  v_html := $mail$<!DOCTYPE html>
<html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>$mail$ || v_what || $mail$</title>
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme:dark){
.bg{background-color:#141210!important}
.card{background-color:#1F1C17!important;border-color:#3B352C!important}
.rule{border-color:#3B352C!important}
.ink{color:#F6F2E9!important}
.muted{color:#A9A294!important}
.kick{color:#6FCF8F!important}
.btn{background-color:#3E9B76!important}
.btn a{color:#06231B!important}
}
</style></head>
<body class="bg" style="margin:0;padding:0;background-color:#FBF7EF;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">$mail$ || v_unread || $mail$ unread in your Feedback Inbox</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBF7EF" style="background-color:#FBF7EF"><tr><td align="center" style="padding:28px 20px 32px">
<!--[if mso]><table role="presentation" width="520" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td width="520"><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 10px"><img src="https://commons.ae/assets/email/ring.png" width="56" height="56" alt="" style="display:block;border:0"></td></tr>
<tr><td align="center" style="padding:0 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><img src="https://commons.ae/assets/email/wordmark-en.png" width="146" height="22" alt="Commons" style="display:block;border:0;color:#3E9B76;font-size:22px;line-height:22px;font-weight:800;text-align:center"></td></tr>
<tr><td align="center" class="muted" style="padding:0 0 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:14px;line-height:20px">$mail$ || v_day || $mail$</td></tr>
<tr><td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><h1 class="ink" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1A16;font-size:24px;line-height:30px;font-weight:800;letter-spacing:-.4px">$mail$ || v_what || $mail$</h1></td></tr>
<tr><td class="muted" style="padding:2px 0 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:16px;line-height:24px">$mail$ || v_unread || $mail$ unread in total.</td></tr>
<tr><td class="card" bgcolor="#FFFFFF" style="padding:18px;background-color:#FFFFFF;border:1px solid #E2D8C6;border-radius:16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="18" style="padding:0 8px 0 0"><img src="https://commons.ae/assets/email/icon-tools.png" width="18" height="18" alt="" style="display:block;border:0"></td>
<td class="kick" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1C6B52;font-size:14px;line-height:20px;font-weight:700">Feedback Inbox</td></tr></table></td></tr>
<tr><td class="muted" style="padding:10px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:15px;line-height:22px">From</td></tr>
<tr><td class="ink" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1A16;font-size:17px;line-height:26px;font-weight:700;word-break:break-word"><div>$mail$ || v_html || $mail$</div></td></tr>
<tr><td class="muted" style="padding:4px 0 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:15px;line-height:22px">What they wrote stays in Commons. Read it in Organizer Tools → Community → Feedback Inbox.</td></tr>
<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td class="btn" align="center" bgcolor="#1C6B52" style="background-color:#1C6B52;border-radius:12px;mso-padding-alt:12px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><a href="https://commons.ae/admin/?tab=community" style="display:inline-block;padding:12px 20px;mso-padding-alt:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#FBF7EF;font-size:16px;line-height:22px;font-weight:700;text-decoration:none">Open Organizer Tools</a></td></tr></table></td></tr>
</table></td></tr>
<tr><td style="padding:26px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="rule ink" style="padding:20px 0 0;border-top:1px solid #E2D8C6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1A16;font-size:14px;line-height:22px;font-weight:700">Run by the people who live here.</td></tr>
<tr><td class="muted" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:14px;line-height:21px">You get this email because you run Commons. One an hour at most, and only when someone sends feedback.</td></tr>
</table></td></tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>$mail$;
  select net.http_post(
    url     := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
    body    := jsonb_build_object(
      'from', 'Commons <feedback@commons.ae>',
      'reply_to', 'hello@commons.ae',
      'to', jsonb_build_array(v_to),
      'subject', v_what || ' in your Feedback Inbox',
      'text', v_what || ' (' || v_unread || ' unread) from ' || v_homes || E'.\n\n'
              || 'What they wrote stays in Commons. Read it in Organizer Tools → Community → Feedback Inbox: https://commons.ae/admin/?tab=community'
              || E'\n\nYou get this email because you run Commons. One an hour at most, and only when someone sends feedback.',
      'html', v_html),
    timeout_milliseconds := 10000) into v_req;
  insert into public.jc_maintenance_log (job, affected, ref) values ('feedback_notify', v_new, v_req);
  return v_new;
end;
$function$;

-- ---------- 2. Cats: hide an entry (author within 24 h, or a coordinator) ----------
CREATE OR REPLACE FUNCTION public.jc_cat_log_hide(p_kind text, p_id uuid, p_hidden boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_comm text; v_coord boolean; v_by uuid; v_at timestamptz; v_hidden timestamptz; v_hid_by uuid;
begin
  v_comm := jc_cat_reader();
  v_coord := jc_admin_has('cats');
  if p_kind is null or p_kind not in ('visit', 'sighting', 'vet', 'incident') or p_hidden is null then raise exception 'BAD_FIELDS'; end if;  -- security L4; IM-3
  if p_kind = 'vet' and not v_coord then raise exception 'NOT_ADMIN'; end if;  -- CC-5: coordinators only (db L3: before the lock)
  if p_kind = 'visit' then
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_visits where id = p_id and community_id = v_comm for update;
  elsif p_kind = 'vet' then                                          -- CC-5
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_vet_visits where id = p_id and community_id = v_comm for update;
  elsif p_kind = 'incident' then                                     -- IM-3
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_incidents where id = p_id and community_id = v_comm for update;
  else
    select logged_by, logged_at, hidden_at, hidden_by into v_by, v_at, v_hidden, v_hid_by from jc_cat_sightings where id = p_id and community_id = v_comm for update;
  end if;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- FBM: logged_by is null once the author's account is deleted; null never means "yes, theirs"
  if not (v_coord or coalesce(v_by = auth.uid() and v_at > now() - interval '24 hours', false)) then raise exception 'NOT_ADMIN'; end if;
  -- security M1: an author never undoes a coordinator's hide; FBM: nor hides it again (that would put their own name on
  -- the hide once the coordinator's account is gone)
  if not v_coord and v_hidden is not null and v_hid_by is distinct from auth.uid() then raise exception 'NOT_ADMIN'; end if;
  if p_kind = 'visit' then
    update jc_cat_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                             hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  elsif p_kind = 'vet' then                                          -- CC-5
    update jc_cat_vet_visits set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                 hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  elsif p_kind = 'incident' then                                     -- IM-3
    update jc_cat_incidents set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  else
    update jc_cat_sightings set hidden_at = case when p_hidden then coalesce(hidden_at, now()) end,
                                hidden_by = case when p_hidden then coalesce(hidden_by, auth.uid()) end where id = p_id;
  end if;
  if (v_hidden is not null) <> p_hidden then
    perform jc_admin_log_add(v_comm, 'cat_log_hide', jsonb_build_object('kind', p_kind, 'id', p_id, 'hidden', p_hidden));
  end if;
  return jsonb_build_object(p_kind, jc_cat_log_json(p_kind, p_id, v_coord, auth.uid()));
end;
$function$;

CREATE OR REPLACE FUNCTION public.jc_cat_log_json(p_kind text, p_id uuid, p_coord boolean, p_me uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v public.jc_cat_visits%rowtype; s public.jc_cat_sightings%rowtype; w public.jc_cat_vet_visits%rowtype; v_tz text; r jsonb;
        i public.jc_cat_incidents%rowtype;                            -- IM-3
begin
  if p_kind = 'incident' then                                        -- IM-3: programme readers only (never residents)
    select * into i from jc_cat_incidents where id = p_id;
    return jsonb_build_object(
      'kind', 'incident', 'id', i.id, 'at', i.happened_at, 'happened_at', i.happened_at, 'logged_at', i.logged_at,
      'outcome', i.outcome, 'lat', i.lat, 'lng', i.lng,
      'cat', (select jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name,
                                        'status', k.status)
                from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) where k0.id = i.cat_id),
      'description', i.description, 'note', i.note,
      'by', (select left(a.display_name, 80) from jc_accounts a where a.user_id = i.logged_by),   -- joined, never stored
      'former', i.logged_by is null,                                                                     -- RET
      'edited', i.edited_at is not null,
      'mine', i.logged_by is not distinct from p_me and p_me is not null,
      'hidden', i.hidden_at is not null,
      'can_hide', p_coord or coalesce(i.logged_by = p_me and i.logged_at > now() - interval '24 hours'
                                      and (i.hidden_at is null or i.hidden_by = p_me), false),
      'can_edit', p_coord,
      'can_mark_deceased', p_coord and i.outcome = 'killed' and i.hidden_at is null and exists (   -- security L1
         select 1 from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id)
          where k0.id = i.cat_id and k.status <> 'deceased'));
  end if;
  if p_kind = 'vet' then                                             -- CC-5
    select * into w from jc_cat_vet_visits where id = p_id;
    select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = w.community_id;
    return jsonb_build_object(
      'kind', 'vet', 'id', w.id,
      'at', case when w.visited_on = (w.logged_at at time zone v_tz)::date then w.logged_at
                 else (w.visited_on + time '12:00') at time zone v_tz end,
      'visited_on', w.visited_on, 'logged_at', w.logged_at,
      'clinic', w.clinic, 'done', to_jsonb(w.done), 'vaccine', w.vaccine, 'vaccine_name', w.vaccine_name,
      'next_due', w.next_due, 'overdue', w.next_due is not null and w.next_due < (now() at time zone v_tz)::date,
      'shared', w.shared,
      -- invoice number + Drive link: coordinators, or everyone once shared
      'invoice_no', case when p_coord or w.shared then w.invoice_no end,
      'doc_url', case when p_coord or w.shared then w.doc_url end,
      'note', w.note, 'by', w.logged_name, 'former', w.logged_by is null and w.logged_name is null,   -- RET
      'mine', w.logged_by is not distinct from p_me and p_me is not null,
      'hidden', w.hidden_at is not null,
      'can_hide', p_coord,
      'cats', coalesce((
        select jsonb_agg(jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
                         order by k.num)
          from (select distinct coalesce(k0.merged_into, k0.id) as cid
                  from jc_cat_vet_cats vc join jc_cats k0 on k0.id = vc.cat_id
                 where vc.visit_id = w.id) x
          join jc_cats k on k.id = x.cid), '[]'::jsonb));
  end if;
  if p_kind = 'visit' then
    select * into v from jc_cat_visits where id = p_id;
    select coalesce(tz, 'Asia/Dubai') into v_tz from jc_communities where id = v.community_id;
    select jsonb_build_object(
      'kind', 'visit', 'id', v.id,
      'at', case when v.visited_on = (v.logged_at at time zone v_tz)::date then v.logged_at
                 else (v.visited_on + time '12:00') at time zone v_tz end,
      'visited_on', v.visited_on, 'logged_at', v.logged_at,
      'station', jsonb_build_object('id', st.id, 'code', 'S-' || lpad(st.num::text, 3, '0'), 'landmark', st.landmark,
                                    'area_id', st.area_id),
      'food', v.food, 'water', v.water, 'cleaned', v.cleaned,
      'headcount', v.headcount, 'unfamiliar', v.unfamiliar, 'kittens', v.kittens,
      'problem', v.problem, 'note', v.note, 'by', v.logged_name,
      'former', v.logged_by is null and v.logged_name is null,                                         -- RET
      'mine', v.logged_by is not distinct from p_me and p_me is not null,
      'hidden', v.hidden_at is not null,
      'can_hide', p_coord or coalesce(v.logged_by = p_me and v.logged_at > now() - interval '24 hours'
                                      and (v.hidden_at is null or v.hidden_by = p_me), false),
      'cats', coalesce((
        select jsonb_agg(jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
                         order by k.num)
          from (select distinct coalesce(k0.merged_into, k0.id) as cid
                  from jc_cat_visit_cats vc join jc_cats k0 on k0.id = vc.cat_id
                 where vc.visit_id = v.id) x
          join jc_cats k on k.id = x.cid), '[]'::jsonb))
      into r
      from jc_cat_stations st where st.id = v.station_id;
    return r;
  end if;
  select * into s from jc_cat_sightings where id = p_id;
  return jsonb_build_object(
    'kind', 'sighting', 'id', s.id, 'at', s.seen_at, 'seen_at', s.seen_at, 'logged_at', s.logged_at,
    'cat', (select jsonb_build_object('id', k.id, 'code', 'C-' || lpad(k.num::text, 3, '0'), 'name', k.name)
              from jc_cats k0 join jc_cats k on k.id = coalesce(k0.merged_into, k0.id) where k0.id = s.cat_id),
    'description', s.description,
    'station', (select jsonb_build_object('id', st.id, 'code', 'S-' || lpad(st.num::text, 3, '0'), 'landmark', st.landmark,
                                          'area_id', st.area_id)
                  from jc_cat_stations st where st.id = s.station_id),
    'area_id', s.area_id, 'lat', s.lat, 'lng', s.lng, 'note', s.note, 'by', s.logged_name,
    'former', s.logged_by is null and s.logged_name is null,                                           -- RET
    'headcount', s.headcount, 'new_colony', s.new_colony,                         -- IM-2
    'linked', s.linked_at is not null,
    'mine', s.logged_by is not distinct from p_me and p_me is not null,
    'hidden', s.hidden_at is not null,
    'can_hide', p_coord or coalesce(s.logged_by = p_me and s.logged_at > now() - interval '24 hours'
                                    and (s.hidden_at is null or s.hidden_by = p_me), false));
end;
$function$;

-- ---------- 3. Marketplace: one ad ----------
CREATE OR REPLACE FUNCTION public.jc_market_get(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_own boolean; v_vis boolean;
        v_lent boolean;
begin
  select o_user, o_community, o_home into v_user, v_comm, v_home from jc_me();
  select * into l from jc_market_listings where id = p_id and community_id = v_comm;
  if not found then                                                  -- MK-d: a missing id is NOT_FOUND while either
    if not coalesce((select (c.modules -> 'marketplace' ->> 'enabled')::boolean           -- switch is on, else MODULE_OFF
                            or (c.modules -> 'borrow' ->> 'enabled')::boolean
                       from jc_communities c where c.id = v_comm), false) then raise exception 'MODULE_OFF'; end if;
    raise exception 'NOT_FOUND';
  end if;
  perform jc_module_on(v_comm, jc_market_flag(l.kind));                                                -- MK-d
  v_own := coalesce(l.poster = v_user, false);                         -- FBM: true or false, never null
  v_vis := jc_market_visible(l);
  if not v_own and not v_vis then raise exception 'NOT_FOUND'; end if;
  if not v_own and v_home is null then raise exception 'NO_HOME'; end if;   -- review: a removed member reads nothing
  v_lent := l.kind = 'borrow' and jc_market_lent(l.id);                                                -- MK-d
  return jc_market_card(l, v_own) || jsonb_strip_nulls(jsonb_build_object(
    'description', l.description,
    'photos', jc_market_photos(l.id),
    'home', jc_market_home_label(l.home_id),
    'contact', case when v_vis and (v_own or not v_lent) then l.contact end,   -- MK-d: not while Lent (A5); off the
                                                                               -- board = no number, the poster's view too (MK-a row 2)
    'reported_by_me', case when not v_own then exists (select 1 from jc_market_reports r
                                                         where r.listing_id = l.id and r.reporter = v_user) end,
    'can_relist', case when v_own and l.kind <> 'borrow' then (l.state = 'expired' or (l.state = 'open' and l.expires_at <= now()))
                                       and l.hidden_at is null
                                       and coalesce(l.closed_at, l.expires_at) > now() - interval '30 days' end,
    -- MK-d: the lender's view — waiting requests (not yet lapsed) with the asker's home only
    'requests', case when v_own and l.kind = 'borrow' then coalesce((
        select jsonb_agg(jsonb_build_object('id', lo.id, 'home', jc_market_home_label(lo.borrower_home),
                                            'requested_at', lo.requested_at) order by lo.requested_at, lo.id)
          from jc_market_loans lo
         where lo.listing_id = l.id and lo.state = 'requested' and lo.borrower is not null
           and lo.requested_at > now() - interval '3 days'), '[]'::jsonb) end,
    -- MK-d: anyone else — their own request / loan on it (a Decline is shown for 7 days)
    'my_request', case when not v_own and l.kind = 'borrow' then (
        select jsonb_strip_nulls(jsonb_build_object('id', lo.id,
                 'state', case when lo.state = 'requested' and lo.requested_at <= now() - interval '3 days' then 'lapsed'
                               else lo.state end,
                 'requested_at', lo.requested_at, 'return_by', case when lo.state = 'active' then lo.return_by end))
          from jc_market_loans lo
         where lo.listing_id = l.id and lo.borrower = v_user
           and (lo.state in ('requested', 'active')
                or (lo.state in ('declined', 'lent_elsewhere', 'lapsed') and coalesce(lo.decided_at, lo.requested_at) > now() - interval '7 days'))
         order by lo.state in ('requested', 'active') desc, lo.requested_at desc, lo.id limit 1) end));   -- a live one first
end;
$function$;
