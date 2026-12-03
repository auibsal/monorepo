-- The petition to charter a chapter (decisions.md, Chapters: Chartering;
-- the Chapter Manual, ISAL-CHP-01, 4.1; PRSSA's chartering standard).
--
-- A petition is made on the site and supported by at least 10 Members of
-- that university, one click each, the way a motion is supported. It names
-- the first Chair, vice chair and secretary, picked from the register,
-- the local changes to the model Chapter Bylaws, the university's current
-- recognition and, at a university, the faculty adviser. Each person it
-- names accepts on the site. The Vice President (governance.manage) writes
-- it in the Diwan, opens it, and sends it to the Board once it has its
-- supporters and its acceptances.
--
-- The signers' names stay on the site: only the person and governance.manage
-- read who signed, never the activity log, Notion or a document.

create table governance.chapter_petitions (
  id uuid primary key default gen_random_uuid(),
  -- The chapter's address: /chapters/<slug>/petition.
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40),
  -- "the AUIB Chapter" («فرع الجامعة الأمريكية في بغداد»).
  chapter_en text not null check (char_length(chapter_en) between 3 and 120),
  chapter_ar text not null check (char_length(chapter_ar) between 3 and 120),
  -- Members whose sign-in address is on this domain may support it.
  domain text not null check (domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  -- The petition's own words, as the Board adopts them (Arabic governs).
  body_en text not null default '' check (char_length(body_en) <= 8000),
  body_ar text not null default '' check (char_length(body_ar) <= 8000),
  local_changes_en text not null default '' check (char_length(local_changes_en) <= 4000),
  local_changes_ar text not null default '' check (char_length(local_changes_ar) <= 4000),
  recognition_en text not null default '' check (char_length(recognition_en) <= 1000),
  recognition_ar text not null default '' check (char_length(recognition_ar) <= 1000),
  -- The first officers and the faculty adviser, from the register.
  chair_id uuid references auth.users (id) on delete set null,
  chair_accepted_at timestamptz,
  vice_chair_id uuid references auth.users (id) on delete set null,
  vice_chair_accepted_at timestamptz,
  secretary_id uuid references auth.users (id) on delete set null,
  secretary_accepted_at timestamptz,
  adviser_id uuid references auth.users (id) on delete set null,
  -- The adviser's faculty title ("Associate Professor of English").
  adviser_title_en text not null default '' check (char_length(adviser_title_en) <= 200),
  adviser_title_ar text not null default '' check (char_length(adviser_title_ar) <= 200),
  adviser_accepted_at timestamptz,
  -- At least this many Members (Chapter Manual 4.1).
  required integer not null default 10 check (required >= 10),
  status text not null default 'draft'
    check (status in ('draft', 'open', 'submitted', 'withdrawn')),
  opened_at timestamptz,
  closes_at timestamptz,
  submitted_at timestamptz,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (chair_id is distinct from vice_chair_id or chair_id is null),
  check (chair_id is distinct from secretary_id or chair_id is null),
  check (vice_chair_id is distinct from secretary_id or vice_chair_id is null)
);

comment on table governance.chapter_petitions is
  'Petitions to charter a chapter (decisions.md, Chapters; ISAL-CHP-01, 4.1): the first officers and the adviser, each accepting on the site, supported by at least 10 Members of that university.';

create index chapter_petitions_chair_id_idx on governance.chapter_petitions (chair_id);
create index chapter_petitions_vice_chair_id_idx on governance.chapter_petitions (vice_chair_id);
create index chapter_petitions_secretary_id_idx on governance.chapter_petitions (secretary_id);
create index chapter_petitions_adviser_id_idx on governance.chapter_petitions (adviser_id);
create index chapter_petitions_created_by_idx on governance.chapter_petitions (created_by);

create trigger set_updated_at before update on governance.chapter_petitions
  for each row execute function private.set_updated_at();

-- Supporting a petition, one click each (as governance.motion_supports).
create table governance.chapter_petition_supports (
  petition_id uuid not null references governance.chapter_petitions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (petition_id, user_id)
);

comment on table governance.chapter_petition_supports is
  'Members supporting a chapter petition. Names stay on the site: the person and governance.manage read them.';

create index chapter_petition_supports_user_id_idx on governance.chapter_petition_supports (user_id);

-- ── Row Level Security ──────────────────────────────────────────────────
alter table governance.chapter_petitions enable row level security;
alter table governance.chapter_petition_supports enable row level security;

create policy "No third-party apps" on governance.chapter_petitions
  as restrictive for all to authenticated, anon
  using ((select private.client_allows('governance')))
  with check ((select private.client_allows('governance')));
create policy "No third-party apps" on governance.chapter_petition_supports
  as restrictive for all to authenticated, anon
  using ((select private.client_allows('governance')))
  with check ((select private.client_allows('governance')));

-- Members read a petition through governance.chapter_petition(), which
-- names the officers; the table itself is the Vice President's.
create policy "Governance reads petitions" on governance.chapter_petitions
  for select to authenticated
  using ((select access.has_permission('governance.manage')));
create policy "Governance writes petitions" on governance.chapter_petitions
  for insert to authenticated
  with check ((select access.has_permission('governance.manage')) and status = 'draft');
create policy "Governance edits petitions" on governance.chapter_petitions
  for update to authenticated
  using ((select access.has_permission('governance.manage')))
  with check ((select access.has_permission('governance.manage')));
create policy "Governance deletes draft petitions" on governance.chapter_petitions
  for delete to authenticated
  using ((select access.has_permission('governance.manage')) and status = 'draft');

create policy "Members read their own support" on governance.chapter_petition_supports
  for select to authenticated
  using (user_id = (select auth.uid()));

-- Acceptances are given only by the person named (accept_chapter_petition);
-- the Diwan writes every other column.
grant select, delete on governance.chapter_petitions to authenticated;
grant insert (id, slug, chapter_en, chapter_ar, domain, body_en, body_ar,
  local_changes_en, local_changes_ar, recognition_en, recognition_ar,
  chair_id, vice_chair_id, secretary_id, adviser_id, adviser_title_en,
  adviser_title_ar, required, closes_at)
  on governance.chapter_petitions to authenticated;
grant update (slug, chapter_en, chapter_ar, domain, body_en, body_ar,
  local_changes_en, local_changes_ar, recognition_en, recognition_ar,
  chair_id, vice_chair_id, secretary_id, adviser_id, adviser_title_en,
  adviser_title_ar, required, closes_at, status)
  on governance.chapter_petitions to authenticated;
grant all on governance.chapter_petitions to service_role;
grant select on governance.chapter_petition_supports to authenticated;
grant all on governance.chapter_petition_supports to service_role;

-- ── The rules of a petition ─────────────────────────────────────────────
-- A Member of that university: a Member (not an Associate or a guest)
-- whose confirmed sign-in address is on the petition's domain.
create function private.may_sign_chapter_petition(uid uuid, petition_domain text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select private.is_member(uid)
    and exists (
      select 1 from membership.memberships m
      where m.user_id = uid and m.tier = 'member'
    )
    and exists (
      select 1 from auth.users u
      where u.id = uid and u.email_confirmed_at is not null
        and lower(split_part(u.email, '@', 2)) = lower(petition_domain)
    );
$$;
revoke all on function private.may_sign_chapter_petition(uuid, text) from public, anon, authenticated;

create function private.chapter_petition_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  signed boolean := exists (
    select 1 from governance.chapter_petition_supports s where s.petition_id = old.id);
begin
  -- What the supporters signed stays as they signed it.
  if signed and (
    new.slug, new.chapter_en, new.chapter_ar, new.domain, new.body_en, new.body_ar,
    new.local_changes_en, new.local_changes_ar, new.recognition_en, new.recognition_ar,
    new.chair_id, new.vice_chair_id, new.secretary_id, new.adviser_id,
    new.adviser_title_en, new.adviser_title_ar, new.required
  ) is distinct from (
    old.slug, old.chapter_en, old.chapter_ar, old.domain, old.body_en, old.body_ar,
    old.local_changes_en, old.local_changes_ar, old.recognition_en, old.recognition_ar,
    old.chair_id, old.vice_chair_id, old.secretary_id, old.adviser_id,
    old.adviser_title_en, old.adviser_title_ar, old.required
  ) then
    raise exception 'signed_petition_locked' using errcode = '42501';
  end if;
  -- Someone else named: the new person accepts again.
  if new.chair_id is distinct from old.chair_id then new.chair_accepted_at := null; end if;
  if new.vice_chair_id is distinct from old.vice_chair_id then new.vice_chair_accepted_at := null; end if;
  if new.secretary_id is distinct from old.secretary_id then new.secretary_accepted_at := null; end if;
  if new.adviser_id is distinct from old.adviser_id then new.adviser_accepted_at := null; end if;

  if new.status is distinct from old.status then
    if old.status in ('submitted', 'withdrawn') then
      raise exception 'petition_closed' using errcode = '22023';
    end if;
    if new.status = 'draft' then
      if signed then
        raise exception 'signed_petition_locked' using errcode = '42501';
      end if;
      new.opened_at := null;
    elsif new.status = 'open' then
      -- Open once the three officers are named and have accepted.
      if old.status <> 'draft'
        or new.chair_id is null or new.vice_chair_id is null or new.secretary_id is null
        or new.chair_accepted_at is null or new.vice_chair_accepted_at is null
        or new.secretary_accepted_at is null
        or btrim(new.body_en) = '' or btrim(new.body_ar) = ''
      then
        raise exception 'petition_not_ready' using errcode = '22023';
      end if;
      new.opened_at := now();
    elsif new.status = 'submitted' then
      -- To the Board: the supporters, the officers' and the adviser's
      -- acceptances (ISAL-CHP-01, 4.1).
      if old.status <> 'open'
        or new.adviser_id is null or new.adviser_accepted_at is null
        or (select count(*) from governance.chapter_petition_supports s
            where s.petition_id = new.id) < new.required
      then
        raise exception 'petition_not_ready' using errcode = '22023';
      end if;
      new.submitted_at := now();
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.chapter_petition_rules() from public, anon, authenticated;

create trigger chapter_petition_rules before update on governance.chapter_petitions
  for each row execute function private.chapter_petition_rules();

-- The activity log keeps its id, slug and status (private.activity_fields).
create trigger log_activity after insert or update or delete on governance.chapter_petitions
  for each row execute function private.log_activity();

-- ── Reading a petition ──────────────────────────────────────────────────
-- A Member reads an open or sent petition; each person it names reads it
-- from its draft on, to accept; governance.manage reads every one.
create function private.chapter_petition(petition_slug text)
returns table (
  id uuid, slug text, chapter_en text, chapter_ar text, domain text,
  body_en text, body_ar text, local_changes_en text, local_changes_ar text,
  recognition_en text, recognition_ar text, status text,
  opened_at timestamptz, closes_at timestamptz, submitted_at timestamptz,
  required integer,
  chair_en text, chair_ar text, chair_accepted boolean,
  vice_chair_en text, vice_chair_ar text, vice_chair_accepted boolean,
  secretary_en text, secretary_ar text, secretary_accepted boolean,
  adviser_en text, adviser_ar text, adviser_title_en text, adviser_title_ar text,
  adviser_accepted boolean,
  supporters bigint, mine boolean, can_sign boolean, my_seats text[]
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  manager boolean := access.has_permission('governance.manage');
begin
  if uid is null then
    raise exception 'sign in' using errcode = '42501';
  end if;
  return query
  select p.id, p.slug, p.chapter_en, p.chapter_ar, p.domain,
    p.body_en, p.body_ar, p.local_changes_en, p.local_changes_ar,
    p.recognition_en, p.recognition_ar, p.status,
    p.opened_at, p.closes_at, p.submitted_at, p.required,
    c.full_name_en, c.full_name_ar, p.chair_accepted_at is not null,
    v.full_name_en, v.full_name_ar, p.vice_chair_accepted_at is not null,
    s.full_name_en, s.full_name_ar, p.secretary_accepted_at is not null,
    a.full_name_en, a.full_name_ar, p.adviser_title_en, p.adviser_title_ar,
    p.adviser_accepted_at is not null,
    (select count(*) from governance.chapter_petition_supports x where x.petition_id = p.id),
    exists (select 1 from governance.chapter_petition_supports x
      where x.petition_id = p.id and x.user_id = uid),
    p.status = 'open' and (p.closes_at is null or p.closes_at > now())
      and private.may_sign_chapter_petition(uid, p.domain),
    array_remove(array[
      case when p.chair_id = uid then 'chair' end,
      case when p.vice_chair_id = uid then 'vice_chair' end,
      case when p.secretary_id = uid then 'secretary' end,
      case when p.adviser_id = uid then 'adviser' end
    ], null)
  from governance.chapter_petitions p
  left join core.profiles c on c.id = p.chair_id
  left join core.profiles v on v.id = p.vice_chair_id
  left join core.profiles s on s.id = p.secretary_id
  left join core.profiles a on a.id = p.adviser_id
  where p.slug = chapter_petition.petition_slug
    and (
      manager
      or (p.status in ('open', 'submitted') and private.is_member(uid))
      or (p.status <> 'withdrawn'
        and uid in (p.chair_id, p.vice_chair_id, p.secretary_id, p.adviser_id))
    );
end;
$$;
revoke all on function private.chapter_petition(text) from public, anon;
grant execute on function private.chapter_petition(text) to authenticated;

create function governance.chapter_petition(petition_slug text)
returns table (
  id uuid, slug text, chapter_en text, chapter_ar text, domain text,
  body_en text, body_ar text, local_changes_en text, local_changes_ar text,
  recognition_en text, recognition_ar text, status text,
  opened_at timestamptz, closes_at timestamptz, submitted_at timestamptz,
  required integer,
  chair_en text, chair_ar text, chair_accepted boolean,
  vice_chair_en text, vice_chair_ar text, vice_chair_accepted boolean,
  secretary_en text, secretary_ar text, secretary_accepted boolean,
  adviser_en text, adviser_ar text, adviser_title_en text, adviser_title_ar text,
  adviser_accepted boolean,
  supporters bigint, mine boolean, can_sign boolean, my_seats text[]
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.chapter_petition(petition_slug) $$;
revoke all on function governance.chapter_petition(text) from public, anon;
grant execute on function governance.chapter_petition(text) to authenticated;

-- For Today: the open petitions this person may support, and any that
-- waits on their acceptance.
create function private.my_chapter_petitions()
returns table (
  slug text, chapter_en text, chapter_ar text, status text,
  closes_at timestamptz, required integer, supporters bigint,
  mine boolean, awaiting_me boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  return query
  select p.slug, p.chapter_en, p.chapter_ar, p.status, p.closes_at, p.required,
    (select count(*) from governance.chapter_petition_supports x where x.petition_id = p.id),
    exists (select 1 from governance.chapter_petition_supports x
      where x.petition_id = p.id and x.user_id = uid),
    (p.chair_id = uid and p.chair_accepted_at is null)
      or (p.vice_chair_id = uid and p.vice_chair_accepted_at is null)
      or (p.secretary_id = uid and p.secretary_accepted_at is null)
      or (p.adviser_id = uid and p.adviser_accepted_at is null)
  from governance.chapter_petitions p
  where uid is not null
    and (
      (p.status = 'open' and (p.closes_at is null or p.closes_at > now())
        and private.may_sign_chapter_petition(uid, p.domain))
      or (p.status in ('draft', 'open') and (
        (p.chair_id = uid and p.chair_accepted_at is null)
        or (p.vice_chair_id = uid and p.vice_chair_accepted_at is null)
        or (p.secretary_id = uid and p.secretary_accepted_at is null)
        or (p.adviser_id = uid and p.adviser_accepted_at is null)))
    )
  order by p.created_at;
end;
$$;
revoke all on function private.my_chapter_petitions() from public, anon;
grant execute on function private.my_chapter_petitions() to authenticated;

create function governance.my_chapter_petitions()
returns table (
  slug text, chapter_en text, chapter_ar text, status text,
  closes_at timestamptz, required integer, supporters bigint,
  mine boolean, awaiting_me boolean
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.my_chapter_petitions() $$;
revoke all on function governance.my_chapter_petitions() from public, anon;
grant execute on function governance.my_chapter_petitions() to authenticated;

-- ── Supporting it, with one click ───────────────────────────────────────
create function private.support_chapter_petition(petition_id uuid, support boolean)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  p governance.chapter_petitions;
  uid uuid := (select auth.uid());
begin
  select * into p from governance.chapter_petitions x
  where x.id = support_chapter_petition.petition_id;
  if not found or p.status <> 'open' or (p.closes_at is not null and p.closes_at <= now()) then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  if not private.may_sign_chapter_petition(uid, p.domain) then
    raise exception 'members of that university only' using errcode = '42501';
  end if;
  if support then
    insert into governance.chapter_petition_supports (petition_id, user_id)
    values (p.id, uid)
    on conflict do nothing;
  else
    delete from governance.chapter_petition_supports s
    where s.petition_id = p.id and s.user_id = uid;
  end if;
  return (select count(*) from governance.chapter_petition_supports s where s.petition_id = p.id);
end;
$$;
revoke all on function private.support_chapter_petition(uuid, boolean) from public, anon;
grant execute on function private.support_chapter_petition(uuid, boolean) to authenticated;

create function governance.support_chapter_petition(petition_id uuid, support boolean)
returns bigint
language sql
security invoker
set search_path = ''
as $$ select private.support_chapter_petition(petition_id, support) $$;
revoke all on function governance.support_chapter_petition(uuid, boolean) from public, anon;
grant execute on function governance.support_chapter_petition(uuid, boolean) to authenticated;

-- ── Accepting a seat ────────────────────────────────────────────────────
-- Each person named accepts (or takes back their acceptance) for every
-- seat the petition names them to, until it goes to the Board.
create function private.accept_chapter_petition(petition_id uuid, accept boolean)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  p governance.chapter_petitions;
  uid uuid := (select auth.uid());
  stamp timestamptz := case when accept then now() end;
begin
  select * into p from governance.chapter_petitions x
  where x.id = accept_chapter_petition.petition_id for update;
  if not found or p.status not in ('draft', 'open')
    or uid is null
    or not (uid = any (array_remove(array[p.chair_id, p.vice_chair_id, p.secretary_id, p.adviser_id], null)))
  then
    raise exception 'not_found' using errcode = 'P0002';
  end if;
  -- Officers are Members whose home chapter it is (ISAL-CHP-01, 5.1).
  if accept and uid in (p.chair_id, p.vice_chair_id, p.secretary_id)
    and not private.may_sign_chapter_petition(uid, p.domain) then
    raise exception 'members of that university only' using errcode = '42501';
  end if;
  update governance.chapter_petitions x set
    chair_accepted_at = case when x.chair_id = uid then stamp else x.chair_accepted_at end,
    vice_chair_accepted_at = case when x.vice_chair_id = uid then stamp else x.vice_chair_accepted_at end,
    secretary_accepted_at = case when x.secretary_id = uid then stamp else x.secretary_accepted_at end,
    adviser_accepted_at = case when x.adviser_id = uid then stamp else x.adviser_accepted_at end
  where x.id = p.id;
  return array_remove(array[
    case when p.chair_id = uid then 'chair' end,
    case when p.vice_chair_id = uid then 'vice_chair' end,
    case when p.secretary_id = uid then 'secretary' end,
    case when p.adviser_id = uid then 'adviser' end
  ], null);
end;
$$;
revoke all on function private.accept_chapter_petition(uuid, boolean) from public, anon;
grant execute on function private.accept_chapter_petition(uuid, boolean) to authenticated;

create function governance.accept_chapter_petition(petition_id uuid, accept boolean)
returns text[]
language sql
security invoker
set search_path = ''
as $$ select private.accept_chapter_petition(petition_id, accept) $$;
revoke all on function governance.accept_chapter_petition(uuid, boolean) from public, anon;
grant execute on function governance.accept_chapter_petition(uuid, boolean) to authenticated;

-- ── The supporters, for the Vice President's review ─────────────────────
-- Each supporter's name, the date they signed, and whether they may vote
-- today (the site shows it; ISAL-CHP-01, 4.2). Governance only.
create function private.chapter_petition_supporters(petition_id uuid)
returns table (
  user_id uuid, full_name_en text, full_name_ar text, signed_at timestamptz,
  may_sign boolean, can_vote boolean
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  petition_domain text;
begin
  if not access.has_permission('governance.manage') then
    raise exception 'governance.manage is required' using errcode = '42501';
  end if;
  select p.domain into petition_domain from governance.chapter_petitions p
  where p.id = chapter_petition_supporters.petition_id;
  return query
  select s.user_id, pr.full_name_en, pr.full_name_ar, s.created_at,
    private.may_sign_chapter_petition(s.user_id, petition_domain),
    private.is_voting_member(s.user_id)
  from governance.chapter_petition_supports s
  left join core.profiles pr on pr.id = s.user_id
  where s.petition_id = chapter_petition_supporters.petition_id
  order by s.created_at;
end;
$$;
revoke all on function private.chapter_petition_supporters(uuid) from public, anon;
grant execute on function private.chapter_petition_supporters(uuid) to authenticated;

create function governance.chapter_petition_supporters(petition_id uuid)
returns table (
  user_id uuid, full_name_en text, full_name_ar text, signed_at timestamptz,
  may_sign boolean, can_vote boolean
)
language sql
stable
security invoker
set search_path = ''
as $$ select * from private.chapter_petition_supporters(petition_id) $$;
revoke all on function governance.chapter_petition_supporters(uuid) from public, anon;
grant execute on function governance.chapter_petition_supporters(uuid) to authenticated;

-- ── Its history on its record page ──────────────────────────────────────
create or replace function private.history_tables()
returns text[]
language sql
immutable
set search_path = ''
as $$
  select array[
    'events.events',
    'journal.pieces',
    'journal.issues',
    'journal.prize_rounds',
    'journal.calls',
    'journal.story_assignments',
    'programs.productions',
    'programs.episodes',
    'programs.openings',
    'governance.partners',
    'governance.partner_agreements',
    'governance.elections',
    'governance.society_documents',
    'governance.chapter_petitions',
    'core.announcements',
    'core.presets',
    'content.media_items'
  ]
$$;

select private.build_api();
