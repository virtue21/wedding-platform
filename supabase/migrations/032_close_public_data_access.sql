-- Security, part 1 of 2. SAFE TO RUN BEFORE the matching code is deployed.
--
-- 1. Couples could write their own wedding_subscriptions row, so anyone signed
--    in could mark themselves as paid without going through Paystack.
-- 2. cash_gift_receipts and gift_claims were readable by anyone holding the
--    public anon key: guests' names, phone numbers, amounts and notes.
-- 3. Any signed-in user could delete or overwrite other couples' photos.
--
-- Policies are dropped by table and command, not by name, because names differ
-- between production and UAT. Safe to re-run.

do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and (
      (tablename = 'wedding_subscriptions' and cmd <> 'SELECT') or
      (tablename in ('cash_gift_receipts', 'gift_claims') and cmd in ('SELECT', 'INSERT', 'ALL')) or
      (tablename = 'guests' and cmd = 'INSERT')
    )
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

-- Couples read only what was sent to their own wedding. All guest writes go
-- through the server (service role), which does its own checks.
create policy "Couples can view own receipts" on public.cash_gift_receipts for select to authenticated
  using (exists (select 1 from public.weddings w where w.id = cash_gift_receipts.wedding_id and w.user_id = auth.uid()));

create policy "Couples can view own gift claims" on public.gift_claims for select to authenticated
  using (exists (
    select 1 from public.registry_items ri join public.weddings w on w.id = ri.wedding_id
    where ri.id = gift_claims.registry_item_id and w.user_id = auth.uid()));

-- Storage: writes are limited to the owner's own folder.
do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects' and cmd <> 'SELECT'
      and (coalesce(qual, '') || coalesce(with_check, ''))
          ~ '(''gallery''|''registry-images''|''cover-images''|''story-images''|''cash-receipts'')'
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- cover-images/<user id>/… and registry-images/<user id>/…
create policy "own folder insert" on storage.objects for insert to authenticated
  with check (bucket_id in ('cover-images', 'registry-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own folder update" on storage.objects for update to authenticated
  using (bucket_id in ('cover-images', 'registry-images') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own folder delete" on storage.objects for delete to authenticated
  using (bucket_id in ('cover-images', 'registry-images') and (storage.foldername(name))[1] = auth.uid()::text);

-- gallery/<wedding id>/…
create policy "own wedding gallery insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'gallery' and (storage.foldername(name))[1] in (select w.id::text from public.weddings w where w.user_id = auth.uid()));
create policy "own wedding gallery delete" on storage.objects for delete to authenticated
  using (bucket_id = 'gallery' and (storage.foldername(name))[1] in (select w.id::text from public.weddings w where w.user_id = auth.uid()));

-- Guests upload Moments without signing in, so limit what can be put there.
-- 5 MB matches the check already in the upload form.
update storage.buckets
set file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','image/avif']
where id = 'wedding-moments';

-- Internal functions are not an API. Triggers keep working without this grant.
do $$
begin
  if to_regprocedure('public.handle_new_user()') is not null then
    revoke execute on function public.handle_new_user() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
  if to_regprocedure('public.touch_updated_at()') is not null then
    alter function public.touch_updated_at() set search_path = public;
  end if;
end $$;
alter function public.claim_gift(uuid, text, text, uuid) set search_path = public;
