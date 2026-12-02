// The run's opening (LOAD-08, DUEL-26): the player's own summoner's mouth rises behind the start ground, parts its lips on a turning vortex,
// the duelist rides out on the card, the lips close and the face sinks, and the camera falls in behind the rider. View only: the sim waits
// (Game.intro, src/sim/game.js) until this ends or is skipped. Models: mouth-<duelist>-<m|e|n> (parts face, lipU, lipL; assets/models/maps/),
// the vortex colours and the hole in blocks from assets/models/mouths/mouth-vortex.json. Timeline after the duelist page's 10 s preview,
// pressed into LOAD-08's six to eight seconds.
import { blockGroup } from './models.js';
const T = window.THREE;

// seconds from the start: the face rises (with a shudder) to part, the lips open by open, the card gathers in the vortex from gather and bursts
// out on ride, lands at land; the lips close from close to shut, the face sinks by sunk; the camera falls in behind the rider from fall to end
export const MOUTH_TL = { part: 1.6, open: 2.4, gather: 2.2, ride: 3.8, land: 5.2, close: 5.4, shut: 6.1, sunk: 7.4, fall: 6.8, end: 7.9 };
export const timelineFor = reduce => { if (!reduce) return MOUTH_TL; const o = {}; for (const k in MOUTH_TL) o[k] = MOUTH_TL[k] * 0.5; return o; };       // Reduce motion: half as long, no shudder, no camera lift
export const mouthId = (duelist, time) => 'mouth-' + duelist + '-' + String(time || 'evening').charAt(0);
const SINK = 190, RIDE_OUT = 7;       // blocks the face sinks below the ground; metres from the hole to where the rider lands (the spawn)

let VORTEX = null, vortexAsk = null;
export function loadVortex() { return vortexAsk || (vortexAsk = fetch('assets/models/mouths/mouth-vortex.json').then(r => (r.ok ? r.json() : null)).then(j => { VORTEX = j; return j; }).catch(() => null)); }

// where the mouth stands: behind the spawn (opposite the opening view), or the nearest turn of that with clear, level ground between it and the spawn
export function mouthSpot(sx, sz, yaw, free) {
  const back = Math.atan2(Math.sin(yaw), Math.cos(yaw));       // the opening view looks along (-sin yaw, -cos yaw); behind is (sin yaw, cos yaw)
  for (const da of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.6, -1.6, 2.2, -2.2, Math.PI]) {
    const a = back + da, ux = Math.sin(a), uz = Math.cos(a); let ok = true;
    for (let d = 1; d <= RIDE_OUT + 3 && ok; d += 1) ok = free(sx + ux * d, sz + uz * d);
    for (const s of [-2.6, 2.6]) if (ok) ok = free(sx + ux * RIDE_OUT - uz * s, sz + uz * RIDE_OUT + ux * s);
    if (ok) return { x: sx + ux * RIDE_OUT, z: sz + uz * RIDE_OUT, dx: -ux, dz: -uz };
  }
  const ux = Math.sin(back), uz = Math.cos(back); return { x: sx + ux * RIDE_OUT, z: sz + uz * RIDE_OUT, dx: -ux, dz: -uz };
}

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
// the vortex: one disc, a polar swirl in the face's five colours, cut into bands and dithered like the block art (the duelist page's shader)
const FS = `uniform vec3 c0,c1,c2,c3,c4;uniform float uT,uO,uCut;varying vec2 vUv;
float bay2(vec2 a){a=floor(a);return fract(dot(a,vec2(.5,a.y*.75)));}float bay4(vec2 a){return bay2(.5*a)*.25+bay2(a);}
void main(){if(vUv.y<uCut)discard;vec2 cell=floor(vUv*vec2(40.,52.));vec2 p=(cell+.5)/vec2(40.,52.)*2.-1.;float r=length(p);if(r>1.)discard;
 float a=atan(p.y,p.x);float s=fract(a/6.2832*3.+log(r+.02)*1.6-uT*.55);float v=mix(s,1.-r,.45);v=clamp(v+(1.-r)*.35,0.,1.);
 v=v*4.;float i=floor(v);if(fract(v)>bay4(cell))i+=1.;vec3 c=i<1.?c0:i<2.?c1:i<3.?c2:i<4.?c3:c4;
 float e=smoothstep(1.,.86,r);gl_FragColor=vec4(c*e*uO,1.);}`;
