begin;
-- <preamble>
-- Shared pgTAP preamble. Each test file includes a copy (pg_prove runs files
-- in isolation); keep them identical. `bun run --cwd packages/database db:test:sync` rewrites them.
create extension if not exists pgtap with schema extensions;
set search_path = extensions, public;

create function pg_temp.login_as(uid uuid, extra jsonb default '{}')
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config(
    'request.jwt.claims',
    -- aal2 by default (two-step sign-in done); pass '{"aal":"aal1"}' to test without it.
    (jsonb_build_object('sub', uid, 'role', 'authenticated', 'aal', 'aal2') || extra)::text,
    true
  );
  perform set_config('role', 'authenticated', true);
end;
$$;

create function pg_temp.login_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;

create function pg_temp.logout()
returns void
language plpgsql
as $$
begin
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- A confirmed account. AUIB addresses are verified by the sign-up trigger.
create function pg_temp.make_user(uid uuid, email text, name text default 'Test User')
returns uuid
language sql
as $$
  insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role)
  values (uid, email, now(), jsonb_build_object('full_name_en', name), 'authenticated', 'authenticated')
  returning id;
$$;

create function pg_temp.grant_role(uid uuid, role_key text, kind text default 'global', scope uuid default null)
returns void
language sql
as $$
  insert into access.role_assignments (user_id, role, scope_type, scope_id)
  values (uid, role_key, kind, scope);
$$;

grant execute on all functions in schema pg_temp to public;

-- Semesters around today: older, previous, current.
insert into core.semesters (code, name_en, name_ar, starts_on, ends_on) values
  ('fall-2024', 'Older', 'أقدم', current_date - 420, current_date - 300),
  ('spring-2025', 'Previous', 'السابق', current_date - 200, current_date - 60),
  ('fall-2025', 'Current', 'الحالي', current_date - 30, current_date + 60);

-- Tests check the two-activity rule; the founding-voter tests turn the
-- first-100 rule back on themselves.
update core.settings set value = '0' where key = 'membership.founding_voters';

-- An adopted Council resolution, with its minutes: the Council's vote that
-- approves a partnership (decisions §10).
create function pg_temp.council_resolution(
  id uuid default '00000000-0000-0000-0000-0000000c0001',
  code text default 'R-2026-99'
)
returns uuid
language sql
as $$
  with m as (
    insert into governance.minutes (title_en, text_en, meeting_on, body, status, adopted_on)
    values ('Council meeting', '<p>Minutes.</p>', current_date - 1, 'council', 'approved', current_date)
    returning id
  )
  insert into governance.resolutions (id, code, title_en, text_en, body, status, adopted_on, minutes_id)
  select council_resolution.id, council_resolution.code, 'Approves the partnership', '<p>Resolved.</p>', 'council', 'adopted', current_date, m.id
  from m
  returning id;
$$;
-- </preamble>

-- The petition to charter a chapter (decisions.md, Chapters; ISAL-CHP-01,
-- 4.1): written by governance.manage, accepted by each person it names,
-- supported with one click by Members of that university, sent to the Board
-- once it has its supporters and acceptances.
select plan(28);

-- The Vice President, three officers, a faculty adviser, a Member elsewhere.
select pg_temp.make_user('00000000-0000-0000-0000-0000000c4001', 'vp.petition@auib.edu.iq', 'Vice President');
select pg_temp.grant_role('00000000-0000-0000-0000-0000000c4001', 'vice_president');
select pg_temp.make_user('00000000-0000-0000-0000-0000000c4002', '4000002@auib.edu.iq', 'First Chair');
select pg_temp.make_user('00000000-0000-0000-0000-0000000c4003', '4000003@auib.edu.iq', 'First Vice');
select pg_temp.make_user('00000000-0000-0000-0000-0000000c4004', '4000004@auib.edu.iq', 'First Secretary');
select pg_temp.make_user('00000000-0000-0000-0000-0000000c4005', 'faculty.adviser@auib.edu.iq', 'Faculty Adviser');
-- Faculty are Associates (the class follows the address).
update membership.memberships set tier = 'associate'
where user_id = '00000000-0000-0000-0000-0000000c4005';
select pg_temp.make_user('00000000-0000-0000-0000-0000000c4006', 'elsewhere@example.com', 'Member Elsewhere');
select private.verify_user('00000000-0000-0000-0000-0000000c4006');
-- Eight more AUIB students.
select pg_temp.make_user(('00000000-0000-0000-0000-0000000c41' || lpad(i::text, 2, '0'))::uuid,
  '41000' || lpad(i::text, 2, '0') || '@auib.edu.iq', 'Student ' || i)
from generate_series(1, 8) i;

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4001');
select lives_ok($$
  insert into governance.chapter_petitions (id, slug, chapter_en, chapter_ar, domain,
    body_en, body_ar, chair_id, vice_chair_id, secretary_id, adviser_id)
  values ('00000000-0000-0000-0000-0000000c4e01', 'auib', 'the AUIB Chapter',
    'فرع الجامعة الأمريكية في بغداد', 'auib.edu.iq', 'We petition.', 'نلتمس.',
    '00000000-0000-0000-0000-0000000c4002', '00000000-0000-0000-0000-0000000c4003',
    '00000000-0000-0000-0000-0000000c4004', '00000000-0000-0000-0000-0000000c4005')
$$, 'The Vice President writes a petition');
select throws_ok($$
  update governance.chapter_petitions set chair_accepted_at = now()
  where id = '00000000-0000-0000-0000-0000000c4e01'
$$, '42501', null, 'but cannot accept for an officer');
select throws_ok($$
  update governance.chapter_petitions set status = 'open'
  where id = '00000000-0000-0000-0000-0000000c4e01'
$$, '22023', 'petition_not_ready', 'It opens only once the three officers accept');
select pg_temp.logout();

