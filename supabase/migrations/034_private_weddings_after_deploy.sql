-- Wedding rows (including bank details) were readable by anyone.
-- RUN ONLY AFTER the matching code is live on this environment: older guest
-- pages read weddings with the public key and would show "not found".
-- Safe to re-run.

-- The wishes wall policy looked inside weddings as the visitor, so it needs
-- a definer function once visitors can't read that table.
create or replace function public.wishes_are_public(w uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select coalesce((select wishes_public from weddings where id = w), false) $$;
revoke all on function public.wishes_are_public(uuid) from public;
grant execute on function public.wishes_are_public(uuid) to anon, authenticated, service_role;

do $$
declare p record;
begin
  for p in
    select tablename, policyname from pg_policies
    where schemaname = 'public' and cmd = 'SELECT'
      and ((tablename = 'weddings' and qual = 'true') or tablename = 'wedding_notes')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

create policy "Public can view shared wishes" on public.wedding_notes
  for select using (public.wishes_are_public(wedding_id));
