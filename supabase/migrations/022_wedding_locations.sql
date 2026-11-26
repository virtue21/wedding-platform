-- Multiple named locations per wedding (e.g. "Church", "Reception"), each
-- with its own venue, address and time. The first location is mirrored
-- back onto weddings.venue_* / ceremony_time by the app, so the RSVP email
-- and calendar invite keep working unchanged.

create table if not exists public.wedding_locations (
  id            uuid primary key default gen_random_uuid(),
  wedding_id    uuid not null references public.weddings(id) on delete cascade,
  label         text not null,
  venue_name    text,
  venue_address text,
  venue_state   text,
  venue_lat     double precision,
  venue_lng     double precision,
  time_label    text,
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now()
);

create index if not exists wedding_locations_wedding_idx
  on public.wedding_locations (wedding_id, sort_order);

alter table public.wedding_locations enable row level security;

-- Shown on the public guest page, so anyone can read.
drop policy if exists "locations public read" on public.wedding_locations;
create policy "locations public read" on public.wedding_locations
  for select using (true);

drop policy if exists "locations owner write" on public.wedding_locations;
create policy "locations owner write" on public.wedding_locations
  for all
  using (wedding_id in (select id from public.weddings where user_id = auth.uid()))
  with check (wedding_id in (select id from public.weddings where user_id = auth.uid()));

-- Backfill: every wedding that already has a venue gets it as its first
-- location, so nothing disappears from existing guest pages.
insert into public.wedding_locations
  (wedding_id, label, venue_name, venue_address, venue_state, venue_lat, venue_lng, time_label, sort_order)
select w.id, 'Ceremony', w.venue_name, w.venue_address, w.venue_state, w.venue_lat, w.venue_lng,
       case when w.ceremony_time is not null and w.doors_time is not null
            then w.ceremony_time || ' (doors ' || w.doors_time || ')'
            else w.ceremony_time end,
       0
from public.weddings w
where (w.venue_name is not null or w.venue_address is not null)
  and not exists (select 1 from public.wedding_locations l where l.wedding_id = w.id);
