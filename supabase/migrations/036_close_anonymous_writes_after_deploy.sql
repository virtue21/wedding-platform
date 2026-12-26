-- Visitors could write rows and files directly with the public key.
-- RUN ONLY AFTER the matching code is live on this environment: older guest
-- pages post wishes and photos that way. Safe to re-run.

do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and cmd = 'INSERT'
      and tablename in ('wedding_notes','guest_notes','wedding_photos')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;

  -- Anonymous uploads, and rules that let anyone list bucket contents.
  -- Files in public buckets stay reachable by their URL.
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and ((cmd = 'INSERT' and with_check like '%wedding-moments%')
        or (cmd = 'SELECT' and qual ~ '(cover-images|registry-images|gallery|story-images|wedding-moments|wedding-music)'))
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- Couples still need to see their own files to replace or delete them
drop policy if exists "own folder read" on storage.objects;
create policy "own folder read" on storage.objects for select to authenticated
  using (bucket_id in ('cover-images','registry-images','wedding-music')
    and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "own wedding gallery read" on storage.objects;
create policy "own wedding gallery read" on storage.objects for select to authenticated
  using (bucket_id = 'gallery' and exists (
    select 1 from public.weddings w
    where w.id::text = (storage.foldername(name))[1] and w.user_id = auth.uid()));
