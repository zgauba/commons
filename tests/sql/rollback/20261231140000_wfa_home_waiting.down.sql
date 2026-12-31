-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- Undo of 20261231140000_wfa_home_waiting.sql: the function goes, nothing else changed. My Home then shows the empty form, as before (row 9).
set local lock_timeout = '5s';

drop function public.jc_home_waiting();
