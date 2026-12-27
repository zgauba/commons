-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- NTF-b2: every Borrow notification opens its item (docs/plans/NTF-b-contract.md row 6). jc_market_get refused the person
-- holding an item when the lender hadn't answered "Still lending this?" for 14 days, had paused it or left, or when the
-- borrower had left their home, though "Return it tomorrow" and "It's overdue" are sent then. One new body, same signature and
-- grants, one new key (`off_board`, for a reader who gets in this way); no number is shown off the board (contact still needs jc_market_visible). Nothing in a table changes.
-- Rollback: tests/sql/rollback/20261227150000_ntfb2_borrower_opens_item.down.sql

CREATE OR REPLACE FUNCTION public.jc_market_get(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_user uuid; v_comm text; v_home uuid; l public.jc_market_listings%rowtype; v_own boolean; v_vis boolean;
        v_lent boolean; v_holds boolean; v_told boolean; v_off boolean;                              -- NTF-b2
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
  -- NTF-b2: a notification opens its item. Whoever has it now can always open it (paused, "Still lending this?" not
  -- answered, their home or the lender's gone); whoever got an answer in the last 7 days can, while they have a home
  v_holds := l.kind = 'borrow' and l.state = 'open' and l.hidden_at is null
             and exists (select 1 from jc_market_loans lo where lo.listing_id = l.id and lo.borrower = v_user and lo.state = 'active');
  v_told := l.kind = 'borrow' and l.state = 'open' and l.hidden_at is null
            and exists (select 1 from jc_market_loans lo where lo.listing_id = l.id and lo.borrower = v_user
                          and lo.state in ('declined', 'lent_elsewhere') and lo.decided_at > now() - interval '7 days');
  if not v_own and not v_vis and not v_holds and not v_told then raise exception 'NOT_FOUND'; end if;
  if not v_own and not v_holds and v_home is null then raise exception 'NO_HOME'; end if;   -- review: a removed member reads nothing
  -- off the board for this reader: the app offers no request and no report, both of which are refused; and no photo
  -- paths, as storage doesn't serve them to this reader either
  v_off := not v_own and (not v_vis or v_home is null);
  v_lent := l.kind = 'borrow' and jc_market_lent(l.id);                                                -- MK-d
  return (jc_market_card(l, v_own) - case when v_off then 'photo' else '' end) || jsonb_strip_nulls(jsonb_build_object(
    'off_board', case when v_off then true end,                                                              -- NTF-b2
    'description', l.description,
    'photos', case when v_off then '[]'::jsonb else jc_market_photos(l.id) end,                              -- NTF-b2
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
