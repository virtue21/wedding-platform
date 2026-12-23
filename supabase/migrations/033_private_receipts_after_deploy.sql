-- Security, part 2 of 2. RUN ONLY AFTER the matching code is live on this
-- environment. Older code shows receipts by public URL and claims gifts with
-- the anon key; both stop working once this runs. Safe to re-run.

-- Receipt screenshots show bank details. The registry page now opens them
-- through short-lived signed links instead of permanent public URLs.
update storage.buckets
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/heic','image/heif','application/pdf']
where id = 'cash-receipts';

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and cmd = 'SELECT'
      and coalesce(qual, '') ~ '''cash-receipts'''
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- claim_gift looks up a guest by phone and returns their id, so calling it
-- directly told anyone whether a phone number was on a guest list. Only the
-- server may call it now.
revoke execute on function public.claim_gift(uuid, text, text, uuid) from public, anon, authenticated;
grant execute on function public.claim_gift(uuid, text, text, uuid) to service_role;
