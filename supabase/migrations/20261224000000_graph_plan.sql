-- A graph from the student's own data (docs/decisions/0046). Not applied anywhere yet: it needs Rory's yes on the live database.
--
-- The four small AI calls behind a graph log their cost apart from the draft's, under three names: 'graph_plan' (which
-- graph), 'graph_again' (its one second try) and 'graph_eye' (both looks at the finished pictures). The check is replaced with the
-- full list from 20261124000000_figure_pick.sql plus the three; every existing value stays. Until it is applied the
-- calls still work and their cost goes to the server's log only (logGraphCall, lib/graph-planning.ts).
alter table ai_call_logs drop constraint if exists ai_call_logs_step_check;
alter table ai_call_logs add constraint ai_call_logs_step_check
  check (step in ('roadmap', 'exhbt_draft', 'exhbt_rewrite', 'originality', 'link_ranking', 'project_ideas', 'cv_read', 'file_transcribe', 'portfolio_intro', 'figure_pick', 'graph_plan', 'graph_again', 'graph_eye'));
