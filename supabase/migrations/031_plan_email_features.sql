-- Gift reminder and thank-you emails become plan features, on the two
-- most expensive plans. Run in the Supabase SQL editor. Safe to re-run.
alter table plans add column if not exists has_gift_reminders boolean not null default false;
alter table plans add column if not exists has_thank_you_emails boolean not null default false;

update plans
   set has_gift_reminders = true, has_thank_you_emails = true
 where id in (select id from plans order by price desc limit 2);
