-- Paying whoever sends a new student (docs/decisions/0062-affiliates.md). Applied nowhere yet: it needs a founder's yes on the
-- live database. Until then the switch EXHBT_AFFILIATES stays off, and nothing that runs with it off names a column added here.
--
-- It is all or nothing. On a database without 20261123000000_referrals.sql, or one that has had this already, it stops and
-- changes nothing.
begin;

do $$ begin
  if to_regclass('public.referrals') is null then
    raise exception 'Run 20261123000000_referrals.sql first: there is no table called referrals. Nothing was changed.';
  end if;
end $$;

-- Somebody who joined: when, which terms they agreed to, and the name in their link. Closed is by themselves (they left) or
-- by a founder (paused). Which founder isn't kept: anybody can read all of their own row here.
alter table profiles
  add column affiliate_at timestamptz,
  add column affiliate_terms text,
  add column affiliate_name text unique check (affiliate_name ~ '^[a-z0-9-]{3,20}$'),
  add column affiliate_closed_at timestamptz,
  add column affiliate_paused boolean not null default false;

-- A sale: Stripe's customer (to ask about refunds), what the student paid and what the sender gets, both in pence, and the
-- plan. voided: refunded or disputed. paid_by: the founder who pressed Paid; credited_at is when and credit_ref the bank
-- reference. taken_off: the reference of the later payment that a sale voided after it was paid came out of.
alter table referrals
  add column customer_id text,
  add column pence integer check (pence > 0),
  add column reward integer check (reward > 0),
  add column plan text check (plan in ('premium', 'max')),
  add column voided_at timestamptz,
  add column void_why text check (void_why in ('refunded', 'disputed')),
  add column paid_by uuid references profiles(id) on delete set null,
  add column taken_off text;

-- What was paid stays on record when the person it was paid to closes their account.
alter table referrals alter column referrer_id drop not null;
alter table referrals drop constraint referrals_referrer_id_fkey;
alter table referrals add constraint referrals_referrer_id_fkey foreign key (referrer_id) references profiles(id) on delete set null;

-- It would have shown a sender the id of each student they sent. Only the server reads this table now.
drop policy "own referrals" on referrals;

-- One press of Paid: every sale on the list it was pressed under, or none of them, so of two founders at once the second changes
-- nothing. p_rows is [{"id", "ref", "off"}], off for a sale paid before and voided since.
create function public.pay_affiliates(p_by uuid, p_rows jsonb) returns void
language plpgsql set search_path = public as $$
declare paid int; taken int;
begin
  update referrals r set status = 'credited', credited_at = now(), credit_ref = t.ref, paid_by = p_by
    from jsonb_to_recordset(p_rows) as t(id uuid, ref text, off boolean)
    where r.id = t.id and not t.off and r.status = 'earned';
  get diagnostics paid = row_count;
  update referrals r set taken_off = t.ref
    from jsonb_to_recordset(p_rows) as t(id uuid, ref text, off boolean)
    where r.id = t.id and t.off and r.status = 'credited' and r.voided_at is not null and r.taken_off is null;
  get diagnostics taken = row_count;
  if paid = 0 or paid + taken <> jsonb_array_length(p_rows) then
    raise exception 'already paid';
  end if;
end $$;
revoke all on function public.pay_affiliates(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.pay_affiliates(uuid, jsonb) to service_role;

-- Undo: a payment marked by mistake, taken back by its reference. Not once a sale of it has come out of a later payment.
create function public.unpay_affiliate(p_ref text) returns void
language plpgsql set search_path = public as $$
begin
  if exists (select 1 from referrals where credit_ref = p_ref and taken_off is not null) then
    raise exception 'cannot undo';
  end if;
  update referrals set status = 'earned', credited_at = null, credit_ref = null, paid_by = null
    where credit_ref = p_ref and status = 'credited';
  if not found then
    raise exception 'cannot undo';
  end if;
  update referrals set taken_off = null where taken_off = p_ref;
end $$;
revoke all on function public.unpay_affiliate(text) from public, anon, authenticated;
grant execute on function public.unpay_affiliate(text) to service_role;

commit;
