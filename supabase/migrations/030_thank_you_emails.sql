-- Thank-you email to confirmed guests after the wedding.
-- Run in the Supabase SQL editor. Safe to re-run.

-- Off until the couple switches it on
alter table weddings add column if not exists thank_you_emails boolean not null default false;

-- One row per email sent, so nobody gets it twice
create table if not exists thank_you_sends (
  guest_id uuid primary key references guests(id) on delete cascade,
  sent_at  timestamptz not null default now()
);

-- No policies: only the server (service role) reads or writes this
alter table thank_you_sends enable row level security;
