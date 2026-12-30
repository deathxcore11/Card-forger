import assert from 'node:assert/strict';
import { ANDROID_BETA, androidBetaDownload } from './android-beta.js';
// An APK over Cloudflare's 25 MiB static limit is served by the Worker from its committed parts, in order.
const parts = [new Uint8Array([1, 2, 3]), new Uint8Array([4, 5])], asked = [];
const env = { ASSETS: { fetch: async request => { const path = new URL(request.url).pathname; asked.push(path); const n = Number(path.match(/\.part(\d+)$/)?.[1]); return parts[n - 1] ? new Response(parts[n - 1]) : new Response('missing', { status: 404 }); } } };
const url = 'https://cardstashy.com' + ANDROID_BETA.href;
const sample = { ...ANDROID_BETA, bytes: parts.reduce((n, part) => n + part.length, 0) };
const response = await androidBetaDownload(new Request(url), env, sample);
assert.equal(response.status, 200);
assert.equal(response.headers.get('Content-Type'), 'application/vnd.android.package-archive');
assert.equal(response.headers.get('Content-Length'), String(sample.bytes));
assert.deepEqual([...new Uint8Array(await response.arrayBuffer())], [1, 2, 3, 4, 5]);
assert.deepEqual(asked, [ANDROID_BETA.href + '.part1', ANDROID_BETA.href + '.part2', ANDROID_BETA.href + '.part3']);
const head = await androidBetaDownload(new Request(url, { method: 'HEAD' }), env);
assert.equal(head.body, null); assert.equal(head.headers.get('Content-Length'), String(ANDROID_BETA.bytes));
assert.equal(await androidBetaDownload(new Request(url, { method: 'POST' }), env), null);
assert.equal(await androidBetaDownload(new Request(url), { ASSETS: { fetch: async () => new Response('', { status: 404 }) } }), null);
// A smaller final part, uneven chunk boundaries and assets without a Content-Length.
const apk = Uint8Array.from({ length: 11 }, (_, i) => i);
const record = { href: '/downloads/cardstashy-native-test-1.2.3.apk', bytes: apk.length, sha256: 'b'.repeat(64) };
const files = [apk.slice(0, 4), apk.slice(4, 9), apk.slice(9)];
const etag = '"' + record.sha256 + '"';
async function download(range, { sized = true, method = 'GET', validator, missing } = {}) {
  const calls = [], pulled = [], cancelled = [];
  const assets = { async fetch(request) {
    assert.equal(request.method, 'GET');
    assert.equal(request.headers.get('Range'), null, 'ASSETS gets the complete individual part');
    const path = new URL(request.url).pathname, n = calls.length + 1;
    assert.equal(path, record.href + '.part' + n);
    calls.push(n);
    const bytes = files[n - 1];
    if (!bytes || missing === n) return new Response('missing', { status: 404 });
    let i = 0;
    const body = new ReadableStream({
      pull(controller) {
        if (i >= bytes.length) return controller.close();
        pulled.push(n);
        controller.enqueue(bytes.slice(i, i + 2));
        i += 2;
      },
      cancel() { cancelled.push(n); },
    }, { highWaterMark: 0 });
    return new Response(body, { headers: sized ? { 'Content-Length': String(bytes.length) } : {} });
  } };
  const headers = { Range: range, ...(validator ? { 'If-Range': validator } : {}) };
  const result = await androidBetaDownload(new Request('https://cardstashy.com' + record.href, { method, headers }), { ASSETS: assets }, record);
  return { result, calls, pulled, cancelled };
}
async function partial(range, start, end, options) {
  const trace = await download(range, options), r = trace.result;
  assert.equal(r.status, 206, range);
  assert.equal(r.headers.get('Accept-Ranges'), 'bytes');
  assert.equal(r.headers.get('Content-Length'), String(end - start + 1));
  assert.equal(r.headers.get('Content-Range'), 'bytes ' + start + '-' + end + '/' + apk.length);
  assert.equal(r.headers.get('ETag'), etag);
  assert.deepEqual(new Uint8Array(await r.arrayBuffer()), apk.slice(start, end + 1));
  assert.equal(trace.calls.length, end < 4 ? 1 : end < 9 ? 2 : 3, 'stop after the last requested byte');
  return trace;
}
for (const sized of [true, false]) {
  // The native updater keeps its existing prefix and appends just this response on HTTP 206.
  for (let n = 0; n < apk.length; n++) await partial('bytes=' + n + '-', n, 10, { sized });
  await partial('bytes=0-0', 0, 0, { sized });
  await partial('bytes=2-6', 2, 6, { sized });
  await partial('bytes=4-8', 4, 8, { sized });
  await partial('bytes=8-999', 8, 10, { sized });
  await partial('bytes=-2', 9, 10, { sized });
  await partial('bytes=-100', 0, 10, { sized });
}
const tail = await partial('bytes=10-', 10, 10, { validator: etag });
assert.deepEqual(tail.cancelled.slice(0, 2), [1, 2]);
assert.deepEqual(tail.pulled, [3], 'skip prior parts without reading their bodies');
const streaming = await download('bytes=1-10');
const reader = streaming.result.body.getReader();
assert.deepEqual((await reader.read()).value, apk.slice(1, 2));
assert.deepEqual(streaming.calls, [1], 'the client receives the first chunk before the next part is fetched');
await reader.cancel();
for (const range of ['bytes=12-', 'bytes=11-11', 'bytes=4-1', 'bytes=-0']) {
  const { result, calls } = await download(range);
  assert.equal(result.status, 416);
  assert.equal(result.headers.get('Content-Range'), 'bytes */11');
  assert.equal(result.body, null);
  assert.deepEqual(calls, [1]);
}
// A cancelled but complete .part from an older Android app needs a full 200 to avoid a retry loop.
for (const [range, validator] of [['bytes=11-'], ['bytes=2-', '"older"'], ['bytes=1-3,6-8'], ['unknown=2-']]) {
  const { result } = await download(range, { validator });
  assert.equal(result.status, 200);
  assert.equal(result.headers.get('Content-Range'), null);
  assert.equal(result.headers.get('Content-Length'), String(apk.length));
  assert.deepEqual(new Uint8Array(await result.arrayBuffer()), apk);
}
const info = await download('bytes=3-', { method: 'HEAD' });
assert.equal(info.result.status, 200);
assert.equal(info.result.headers.get('Content-Length'), String(apk.length));
assert.equal(info.result.headers.get('Accept-Ranges'), 'bytes');
assert.equal(info.result.body, null);
assert.deepEqual(info.pulled, []);
const broken = await download('bytes=1-', { missing: 2 });
await assert.rejects(broken.result.arrayBuffer(), /Missing APK part 2/);

// Cloudflare sets Content-Length from the FixedLengthStream, not the explicit header.
const original = globalThis.FixedLengthStream;
try {
  let declared;
  globalThis.FixedLengthStream = class extends TransformStream {
    constructor(size) {
      let received = 0;
      super({
        transform(chunk, ctl) { received += chunk.byteLength; ctl.enqueue(chunk); },
        flush() { assert.equal(received, size); },
      });
      declared = size;
    }
  };
  await partial('bytes=2-9', 2, 9);
  assert.equal(declared, 8);
  await partial('bytes=9-', 9, 10);
  assert.equal(declared, 2);
  const full = await download('bytes=11-');
  assert.deepEqual(new Uint8Array(await full.result.arrayBuffer()), apk);
  assert.equal(declared, apk.length);
} finally {
  if (original === undefined) delete globalThis.FixedLengthStream;
  else globalThis.FixedLengthStream = original;
}
console.log('PASS: Android APKs stream in part order and resume with the exact requested bytes.');
