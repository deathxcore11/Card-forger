// A skinned, animated creature from a GLB (src/view/creature.js): a small GLB reader (no loader library) and the shared rig it builds. View only: nothing here feeds the sim.
// (The skinned duelist GLBs and their clip state machine are gone: every duelist is its baked d2- model, src/view/actors.js.)
const T = window.THREE;

// ------------------------------------------------------------------ GLB reader
const COMP = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

export function parseGlb(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('not a GLB');
  let o = 12, json = null, bin = null;
  while (o < buf.byteLength) { const len = dv.getUint32(o, true), type = dv.getUint32(o + 4, true); const chunk = buf.slice(o + 8, o + 8 + len); if (type === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(chunk)); else if (type === 0x004E4942) bin = chunk; o += 8 + len + ((4 - (len % 4)) % 4) * 0; }
  return { json, bin };
}
function accessor(glb, i) {
  const a = glb.json.accessors[i], v = glb.json.bufferViews[a.bufferView], Ctor = COMP[a.componentType], n = NCOMP[a.type], off = (v.byteOffset || 0) + (a.byteOffset || 0);
  const stride = v.byteStride && v.byteStride !== Ctor.BYTES_PER_ELEMENT * n ? v.byteStride : 0, out = new Ctor(a.count * n);
  if (!stride) { out.set(new Ctor(glb.bin.slice(off, off + a.count * n * Ctor.BYTES_PER_ELEMENT))); }
  else { const dv = new DataView(glb.bin); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const at = off + k * stride + c * Ctor.BYTES_PER_ELEMENT; out[k * n + c] = a.componentType === 5126 ? dv.getFloat32(at, true) : a.componentType === 5125 ? dv.getUint32(at, true) : a.componentType === 5123 ? dv.getUint16(at, true) : dv.getUint8(at); } }
  return out;
}
const clean = s => String(s).replace(/[^A-Za-z0-9_]/g, '_');                       // three reserves . : / [ ] in track names


// Reads the animations of a GLB into AnimationClips. The hips lose their sideways and forward travel so the game, not the clip, moves the duelist.
export function readClips(glb, names) {
  const J = glb.json, hips = J.nodes.findIndex(n => /hips/i.test(n.name || '')), clips = new Map();
  for (const an of J.animations || []) {
    const tracks = [];
    for (const ch of an.channels) {
      const s = an.samplers[ch.sampler], times = accessor(glb, s.input), vals = accessor(glb, s.output), nm = names[ch.target.node];
      if (ch.target.path === 'translation') { const v = Float32Array.from(vals); if (ch.target.node === hips) for (let k = 0; k < v.length; k += 3) { v[k] = vals[0]; v[k + 2] = vals[2]; } tracks.push(new T.VectorKeyframeTrack(nm + '.position', times, v)); }
      else if (ch.target.path === 'rotation') tracks.push(new T.QuaternionKeyframeTrack(nm + '.quaternion', times, vals));
      else if (ch.target.path === 'scale') tracks.push(new T.VectorKeyframeTrack(nm + '.scale', times, vals));
    }
    clips.set(an.name, new T.AnimationClip(an.name, -1, tracks));
  }
  return clips;
}
export function cleanNames(J) { const names = J.nodes.map((n, i) => clean(n.name || 'node' + i)), seen = new Set(); names.forEach((n, i) => { let m = n, k = 1; while (seen.has(m)) m = n + '_' + (k++); names[i] = m; seen.add(m); }); return names; }
// speed a clip up or down to a new length (a Meshy clip came out 1.97 s long and the game wants 0.9 s)
export function retime(clip, seconds) { const k = seconds / clip.duration; for (const tr of clip.tracks) for (let i = 0; i < tr.times.length; i++) tr.times[i] *= k; clip.duration = seconds; return clip; }


// A small detached piece (a hair clip, a quill, a buckle) must move as one rigid thing with the bone it mostly belongs to. Meshy leaves a little
// weight on the arm or the shoulder, so the piece wobbles when she reaches. Find each small island of the mesh and give all of it to its main bone.
export function snapSmallIslands(geo, maxTris = 80, minShare = 0.6) {
  const pos = geo.attributes.position, idx = geo.index.array, sj = geo.attributes.skinIndex, sw = geo.attributes.skinWeight;
  const id = new Map(), rep = new Uint32Array(pos.count); for (let i = 0; i < pos.count; i++) { const k = pos.getX(i).toFixed(4) + ',' + pos.getY(i).toFixed(4) + ',' + pos.getZ(i).toFixed(4); if (!id.has(k)) id.set(k, id.size); rep[i] = id.get(k); }
  const par = new Uint32Array(id.size); for (let i = 0; i < par.length; i++) par[i] = i; const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let t = 0; t < idx.length; t += 3) { par[find(rep[idx[t + 1]])] = find(rep[idx[t]]); par[find(rep[idx[t + 2]])] = find(rep[idx[t]]); }
  const isl = new Map(); for (let t = 0; t < idx.length; t += 3) { const r = find(rep[idx[t]]); let o = isl.get(r); if (!o) isl.set(r, o = { tris: 0, verts: new Set() }); o.tris++; for (let k = 0; k < 3; k++) o.verts.add(idx[t + k]); }
  let snapped = 0;
  for (const o of isl.values()) {
    if (o.tris > maxTris) continue; const share = new Map(); for (const v of o.verts) for (let k = 0; k < 4; k++) { const w = sw.array[v * 4 + k]; if (w > 0) share.set(sj.array[v * 4 + k], (share.get(sj.array[v * 4 + k]) || 0) + w); }
    let best = -1, bw = 0; for (const [j, w] of share) if (w > bw) { bw = w; best = j; } if (best < 0 || bw / o.verts.size < minShare) continue;
    for (const v of o.verts) { sj.setXYZW(v, best, 0, 0, 0); sw.setXYZW(v, 1, 0, 0, 0); } snapped++;
  }
  return snapped;
}

