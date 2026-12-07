-- Report a player, username-only lookup and friend-request limits (20261207220000_community_reports_and_limits.sql).
-- Synthetic accounts only. Always roll back, including their trigger-created profiles.
begin;
create temporary table report_test_ids(n integer primary key, id uuid not null, uname text);
insert into report_test_ids select g, gen_random_uuid() from generate_series(1,80) g;
grant select on report_test_ids to authenticated;
insert into auth.users(id,email,is_anonymous) select id,'qa-r'||n||'-'||id||'@example.invalid',false from report_test_ids;
update public.profiles p set username='qa_r'||t.n||'_'||substr(replace(t.id::text,'-',''),1,12), bio='fixture bio '||t.n from report_test_ids t where p.id=t.id;
update report_test_ids t set uname=p.username from public.profiles p where p.id=t.id;
create function pg_temp.assert_true(ok boolean,message text) returns void language plpgsql as $$begin if ok is distinct from true then raise exception 'FAILED: %',message;end if;end$$;
create function pg_temp.uid(k integer) returns uuid language sql stable as $$select id from report_test_ids where n=k$$;
create function pg_temp.act(who integer, action text, payload jsonb) returns jsonb language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',pg_temp.uid(who)::text,true); return public.community_action(action,payload); end $$;
set local role authenticated;

-- 1 and 2 are friends; 3 sent 1 a request; 4 is a stranger to 1.
select pg_temp.act(1,'request',jsonb_build_object('target',pg_temp.uid(2)));
select pg_temp.act(2,'accept',jsonb_build_object('target',pg_temp.uid(1)));
select pg_temp.act(3,'request',jsonb_build_object('target',pg_temp.uid(1)));
select pg_temp.assert_true(pg_temp.act(1,'report',jsonb_build_object('target',pg_temp.uid(4),'reason','name'))
 =jsonb_build_object('error','You can report friends and people who sent you a friend request.'),'a stranger cannot be reported');
select pg_temp.assert_true(pg_temp.act(1,'report',jsonb_build_object('target',pg_temp.uid(2),'reason','hacking'))
 =jsonb_build_object('error','Choose what is wrong.'),'only the five reasons are accepted');
select pg_temp.assert_true(pg_temp.act(3,'report',jsonb_build_object('target',pg_temp.uid(1),'reason','name'))
 =jsonb_build_object('error','You can report friends and people who sent you a friend request.'),'the sender of a request cannot report the person they asked');
select pg_temp.assert_true(pg_temp.act(1,'report',jsonb_build_object('target',pg_temp.uid(3),'reason','requests','source','request','note','  spam  '))->>'saved'='true','report from a request');
select pg_temp.assert_true(jsonb_array_length(pg_temp.act(1,'overview','{}')->'people')=1,'reporting a request declines it');
select pg_temp.act(2,'share',jsonb_build_object('item',jsonb_build_object('key','b1','kind','binder','game','mtg','title','For trade','cards','[]'::jsonb)));
select pg_temp.assert_true(pg_temp.act(1,'report',jsonb_build_object('target',pg_temp.uid(2),'reason','bio','block',true))->>'saved'='true','report a friend and block');
reset role;
select pg_temp.assert_true((select snapshot->'items' from community_private.reports where target_id=pg_temp.uid(2) and reason='bio')=jsonb_build_array(jsonb_build_object('kind','binder','title','For trade'))
 and (select snapshot->>'bio' from community_private.reports where target_id=pg_temp.uid(2) and reason='bio')='fixture bio 2','the snapshot keeps the bio and shared items (kind and title) under items');
set local role authenticated;
select pg_temp.assert_true(jsonb_array_length(pg_temp.act(1,'overview','{}')->'people')=0 and jsonb_array_length(pg_temp.act(1,'overview','{}')->'blocked')=1,'Also block removes the friend and blocks');
select pg_temp.assert_true(pg_temp.act(1,'report',jsonb_build_object('target',pg_temp.uid(2),'reason','other'))->>'saved'='true','a blocked account can still be reported');
do $$begin perform count(*) from community_private.reports; raise exception 'FAILED: a player read the reports';exception when insufficient_privilege then null;end$$;

