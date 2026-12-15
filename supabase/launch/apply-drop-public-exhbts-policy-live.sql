-- LIVE PROJECT ONLY (ref jbrcseklzigdcrgqbclx). Safe to run at any time, before or after the merge.
-- Adds 20261215000000 (drop_public_exhbts_policy), all or nothing, recorded in history.
-- How: Supabase dashboard > this project > SQL Editor > New query > paste this whole file > Run.
begin;

-- ===== 20261215000000_drop_public_exhbts_policy =====
-- An old rule let anyone holding the public key read a published exhbt's whole row, the private
-- working copy included. The app never reads through it: every table read uses the service role.
drop policy if exists "published exhbts are public" on exhbts;
insert into supabase_migrations.schema_migrations (version, name) values ('20261215000000', '20261215000000_drop_public_exhbts_policy') on conflict do nothing;

commit;