let haloTex = null;
function halo() { if (haloTex) return haloTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return (haloTex = new T.CanvasTexture(c)); }
const rgb = n => new T.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);

// the mouth's meshes: the face with its hole, the two lips, the vortex disc behind the hole and a soft glow in front of it. null when the model or the hole is missing.
export function buildMouth(model, duelist, time) {
  if (!model || !VORTEX || !VORTEX.hole) return null;
  const bg = blockGroup(model), p = bg.p; if (!p.face || !p.lipU || !p.lipL) return null;
  const v = model.voxel, H = VORTEX.hole, tod = String(time || 'evening').charAt(0), M = VORTEX.mouths && VORTEX.mouths[duelist], cols = (M && M.vortex && M.vortex[tod]) || [0x2a1050, 0x5a2a90, 0xa060e0, 0xf0b0ff, 0xffffff];
  const u = { uT: { value: 0 }, uO: { value: 0 }, uCut: { value: (0 - (H.MY - H.MH)) / (2 * H.MH) } }; cols.forEach((c, i) => { u['c' + i] = { value: rgb(c) }; });
  const disc = new T.Mesh(new T.PlaneGeometry(H.MW * 2 * v, H.MH * 2 * v), new T.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS }));
  disc.position.set(0, (H.MY - H.pivot - 0.5) * v, 0); p.face.add(disc);
  const glow = new T.Sprite(new T.SpriteMaterial({ map: halo(), color: cols[3], blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })); glow.scale.set(150 * v, 150 * v, 1); glow.position.set(0, (H.MY - H.pivot) * v, 18 * v); p.face.add(glow);
  const group = new T.Group(); group.add(bg.root);
  return { group, bg, p, disc, glow, v, H, tod, rest: { u: p.lipU.userData.rest.pos.clone(), l: p.lipL.userData.rest.pos.clone() } };
}

const cl = (a, b, x) => Math.max(a, Math.min(b, x)), ease = x => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2), seg = (t, a, b) => cl(0, 1, (t - a) / (b - a));

// poses the mouth at time t and returns where the rider is in the mouth's own metres (z out of the hole toward the spawn) and whether it shows
export function poseMouth(m, t, TL, reduce) {
  const v = m.v, H = m.H, root = m.bg.root;
  const rise = ease(seg(t, 0, TL.part)), open = ease(seg(t, TL.part, TL.open)) * (1 - ease(seg(t, TL.close, TL.shut))), sink = ease(seg(t, TL.shut, TL.sunk)), up = rise * (1 - sink);
  const shake = reduce ? 0 : (t < TL.part || (t > TL.shut && t < TL.sunk) ? Math.sin(t * 61) * 1.5 * v : 0);
  root.position.set(shake, -SINK * v * (1 - up), 0);
  m.p.lipU.position.set(m.rest.u.x, m.rest.u.y + open * (H.MH + 5) * v, m.rest.u.z - open * 32 * v);
  m.p.lipL.position.set(m.rest.l.x, m.rest.l.y - open * (H.MY + 8) * v, m.rest.l.z);
  m.disc.material.uniforms.uO.value = open; m.disc.material.uniforms.uT.value = t; m.glow.material.opacity = open * (m.tod === 'n' ? 1 : m.tod === 'm' ? 0.6 : 0.9);
  const w = seg(t, TL.gather, TL.ride), e = seg(t, TL.ride, TL.land), out = 1 - Math.pow(1 - e, 2.2);
  const z = -0.84 + ease(w) * 0.6 + out * (RIDE_OUT + 0.24), y = Math.sin(Math.PI * e) * 1.8;
  return { open, up, rider: { z, y, on: t > TL.gather, landed: t >= TL.land } };
}
