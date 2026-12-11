-- Probe (AAC contract row 4), runs right after s11_feedback: the other community's feedback from
-- foreign_feedback.sql is still there. The 3 unread rows keep their text (the global email job may mark them sent);
-- the row read 400 days ago may go (the global purge is due to remove it). Today's s11 before AAC deleted them all.
do $p$
begin
  if (select count(*) from jc_feedback where community_id = 'probefb'
       and body in ('probe one', 'probe two', 'probe three') and read_at is null) <> 3 then
    raise exception 'PROBE FAIL: s11 removed or changed another community''s feedback (% left)',
      (select count(*) from jc_feedback where community_id = 'probefb');
  end if;
end
$p$;
