-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- NAA — tell the operator when a community is left with no community admin (contract docs/plans/NAA-contract.md;
-- Zeeshan 2026-12-25: "Yes", to "Do you want Commons to tell you when a community is left with no admin?"; security
-- review L3 of LAD-b).
--
--   1. jc_no_admin_alerts: one row per community: when it was last seen with an admin, when the operator was last
--      told, and the queued email's id. No person in it.
--   2. jc_private.no_admin_alert_send(community, test): queues the email (Resend through pg_net, the feedback email's
--      key, address, sender and look). Names the community, never a person.
--   3. jc_private.no_admin_scan(): hourly. Remembers communities that have an admin; checks whether the last emails
--      went; emails about each community with no admin now that has a member or once had an admin, once, then weekly.
--   4. jc_maintenance_log takes the job 'no_admin_alert'; cron job jc-no-admin-alert.
-- Rollback: select cron.unschedule('jc-no-admin-alert'); drop function jc_private.no_admin_scan(),
--   jc_private.no_admin_alert_send(text, boolean); drop table public.jc_no_admin_alerts; delete from
--   jc_maintenance_log where job = 'no_admin_alert'; then put the job check back without 'no_admin_alert' (the list
--   as it was: 20261217150000_ret_retention.sql, section 1); delete from supabase_migrations.schema_migrations where
--   version = '20261226120000'. In the repo: remove tests/sql/s79_naa_no_admin_alert.test.sql and the Help line.

set local lock_timeout = '3s';            -- one tiny table gets a constraint swap: never queue behind traffic

-- ---------- 1. what was seen and told ----------
create table public.jc_no_admin_alerts (
  community_id  text primary key references public.jc_communities(id) on delete cascade,
  had_admin_at  timestamptz,              -- last run that saw a community admin here
  told_at       timestamptz,              -- last email about it; null = not told (or the admin came back)
  ref           bigint                    -- that email's pg_net request, until its answer has been read
);
alter table public.jc_no_admin_alerts enable row level security;
revoke all on table public.jc_no_admin_alerts from public, anon, authenticated;

alter table public.jc_maintenance_log drop constraint jc_maintenance_log_job_check;
alter table public.jc_maintenance_log add constraint jc_maintenance_log_job_check
  check (job in ('orphan_users', 'photo_purge', 'feedback_notify', 'feedback_purge', 'courts_purge', 'pets_purge',
                 'market_purge', 'push_send', 'push_purge', 'metrics', 'records_purge', 'no_admin_alert'));

-- ---------- 2. the email ----------
-- Returns the queued request's id, or null when the key or the address is not set up.
create function jc_private.no_admin_alert_send(p_comm text, p_test boolean default false) returns bigint
language plpgsql security definer set search_path = ''
as $$
declare v_key text; v_to text; v_name text; v_members int; v_req bigint;
        v_id text; v_head text; v_sub text; v_day text; v_html text; v_subject text;
