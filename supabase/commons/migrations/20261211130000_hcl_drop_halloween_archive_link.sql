-- TARGET PROJECT: JubailCommons (qrpxfssdeeuzmsmlbtbu) — NEVER SignalPost.
-- HCL — drop the unused `halloween_archive` link (contract docs/plans/HCL-contract.md).
-- The old Halloween site went private with zgauba.github.io (2026-12-11); no page has read this key since #111.
-- Data only: removes one key from jc_communities.links where present; every other link and setting is untouched.
update jc_communities set links = links - 'halloween_archive' where links ? 'halloween_archive';
