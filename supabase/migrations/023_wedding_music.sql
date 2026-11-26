-- Optional background song that plays on the guest page.

alter table public.weddings
  add column if not exists music_url text;

-- Each couple uploads into a folder named after their own user id, and can
-- only write inside that folder.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wedding-music', 'wedding-music', true, 20971520,
        array['audio/mpeg','audio/mp3','audio/mp4','audio/x-m4a','audio/aac','audio/wav','audio/ogg'])
on conflict (id) do nothing;

drop policy if exists "wedding music public read"  on storage.objects;
drop policy if exists "wedding music owner upload" on storage.objects;
drop policy if exists "wedding music owner update" on storage.objects;
drop policy if exists "wedding music owner delete" on storage.objects;

create policy "wedding music public read"
  on storage.objects for select using (bucket_id = 'wedding-music');

create policy "wedding music owner upload"
  on storage.objects for insert
  with check (bucket_id = 'wedding-music' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "wedding music owner update"
  on storage.objects for update
  using (bucket_id = 'wedding-music' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "wedding music owner delete"
  on storage.objects for delete
  using (bucket_id = 'wedding-music' and (storage.foldername(name))[1] = auth.uid()::text);