// The Carved Cards re-bake: de-index the first primitive so every triangle has its own three vertices (position, skin index, skin weight copied), give them the triangle's colour from the face colour list
// (palette hex list plus one byte per triangle, in index-buffer order), flat normals for the light, and smoothed 'hnormal' for the outline hulls (flat normals would crack them open).
function faceColourMesh(glb, p, fc) {
  const at = p.attributes, pos = accessor(glb, at.POSITION), idx = accessor(glb, p.indices), jt = accessor(glb, at.JOINTS_0), wt = accessor(glb, at.WEIGHTS_0), col = Uint8Array.from(atob(fc.index), c => c.charCodeAt(0)), nT = idx.length / 3;
  if (col.length !== nT) { console.warn('face colour list has ' + col.length + ' faces, the model has ' + nT + ': using the texture'); return null; }
  const pal = fc.palette.map(h => { const v = parseInt(String(h).replace('#', ''), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; });
  const P = new Float32Array(nT * 9), C = new Float32Array(nT * 9), Nf = new Float32Array(nT * 9), H = new Float32Array(nT * 9), SI = new Uint16Array(nT * 12), SW = new Float32Array(nT * 12), acc = new Float32Array(pos.length);
  for (let f = 0; f < nT; f++) {       // area-weighted vertex normals for the hulls
    const a = idx[f * 3], b = idx[f * 3 + 1], c = idx[f * 3 + 2], ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const k of [a, b, c]) { acc[k * 3] += nx; acc[k * 3 + 1] += ny; acc[k * 3 + 2] += nz; }
  }
  for (let f = 0; f < nT; f++) {
    const col3 = pal[Math.min(col[f], pal.length - 1)], tri = [idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]], a = tri[0], b = tri[1], c = tri[2];
    const ux = pos[b * 3] - pos[a * 3], uy = pos[b * 3 + 1] - pos[a * 3 + 1], uz = pos[b * 3 + 2] - pos[a * 3 + 2], vx = pos[c * 3] - pos[a * 3], vy = pos[c * 3 + 1] - pos[a * 3 + 1], vz = pos[c * 3 + 2] - pos[a * 3 + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 3; k++) {
      const v = tri[k], o = f * 9 + k * 3; P[o] = pos[v * 3]; P[o + 1] = pos[v * 3 + 1]; P[o + 2] = pos[v * 3 + 2]; C[o] = col3[0]; C[o + 1] = col3[1]; C[o + 2] = col3[2]; Nf[o] = nx; Nf[o + 1] = ny; Nf[o + 2] = nz;
      const al = Math.sqrt(acc[v * 3] ** 2 + acc[v * 3 + 1] ** 2 + acc[v * 3 + 2] ** 2) || 1; H[o] = acc[v * 3] / al; H[o + 1] = acc[v * 3 + 1] / al; H[o + 2] = acc[v * 3 + 2] / al;
      for (let j = 0; j < 4; j++) { SI[f * 12 + k * 4 + j] = jt[v * 4 + j]; SW[f * 12 + k * 4 + j] = wt[v * 4 + j]; }
    }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(Nf, 3)); g.setAttribute('hnormal', new T.BufferAttribute(H, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
  g.setAttribute('skinIndex', new T.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(SW, 4)); g.userData.faceColour = true; return g;
}
// Builds { root, clips: Map(name -> AnimationClip), bones: Map(name -> Bone), height } from a GLB buffer. texSize shrinks the texture (the file's is 2048 px or more).
// Two steps so a creature can be made many times cheaply: prepareRig reads the file once (async: the texture is decoded and shrunk once); instantiateRig then makes
// a new set of bones and a new skin that share the same geometry, material and texture (sync, so a monster can be made in the middle of a frame).
export async function prepareRig(buf, opts = {}) {
  const { texSize = 512 } = opts, glb = parseGlb(buf), J = glb.json, skin = J.skins && J.skins[0], names = cleanNames(J), meshes = [];
  for (let i = 0; i < J.nodes.length; i++) {
    if (J.nodes[i].mesh === undefined) continue;
    const p = J.meshes[J.nodes[i].mesh].primitives[0], at = p.attributes; let geo = new T.BufferGeometry();
    if (opts.facecol && meshes.length === 0 && p.indices !== undefined && at.JOINTS_0 !== undefined) { const fm = faceColourMesh(glb, p, opts.facecol); if (fm) { meshes.push({ node: i, geo: fm, material: actorLit(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide, skinning: true })) }); continue; } }       // a face colour list: no texture at all, one flat colour per triangle
    geo.setAttribute('position', new T.BufferAttribute(accessor(glb, at.POSITION), 3)); if (at.NORMAL !== undefined) geo.setAttribute('normal', new T.BufferAttribute(accessor(glb, at.NORMAL), 3)); else geo.computeVertexNormals();
    if (at.TEXCOORD_0 !== undefined) geo.setAttribute('uv', new T.BufferAttribute(accessor(glb, at.TEXCOORD_0), 2));
    if (at.JOINTS_0 !== undefined) { geo.setAttribute('skinIndex', new T.BufferAttribute(new Uint16Array(accessor(glb, at.JOINTS_0)), 4)); geo.setAttribute('skinWeight', new T.BufferAttribute(accessor(glb, at.WEIGHTS_0), 4)); }
    if (p.indices !== undefined) geo.setIndex(new T.BufferAttribute(accessor(glb, p.indices), 1));
    if (at.JOINTS_0 !== undefined && p.indices !== undefined) geo.userData.snapped = snapSmallIslands(geo);
    let map = null; const mat = J.materials && J.materials[p.material], tex = mat && mat.pbrMetallicRoughness && mat.pbrMetallicRoughness.baseColorTexture;
    if (tex !== undefined && J.images) {
      const im = J.images[J.textures[tex.index].source], v = J.bufferViews[im.bufferView], blob = new Blob([glb.bin.slice(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength)], { type: im.mimeType });
      const bmp = await createImageBitmap(blob), c = document.createElement('canvas'); c.width = c.height = texSize; c.getContext('2d').drawImage(bmp, 0, 0, texSize, texSize);
      map = new T.CanvasTexture(c); map.flipY = false;
    }
    if (!geo.attributes.hnormal) geo.setAttribute('hnormal', geo.attributes.normal);
    const material = actorLit(new T.MeshLambertMaterial(map ? { map, side: T.DoubleSide, skinning: true } : { color: 0xcccccc, side: T.DoubleSide, skinning: true }));          // three r128: a skinned material must say so
    meshes.push({ node: i, geo, material });
  }
  const ibm = skin ? accessor(glb, skin.inverseBindMatrices) : null;
  return { glb, J, skin, names, meshes, ibm, clips: readClips(glb, names) };
}
export function instantiateRig(prep, opts = {}) {
  const { J, skin, names, meshes, ibm } = prep, nodes = J.nodes, jointSet = new Set(skin ? skin.joints : []);
  const objs = nodes.map((n, i) => { const o = jointSet.has(i) ? new T.Bone() : new T.Object3D(); o.name = names[i]; if (n.matrix) new T.Matrix4().fromArray(n.matrix).decompose(o.position, o.quaternion, o.scale); else { if (n.translation) o.position.fromArray(n.translation); if (n.rotation) o.quaternion.fromArray(n.rotation); if (n.scale) o.scale.fromArray(n.scale); } return o; });
  nodes.forEach((n, i) => (n.children || []).forEach(c => objs[i].add(objs[c])));
  const root = new T.Group(); for (const ni of J.scenes[J.scene || 0].nodes) root.add(objs[ni]);
  let skinned = null;
  for (const m of meshes) {
    skinned = new T.SkinnedMesh(m.geo, m.material); skinned.frustumCulled = false; skinned.name = names[m.node]; objs[m.node].add(skinned);
    if (skin) { root.updateMatrixWorld(true); const inv = skin.joints.map((_, k) => new T.Matrix4().fromArray(ibm, k * 16)); skinned.bind(new T.Skeleton(skin.joints.map(j => objs[j]), inv), skinned.matrixWorld); }
  }
  const clips = new Map(prep.clips);                                                // shared clip objects: they address bones by name, so any instance can play them
  const box = new T.Box3().setFromObject(root);
  return { root, clips, height: box.max.y - box.min.y, skinned };
}
export async function buildRig(buf, opts = {}) { return instantiateRig(await prepareRig(buf, opts), opts); }

import { actorLit } from './engine.js';

// the face colour list lives beside the model (model.glb -> model.facecol.json); a model without one keeps its texture
export async function loadFaceColours(url) { try { const r = await fetch(url.replace(/\.glb$/, '.facecol.json'), { cache: 'no-store' }); return r.ok ? await r.json() : null; } catch (e) { return null; } }
