// The current Android beta download. Settings links to it and the Worker forwards links to any
// earlier APK here, so a page cached before an update never offers a file that is gone.
import {RELEASE} from './release-record.js';
export const ANDROID_BETA = RELEASE.android;
// The native Play test build (separate package, installs beside the app). Each new native APK only changes
// href and bytes here; Settings and /downloads read its version from the file name, so they follow on their own.
export const PREVIOUS_NATIVE_TEST = { href: '/downloads/cardstashy-native-test-0.4.125.apk', bytes: 341815777, versionCode: 154, sha256: '331d27182861601833330a57520195daab72f8227ce4cd06208c95a46ae5a412' };
export const ANDROID_NATIVE_TEST = {
  "href": "/downloads/cardstashy-native-test-0.4.129.apk",
  "bytes": 111755440,
  "versionCode": 158,
  "sha256": "b13bb3d38613c019bb16b998e5eda54753da4add3bccb9e9a2e2a93e47b1bf30",
  "notes": [
    {
      "tag": "Home",
      "line": "The opening fan rotates through Magic, Pokémon and Yu-Gi-Oh! cards. Saved decks load into Quick Play without the jump that could freeze Home."
    },
    {
      "tag": "Matches",
      "line": "Controller targets, timed decisions and friend matches handle interruptions more reliably."
    },
    {
      "tag": "Decks",
      "line": "Play shows your full Trunk. Editing a deck while it saves keeps newer changes marked as unsaved."
    },
    {
      "tag": "Collection",
      "line": "Scans and saves stay with the right account. Backups are checked before restore, and interrupted purchases are easier to verify."
    }
  ]
};
export const nativeTestInfo = (record = ANDROID_NATIVE_TEST) => ({ href: record.href, bytes: record.bytes,
  ...(record.versionCode ? { versionCode: record.versionCode } : {}), ...(record.sha256 ? { sha256: record.sha256 } : {}),
  ...(record.notes?.length ? {notes:record.notes} : {}),
  version: (record.href.match(/cardstashy-native-test-(\d+\.\d+\.\d+)\.apk$/) || [])[1] || '' });
export const ANDROID_BETA_OLD_APK = /^\/downloads\/cardstashy-android-beta-\d+\.\d+\.\d+\.apk$/;

// Cloudflare serves a static file only up to 25 MiB, so a larger APK is committed in parts next to its
// download path (href + '.part1', '.part2', ...) and the Worker streams them back as the one file.
// Reached only when no single file sits at that path. The parts are byte ranges of the signed APK, so
// the download is exactly the file the release record sizes and hashes.
export async function androidBetaDownload(request, env, record = ANDROID_BETA) {
  if (!['GET', 'HEAD'].includes(request.method) || !env?.ASSETS) return null;
  const part = n => env.ASSETS.fetch(new Request(new URL(`${record.href}.part${n}`, request.url)));
  const first = await part(1);
  if (!first.ok) { await first.body?.cancel(); return null; }
  const headers = { 'Content-Type': 'application/vnd.android.package-archive', 'Content-Length': String(record.bytes), 'Accept-Ranges': 'bytes',
    'Content-Disposition': `attachment; filename="${record.href.split('/').pop()}"`, 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff' };
  if (/^[a-f0-9]{64}$/i.test(record.sha256 || '')) headers.ETag = '"' + record.sha256 + '"';
  if (request.method === 'HEAD') { await first.body?.cancel(); return new Response(null, { headers }); }
  const stream = bytes => typeof FixedLengthStream === 'function' ? new FixedLengthStream(bytes) : new TransformStream();
  // A stale If-Range, an unknown unit or a multipart request gets the ordinary complete file.
  const validator = request.headers.get('If-Range');
  const range = validator && validator !== headers.ETag ? null : /^bytes\s*=\s*(\d*)-(\d*)$/i.exec(request.headers.get('Range') || '');
  // Older Android builds can leave a complete .part on cancellation. A 200 for bytes=N-
  // makes those builds truncate and recover instead of repeatedly requesting past EOF.
  if (range && !(Number(range[1]) === record.bytes && !range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, record.bytes - Number(range[2]));
    const end = !range[1] || !range[2] ? record.bytes - 1 : Math.min(Number(range[2]), record.bytes - 1);
    if (start > end) {
      await first.body?.cancel();
      return new Response(null, { status: 416, headers: { 'Accept-Ranges': 'bytes', 'Content-Range': 'bytes */' + record.bytes, 'Cache-Control': 'no-store' } });
    }
    const length = end - start + 1;
    const { readable, writable } = stream(length);
    (async () => {
      try {
        let skip = start, left = length;
        for (let n = 1; left > 0; n++) {
          const response = n === 1 ? first : await part(n);
          if (!response.ok || !response.body) {
            await response.body?.cancel();
            throw Error('Missing APK part ' + n);
          }
          // Part sizes can differ. Cancel skipped parts at the headers, pipe whole parts
          // directly, and slice only boundary chunks. No Range ever goes to ASSETS.
          const size = response.headers.has('Content-Encoding') ? 0 : Number(response.headers.get('Content-Length'));
          if (size > 0 && skip >= size) {
            skip -= size;
            await response.body.cancel();
          } else if (!skip && size > 0 && size <= left) {
            await response.body.pipeTo(writable, { preventClose: true });
            left -= size;
          } else {
            const reader = response.body.getReader(), writer = writable.getWriter();
            try {
              while (left > 0) {
                const { value, done } = await reader.read();
                if (done) break;
                const offset = Math.min(skip, value.byteLength);
                skip -= offset;
                const chunk = value.subarray(offset, offset + left);
                if (chunk.byteLength) { await writer.write(chunk); left -= chunk.byteLength; }
              }
            } finally {
              writer.releaseLock();
              await reader.cancel().catch(() => {});
            }
          }
        }
        await writable.close();
      } catch (error) { await writable.abort(error).catch(() => {}); }
    })();
    return new Response(readable, { status: 206, headers: { ...headers, 'Content-Length': String(length),
      'Content-Range': 'bytes ' + start + '-' + end + '/' + record.bytes, 'Cache-Control': 'no-store' } });
  }
  const { readable, writable } = stream(record.bytes);
  (async () => {
    try {
      let n = 1, response = first;
      while (response.ok) { await response.body.pipeTo(writable, { preventClose: true }); response = await part(++n); }
      await response.body?.cancel();
      await writable.close();
    } catch (error) { await writable.abort(error).catch(() => {}); }
  })();
  return new Response(readable, { headers });
}
