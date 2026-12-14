-- Gift reminder emails to confirmed guests, 5 and 3 days before the wedding.
-- Run in the Supabase SQL editor. Safe to re-run.

-- Off until the couple switches it on (the email carries their account details)
alter table weddings add column if not exists gift_reminders boolean not null default false;

-- One row per reminder sent, so nobody gets the same one twice
create table if not exists gift_reminder_sends (
  guest_id    uuid not null references guests(id) on delete cascade,
  days_before int  not null,
  sent_at     timestamptz not null default now(),
  primary key (guest_id, days_before)
);

-- No policies: only the server (service role) reads or writes this
alter table gift_reminder_sends enable row level security;
