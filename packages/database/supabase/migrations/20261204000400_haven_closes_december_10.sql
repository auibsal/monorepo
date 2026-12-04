-- Haven's call is extended to Thu Dec 10, 2026, 11:59 p.m. Baghdad time
-- (the owner, Dec 4; decisions.md, Qirtas). One call stays open at a time,
-- so Issue 1's open call opens the next day, Fri Dec 11. Writers hear by
-- Mon Dec 14, and Haven is still published Wed Dec 16.

update journal.calls c
set closes_at = timestamptz '2026-12-10 23:59:59+03',
    decisions_at = timestamptz '2026-12-14 12:00+03'
from journal.issues i
where c.issue_id = i.id and i.slug = 'haven';

update journal.calls c
set opens_at = timestamptz '2026-12-11 00:00+03'
from journal.issues i
where c.issue_id = i.id and i.slug = 'edition-1'
  and c.opens_at = timestamptz '2026-12-07 00:00+03';
