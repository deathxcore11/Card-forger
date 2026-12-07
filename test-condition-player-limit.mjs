// Launch limits for condition prices (owner's choice, 7 Dec 2026): each player
// may look up 20 NEW cards a day; cards already in the cache are free; the whole
// app may look up 600 new cards a day and 12,000 a month. Fails on the old code,
// which had no per-player count and counted requests, not cards.
import assert from 'node:assert/strict';
import {ConditionPriceCache} from './condition-cache.js';
import {conditionFeedRoute,conditionCaller,conditionOwner} from './condition-feed-route.js';
const originalFetch=globalThis.fetch,clock=Date.now,DAY=86400000;
let now=Date.UTC(2027,0,15,15,0,0);Date.now=()=>now;
const conditions=['Near Mint','Lightly Played','Moderately Played','Heavily Played','Damaged'];
const catalog=id=>({productId:id,productLineId:3,skus:conditions.map((condition,i)=>({sku:id*10+i,condition,variant:'Holofoil',language:'English'}))});
let calls=[];
globalThis.fetch=async(url,opts={})=>{
 calls.push(url);
 const details=String(url).match(/^https:\/\/mp-search-api\.tcgplayer\.com\/v2\/product\/(\d+)\/details$/);
 if(details)return Response.json(catalog(Number(details[1])));
 assert.equal(url,'https://mpgateway.tcgplayer.com/v1/pricepoints/marketprice/skus/search');
 return Response.json(JSON.parse(opts.body).skuIds.map(sku=>({skuId:sku,marketPrice:1+sku%10,calculatedAt:new Date(now-DAY).toISOString()})));
};
function storage(){const rows=new Map();let chain=Promise.resolve();const s={rows,get:async k=>structuredClone(rows.get(k)),put:async(k,v)=>rows.set(k,structuredClone(v)),delete:async k=>rows.delete(k),list:async({prefix})=>new Map([...rows].filter(([k])=>k.startsWith(prefix))),getAlarm:async()=>1,setAlarm:async()=>{},transaction:fn=>{const p=chain.then(()=>fn(s));chain=p.catch(()=>{});return p;}};return s;}
const env={TCGPLAYER_WEB_TEST:'true',CONDITION_DAILY_LIMIT:100000,CONDITION_MONTHLY_LIMIT:100000,CONDITION_MINUTE_LIMIT:100000};
const ask=(cache,product,{player='',owner=false,charged=false,fallback=false}={})=>cache.fetch(new Request('https://cache/?product='+product+'&category=3'+(fallback?'&fallback=1':''),{headers:{...(player?{'X-Condition-Player':player}:{}),...(owner?{'X-Condition-Owner':'verified'}:{}),...(charged?{'X-Condition-Charged':'1'}:{})}})).then(r=>r.json());
const A='u:00000000000000aa',B='u:00000000000000bb',G='ip:0000000000000c0c';
try{
 // 1. Twenty new cards each count once, however many requests each one takes.
 const s=storage(),cache=new ConditionPriceCache({storage:s},env);
 for(let i=0;i<20;i++){const r=await ask(cache,1000+i,{player:A});assert.equal(r.status,'available',`new card ${i+1} of 20`);assert.equal(r.playerCharged,true);}
 assert.equal(calls.length,40,'each new card took two requests (catalog and prices)');
 assert.equal(s.rows.get('cards').players[A],20,'but counted as one card each');
 assert.equal(s.rows.get('cards').daily,20);
 // 2. The 21st new card is refused before any provider request, with the time it opens again.
 calls=[];const refused=await ask(cache,1020,{player:A});
 assert.equal(refused.status,'rate_limited');assert.equal(refused.reason,'player_budget');assert.equal(calls.length,0,'no provider request after the daily 20');
 assert.equal(refused.nextRetryAt,Date.UTC(2027,0,16),'opens again at midnight UTC');
 // 3. Cards already in the cache stay free and are not counted.
 const again=await ask(cache,1005,{player:A});assert.equal(again.status,'available');assert.equal(again.playerCharged,undefined);assert.equal(calls.length,0);assert.equal(s.rows.get('cards').players[A],20);
 // 4. Another player is not affected by A's count.
 assert.equal((await ask(cache,1020,{player:B})).status,'available');assert.equal(s.rows.get('cards').players[B],1);
 // 5. When A is out of lookups, a card with saved prices still shows them as last known.
 now+=DAY+1;// a new UTC day: A has 20 again; spend them on new cards
 for(let i=0;i<20;i++)assert.equal((await ask(cache,2000+i,{player:A})).status,'available');
 calls=[];const stale=await ask(cache,1001,{player:A});
 assert.equal(stale.reason,'player_budget');assert.equal(stale.stale,true,'saved prices from yesterday still show');assert.equal(stale.data[0].variants.length,5);assert.equal(calls.length,0);
 // 6. The owner is never capped or counted.
 for(let i=0;i<3;i++)assert.equal((await ask(cache,3000+i,{owner:true,player:'u:00000000000000ff'})).status,'available');
 assert.equal(s.rows.get('cards').players['u:00000000000000ff'],undefined,'owner is not counted');
 // 7. The count resets each UTC day.
 now+=DAY;calls=[];assert.equal((await ask(cache,1001,{player:A})).status,'available','new day, A may look up again');assert.equal(s.rows.get('cards').players[A],1);

 // 8. The whole app: 600 new cards a day and 12,000 a month by default, set from wrangler.jsonc.
 const small={...env,CONDITION_CARD_DAILY_LIMIT:3,CONDITION_CARD_MONTHLY_LIMIT:5},t=storage(),total=new ConditionPriceCache({storage:t},small);
 for(let i=0;i<3;i++)assert.equal((await ask(total,4000+i,{player:'u:000000000000010'+i})).status,'available');
 calls=[];const day=await ask(total,4003,{player:'u:0000000000000200'});assert.equal(day.reason,'app_daily');assert.equal(calls.length,0);assert.equal(day.nextRetryAt,Date.UTC(2027,0,18));
 assert.equal((await ask(total,4003,{owner:true})).status,'available','the owner is not held by the app totals');
 now+=DAY;for(let i=0;i<2;i++)assert.equal((await ask(total,4010+i,{player:'u:000000000000030'+i})).status,'available');
 const month=await ask(total,4020,{player:'u:0000000000000400'});assert.equal(month.reason,'app_monthly');assert.equal(month.nextRetryAt,Date.UTC(2027,1,1),'opens again on the 1st');
 const defaults=storage(),plain=new ConditionPriceCache({storage:defaults},env);defaults.rows.set('cards',{day:new Date(now).toISOString().slice(0,10),month:new Date(now).toISOString().slice(0,7),daily:599,monthly:599,players:{}});
 assert.equal((await ask(plain,5000,{player:A})).status,'available','the 600th card of the day is allowed');
 assert.equal((await ask(plain,5001,{player:B})).reason,'app_daily','the 601st is not');
 defaults.rows.set('cards',{day:'2027-01-01',month:new Date(now).toISOString().slice(0,7),daily:0,monthly:12000,players:{}});
 assert.equal((await ask(plain,5002,{player:B})).reason,'app_monthly','12,000 a month by default');

 // 9. Two players asking for the same new card at once: one player's limit never becomes the other's answer.
 const u=storage(),shared=new ConditionPriceCache({storage:u},env);u.rows.set('cards',{day:new Date(now).toISOString().slice(0,10),month:new Date(now).toISOString().slice(0,7),daily:20,monthly:20,players:{[A]:20}});
 const [outA,inB]=await Promise.all([ask(shared,6000,{player:A}),ask(shared,6000,{player:B})]);
 assert.equal(outA.reason,'player_budget');assert.equal(inB.status,'available','B is not refused because A is out');
 const [first,second]=await Promise.all([ask(shared,6001,{player:B}),ask(shared,6001,{player:A})]);
 assert.equal(first.status,'available');assert.equal(second.status,'available','A gets the card B just looked up: it is shared, not a new lookup for A');
 assert.equal(u.rows.get('cards').players[A],20);

 // 10. The backup fill for the same card in the same visit is not a second card.
 const v=storage(),backed=new ConditionPriceCache({storage:v},{...env,JUSTTCG_API_KEY:'synthetic'});
 const savedFetch=globalThis.fetch;globalThis.fetch=async(url,opts)=>String(url).includes('api.justtcg.com')?Response.json({data:[{tcgplayerId:7000,variants:[]}]}):savedFetch(url,opts);
 try{
  assert.equal((await ask(backed,7000,{player:B})).playerCharged,true);
  await ask(backed,7000,{player:B,fallback:true,charged:true});assert.equal(v.rows.get('cards').players[B],1,'backup fill for the same card is not counted again');
  await ask(backed,7001,{player:B,fallback:true});assert.equal(v.rows.get('cards').players[B],2,'a fresh backup lookup is a new card');
 }finally{globalThis.fetch=savedFetch;}
 // 11. A forged player header is ignored: only the route's own format is accepted.
 const w=storage(),forged=new ConditionPriceCache({storage:w},env);await ask(forged,8000,{player:'u:not-a-real-code'});assert.deepEqual(w.rows.get('cards').players,{});

 // 12. Who counts as whom, from the route.
 const auth={SUPABASE_URL:'https://auth.example.test',SUPABASE_ANON_KEY:'public-key',CONDITION_OWNER_ID:'owner-id'};
 const user=identity=>async url=>{assert.equal(url,'https://auth.example.test/auth/v1/user');return Response.json(identity);};
 const req=(ip,token)=>new Request('https://app/api/prices/conditions',{headers:{...(ip?{'CF-Connecting-IP':ip}:{}),...(token?{Authorization:'Bearer '+token}:{})}});
 const confirmed={id:'player-1',email_confirmed_at:'2027-01-01',is_anonymous:false};
 const home=await conditionCaller(req('203.0.113.5','t'),auth,user(confirmed)),phone=await conditionCaller(req('198.51.100.9','t'),auth,user(confirmed));
 assert.match(home.player,/^u:[0-9a-f]{16}$/);assert.equal(home.player,phone.player,'a signed-in player counts as one, on any network');assert.equal(home.owner,false);
 assert(!home.player.includes('player-1'),'the account id is scrambled');
 const guest=await conditionCaller(req('203.0.113.5'),auth,()=>{throw Error('a guest needs no account check');});
 assert.match(guest.player,/^ip:[0-9a-f]{16}$/);assert.notEqual(guest.player,(await conditionCaller(req('203.0.113.6'),auth)).player);
 assert(!guest.player.includes('203'),'the address is scrambled');
 now+=DAY;assert.notEqual((await conditionCaller(req('203.0.113.5'),auth)).player,guest.player,'the address code changes every day');
 for(const identity of [{...confirmed,is_anonymous:true},{...confirmed,email_confirmed_at:null}])assert.match((await conditionCaller(req('203.0.113.5','t'),auth,user(identity))).player,/^ip:/,'guest and unconfirmed accounts count by address');
 assert.equal((await conditionCaller(req('203.0.113.5','t'),auth,async()=>new Response('',{status:401}))).player.slice(0,3),'ip:');
 const boss=await conditionCaller(req('203.0.113.5','t'),auth,user({...confirmed,id:'owner-id'}));assert.equal(boss.owner,true);
 assert.equal(await conditionOwner(req('203.0.113.5','t'),auth,user({...confirmed,id:'owner-id'})),true);
 assert.equal(await conditionOwner(req('203.0.113.5','t'),{...auth,CONDITION_OWNER_ID:''},()=>{throw Error('no owner set, no check');}),false);

 // 13. The real route: the player's code reaches the shared cache, a forged client header does not,
 // and the 21st new card shows a plain message with saved prices kept.
 const x=storage(),routed=new ConditionPriceCache({storage:x},env),seen=[];
 const routeEnv={...env,...auth,CONDITION_PRICES:{idFromName:n=>n,get:()=>({fetch:(u,o)=>{seen.push(o?.headers||{});return routed.fetch(new Request(u,o));}})}};
 const tcgdex=async(url,opts)=>{if(String(url).includes('/auth/v1/user'))return user(confirmed)(url,opts);const id=decodeURIComponent(String(url).split('/').pop());return Response.json({id,pricing:{tcgplayer:{holofoil:{productId:9000+Number(id.split('-')[1])}}}});};
 const open=(n,headers={})=>conditionFeedRoute(new URL('https://app/api/prices/conditions?game=ptcg&id=sv1-'+n+'&variant=holofoil'),routeEnv,null,tcgdex,{request:new Request('https://app/api/prices/conditions',{headers:{'CF-Connecting-IP':'203.0.113.5',Authorization:'Bearer t',...headers}})}).then(r=>r.json());
 for(let n=1;n<=20;n++)assert.equal((await open(n,n===1?{'X-Condition-Player':'u:00000000000000aa','X-Condition-Charged':'1','X-Condition-Owner':'verified'}:{})).status,'available');
 assert.equal(seen[0]['X-Condition-Player'],home.player,'the route sends the verified player code');assert.equal(seen[0]['X-Condition-Owner'],undefined,'client headers are not passed on');assert.equal(seen[0]['X-Condition-Charged'],undefined);
 const limited=await open(21);
 assert.equal(limited.status,'rate_limited');assert.equal(limited.reason,'player_budget');
 assert.equal(limited.notice,'You have looked up 20 new condition prices today. Saved prices still show, and you can look up more after midnight UTC.');
 assert.equal((await open(7)).status,'available','a card already looked up today still opens');
 console.log('PASS: 20 new condition-price cards a day per player (cached cards free, one count per card), 600 a day and 12,000 a month for the app, owner exempt, players kept apart in shared lookups, backup fill not counted twice, scrambled account and address codes, forged headers ignored, plain message with saved prices kept.');
}finally{globalThis.fetch=originalFetch;Date.now=clock;}
