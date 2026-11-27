-- Story becomes one written piece (title + text) instead of slides, and the
-- couple chooses what the guest Story tab shows. Safe to re-run.

alter table public.weddings
  add column if not exists story_title text,
  add column if not exists story_text text,
  add column if not exists show_story boolean not null default true,
  add column if not exists show_gallery boolean not null default true,
  add column if not exists gallery_downloads boolean not null default true;

-- Carry existing slide stories over so nothing disappears for guests.
update public.weddings w
set story_title = coalesce(w.story_title, s.first_title),
    story_text  = s.joined
from (
  select wedding_id,
         (array_agg(title order by slide_number) filter (where title is not null))[1] as first_title,
         string_agg(
           case when title is not null and slide_number > (select min(slide_number) from wedding_story_slides x where x.wedding_id = ss.wedding_id)
                then title || E'\n' || body else body end,
           E'\n\n' order by slide_number) as joined
  from wedding_story_slides ss
  group by wedding_id
) s
where s.wedding_id = w.id and (w.story_text is null or w.story_text = '');
