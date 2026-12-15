-- Owner page (approved "Build as drawn" 7 Dec 2026 5:25 PM ET): one owner-only call for the app's
-- Settings > Account > Reports and the website's /owner page.
--   owner_reports('summary')            counts for the Settings row
--   owner_reports('errors', {hours})    error groups from the last 24 hours (1 to 720), newest example each
--   owner_reports('seen', {key})        marks one error group as seen
--   owner_reports('reports')            open player reports with the profile as it looked when reported
--   owner_reports('close', {id})        closes one report
-- Anyone else gets {error}. Clean-up, as the privacy policy says: errors after 90 days, reports a year after they
-- were made. It runs daily through pg_cron where the database has it, and every time the owner opens the page.
-- app_errors rows are never tied to an account (the site and the app send the public key), so none are shown as such.

create table if not exists community_private.owners (
 user_id uuid primary key references auth.users(id) on delete cascade
);
-- The site's owner (the same id as CONDITION_OWNER_ID in wrangler.jsonc). Skipped where that account doesn't exist.
insert into community_private.owners(user_id)
 select id from auth.users where id='94ea20a0-f250-4815-8391-de48dd14df98' on conflict do nothing;

create table if not exists community_private.error_seen (
 key text primary key check(length(key)=32),
 seen_at timestamptz not null default now()
);
alter table community_private.reports add column if not exists closed_at timestamptz;
alter table community_private.owners enable row level security;
alter table community_private.error_seen enable row level security;
revoke all on community_private.owners, community_private.error_seen from public,anon,authenticated;
-- Groups are keyed by app + message; this keeps "first seen" quick over the 90 days kept.
create index if not exists app_errors_group_idx on public.app_errors (md5(app||':'||message), created_at);

create or replace function community_private.clean_up() returns void
language sql security definer set search_path='' as $$
 delete from public.app_errors where created_at<now()-interval '90 days';
 delete from community_private.reports where created_at<now()-interval '1 year';
 delete from community_private.error_seen where seen_at<now()-interval '90 days';
$$;
revoke all on function community_private.clean_up() from public,anon,authenticated;

create or replace function public.owner_reports(action text, payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 me uuid:=auth.uid(); hours integer; since timestamptz; result jsonb; n integer;
begin
 if me is null or not exists(select 1 from community_private.owners where user_id=me) then
  return jsonb_build_object('error','This page is only for the owner.');
 end if;
 perform community_private.clean_up();
 hours:=least(greatest(coalesce(case when payload->>'hours' ~ '^\d{1,9}$' then (payload->>'hours')::integer end,24),1),720);
 since:=now()-make_interval(hours=>hours);

 if action in ('summary','errors') then
  with recent as (
   select e.*, md5(e.app||':'||e.message) as key from public.app_errors e where e.created_at>=since
  ), groups as (
   select r.key, min(r.app) as app, min(r.message) as message, count(*)::integer as count, max(r.created_at) as last_seen,
    (select min(a.created_at) from public.app_errors a where md5(a.app||':'||a.message)=r.key) as first_seen,
    (select jsonb_agg(jsonb_build_object('app',v.app,'platform',v.platform,'version',v.version,'count',v.n) order by v.n desc)
      from (select x.app,x.platform,x.version,count(*)::integer n from recent x where x.key=r.key group by 1,2,3) v) as split
   from recent r group by r.key
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'key',g.key,'app',g.app,'message',g.message,'count',g.count,'lastSeen',g.last_seen,'firstSeen',g.first_seen,
    'isNew',g.first_seen>=since,
    'seen',exists(select 1 from community_private.error_seen s where s.key=g.key and s.seen_at>=g.last_seen),
    'split',g.split,
    'newest',(select jsonb_build_object('at',x.created_at,'app',x.app,'platform',x.platform,'version',x.version,'screen',x.screen,
      'device',x.device,'trail',x.trail,'stack',x.stack) from recent x where x.key=g.key order by x.created_at desc, x.id desc limit 1)
   ) order by g.count desc, g.last_seen desc),'[]'::jsonb)
  into result from (select * from groups order by count desc, last_seen desc limit 50) g;
  if action='errors' then return jsonb_build_object('hours',hours,'groups',result); end if;
  select count(*) into n from community_private.reports where status='open';
  return jsonb_build_object('hours',hours,
   'groups',jsonb_array_length(result),
   'newGroups',(select count(*) from jsonb_array_elements(result) g where (g->>'isNew')::boolean),
   'unseenGroups',(select count(*) from jsonb_array_elements(result) g where not (g->>'seen')::boolean),
   'openReports',n);

 elsif action='seen' then
  if coalesce(payload->>'key','') !~ '^[0-9a-f]{32}$' then return jsonb_build_object('error','Pick an error group.'); end if;
  insert into community_private.error_seen(key) values(payload->>'key') on conflict(key) do update set seen_at=now();
  return jsonb_build_object('saved',true);

 elsif action='reports' then
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',r.id,'at',r.created_at,'reason',r.reason,'note',r.note,'source',r.source,'snapshot',r.snapshot,
    'targetId',r.target_id,'targetUsername',t.username,'reporterUsername',p.username,
    'reporterBlocked',exists(select 1 from community_private.blocks b where b.owner_id=r.reporter_id and b.target_id=r.target_id),
    'otherReports',(select count(*) from community_private.reports o where o.target_id=r.target_id and o.id<>r.id)
   ) order by r.created_at desc),'[]'::jsonb)
  into result
  from (select * from community_private.reports where status='open' order by created_at desc limit 100) r
  left join public.profiles t on t.id=r.target_id
  left join public.profiles p on p.id=r.reporter_id;
  return jsonb_build_object('reports',result);

 elsif action='close' then
  if coalesce(payload->>'id','') !~ '^\d{1,18}$' then return jsonb_build_object('error','Pick a report.'); end if;
  update community_private.reports set status='closed', closed_at=now() where id=(payload->>'id')::bigint and status='open';
  get diagnostics n=row_count;
  if n=0 then return jsonb_build_object('error','That report is already closed or gone.'); end if;
  return jsonb_build_object('saved',true);
 end if;
 return jsonb_build_object('error','Unknown action.');
end;
$$;
revoke all on function public.owner_reports(text,jsonb) from public,anon;
grant execute on function public.owner_reports(text,jsonb) to authenticated;

-- Daily clean-up even when nobody opens the page. Supabase offers pg_cron; a database without it skips this,
-- and the clean-up still runs whenever the owner opens the page.
do $cron$
begin
 if exists(select 1 from pg_available_extensions where name='pg_cron') then
  create extension if not exists pg_cron;
  execute $q$select cron.schedule('cardstashy-clean-up','17 4 * * *','select community_private.clean_up()')$q$;
 end if;
exception when others then
 raise notice 'Daily clean-up not scheduled (%); it still runs when the owner opens the page.', sqlerrm;
end
$cron$;
