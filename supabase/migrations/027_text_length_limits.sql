-- Length limits on text guests can type (names, emails, wishes, notes).
-- Enforced in the database so they hold even for requests that bypass the
-- site's forms. NOT VALID: existing rows aren't checked, only new writes.
-- Run in the Supabase SQL editor. Safe to re-run.

do $$
declare r record;
begin
  for r in select * from (values
    ('guests',             'full_name',     120),
    ('guests',             'email',         254),
    ('guests',             'phone',          32),
    ('guests',             'notes',        2000),
    ('wedding_notes',      'author_name',    80),
    ('wedding_notes',      'message',      1000),
    ('wedding_photos',     'uploader_name',  80),
    ('wedding_photos',     'caption',       300),
    ('gift_claims',        'guest_name',    120),
    ('gift_claims',        'phone',          32),
    ('cash_gift_receipts', 'guest_name',    120),
    ('cash_gift_receipts', 'phone',          32),
    ('cash_gift_receipts', 'note',          500)
  ) as t(tbl, col, max_len)
  loop
    execute format('alter table %I drop constraint if exists %I', r.tbl, r.tbl || '_' || r.col || '_len');
    execute format('alter table %I add constraint %I check (char_length(%I) <= %s) not valid',
                   r.tbl, r.tbl || '_' || r.col || '_len', r.col, r.max_len);
  end loop;
end $$;
