-- The chapter petition's emails (decisions.md, Channels and email: the
-- catalog's chapter messages; Documents and forms: every record that asks
-- something of a person tells them).
--
-- 1. Named: each person a petition names (a first officer or the faculty
--    adviser) is told, with the link to read it and accept.
-- 2. Sent to the Board ("petition received"): each supporter and each
--    person it names is told it is with the Board.
-- The emails carry the chapter's name and the seat, never another
-- person's name.

create function private.after_chapter_petition_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  seat text;
  now_id uuid;
  was_id uuid;
begin
  if new.status in ('draft', 'open') then
    foreach seat in array array['chair', 'vice_chair', 'secretary', 'adviser'] loop
      now_id := (to_jsonb(new) ->> (seat || '_id'))::uuid;
      was_id := case when tg_op = 'UPDATE' then (to_jsonb(old) ->> (seat || '_id'))::uuid end;
      if now_id is not null and now_id is distinct from was_id then
        perform private.enqueue('governance.petition_named', jsonb_build_object(
          'petition_id', new.id, 'user_id', now_id, 'seat', seat));
      end if;
    end loop;
  end if;
  if tg_op = 'UPDATE' and new.status = 'submitted' and old.status <> 'submitted' then
    perform private.enqueue('governance.petition_sent', jsonb_build_object(
      'petition_id', new.id, 'user_id', people.user_id))
    from (
      select s.user_id from governance.chapter_petition_supports s where s.petition_id = new.id
      union
      select unnest(array[new.chair_id, new.vice_chair_id, new.secretary_id, new.adviser_id])
    ) people
    where people.user_id is not null;
  end if;
  return null;
end;
$$;
revoke all on function private.after_chapter_petition_change() from public, anon, authenticated;

create trigger after_chapter_petition_change
  after insert or update on governance.chapter_petitions
  for each row execute function private.after_chapter_petition_change();
