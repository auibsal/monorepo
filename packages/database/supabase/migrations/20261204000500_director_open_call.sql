-- The director open call (decisions.md, The founding Board; Roles and
-- teams: Openings, Choosing). The hiring seat posts an opening; the founding
-- Board appoints on January 9, 2027. No vote is recorded before an opening,
-- and the GPA check through Student Life is a chapter officer's rule only
-- (decisions.md, Chapters), not a national seat's.

-- 1. A director seat opens like any other opening.
drop trigger director_opening_approved on programs.openings;
drop function private.director_opening_approved();

comment on column programs.openings.eb_resolution is
  'Unused: a director seat no longer waits for a resolution to open (decisions.md, Roles and teams).';

-- 2. Applying to a director seat asks no GPA consent; a Board seat still
-- waits for 18. The parameter stays so the callers' signature holds.
create or replace function private.save_application(opening_id uuid, answers jsonb, availability text,
  lang text, files text[], accommodation text, gpa_consent_name text, submit boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  o programs.openings;
  uid uuid := auth.uid();
  existing programs.opening_replies;
  q jsonb;
begin
  if uid is null or not private.membership_is_member() then
    raise exception 'members_apply' using errcode = '42501';
  end if;
  select * into o from programs.openings x
  where x.id = save_application.opening_id and x.is_open and (x.closes_at is null or x.closes_at > now());
  if not found then
    raise exception 'opening_closed' using errcode = 'P0001';
  end if;
  select * into existing from programs.opening_replies r
  where r.opening_id = o.id and r.user_id = uid;
  if found and existing.status not in ('draft', 'withdrawn') then
    raise exception 'already_applied' using errcode = 'P0001';
  end if;
  if submit then
    for q in select * from jsonb_array_elements(o.questions) loop
      if coalesce((q ->> 'required')::boolean, false)
        and coalesce(btrim(answers ->> (q ->> 'key')), '') = '' then
        raise exception 'answer_required' using errcode = '22023';
      end if;
    end loop;
    -- Board seats wait for 18.
    if private.is_director_role(o.role) and private.is_minor(uid) then
      raise exception 'council_seat_under_18' using errcode = 'P0001';
    end if;
  end if;
  perform set_config('sal.applicant', 'on', true);
  insert into programs.opening_replies as r (opening_id, user_id, status, answers, availability, lang,
    files, accommodation, submitted_at)
  values (o.id, uid, case when submit then 'new' else 'draft' end,
    coalesce(answers, '{}'::jsonb), nullif(btrim(availability), ''), lang,
    coalesce(files, '{}'), nullif(btrim(accommodation), ''),
    case when submit then now() end)
  on conflict on constraint opening_replies_pkey do update set
    status = excluded.status,
    answers = excluded.answers,
    availability = excluded.availability,
    lang = excluded.lang,
    files = excluded.files,
    accommodation = excluded.accommodation,
    submitted_at = excluded.submitted_at,
    decided_at = null;
  perform set_config('sal.applicant', 'off', true);
  if submit then
    perform private.enqueue('get_involved.received',
      jsonb_build_object('opening_id', o.id, 'user_id', uid));
  end if;
  return case when submit then 'new' else 'draft' end;
end;
$$;

-- 3. The appointment takes the Board's resolution, with no Student Life step.
create or replace function private.appoint_director(opening_id uuid, user_id uuid, resolution text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  r programs.opening_replies;
begin
  if not (access.has_permission('roles.assign') and access.has_permission('governance.manage')) then
    raise exception 'the_president_appoints' using errcode = '42501';
  end if;
  select * into r from programs.opening_replies x
  where x.opening_id = appoint_director.opening_id and x.user_id = appoint_director.user_id for update;
  if not found or r.status <> 'accepted' then
    raise exception 'not_accepted' using errcode = 'P0001';
  end if;
  if coalesce(btrim(resolution), '') = '' then
    raise exception 'resolution_first' using errcode = '22023';
  end if;
  perform set_config('sal.appointing', 'on', true);
  update programs.opening_replies x
  set status = 'onboarded', appointed_by_resolution = btrim(resolution)
  where x.opening_id = r.opening_id and x.user_id = r.user_id;
  perform set_config('sal.appointing', 'off', true);
  return true;
end;
$$;

create or replace function private.onboarded_takes_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  o programs.openings;
  r access.roles;
  director boolean;
begin
  if new.status <> 'onboarded' or old.status = 'onboarded' then
    return new;
  end if;
  select * into o from programs.openings where id = new.opening_id;
  if o.role is null then
    return new;
  end if;
  select * into r from access.roles where key = o.role;
  director := private.is_director_role(o.role);
  if exists (
    select 1 from access.role_assignments a
    where a.user_id = new.user_id and a.role = o.role
      and a.scope_id is not distinct from o.event_id
      and (a.ends_at is null or a.ends_at > now())
  ) then
    return new;
  end if;
  insert into access.role_assignments (user_id, role, scope_type, scope_id, title_en, title_ar, assigned_by,
    confirmed_at, note)
  values (
    new.user_id, o.role,
    case when o.event_id is null then 'global' else 'event' end,
    o.event_id,
    case when o.title_en <> r.name_en and not director then left(o.title_en, 120) end,
    case when o.title_ar <> r.name_ar and not director then left(o.title_ar, 120) end,
    (select auth.uid()),
    case when director then now() end,
    case when director then 'Board resolution ' || new.appointed_by_resolution end
  );
  return new;
end;
$$;

-- 4. The four openings: the call's text, closing Thursday, December 17,
-- 2026, at 11:59 p.m. Baghdad time, with each seat's second reviewer taken
-- from the role it holds (the Vice President; the Secretary for Membership).
with seat (role, reviewer, body_en, body_ar) as (
  values
  ('artistic_director', 'vice_president',
$en$The Company is the Society’s theater, and it has not staged a show yet. You build it: its first season in 2027–28 is a staged reading, then a full production.

What you’ll do
– Chair the Artistic Committee and the panel that picks each play and its director.
– Clear performance rights in writing, or choose work in the public domain.
– Appoint a production manager and a technical director; every role is cast by open audition.
– Keep the Company’s standards for rehearsals and safety.$en$,
$ar$الفرقة هي مسرح الجمعية، ولم تقدّم عرضًا بعدُ. وأنت من يبنيها: موسمها الأول في 2027–2028 قراءة مسرحية ثم عرض كامل.

ما ستفعله
– ترأس اللجنة الفنية واللجنة التي تختار كل مسرحية ومخرجها.
– تحصل على حقوق العرض كتابةً، أو تختار أعمالًا من الملك العام.
– تعيّن مدير إنتاج ومديرًا تقنيًا، ويُسنَد كل دور باختبار أداء مفتوح.
– تحفظ معايير الفرقة في التدريبات والسلامة.$ar$),
  ('events_director', 'vice_president',
$en$Every Society event runs through Events: the place, the plan, the people and the needs list.

What you’ll do
– Chair the Events Committee and appoint the Events Coordinator.
– Name an event planner for each event and keep the standard event.
– Publish spring’s dates and run the logistics of the Typewriter Tour, Books for Good and One Book.$en$,
$ar$تمر كل فعالية للجمعية عبر الفعاليات: المكان والخطة والناس وقائمة الاحتياجات.

ما ستفعله
– ترأس لجنة الفعاليات وتعيّن منسق الفعاليات.
– تسمّي مخطط فعالية لكل فعالية، وتحفظ الفعالية النموذجية.
– تنشر مواعيد الربيع، وتدير لوجستيات «جولة الآلة الكاتبة» و«كتب للخير» و«كتاب واحد».$ar$),
  ('partnerships_director', 'vice_president',
$en$The Society works with universities, cultural institutions and charities. You keep those ties.

What you’ll do
– Chair the Partnerships Committee and appoint the Partner Relations Coordinator and the Books for Good Coordinator.
– Keep the register of partners and their agreements.
– Bring Books for Good’s first charity to the Board in May.$en$,
$ar$تعمل الجمعية مع الجامعات والمؤسسات الثقافية والجمعيات الخيرية، وأنت من يرعى هذه الصلات.

ما ستفعله
– ترأس لجنة الشراكات وتعيّن منسق علاقات الشركاء ومنسق «كتب للخير».
– تحفظ سجل الشركاء واتفاقاتهم.
– تعرض على المجلس في أيار أول جهة خيرية لـ«كتب للخير».$ar$),
  ('membership_director', 'general_secretary',
$en$Membership is how people join, are welcomed and find their place.

What you’ll do
– Chair the Membership Committee and appoint the Typewriter Tour Coordinator.
– Keep the register of members and the welcome.
– Run the way into roles: openings, interviews and hours of service.$en$,
$ar$العضوية هي الطريق الذي ينضم به الناس، ويُستقبَلون، ويجدون مكانهم.

ما ستفعله
– ترأس لجنة العضوية وتعيّن منسق «جولة الآلة الكاتبة».
– تحفظ سجل الأعضاء والاستقبال.
– تدير الطريق إلى الأدوار: الأدوار الشاغرة والمقابلات وساعات الخدمة.$ar$)
)
update programs.openings o
set body_en = seat.body_en || $en$
– Hold one of the Board’s 12 seats and come to its monthly meeting.
– Build your team through openings on Get involved.

Time: about five hours a week, more before a big event, plus the Board’s monthly meeting.

How it works
– One application can go to more than one of the four director seats, ranked by your preference.
– Two reviewers read every application. Those shortlisted have a 20-minute interview with the same questions for everyone.
– Everyone hears back by Thursday, December 31.
– The founding Board appoints on Saturday, January 9, until August 31, 2027. The first elected Board takes office on September 1, and you may stand for the seat.

Questions: hello@auibsal.org$en$,
  body_ar = seat.body_ar || $ar$
– تشغل أحد مقاعد مجلس الإدارة الاثني عشر، وتحضر اجتماعه الشهري.
– تبني فريقك عبر الأدوار الشاغرة على «شارك معنا».

الوقت: نحو خمس ساعات في الأسبوع، وأكثر قبل الفعاليات الكبيرة، إلى جانب اجتماع المجلس الشهري.

كيف تجري العملية
– يجوز أن يذهب الطلب الواحد إلى أكثر من مقعد من مقاعد المديرين الأربعة، مرتبةً حسب أفضليتك.
– يقرأ كلَّ طلب مراجعان اثنان، ومن يدخل القائمة القصيرة يُجري مقابلة مدتها 20 دقيقة بالأسئلة نفسها للجميع.
– يصل الرد إلى الجميع في موعد أقصاه الخميس 31 كانون الأول.
– يعيّن مجلس الإدارة التأسيسي يوم السبت 9 كانون الثاني، حتى 31 آب 2027. ويتسلّم أول مجلس منتخب مهامه في 1 أيلول، ويحق لك الترشح للمقعد.

للأسئلة: ⁦hello@auibsal.org⁩$ar$,
  eligibility_en = 'Any Member of the Society, 18 or older. You don’t need experience in the seat’s work: you need to care about it, organize well and treat people fairly.',
  eligibility_ar = 'أي عضو في الجمعية عمره 18 عامًا أو أكثر. لا تُشترط خبرة سابقة في عمل المقعد؛ المطلوب أن يهمّك هذا العمل، وأن تُحسن التنظيم، وأن تُنصف الناس.',
  questions = $q$[
    {"key": "why", "en": "Why this seat, and what would you bring to it?", "ar": "لماذا هذا المقعد، وماذا ستضيف إليه؟", "required": true},
    {"key": "plan", "en": "What would you do in your first three months?", "ar": "ماذا ستفعل في أشهرك الثلاثة الأولى؟", "required": true},
    {"key": "experience", "en": "Tell us about a time you led or organized something with other people.", "ar": "حدّثنا عن مرة قدت فيها عملًا أو نظّمته مع آخرين.", "required": true}
  ]$q$::jsonb,
  closes_at = '2026-12-17 23:59:00+03',
  second_reviewer = (
    select a.user_id from access.role_assignments a
    where a.role = seat.reviewer and a.scope_type = 'global'
      and (a.ends_at is null or a.ends_at > now())
    order by a.starts_at desc nulls last
    limit 1
  ),
  is_open = true
from seat
where o.role = seat.role and o.deleted_at is null;

select private.build_api();