-- Username only: an email never finds an account.
select pg_temp.assert_true(pg_temp.act(5,'lookup',jsonb_build_object('query',(select uname from report_test_ids where n=6)))->'person'->>'id'=pg_temp.uid(6)::text,'username lookup still works');
select pg_temp.assert_true(pg_temp.act(5,'lookup',jsonb_build_object('query','qa-r6-'||pg_temp.uid(6)||'@example.invalid')) ? 'error'
 and not pg_temp.act(5,'lookup',jsonb_build_object('query','qa-r6-'||pg_temp.uid(6)||'@example.invalid')) ? 'person','email lookup is off');

-- 20 new friend requests a day; resending a waiting one costs nothing.
do $$declare k integer; r jsonb;begin
 for k in 10..29 loop r:=pg_temp.act(7,'request',jsonb_build_object('target',pg_temp.uid(k))); perform pg_temp.assert_true(r->>'saved'='true','request '||k-9||' of 20'); end loop;
 perform pg_temp.assert_true(pg_temp.act(7,'request',jsonb_build_object('target',pg_temp.uid(10)))->>'saved'='true','resending a waiting request is free');
 perform pg_temp.assert_true(pg_temp.act(7,'request',jsonb_build_object('target',pg_temp.uid(30)))=jsonb_build_object('error','You have sent 20 friend requests today. Please try again tomorrow.'),'the 21st request today is refused');
end$$;

-- 10 reports a day.
do $$declare k integer;begin
 for k in 31..40 loop perform pg_temp.act(8,'block',jsonb_build_object('target',pg_temp.uid(k)));
  perform pg_temp.assert_true(pg_temp.act(8,'report',jsonb_build_object('target',pg_temp.uid(k),'reason','other'))->>'saved'='true','report '||k-30||' of 10'); end loop;
 perform pg_temp.act(8,'block',jsonb_build_object('target',pg_temp.uid(41)));
 perform pg_temp.assert_true(pg_temp.act(8,'report',jsonb_build_object('target',pg_temp.uid(41),'reason','other'))=jsonb_build_object('error','You have sent a lot of reports today. Please try again tomorrow.'),'the 11th report today is refused');
end$$;

-- At most 50 requests waiting at once.
reset role;
insert into community_private.friendships(low_id,high_id,sender,status)
 select least(pg_temp.uid(9),id),greatest(pg_temp.uid(9),id),pg_temp.uid(9),'pending' from report_test_ids where n between 42 and 79 union all
 select least(pg_temp.uid(9),id),greatest(pg_temp.uid(9),id),pg_temp.uid(9),'pending' from report_test_ids where n between 10 and 21;
set local role authenticated;
select pg_temp.assert_true(pg_temp.act(9,'request',jsonb_build_object('target',pg_temp.uid(80)))=jsonb_build_object('error','You have 50 friend requests waiting. Cancel some before sending more.'),'a 51st waiting request is refused');

-- What the owner reads: the profile as it looked, the reason, the note trimmed, where it came from.
reset role;
select pg_temp.assert_true((select count(*)=3 from community_private.reports where reporter_id=pg_temp.uid(1)),'three reports kept for 1');
select pg_temp.assert_true((select reason='requests' and source='request' and note='spam' and snapshot->>'relationship'='request' and snapshot->>'bio'='fixture bio 3' and status='open'
 from community_private.reports where reporter_id=pg_temp.uid(1) and target_id=pg_temp.uid(3)),'request report snapshot');
select pg_temp.assert_true((select bool_and(snapshot->>'username' like 'qa_r2_%') from community_private.reports where target_id=pg_temp.uid(2)),'friend report snapshot names them');
select 'PASS: report a friend, a request or a blocked account; strangers and senders refused; Also block; reports private; username-only lookup; 20 requests a day; 50 waiting; 10 reports a day' as result;
rollback;
