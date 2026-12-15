-- Owner page (20261207230000_owner_reports.sql): only the owner reads errors and player reports; grouping,
-- "new" and "seen", closing reports, and the 90-day / 1-year clean-up. Synthetic accounts only; always rolls back.
begin;
create temporary table owner_test_ids(n integer primary key, id uuid not null, uname text);
insert into owner_test_ids select g, gen_random_uuid() from generate_series(1,6) g;
grant select on owner_test_ids to authenticated;
insert into auth.users(id,email,is_anonymous) select id,'qa-o'||n||'-'||id||'@example.invalid',false from owner_test_ids;
update public.profiles p set username='qa_o'||t.n||'_'||substr(replace(t.id::text,'-',''),1,12) from owner_test_ids t where p.id=t.id;
update owner_test_ids t set uname=p.username from public.profiles p where p.id=t.id;
create function pg_temp.assert_true(ok boolean,message text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAILED: %',message;end if;end$$;
create function pg_temp.uid(k integer) returns uuid language sql stable as $$select id from owner_test_ids where n=k$$;
create function pg_temp.own(who integer, action text, payload jsonb default '{}') returns jsonb language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',coalesce(pg_temp.uid(who)::text,''),true); return public.owner_reports(action,payload); end $$;
create function pg_temp.grp(r jsonb, msg text) returns jsonb language sql as $$select g from jsonb_array_elements(r->'groups') g where g->>'message'=msg$$;

-- Account 1 is the owner for this test. Everything else is set up as the database itself.
insert into community_private.owners(user_id) values(pg_temp.uid(1));
delete from public.app_errors;
delete from community_private.reports;
insert into public.app_errors(created_at,app,version,platform,screen,message,stack,trail,device) values
 (now()-interval '10 minutes','native','0.4.120','android','Collection','Crash A','stack A newest','["Collection","Add copy"]','Samsung SM-F946U Android 14'),
 (now()-interval '2 hours','native','0.4.120','android','Collection','Crash A','stack A older','[]','AYN Thor Android 13'),
 (now()-interval '3 hours','app','4.3.238','web','value','Crash A','stack A web','[]','1280x720 Chrome'),
 (now()-interval '3 days','native','0.4.119','android','Collection','Crash A','stack A old','[]','old device'),
 (now()-interval '1 hour','app','4.3.238','web','value','Crash B','stack B','[]','phone'),
 (now()-interval '30 hours','app','4.3.238','web','value','Crash C, yesterday only','stack C','[]','phone'),
 (now()-interval '89 days','app','4.3.200','web','value','Kept 89 days','s','[]','x'),
 (now()-interval '91 days','app','4.3.190','web','value','Gone after 90 days','s','[]','x');
insert into community_private.reports(reporter_id,target_id,reason,note,source,snapshot,created_at) values
 (pg_temp.uid(2),pg_temp.uid(3),'requests','Sent me six requests','request','{"username":"spammer"}',now()-interval '3 hours'),
 (pg_temp.uid(4),pg_temp.uid(3),'bio','rude bio','profile','{"username":"spammer"}',now()-interval '200 days'),
 (pg_temp.uid(5),pg_temp.uid(6),'other','old one','profile','{}',now()-interval '366 days');
insert into community_private.blocks(owner_id,target_id) values(pg_temp.uid(2),pg_temp.uid(3));
set local role authenticated;

-- Nobody but the owner, signed out included, and players never read the tables directly.
select pg_temp.assert_true(pg_temp.own(2,'errors')=jsonb_build_object('error','This page is only for the owner.'),'a player cannot open the owner page');
select pg_temp.assert_true(pg_temp.own(99,'reports')=jsonb_build_object('error','This page is only for the owner.'),'signed out cannot open it');
do $$begin perform count(*) from community_private.error_seen; raise exception 'FAILED: a player read error_seen';exception when insufficient_privilege then null;end$$;
do $$begin perform count(*) from community_private.owners; raise exception 'FAILED: a player read owners';exception when insufficient_privilege then null;end$$;

-- Errors from the last 24 hours, grouped by app and message, with the newest example.
do $$declare r jsonb:=pg_temp.own(1,'errors'); a jsonb:=pg_temp.grp(r,'Crash A'); b jsonb:=pg_temp.grp(r,'Crash B');begin
 perform pg_temp.assert_true(r->>'hours'='24','24 hours by default');
 perform pg_temp.assert_true(jsonb_array_length(r->'groups')=3,'three groups today: Crash A on the app, Crash A on the site, Crash B; got '||jsonb_array_length(r->'groups'));
 perform pg_temp.assert_true((a->>'count')::int=2 and a->>'app'='native','the app''s Crash A happened twice today (the 3-day-old one is not counted)');
 perform pg_temp.assert_true(a->'newest'->>'stack'='stack A newest' and a->'newest'->>'device'='Samsung SM-F946U Android 14' and a->'newest'->'trail'=jsonb_build_array('Collection','Add copy'),'newest example is the latest one');
 perform pg_temp.assert_true((a->>'isNew')::boolean=false,'Crash A on the app is not new: first seen 3 days ago');
 perform pg_temp.assert_true((b->>'isNew')::boolean=true,'Crash B is new today');
 perform pg_temp.assert_true(a->'split'=jsonb_build_array(jsonb_build_object('app','native','platform','android','version','0.4.120','count',2)),'version split');
 perform pg_temp.assert_true(pg_temp.grp(r,'Crash C, yesterday only') is null,'yesterday''s error is outside 24 hours');
 perform pg_temp.assert_true(r->'groups'->0->>'message'='Crash A' and (r->'groups'->0->>'count')::int=2,'most frequent first');
end$$;
select pg_temp.assert_true(jsonb_array_length(pg_temp.own(1,'errors','{"hours":48}')->'groups')=4,'48 hours includes yesterday');
select pg_temp.assert_true(pg_temp.own(1,'errors','{"hours":99999}')->>'hours'='720' and pg_temp.own(1,'errors','{"hours":"x"}')->>'hours'='24','hours are kept between 1 and 720');

-- Clean-up ran when the owner opened the page: 90 days for errors, one year for reports.
reset role;
select pg_temp.assert_true(not exists(select 1 from public.app_errors where message='Gone after 90 days'),'an error older than 90 days is deleted');
select pg_temp.assert_true(exists(select 1 from public.app_errors where message='Kept 89 days'),'an 89-day-old error is kept');
select pg_temp.assert_true(not exists(select 1 from community_private.reports where note='old one'),'a report older than a year is deleted');
set local role authenticated;

-- Summary for the Settings row, and Mark as seen until the next occurrence.
do $$declare s jsonb:=pg_temp.own(1,'summary'); key text:=pg_temp.grp(pg_temp.own(1,'errors'),'Crash B')->>'key';begin
 perform pg_temp.assert_true(s->>'groups'='3' and s->>'newGroups'='2' and s->>'unseenGroups'='3' and s->>'openReports'='2','summary counts: '||s::text);
 perform pg_temp.assert_true(pg_temp.own(1,'seen',jsonb_build_object('key',key))->>'saved'='true','mark as seen');
 perform pg_temp.assert_true((pg_temp.grp(pg_temp.own(1,'errors'),'Crash B')->>'seen')::boolean,'Crash B shows as seen');
 perform pg_temp.assert_true(pg_temp.own(1,'summary')->>'unseenGroups'='2','seen group leaves the count');
 perform pg_temp.assert_true(pg_temp.own(1,'seen','{"key":"nope"}')=jsonb_build_object('error','Pick an error group.'),'bad key refused');
end$$;
reset role;
insert into public.app_errors(created_at,app,version,platform,screen,message,stack,trail,device) values(now()+interval '1 second','app','4.3.238','web','value','Crash B','stack B again','[]','phone');
set local role authenticated;
select pg_temp.assert_true(not (pg_temp.grp(pg_temp.own(1,'errors'),'Crash B')->>'seen')::boolean,'a new occurrence after Mark as seen shows it again');

-- Open player reports with the snapshot, who reported, whether they blocked, and other reports on the same player.
do $$declare r jsonb:=pg_temp.own(1,'reports'); x jsonb;begin
 perform pg_temp.assert_true(jsonb_array_length(r->'reports')=2,'two open reports');
 x:=r->'reports'->0;
 perform pg_temp.assert_true(x->>'reason'='requests' and x->>'note'='Sent me six requests' and x->'snapshot'->>'username'='spammer','newest first, with note and snapshot');
 perform pg_temp.assert_true(x->>'reporterUsername'=(select uname from owner_test_ids where n=2) and x->>'targetUsername'=(select uname from owner_test_ids where n=3),'current usernames');
 perform pg_temp.assert_true((x->>'reporterBlocked')::boolean and (x->>'otherReports')::int=1,'blocked, and one other report on the same player');
 perform pg_temp.assert_true(pg_temp.own(1,'close',jsonb_build_object('id',x->>'id'))->>'saved'='true','close a report');
 perform pg_temp.assert_true(pg_temp.own(1,'close',jsonb_build_object('id',x->>'id'))=jsonb_build_object('error','That report is already closed or gone.'),'closing twice');
 perform pg_temp.assert_true(jsonb_array_length(pg_temp.own(1,'reports')->'reports')=1,'a closed report leaves the list');
 perform pg_temp.assert_true(pg_temp.own(2,'close',jsonb_build_object('id',x->>'id'))=jsonb_build_object('error','This page is only for the owner.'),'a player cannot close reports');
end$$;
select pg_temp.assert_true(pg_temp.own(1,'explode')=jsonb_build_object('error','Unknown action.'),'unknown action');
select 'PASS: owner-only errors and player reports, 24-hour groups with newest example, new and seen, close, 90-day and 1-year clean-up' as result;
rollback;