select is((select count(*) from core.outbox where kind = 'governance.petition_named'
  and payload ->> 'petition_id' = '00000000-0000-0000-0000-0000000c4e01'), 4::bigint,
  'Each person it names is told, to read it and accept');

-- A Member not named reads nothing of a draft.
select pg_temp.login_as('00000000-0000-0000-0000-0000000c4101');
select is((select count(*) from governance.chapter_petition('auib')), 0::bigint,
  'A draft is hidden from Members');
select is((select count(*) from governance.chapter_petitions), 0::bigint,
  'The table itself is the Vice President''s');
select throws_ok($$ select governance.accept_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true) $$,
  'P0002', null, 'Only a person it names accepts');
select pg_temp.logout();

-- Each officer reads the draft and accepts.
select pg_temp.login_as('00000000-0000-0000-0000-0000000c4002');
select is((select my_seats from governance.chapter_petition('auib')), array['chair'],
  'The Chair-designate reads the draft and their seat');
select is((select awaiting_me from governance.my_chapter_petitions()), true,
  'Today asks them to accept');
select is(governance.accept_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true), array['chair'],
  'The Chair-designate accepts');
select pg_temp.logout();
select pg_temp.login_as('00000000-0000-0000-0000-0000000c4003');
select governance.accept_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true);
select pg_temp.logout();
select pg_temp.login_as('00000000-0000-0000-0000-0000000c4004');
select governance.accept_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true);
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4001');
select lives_ok($$
  update governance.chapter_petitions set status = 'open'
  where id = '00000000-0000-0000-0000-0000000c4e01'
$$, 'With the officers'' acceptances it opens');
select pg_temp.logout();

-- Supporting it.
select pg_temp.login_as('00000000-0000-0000-0000-0000000c4006');
select is((select can_sign from governance.chapter_petition('auib')), false,
  'A Member elsewhere reads it but may not sign');
select throws_ok($$ select governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true) $$,
  '42501', null, 'and the database refuses their support');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4005');
select is((select can_sign from governance.chapter_petition('auib')), false,
  'Faculty (Associates) may not sign');
select is(governance.accept_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true), array['adviser'],
  'but the adviser accepts the role');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4101');
select is((select can_sign from governance.chapter_petition('auib')), true,
  'An AUIB Member may sign the open petition');
select is((select chair_en from governance.chapter_petition('auib')), 'First Chair',
  'and reads the officers it names');
select is(governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true), 1::bigint,
  'One click supports it');
select is(governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true), 1::bigint,
  'A second click counts once');
select is(governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', false), 0::bigint,
  'Support is taken back while it is open');
select governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true);
select throws_ok($$ select * from governance.chapter_petition_supporters('00000000-0000-0000-0000-0000000c4e01') $$,
  '42501', null, 'Members never read who else signed');
select pg_temp.logout();

-- Nine supporters: not yet enough.
select pg_temp.login_as(('00000000-0000-0000-0000-0000000c41' || lpad(i::text, 2, '0'))::uuid)
  , governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true)
  , pg_temp.logout()
from generate_series(2, 8) i;
select pg_temp.login_as('00000000-0000-0000-0000-0000000c4002');
select governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true);
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4001');
select is((select count(*) from governance.chapter_petition_supporters('00000000-0000-0000-0000-0000000c4e01')),
  9::bigint, 'The Vice President reads the supporters');
select throws_ok($$
  update governance.chapter_petitions set chair_id = '00000000-0000-0000-0000-0000000c4101'
  where id = '00000000-0000-0000-0000-0000000c4e01'
$$, '42501', 'signed_petition_locked', 'What was signed stays as it was signed');
select throws_ok($$
  update governance.chapter_petitions set status = 'submitted'
  where id = '00000000-0000-0000-0000-0000000c4e01'
$$, '22023', 'petition_not_ready', 'It goes to the Board only with at least 10 supporters');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4003');
select governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', true);
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4001');
select lives_ok($$
  update governance.chapter_petitions set status = 'submitted'
  where id = '00000000-0000-0000-0000-0000000c4e01'
$$, 'With 10 supporters and every acceptance it goes to the Board');
select pg_temp.logout();

select pg_temp.login_as('00000000-0000-0000-0000-0000000c4104');
select throws_ok($$ select governance.support_chapter_petition('00000000-0000-0000-0000-0000000c4e01', false) $$,
  'P0002', null, 'Once sent, support is final');
select pg_temp.logout();

select is((select count(distinct payload ->> 'user_id') from core.outbox where kind = 'governance.petition_sent'
  and payload ->> 'petition_id' = '00000000-0000-0000-0000-0000000c4e01'), 12::bigint,
  'Once it is with the Board, every supporter and every person named is told');

-- The activity log keeps no supporter.
select is((select count(*) from core.activity_log where table_name = 'chapter_petition_supports'),
  0::bigint, 'Supporters never reach the activity log');

select * from finish();
rollback;
