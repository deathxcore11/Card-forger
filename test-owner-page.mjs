// cardstashy.com/owner: the same words and Copy for Claude text as the app (OwnerReportsTest.kt, native db31bad35),
// with the app test's exact inputs, so the two never drift apart.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { copyGroup, copyReport, where, ago, split, ordered, reason, shares } from './owner/owner-data.js';
const now = Date.parse('2026-12-07T22:00:00Z'), zone = 'America/New_York';
const g = {key:'k',app:'native',message:'TypeError: x is null',count:17,firstSeen:'2026-12-07T14:40:00Z',lastSeen:'2026-12-07T21:48:00Z',isNew:true,seen:false,
 split:[{app:'native',platform:'android',version:'0.4.120',count:14},{app:'app',platform:'web',version:'4.3.238',count:3}],
 newest:{at:'2026-12-07T21:48:00Z',app:'native',platform:'android',version:'0.4.120',screen:'Collection › Lightning Bolt',device:'Samsung SM-F946U · Android 14',trail:['Collection','Lightning Bolt','Add copy'],stack:'TypeError: x is null\n at a (b.js:1)'}};
assert.equal(copyGroup(g, now, zone), 'Error: TypeError: x is null\nTimes: 17 (App 0.4.120 ×14 · Website 4.3.238 ×3)\nFirst seen: Today 9:40 AM · Last seen: 12 min ago\n' +
 'Newest: App 0.4.120 · android · Samsung SM-F946U · Android 14\nScreen: Collection › Lightning Bolt\nLast taps: Collection › Lightning Bolt › Add copy\nStack:\nTypeError: x is null\n at a (b.js:1)');
assert.equal(where(g), 'App 0.4.120 · Collection');
const r = {id:'r-1',at:'2026-12-07T19:00:00Z',reason:'requests',note:'Six requests today.',source:'request',targetId:'u-2',targetUsername:'cardflip_4u',
 reporterUsername:'mossy_deck',reporterBlocked:true,otherReports:1,snapshot:{username:'cardflip_4u',display_name:'Card Flip',bio:'trading cheap',items:[{kind:'binder',title:'For trade'},{kind:'deck',title:'Mono Red'}]}};
assert.equal(copyReport(r, now, zone), 'Player report: cardflip_4u (u-2)\nReason: Unwanted or repeated friend requests\nReported by mossy_deck from a friend request, 3 h ago. They also blocked them.\n' +
 'Note: Six requests today.\nProfile when reported: Card Flip / cardflip_4u\nBio: trading cheap\nShares: Binder “For trade” · Deck “Mono Red”\nOther reports this year: 1\nReport id: r-1');
// A deleted account, no note, nothing shared, from a profile.
assert.equal(copyReport({id:5,at:'2026-12-03T10:00:00Z',reason:'other',source:'profile',targetId:'u-9',reporterBlocked:false,otherReports:0,snapshot:{}}, now, zone),
 'Player report: deleted account (u-9)\nReason: Something else\nReported by deleted account from their profile, 3 Dec.\nProfile when reported: - / -\nBio: -\nShares: -\nOther reports this year: 0\nReport id: 5');
assert.equal(ago('2026-12-07T21:59:50Z', now, zone), '1 min ago'); assert.equal(ago('2026-12-07T16:01:00Z', now, zone), '5 h ago'); assert.equal(ago('bad', now, zone), '');
assert.equal(split({split:'x'}), ''); assert.equal(reason('match'), 'Bad behaviour in a match'); assert.equal(shares({items:'x'}), '');
assert.deepEqual(ordered([{key:'a',seen:true},{key:'b'},{key:'c',seen:true},{key:'d',seen:false}]).map(x => x.key), ['b','d','a','c'], 'unseen first, server order kept');
// The page is owner-only on the server; it never ships the list in its HTML, stays out of search, and the shell cache leaves it alone.
const html = readFileSync('owner/index.html', 'utf8');
assert.match(html, /<meta name="robots" content="noindex">/); assert.match(html, /src="\.\/owner\.js"/);
assert.doesNotMatch(readFileSync('owner/owner.js', 'utf8'), /innerHTML\s*=\s*[^;]*\$\{(?!esc\()[a-z]+\.(message|note|bio|stack)/i, 'player and error text is escaped');
console.log('PASS: owner page words and Copy for Claude text match the app exactly; deleted accounts, empty notes and bad data handled; unseen first; noindex.');
