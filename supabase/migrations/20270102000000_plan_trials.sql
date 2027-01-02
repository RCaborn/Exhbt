-- Free trials (docs/decisions/0069-free-trial.md). Applied nowhere yet: it goes on the live database before the code that
-- reads it is merged (LAUNCH.md). Until then a site with the switch EXHBT_TRIAL on offers nobody a trial and says so in its log.
--
-- One row for each person, ever: the primary key is what makes a second trial, or a second press of the button, impossible. They are
-- kept out of `subscriptions` because every live row there is read as somebody who pays. Nothing ends a trial: it stops counting
-- at ends_at. The plan and the end are written down, so a change to the offer leaves the ones already started as they were.
--
-- Like subscriptions, it is readable only by its owner, and has no policy to write with: the app writes through the service role.
create table plan_trials (
  user_id uuid primary key references profiles(id) on delete cascade,
  plan text not null check (plan in ('premium', 'max')),
  started_at timestamptz not null default now(),
  ends_at timestamptz not null check (ends_at > started_at)
);
alter table plan_trials enable row level security;
create policy "own plan trial" on plan_trials for select using (user_id = auth.uid());
