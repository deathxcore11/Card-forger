// Review desk item 5 (14 Dec, fresh check of the opening at phone size): the camera passed through the sinking face as it fell into the run camera,
// the face's top was cut at the landing, and the rider rode out on top of the face. The plan now: the camera falls in only once the face is half down,
// swings out to the side as the card rides out (and looks only halfway to the rider, so the face keeps its top), and the place name and skip hint sit off the face.
import { test } from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { mouthTimeline, camAt, faceAt } from '../src/view/mouthplan.js';

test('the camera starts to fall in only when the face is at least half down, and ends after it is gone', () => {
  for (const id of ['mouth-wend-m', 'mouth-senna-n', 'mouth-wend-e']) { const T = mouthTimeline(id);
    for (let t = 0; t <= T.end; t += 0.01) if (camAt(t, T, false).fall > 0.001) assert.ok(faceAt(t, T, false).up <= 0.5, id + ' falls while the face stands at ' + t.toFixed(2));
    assert.ok(faceAt(T.end, T, false).up === 0, id + ' the face is gone at the end'); }
});
test('at the landing the camera stands out to the side and looks only halfway to the rider', () => {
  const T = mouthTimeline('mouth-wend-m'), c = camAt(T.land + 0.3, T, false);
  assert.ok(c.side >= 4.5, 'out to the side'); assert.ok(c.look <= 0.5, 'the face keeps its top in frame'); assert.ok(c.d >= 6.5, 'far enough back for the whole face');
});
test('the place name and the skip hint sit off the middle of the screen', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /body\.mouthOn #mouthName \{[^}]*left:[^}]*bottom:/); assert.match(html, /body\.mouthOn #mouthSkip \{[^}]*right:/);
});
