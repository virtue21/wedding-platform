-- Couple's photo gallery, shown under the love story on the guest page.
-- Full-size originals are kept for download/share; a small copy feeds the grid.
-- Run in the Supabase SQL editor. Safe to re-run.

create table if not exists wedding_gallery (
  id uuid primary key default gen_random_uuid(),
  wedding_id uuid references weddings(id) on delete cascade not null,
  image_url text not null,
  thumb_url text,
  caption text,
  sort_order int not null default 0,
  created_at timestamptz default now()
);
create index if not exists wedding_gallery_wedding_idx on wedding_gallery (wedding_id, sort_order);

alter table wedding_gallery enable row level security;
drop policy if exists "Public read gallery" on wedding_gallery;
drop policy if exists "Owner manage gallery" on wedding_gallery;
create policy "Public read gallery" on wedding_gallery for select using (true);
create policy "Owner manage gallery" on wedding_gallery for all
  using (wedding_id in (select id from weddings where user_id = auth.uid()))
  with check (wedding_id in (select id from weddings where user_id = auth.uid()));

insert into storage.buckets (id, name, public) values ('gallery', 'gallery', true)
on conflict (id) do nothing;

drop policy if exists "gallery public read" on storage.objects;
drop policy if exists "gallery auth upload" on storage.objects;
drop policy if exists "gallery auth delete" on storage.objects;
create policy "gallery public read" on storage.objects for select using (bucket_id = 'gallery');
create policy "gallery auth upload" on storage.objects for insert
  with check (bucket_id = 'gallery' and auth.uid() is not null);
create policy "gallery auth delete" on storage.objects for delete
  using (bucket_id = 'gallery' and auth.uid() is not null);
