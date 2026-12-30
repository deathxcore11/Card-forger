// Validate the package a native client actually receives through the Worker, including resumed transfers.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Readable} from 'node:stream';
import worker from './worker.js';
import {APP_VERSION} from './config.js';
import {ANDROID_NATIVE_TEST, PREVIOUS_NATIVE_TEST} from './android-beta.js';

const origin = 'https://cardstashy.com';
const env = { ASSETS: {async fetch(request) {
  const path = '.' + new URL(request.url).pathname;
  assert.match(path, /^\.\/downloads\/cardstashy-native-test-[\d.]+\.apk\.part\d+$/);
  if (!fs.existsSync(path)) return new Response(null, {status:404});
  const bytes = fs.statSync(path).size;
  assert.ok(bytes > 0 && bytes <= 25 * 1048576);
  return new Response(Readable.toWeb(fs.createReadStream(path)), {headers:{'Content-Length':String(bytes)}});
}}};
const get = (path, init) => worker.fetch(new Request(origin+path,init),env,{waitUntil(){}});
const feed = await get('/api/releases/current');
assert.match(feed.headers.get('cache-control'),/no-store/);
const release = await feed.json(), apk = release.nativeTest;
assert.equal(release.webVersion,APP_VERSION);
assert.equal(apk.href,ANDROID_NATIVE_TEST.href);
assert.equal(apk.versionCode,ANDROID_NATIVE_TEST.versionCode);
assert.ok(apk.versionCode > PREVIOUS_NATIVE_TEST.versionCode);
assert.equal(apk.href,'/downloads/cardstashy-native-test-'+apk.version+'.apk');
assert.ok(apk.notes.length && apk.notes.every(n=>n.line && n.tag));
assert.match(apk.sha256,/^[a-f0-9]{64}$/);
const head = await get(apk.href,{method:'HEAD'});
assert.equal(head.status,200);
assert.equal(+head.headers.get('content-length'),apk.bytes);
assert.match(head.headers.get('content-type'),/android.package-archive/);
async function verify(start){
  const response=await get(apk.href,start?{headers:{Range:'bytes='+start+'-'}}:{});
  assert.equal(response.status,start?206:200);
  assert.equal(+response.headers.get('content-length'),apk.bytes-start);
  const digest=createHash('sha256');
  if(start)for await(const block of fs.createReadStream('.'+apk.href+'.part1',{start:0,end:start-1}))digest.update(block);
  let bytes=start;
  for await(const block of response.body){digest.update(block);bytes+=block.length;}
  assert.equal(bytes,apk.bytes);
  assert.equal(digest.digest('hex'),apk.sha256);
}
await verify(0);
await verify(Math.max(1,fs.statSync('.'+apk.href+'.part1').size-701));
console.log('PASS',release.id,apk.versionCode,apk.bytes,apk.sha256,'Worker feed, full APK and resumed APK');