begin
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'jc_resend_api_key';
  select decrypted_secret into v_to  from vault.decrypted_secrets where name = 'jc_feedback_to';
  if v_key is null or v_to is null then return null; end if;
  select c.name_en, (select count(*) from public.jc_accounts a where a.community_id = c.id)
    into v_name, v_members from public.jc_communities c where c.id = p_comm;
  if not found then return null; end if;
  -- the name is typed by whoever set the community up: one clean line, cut, escaped for the HTML
  v_name := left(coalesce(public.jc_clean_line(v_name), p_comm), 80);
  v_subject := case when p_test then '[Test] ' else '' end || v_name || ' has no community admin';
  v_head := replace(replace(replace(replace(replace(v_name, '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;'), '''', '&#39;')
            || ' has no community admin';
  v_id   := replace(replace(replace(p_comm, '&', '&amp;'), '<', '&lt;'), '>', '&gt;');
  v_sub  := case when p_test then 'This is a test. ' else '' end
            || v_members || case when v_members = 1 then ' member' else ' members' end || ', and nobody who can run it.';
  v_day  := to_char(now() at time zone 'Asia/Dubai', 'FMDay FMDD FMMonth');
  v_html := $mail$<!DOCTYPE html>
<html lang="en" dir="ltr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no,url=no">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">
<title>$mail$ || v_head || $mail$</title>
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
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">$mail$ || v_sub || $mail$</div>
<table role="presentation" class="bg" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FBF7EF" style="background-color:#FBF7EF"><tr><td align="center" style="padding:28px 20px 32px">
<!--[if mso]><table role="presentation" width="520" align="center" cellpadding="0" cellspacing="0" border="0"><tr><td width="520"><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px">
<tr><td align="center" style="padding:0 0 10px"><img src="https://commons.ae/assets/email/ring.png" width="56" height="56" alt="" style="display:block;border:0"></td></tr>
<tr><td align="center" style="padding:0 0 10px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><img src="https://commons.ae/assets/email/wordmark-en.png" width="146" height="22" alt="Commons" style="display:block;border:0;color:#3E9B76;font-size:22px;line-height:22px;font-weight:800;text-align:center"></td></tr>
<tr><td align="center" class="muted" style="padding:0 0 28px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:14px;line-height:20px">$mail$ || v_day || $mail$</td></tr>
<tr><td style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"><h1 class="ink" style="margin:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1A16;font-size:24px;line-height:30px;font-weight:800;letter-spacing:-.4px">$mail$ || v_head || $mail$</h1></td></tr>
<tr><td class="muted" style="padding:2px 0 14px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:16px;line-height:24px">$mail$ || v_sub || $mail$</td></tr>
<tr><td class="card" bgcolor="#FFFFFF" style="padding:18px;background-color:#FFFFFF;border:1px solid #E2D8C6;border-radius:16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td width="18" style="padding:0 8px 0 0"><img src="https://commons.ae/assets/email/icon-tools.png" width="18" height="18" alt="" style="display:block;border:0"></td>
<td class="kick" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1C6B52;font-size:14px;line-height:20px;font-weight:700">Admins</td></tr></table></td></tr>
<tr><td class="muted" style="padding:10px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:15px;line-height:22px">What to do</td></tr>
<tr><td class="ink" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1A16;font-size:17px;line-height:26px;font-weight:700;word-break:break-word"><div>Change the community code.</div><div>Give the new code to the person who should run it.</div></td></tr>
<tr><td class="muted" style="padding:4px 0 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:15px;line-height:22px">Until then, anyone in this community who has the current code can take the admin role, in Organizer Tools. Community id: $mail$ || v_id || $mail$.</td></tr>
</table></td></tr>
<tr><td style="padding:26px 0 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
<tr><td class="rule ink" style="padding:20px 0 0;border-top:1px solid #E2D8C6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1B1A16;font-size:14px;line-height:22px;font-weight:700">Run by the people who live here.</td></tr>
<tr><td class="muted" style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#6A6456;font-size:14px;line-height:21px">You get this email because you run Commons. Once when it happens, then weekly while it lasts.</td></tr>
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
      'subject', v_subject,
      'text', v_subject || E'.\n' || v_sub || E'\n\n'
              || E'What to do:\n- Change the community code.\n- Give the new code to the person who should run it.\n\n'
              || 'Until then, anyone in this community who has the current code can take the admin role, in Organizer '
              || 'Tools. Community id: ' || p_comm || E'.\n\n'
              || 'You get this email because you run Commons. Once when it happens, then weekly while it lasts.',
      'html', v_html),
    timeout_milliseconds := 10000) into v_req;
  return v_req;
end;
$$;
revoke execute on function jc_private.no_admin_alert_send(text, boolean) from public, anon, authenticated;

-- ---------- 3. the hourly scan ----------
create function jc_private.no_admin_scan() returns int
language plpgsql security definer set search_path = ''
as $$
declare r record; v_found boolean; v_status int; v_err text; v_req bigint; v_sent int := 0; v_fail text;
begin
  -- communities that have an admin now: remembered, and no longer "told" (a later loss is reported at once)
  insert into public.jc_no_admin_alerts (community_id, had_admin_at)
  select c.id, now() from public.jc_communities c where public.jc_community_admin_count(c.id) > 0
  on conflict (community_id) do update set had_admin_at = excluded.had_admin_at, told_at = null, ref = null;

  -- did the last emails go? pg_net only queues: a bad key or a refusal shows up in _http_response later
  for r in select a.community_id, a.ref, a.told_at from public.jc_no_admin_alerts a where a.ref is not null loop
    v_found := false;
    select true, x.status_code, x.error_msg into v_found, v_status, v_err from net._http_response x where x.id = r.ref;
    if v_found and (v_status is null or v_status not between 200 and 299) then
      insert into public.jc_maintenance_log (job, affected, error)
      values ('no_admin_alert', 0, left('email ' || r.ref || ' failed: ' || coalesce(v_status::text, '') || ' ' || coalesce(v_err, ''), 500));
      update public.jc_no_admin_alerts set told_at = null, ref = null where community_id = r.community_id;   -- due again
    elsif v_found then
      update public.jc_no_admin_alerts set ref = null where community_id = r.community_id;                   -- checked once
    elsif r.told_at < now() - interval '2 hours' then
      -- no answer at all (pg_net's tables do not survive a restart, and answers are kept 6 hours): send it again
      insert into public.jc_maintenance_log (job, affected, error)
      values ('no_admin_alert', 0, 'email ' || r.ref || ' got no answer');
      update public.jc_no_admin_alerts set told_at = null, ref = null where community_id = r.community_id;
    end if;
  end loop;

  -- no admin now, and either someone is there or it once had an admin; told never, or more than a week ago
  for r in
    select c.id from public.jc_communities c
      left join public.jc_no_admin_alerts a on a.community_id = c.id
     where public.jc_community_admin_count(c.id) = 0
       and (a.had_admin_at is not null
            or exists (select 1 from public.jc_accounts m where m.community_id = c.id)
            or exists (select 1 from public.jc_admin_log l where l.community_id = c.id))
       and (a.told_at is null or a.told_at < now() - interval '7 days')
     order by c.id
  loop
    -- one community's email failing must not stop the others, or go unrecorded
    v_fail := null;
    begin
      v_req := jc_private.no_admin_alert_send(r.id, false);
    exception when others then
      v_req := null; v_fail := left(sqlerrm, 500);
    end;
    if v_fail is not null then
      insert into public.jc_maintenance_log (job, affected, error) values ('no_admin_alert', 0, v_fail);
    end if;
    if v_req is null then continue; end if;                     -- not sent: nothing marked as told, due again next run
    insert into public.jc_no_admin_alerts (community_id, told_at, ref) values (r.id, now(), v_req)
    on conflict (community_id) do update set told_at = excluded.told_at, ref = excluded.ref;
    insert into public.jc_maintenance_log (job, affected, ref) values ('no_admin_alert', 1, v_req);
    v_sent := v_sent + 1;
  end loop;
  return v_sent;
end;
$$;
revoke execute on function jc_private.no_admin_scan() from public, anon, authenticated;

select cron.schedule('jc-no-admin-alert', '10 * * * *', 'select jc_private.no_admin_scan()');
