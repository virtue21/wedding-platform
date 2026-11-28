-- Length limits on text couples type in their dashboard (companion to 027).
-- NOT VALID: existing rows aren't checked, only new writes. Safe to re-run.

do $$
declare r record;
begin
  for r in select * from (values
    ('registry_items',             'name',            120),
    ('registry_items',             'description',    1000),
    ('registry_items',             'checkout_link',   500),
    ('seat_tables',                'label',            60),
    ('relationship_categories',    'label',            60),
    ('relationship_subcategories', 'label',            60),
    ('weddings',                   'slug',             60),
    ('weddings',                   'venue_name',      150),
    ('weddings',                   'venue_address',   300),
    ('weddings',                   'dress_code',      200),
    ('weddings',                   'story_title',     120),
    ('weddings',                   'story_text',    20000),
    ('weddings',                   'bride_instagram',  30),
    ('weddings',                   'groom_instagram',  30),
    ('user_profiles',              'bride_name',       60),
    ('user_profiles',              'groom_name',       60),
    ('wedding_locations',          'label',            60),
    ('wedding_locations',          'venue_name',      150),
    ('wedding_locations',          'venue_address',   300),
    ('wedding_locations',          'time_label',       60),
    ('wedding_gallery',            'caption',         300),
    ('wedding_payment_methods',    'bank_name',       100),
    ('wedding_payment_methods',    'account_number',   34),
    ('wedding_payment_methods',    'account_name',    120),
    ('wedding_payment_methods',    'crypto_address',  120)
  ) as t(tbl, col, max_len)
  loop
    execute format('alter table %I drop constraint if exists %I', r.tbl, r.tbl || '_' || r.col || '_len');
    execute format('alter table %I add constraint %I check (char_length(%I) <= %s) not valid',
                   r.tbl, r.tbl || '_' || r.col || '_len', r.col, r.max_len);
  end loop;
end $$;
