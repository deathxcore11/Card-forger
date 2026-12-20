// Duel Summoner, browser entry. Wires the simulation to the view and the UI modes: start, play, pause, offer, results.
import { loadMapModels, blockMerged as blockMergedM, BLOCKS as BLOCKS_M } from './view/models.js';
import { setDressKit, setDressPalette, setParkKit, setPlaceKit } from './view/openDressing.js';
import { setMissingKits } from './view/placeView.js';
import { PARK_FILES } from './data/parks/index.js';
import SKY_SPEC from './data/parks/desert-sky.js';
import { skyArm, enterSky, skyFor } from './sim/sky.js';
import { lightSeat, LAND_DROP, SKY_MODELS, skyModelsWanted, skyArena, skyAhead, skyReady, skyKeyOfRun, skySameArena, skyPrep } from './view/skyview.js';
const placeKitIds = id => { const out = new Set(); if (id === 'desert') for (const sp of [SKY_SPEC]) { for (const m of sp.mesh || []) if (m.k === 'kit' && m.id) out.add(m.id); for (const op of sp.ops || []) if (op[0] === 'kit') out.add(op[1]); }       /* the sky arena's pieces too */ for (const sp of [...(PARK_FILES[id] || []), ...(id === 'desert' ? SQUARES_BAKED.specs : [])]) { for (const m of sp.mesh || []) if (m.k === 'kit' && m.id) out.add(m.id); for (const op of sp.ops || []) if (op[0] === 'kit') out.add(op[1]); } return [...out]; };
import { setEnemyModels, setBossModel } from './view/actors.js';
import { THEMES as THEMES_ALL, GYM_KIT } from './data/themes.js';
import { audio, initAudio, setVolumes, play, musicPlan, musicSting, setAmbience, carve, stopCarve, preload, beat, musicClock, setRoom, loopStart, musicAccents, muffle } from './view/audio.js';
import { sunPulse, flowFull, muffleWanted, bounceAt, bounceMs } from './view/beatvis.js';
import { createDirector, warmFor, MOUTH_WARM } from './view/sound-director.js';
import { loadBoards, shadeBoards, boardsOf } from './view/boards.js';
import { installBridge } from './core/appbridge.js';
import { cardDef } from './sim/field.js';
import { EL as JEL } from './view/juice.js';
import { themeFor } from './data/themes.js';
import { skyVibeFor } from './data/skyVibe.js';
import { setGroundTheme } from './view/openMesh.js';
import { setGroundFeel, setMist, MIST, MIST_GLSL, feelFor, waterFeel, WT, groundTrack, clearTracks, setGroundParks } from './view/groundfx.js';
import { GroundLife, SkyLife } from './view/groundlife.js';
import { buildHorizon } from './view/horizon.js';
import { loadFusionBodies, chimeraState } from './view/chimera.js';
import { CFG } from './data/config.js';
import { devParam, devQuery, devGlobal, exposeDev, pageWord, pageSearch, pageHash } from './core/devgate.js';
import { PLAYER } from './core/build.js';
import { benchHost, bootBench } from './core/bench.js';
const DQ = devQuery();       // the dev words of the address ('' in a player build): every ?word test below reads this, never the address itself
if (pageWord('thor') === '1' && window.top === window) location.replace('thor.html' + pageSearch().replace(/([?&])thor=1&?/, '$1').replace(/[?&]$/, ''));       // ?thor=1: the AYN Thor's two screens at their real sizes, the game on top and the ride panel below (thor.html)
import { K } from './data/tuning.js';
import { Game } from './sim/game.js';
import { parseTestDrop, useTestRoom, testDrop } from './sim/testdrop.js';
import { testResetButton } from './view/testbutton.js';
import { Input } from './core/input.js';
import { clock } from './core/util.js';
import { buildMapMesh } from './view/mapMesh.js';
import { chooseStartYaw } from './view/startview.js';
import { frontState, frontStep, frontCam, frontEntryZoom, FRONT_POSE } from './view/frontCam.js';
import { jumpToStage } from './sim/stages.js';
import { loadVortex, vortexReady, buildMouth, poseMouth, disposeMouth, presentRider } from './view/mouthintro.js';
import { mouthId, seenKey, mouthTimeline, playLength, timeAt, mouthSpot, riderAt, camAt, smooth } from './view/mouthplan.js';
import { prewarmStage } from './gen/v2/stagemap.js';
import { buildGateSeal } from './view/gateseal.js';
import { buildWater, ripple, ageRipples } from './view/water.js';
import { updateEngine, setActorLight, makeSky, setShadeMask, E, MASK, setSunRing } from './view/engine.js';
import { poolSpots } from './gen/road.js';
import { lookFor, buildPaletteLUT, STAGE_LOOK as STAGE_LOOK_LIST } from './data/look.js';
import { Bars } from './view/bars.js';
import { heightAt } from './sim/terrain.js';
import { gameId } from './core/summonUnlocks.js';
import { viewH as openViewH } from './gen/open/terrain.js';
import { solidAt as solidAtCol } from './sim/colliders.js';
const bars = new Bars();
import { buildScenery } from './view/scenery.js';
import { EDGES, LIGHT } from './view/finish.js';
import { buildGrass, detailLevel, sceneScale } from './view/grass.js';
import { Composite } from './view/composite.js';
import { OWN as OWN_NS } from './view/ownfx.js';
const OWN_UNI = OWN_NS.uni;
import { MONSTERS, FUSIONS, formOf } from './data/cards.js';
import { buildOf, moveOfSummon } from './sim/fusion.js';
import { famOf } from './data/moves.js';
if (typeof window !== 'undefined' && window.DSMotion) window.DSMotion.moveOf = moveOfSummon;       /* a summon's body acts out its own move (the motion library builds its attack clip from it) */
import { RIDER_IDS, COURT_GODS, riderModel } from './data/court.js';
import { courtArm, startGodFight, godDeck } from './sim/court-fight.js';
import { worn } from './core/wardrobe.js';
import { bodyIds } from './data/basics.js';
import { RAMP } from './data/fxramp.js';
import { ownColour } from './view/fxcolour.js';
import { LeyThreads } from './view/threads.js';
import { Actors } from './view/actors.js';
import { ChaseCamera } from './view/camera.js';
import { fitSkyDisc } from './view/field-chart.js';
import { showQuick, quickPad, quickKeys } from './view/quick-look.js';
import { clearPin } from './ui/line-pin.js';
import { Minimap, setMinimapTheme } from './view/minimap.js';
import { createParkObjView, PARK_OBJ_MODELS } from './view/parkObjView.js';
import { buildDoor } from './view/doorview.js';
import { POWERUPS } from './data/powerups.js';
import { makeProofCard } from './view/proofcard.js';
import { faceNow } from './core/padmap.js';
import { encodeTempo, BEAT } from './sim/beat.js';
import { FLIPS, makeRide, BOWL, flowOf } from './sim/ride.js';
import { parseTrickTest, mountTrickLine } from './view/tricktest.js';
import { shrineCourse } from './gen/world/world.js';
import { drawHud, showFlash, showBanner, dropBanner, clearBanners, drawStatPanel, inputMode, rideBanked } from './view/hud.js';
import { keyWords } from './ui/prompts.js';
import { renderPause, setTab as pauseTab, bindHolds } from './view/pause.js';
import { deviceClass } from './ui/device.js';
import { defaultFor } from './ui/settings-schema.js';
import { showOffer, offerKey, offerGuard } from './view/offer.js';
import { loadPuffTexture, loadBlocks, blocksOn } from './view/models.js';
import { FEEL } from './data/feel.js';
import { feelPanel } from './view/feelpanel.js';
import { KitFx } from './view/kitfx.js';
import { FusionFx } from './view/fusionfx.js';
import { ShowStopperFx } from './view/showstopper.js';
import { RideFx } from './view/ridefx.js';
import { spawnEnemy } from './sim/enemies.js';
import { Props } from './view/props.js';
import { quantise, emptyRecord } from './sim/input.js';
import { loadSave, recordRun, writeSave, freshSave } from './core/save.js';
import { createBrowserHost } from './core/host.js';
import { drawSeat } from './view/fifthSeat.js';
import { seatAssets } from './data/fifthSeat.js';
import { nextSeat, simMeta, applyRun, unseal, diffUnlocked, mapRecord } from './core/meta.js';
import { showDeckBox, showLibrary } from './view/metaui.js';
import { mountKit } from './ui/dsui-bridge.js';
import { takeCode, MENU_REDRAW, MENU_PASS, MENU_LEAVE, MENU_BANISH } from './sim/input.js';
import { QUESTS } from './data/meta.js';
import { Fx } from './view/fx.js';
import { Juice } from './view/juice.js';
import { smashProp } from './view/openDressing.js';
import { initMenus, summonArt } from './view/menus.js';
import { runSignal, updateSignal } from './view/signal.js';
import { initThumbs, thumbInto } from './view/thumbs.js';
import { BASICS } from './data/roster.js';
const SUM_COL = { fire: '#ff8a4c', lightning: '#ffe14a', ice: '#7fd8ff', light: '#fff2b8', dark: '#8f9bff', earth: '#d9b06a', poison: '#9be35a', wind: '#9ff0d0' };
import { DIFF_CHIPS, DUELIST_INFO, OATH_BY_ID } from './data/progress.js';
import { MAPS as MAPS_ALL } from './data/progress.js';
import { SEALS } from './data/seals.js';
import { sealToasts } from './view/sealtoast.js';
import { packReplay, deflateInBrowser } from './core/replay.js';
import { boardUrl, sendAndFollow } from './core/board.js';
import { KitTouch } from './core/kittouch.js';
import { updateSee, SEE, clearSight } from './view/seethrough.js';
import { tone } from './view/reveal.js';
import { PadEdges, firstPad, move as padMove, press as padPressEl, adjust as padAdjust, back as padBack, hasBack as padHasBack, topRoot as padTopRoot, clearRing, ringEl } from './core/padnav.js';
import { decideBack } from './core/backguard.js';
import { BRACKET_NAMES } from './sim/ledger.js';
import { Ambient } from './view/ambient.js';
import { nearestProp } from './sim/world.js';
import { squaresInto } from './sim/squares.js';
import { SQUARE_SLOTS, SQUARE_SETS } from './data/squares/index.js';
import { SQUARES_BAKED } from './data/squares/baked.gen.js';
import { DIFFICULTY } from './data/stages.js';
import { KIND_LIST } from './data/enemies.js';
// one UI scale for every menu and offer screen: the layout is designed for about 1440 x 820 and zoomed up as a whole on bigger screens (never down: phones and foldables keep their own layout)
{ const fitZ = () => { const z = Math.max(1, Math.min(1.8, window.innerWidth / 1440, window.innerHeight / 820)); document.documentElement.style.setProperty('--z', z.toFixed(3)); document.documentElement.style.setProperty('--hz', Math.max(0.8, Math.min(1.8, Math.min(window.innerWidth, window.innerHeight) / 820)).toFixed(3)); }; fitZ(); window.addEventListener('resize', fitZ); }       // --hz: the HUD's one size, from the short side of the screen

const T = window.THREE, $ = id => document.getElementById(id);
const canvas = $('view');
const renderer = new T.WebGLRenderer({ canvas, antialias: false });
const scene = new T.Scene();
const HORIZON = 0xe8d6b0;                                    // the sky's horizon colour and the fog colour are one: far things fade into the haze, not into a flat beige sky
scene.background = new T.Color(HORIZON);
scene.fog = new T.Fog(HORIZON, 80, 300);
const sky = makeSky(); scene.add(sky);       // the engine sky dome: banded gradient, sun, clouds (view/engine.js)
const camera = new T.PerspectiveCamera(62, 1, 0.15, 600);
let fpsCap = 0, lastRender = 0;                     // a setting (30, 60, 90 or 120); a frame that comes sooner than the cap allows is skipped
let fovSetting = 100, baseV = 62, defV = 62;                    // the setting is HORIZONTAL degrees, so it means the same on every screen shape; the vertical angle follows from the aspect and never goes past 88
let fovK = 1, rideFov = 0;
const vOf = (h, a) => { let raw = a < 1 ? 50 + (h - 80) * 1.1 : 2 * Math.atan(Math.tan(h * Math.PI / 360) / a) * 180 / Math.PI; raw = Math.max(40, raw); return raw < 70 ? raw : 70 + 18 * (1 - Math.exp(-(raw - 70) / 18)); };       // horizontal degrees to vertical: exact on wide screens, a straight 50 to 88 ramp on tall ones, and a soft ceiling at 88 so no step of the slider is lost
function fitFov() { const a = Math.max(0.3, camera.aspect || 1.78); baseV = vOf(fovSetting, a); defV = vOf(100, a); fovK = 1;       // the chase arm no longer follows the setting: a wider FOV shows more, a narrower one shows less
  camera.fov = baseV; camera.updateProjectionMatrix(); }
// the look: only the sun is warm; the sky light is cool and its bounce from the ground is warm and dark, so up-faces land near x1.0 R, x0.97 G, x0.90 B
const hemi = new T.HemisphereLight(0xdfe6f0, 0x6a5038, 0.74); scene.add(hemi);
const sun = new T.DirectionalLight(0xffe2b0, 0.66); sun.position.set(60, 90, 30); scene.add(sun);

// Render the world at the display's size up to the selected detail budget. HUD and input remain at full resolution.
let lowRT = null, maskRT = null, blitScene = null, blitCam = null, blitQuad = null;
const composite = new Composite(renderer); composite.on = detailLevel() !== 'low' && !/[?&]composite=0/.test(DQ);       // the composite path: on at Detail Medium and High, off at Low
const blackTex = new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1, T.RGBAFormat); blackTex.needsUpdate = true;
// the post material (engine plan 0c): nearest-sampled scene colour, then the palette snap: the colour is replaced by the nearest entry of the stage's palette (a 3D lookup), blended by `strength` (0 = off, 1 = full). Models, ground and walls get no dither; the strength starts at 0 until the owner has judged an A/B picture.
const blitMat = new T.ShaderMaterial({ glslVersion: T.GLSL3, depthTest: false, depthWrite: false, uniforms: { tScene: { value: null }, tLut: { value: null }, strength: { value: 0 }, tGlow: { value: null }, uGlow: { value: 0 }, uDim: { value: 0 }, uDrain: { value: 0 }, uFlash: { value: new T.Vector4(0, 0, 0, 0) }, uTB: { value: new T.Vector3() }, uTBang: { value: new T.Vector3(0.4, 2.5, 4.6) }, uTBinfo: { value: new T.Vector4(1, 1, 1, 1) }, uDuel: { value: new T.Vector3(0.5, 0.5, 0) }, uTBh: { value: 0 }, uTBc: { value: new T.Color(0xf3e3c2) }, tMask: { value: null }, uImpact: { value: 0 }, uImpInv: { value: 0 }, uImpA: { value: new T.Color(0x141a40) }, uImpB: { value: new T.Color(0xf4f9ff) }, uPortrait: { value: 0 }, uVibeT: { value: 0 }, tDepth: { value: null }, uInvVP: { value: new T.Matrix4() }, uVis: { value: 0 }, uVisT: { value: 0 }, uVisP: { value: new T.Vector2(0, 0) }, uMist: { value: MIST.p }, uMistC: { value: MIST.c } },
  vertexShader: 'out vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: 'precision highp float; precision highp sampler3D; uniform sampler2D tScene; uniform sampler2D tDepth; uniform mat4 uInvVP; uniform float uVis; uniform float uVisT; uniform vec2 uVisP; uniform vec4 uMist; uniform vec3 uMistC; uniform sampler2D tGlow; uniform sampler3D tLut; uniform float strength; uniform float uGlow; uniform float uDim; uniform float uDrain; uniform vec4 uFlash; uniform vec3 uTB; uniform vec3 uTBang; uniform vec4 uTBinfo; uniform vec3 uDuel; uniform float uTBh; uniform vec3 uTBc; uniform sampler2D tMask; uniform float uImpact; uniform float uImpInv; uniform vec3 uImpA; uniform vec3 uImpB; uniform float uVibeT; uniform float uPortrait; in vec2 vUv; layout(location = 0) out vec4 outColor; void main() { vec2 uvS = vUv; vec2 px = uTBinfo.xy; if (uTBh > 0.5) { vec2 p = (vUv - uDuel.xy) * px; float rr = length(p), ang = atan(p.y, p.x), t = mod(ang - uTBang.x, 6.2832), r1 = mod(uTBang.y - uTBang.x, 6.2832), r2 = mod(uTBang.z - uTBang.x, 6.2832); int k = t < r1 ? 0 : (t < r2 ? 1 : 2); float sh = k == 0 ? uTB.x : (k == 1 ? uTB.y : uTB.z), ra = k == 0 ? uTBang.x : (k == 1 ? uTBang.y : uTBang.z); if (rr > uDuel.z && sh > 0.0) uvS = vUv - vec2(cos(ra), sin(ra)) * sh / px; } vec4 sc = texture(tScene, uvS); if (uTBh > 0.5 && (texture(tMask, uvS).r > 0.5 || texture(tMask, vUv).r > 0.5)) sc = texture(tScene, vUv); vec3 c = sc.rgb; ' + EDGES + LIGHT + 'if (uTBh > 0.5) { vec2 p2 = (vUv - uDuel.xy) * px, q = vUv / uTBinfo.zw - 0.5; if (max(abs(q.x), abs(q.y)) > 0.3) { for (int j = 0; j < 3; j++) { float ra2 = j == 0 ? uTBang.x : (j == 1 ? uTBang.y : uTBang.z); vec2 dr = vec2(cos(ra2), sin(ra2)); float al = dot(p2, dr), pd = abs(p2.x * dr.y - p2.y * dr.x); if (al > 0.0 && pd < (uTB.x > 0.0 ? 1.5 : 0.6)) c = uTBc; } } } if (uGlow > 0.0) c += texture(tGlow, vUv).rgb * 0.73 * uGlow; if (uDrain > 0.0) c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))), uDrain * step(0.9, sc.a)); c *= 1.0 - uDim * step(0.9, sc.a); c = mix(c, uFlash.rgb, uFlash.a); if (uImpact > 0.5 && length((vUv - uDuel.xy) * uTBinfo.xy) > max(uDuel.z, 1.0)) { float lm = dot(c, vec3(0.299, 0.587, 0.114)); c = uImpInv > 0.5 ? ((sc.a < 0.5 || lm > 0.8) ? uImpB : uImpA) : (lm > 0.42 ? uImpB : uImpA); } ' + MIST_GLSL + 'if (uVis > 0.0) { float dz = texture(tDepth, vUv).x; vec4 w4 = uInvVP * vec4(vUv / uTBinfo.zw * 2.0 - 1.0, dz * 2.0 - 1.0, 1.0); vec3 wp = w4.xyz / w4.w; float dP = length(wp.xz - uVisP); if (dz < 0.99999) { float bd = sin(wp.y * 1.3 - uVisT * 0.7 + sin(wp.x * 0.06 + uVisT * 0.1) * 2.0 + wp.z * 0.07); float ln = smoothstep(0.9, 1.0, bd) * exp(-dP * 0.006); vec3 pal = mix(vec3(0.5), 0.5 + 0.5 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + wp.y * 0.024 + dP * 0.007 - uVisT * 0.03)), 1.0 - smoothstep(160.0, 640.0, dP)); float hot = 1.0 - 0.75 * smoothstep(0.45, 0.95, dot(c, vec3(0.299, 0.587, 0.114))); c = mix(c, c * (0.6 + 0.52 * pal), 0.5 * uVis); c += pal * ln * 0.2 * uVis * hot; } else { vec2 sd = vUv / uTBinfo.zw - 0.5; float ka = abs(mod(atan(sd.y, sd.x) + uVisT * 0.015, 0.7854) - 0.3927), f = sin(ka * 9.0 + length(sd) * 7.0 - uVisT * 0.14) + sin(length(sd) * 13.0 + uVisT * 0.11); vec3 v = 0.5 + 0.5 * cos(6.2832 * (vec3(0.02, 0.36, 0.62) + f * 0.16 - uVisT * 0.012)); c = mix(c, c * 0.62 + v * 0.5, uVis * (0.22 + 0.2 * smoothstep(0.25, 1.0, abs(sin(f * 1.4))))); } } { float lmv = dot(c, vec3(0.299, 0.587, 0.114)); c += (0.5 + 0.5 * cos(6.2832 * (vUv.y * 0.6 + vUv.x * 0.35 + uVibeT) + vec3(0.0, 2.1, 4.2))) * 0.024 * smoothstep(0.6, 0.98, lmv) * step(0.9, sc.a); } if (strength > 0.0) { vec3 q = texture(tLut, clamp(c, 0.0, 1.0) * (31.0 / 32.0) + 0.5 / 32.0).rgb; c = mix(c, q, strength); } outColor = vec4(c, 1.0); }' });       // (the vision look's colour wash by height and distance fades out between 160 and 640 m: on the far range 2 to 3 km out it ran through a full cycle every few pixels and drew the mountains as horizontal stripes, 9 Dec)
function setPaletteStage(stage) { if (!blitMat.uniforms.tLut.value) { const t = new T.DataTexture3D(buildPaletteLUT(stage), 32, 32, 32); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.NearestFilter; t.wrapR = t.wrapS = t.wrapT = T.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; blitMat.uniforms.tLut.value = t; } else { const t = blitMat.uniforms.tLut.value; t.image.data = buildPaletteLUT(stage); t.needsUpdate = true; } }
function resize() {
  const dpr = window.devicePixelRatio || 1, dw = Math.max(1, Math.round(window.innerWidth * dpr)), dh = Math.max(1, Math.round(window.innerHeight * dpr)), s = sceneScale(dw, dh, matchMedia('(pointer:coarse)').matches), bw = Math.max(1, Math.ceil(dw / s)), bh = Math.max(1, Math.ceil(dh / s));
  renderer.setPixelRatio(1); renderer.setSize(dw, dh, false);
  canvas.style.width = (dw / dpr) + 'px'; canvas.style.height = (dh / dpr) + 'px'; canvas.dataset.block = s; canvas.dataset.internal = bw + 'x' + bh;
  const filter = detailLevel() === 'low' ? T.NearestFilter : T.LinearFilter;
  if (!lowRT || lowRT.width !== bw || lowRT.height !== bh || lowRT.texture.magFilter !== filter) {
    if (lowRT) lowRT.dispose(); if (maskRT) maskRT.dispose(); maskRT = new T.WebGLRenderTarget(bw, bh, { minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false }); blitMat.uniforms.tMask.value = maskRT.texture;
    lowRT = new T.WebGLRenderTarget(bw, bh, { minFilter: filter, magFilter: filter, depthBuffer: true, stencilBuffer: true, generateMipmaps: false }); lowRT.depthTexture = new T.DepthTexture(bw, bh, T.UnsignedInt248Type); lowRT.depthTexture.format = T.DepthStencilFormat; blitMat.uniforms.tDepth.value = lowRT.depthTexture;       // the depth is kept as a texture: the vision look reads it to find each pixel's place in the world
    if (!blitScene) { blitScene = new T.Scene(); blitCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); blitQuad = new T.Mesh(new T.PlaneGeometry(2, 2), blitMat); blitQuad.frustumCulled = false; blitScene.add(blitQuad); }
    blitMat.uniforms.tScene.value = lowRT.texture; composite.resize(bw, bh);
  }
  { const uv = blitQuad.geometry.attributes.uv, u1 = dw / s / bw, v1 = dh / s / bh; uv.setXY(0, 0, 1); uv.setXY(1, u1, 1); uv.setXY(2, 0, 1 - v1); uv.setXY(3, u1, 1 - v1); uv.needsUpdate = true; }       // the quad shows exactly dw/s by dh/s internal pixels (anchored top left: the right column or bottom row may be cropped by one)
  renderer.internalSize = new T.Vector2(bw, bh); camera.aspect = bw / bh; fitFov();
}
const tb = { on: false, t0: 0, fired: false };
function tbTick() { const u = blitMat.uniforms, bw = lowRT.width, bh = lowRT.height, H = actors.own.hole || new T.Vector4(bw / 2, bh / 2, 0, 0); u.uTBinfo.value.set(bw, bh, blitQuad.geometry.attributes.uv.getX(1) || 1, 1 - (blitQuad.geometry.attributes.uv.getY(2) || 0)); u.uTBh.value = tb.on ? 1 : 0; { const oh0 = OWN_UNI.uHole.value; u.uDuel.value.set(oh0.x / bw, oh0.y / bh, oh0.z); } if (!tb.on) return; const oh = OWN_UNI.uHole.value; const t = (performance.now() - tb.t0) / 1000, amt = tb.hold ? 1 : t < 0.1 ? 1 : t < 0.167 ? 1 - (t - 0.1) / 0.067 : 0; u.uTB.value.set(8 * amt, 12 * amt, 16 * amt); }
// the priority mask (Tablebreak frames only): every enemy warning drawn flat white into its own target, so the blit can keep warning pixels where they are and never shift them
const maskMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide });
function drawFrame() { tbTick(); { const iF = actors.impactFrame; blitMat.uniforms.uImpact.value = iF ? 1 : 0; if (iF) { blitMat.uniforms.uImpInv.value = iF === "fire" ? 0 : 1; blitMat.uniforms.uImpA.value.setHex(iF === "fire" ? 0x3a2a18 : 0x141a40); blitMat.uniforms.uImpB.value.setHex(iF === "fire" ? 0xfff4c8 : 0xf4f9ff); actors.impactFrame = null; } } if (window.__dsSky) { const k = window.__dsSky; camera.position.set(k[0], k[1], k[2]); camera.lookAt(k[3], k[4], k[5]); }       // a debug eye for looking at how a map is laid out (never set by the game)
  camera.updateMatrixWorld(); blitMat.uniforms.uInvVP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); renderer.setRenderTarget(lowRT); renderer.render(scene, camera); if (tb.on || window.__maskAlways) { const ca = renderer.getClearAlpha(), cc = renderer.getClearColor(new T.Color()).getHex(), lm = camera.layers.mask; renderer.setClearColor(0x000000, 1); const bg = scene.background, fg = scene.fog; scene.background = null; scene.fog = null; camera.layers.set(3); scene.overrideMaterial = maskMat; renderer.setRenderTarget(maskRT); renderer.clear(); renderer.render(scene, camera); scene.overrideMaterial = null; scene.background = bg; scene.fog = fg; camera.layers.mask = lm; renderer.setClearColor(cc, ca); renderer.setRenderTarget(lowRT); } const gl = composite.run(lowRT.texture, lowRT.width, lowRT.height); blitMat.uniforms.tGlow.value = gl || blackTex; blitMat.uniforms.uGlow.value = gl ? 1 : 0; renderer.setRenderTarget(null); renderer.render(blitScene, blitCam); }
window.addEventListener('resize', resize); resize();

// optional local assets (the summons, enemies and duelists are the baked models below)
const assets = {};
assets.butterflyPrep = await (async () => { try { await loadMapModels(['life-butterfly']); const r = await fetch('assets/models/maps/life-butterfly.clips.json'); return BLOCKS_M['life-butterfly'] && r.ok ? { model: BLOCKS_M['life-butterfly'], clips: (await r.json()).clips } : null; } catch (e) { return null; } })();         // ambient life: the voxel butterfly and its clips (flutter, glide, perch)
const DSB = window.DSBoot || { step() {}, done() {} };       // the loading screen (index.html #bootScreen): each real step of the boot reports to it
DSB.step('Reading your save', 0.03);
const LAST = (() => { try { const s = createBrowserHost(canvas).save.load(); return s && s.last && typeof s.last === 'object' ? s.last : null; } catch (e) { return null; } })();       // the last run's duelist, map and time of day (save.last): the start screen and the menus show that world
const BOOT_THEME = (() => { const q = pageWord('map') || pageWord('theme'), h = pageHash(), lm = LAST && MAPS_ALL.find(m => m.id === LAST.map); return q && THEMES_ALL[q] ? q : THEMES_ALL[h] ? h : lm && THEMES_ALL[lm.theme] ? lm.theme : 'desert'; })();
DSB.step('Loading models', 0.08);
await loadMapModels(Object.values(POWERUPS).map(P => P.model).filter(Boolean));
await loadMapModels(PARK_OBJ_MODELS);       // the park objectives' sky signs, ground glyphs and pickups (src/view/parkObjView.js)       // the pickups' own looks (pk-*), before the actors build their meshes
await loadBlocks([...KIND_LIST.filter(K => K.model).map(K => K.model), 'b-ds-arbiter', 'b-ds-jackals', 'b-ds-weaver', 'b-ds-jailer', 'b-ds-executioner', 'b-ds-coffins', 'b-ds-masks', 'b-ds-mirror', 'b-ds-heir', 'b-ds-unsealed', 'b-ds-sleeping-ace', 'b-ds-starless-dealer', 'b-ds-first-summon', 'card', 'husk', 'runner', 'seer', 'ram', 'bloat', 'scarab', 'hunter', 'toll', 'warden', 'wyv1', 'wyv2', 'wyv3', 'hat1', 'hat2', 'hat3', 'familiar', 'tyrant', 'newt', 'strix', 'king', 'jackalT', 'jackalC', 'heart', 'power', 'sealstone', 'chestCard', 'gem', 'coin', 'cactus', 'tree', 'stonecard', 'beam', 'urn', 'broker', 'shrine', 'spire']);       // the block look, only with ?blocks=1 (files kept out of the repo)
{ const L = RIDER_IDS.map(d => riderModel(d)).filter(Boolean); await loadMapModels(L); const miss = L.filter(m => !BLOCKS_M[m]); if (miss.length) console.warn('duelist model missing (a plain stand-in is drawn):', miss.join(', ')); }       // every duelist rides, stands and is shown in its d2- look (src/data/court.js riderModel); the view reads BLOCKS[riderModel(id)], never an older look
await loadFusionBodies();       // the lab's fused-body engine in the block runtime (a Fusion is drawn as one fused body of its parents); without it, the old models
let bodyT = 0; const bodyAsked = new Set();
// the map this page was started on: ?map=<theme> in the address, else #<theme> (the map pick screen restarts the page on another map this way), else the desert
const TRICKTEST = parseTrickTest(DQ, ''); if (TRICKTEST.trick) TRICKTEST.line = mountTrickLine(document, TRICKTEST.trick, typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);       // ?trick=<id>, ?special=inf (src/view/tricktest.js): from the address only
let placeKitIds_ = [];       // the models skate places are dressed with now (a park loaded by the bench adds its props' models)
const TEST = parseTestDrop(DQ, '');       // the test drop (?test=<place id>, #test=<place id>): the hand-built desert with the rider at that place's first gate (src/sim/testdrop.js)
if (TEST && (TEST.id === 'test-park' || TEST.id === 'custom')) { document.body.classList.add('ride-only');       // (custom: a park from the Level builder, src/core/bench.js loadPark)
        // the test park is for the ride alone: no summon card, no zones, no coins or defeated count on its HUD (nothing in it can be summoned, bought or fought)
  const css = '[data-part="hand"],[data-part="items"],[data-part="spells"],.kcoins,div:has(> [data-t="runGold"]),div:has(> [data-t="kills"]){display:none !important}';       // the HUD is a sealed mount (a shadow root): the rule goes inside it, and is put back after a remount empties the root
  const put = () => { const h = document.getElementById('dsui'), sr = h && h.shadowRoot; if (sr && !sr.querySelector('style[data-ride-only]')) { const st = document.createElement('style'); st.setAttribute('data-ride-only', ''); st.textContent = css; sr.appendChild(st); } };
  put(); setInterval(put, 500); }
if (TEST && devGlobal('__dsTestRoom')) { TEST.room = useTestRoom(devGlobal('__dsTestRoom')); if (!TEST.room) console.warn('test drop: __dsTestRoom has no id the desert knows', devGlobal('__dsTestRoom').id); }       // a room given as json takes the place of the room of the same id
let ENEMY_PRE = '';       // the map's model prefix when it has its own enemy bodies
{ const lm = MAPS_ALL.find(m => m.theme === BOOT_THEME); DSB.step('Opening ' + ((lm && lm.name) || 'the road').replace(/^The /, 'the '), 0.3); }
{ const tid = BOOT_THEME, TH = THEMES_ALL[tid]; if (TH && TH.dressing && TH.dressing.kit) { const pre = TH.kitPrefix !== undefined ? TH.kitPrefix : (TH.setpieces[0] || '').split('-')[0], id = s => (pre ? pre + '-' + s : s), en = pre ? ['swarm', 'rusher', 'flyer', 'shooter', 'charger', 'exploder', 'controller', 'shielded', 'support', 'trickster'].flatMap(j => ['e-' + pre + '-' + j, 'n-' + pre + '-' + j]).concat([1, 2, 3, 4].map(n => 'b-' + pre + '-' + n)) : [], park = ['quarter', 'kicker-card', 'ledge', 'rail'].map(k => id('p-' + k));
  const GYM = !TEST && /[?&]gym=1/.test(DQ) && TH.id === 'desert';
  const PKIT = placeKitIds(TH.id);       // the models the map's skate parks stand in them (src/data/parks): palms, columns, walls, stone cards, statues
  await loadMapModels([...PKIT, ...(TH.id === 'desert' ? SKY_MODELS : []), ...TH.dressing.kit, ...TH.far, ...(TH.farRange ? [TH.farRange] : []), ...TH.setpieces, ...en, ...park, ...(GYM ? GYM_KIT : [])]); const pg = k => (BLOCKS_M[k] ? blockMergedM(BLOCKS_M[k]) : null);
  setParkKit({ quarter: pg(park[0]), kicker: pg(park[1]), ledge: pg(park[2]), rail: pg(park[3]) }); placeKitIds_ = PKIT.slice(); setPlaceKit(PKIT.filter(k => BLOCKS_M[k]).map(k => ({ id: k, geo: blockMergedM(BLOCKS_M[k]) }))); setDressKit(TH.dressing.kit.filter(k => BLOCKS_M[k]).map(k => ({ id: k, geo: blockMergedM(BLOCKS_M[k]) })), (GYM ? GYM_KIT : [TH.central, ...TH.setpieces.filter(k => k !== TH.central)]).map(k => (BLOCKS_M[k] ? { id: k, geo: blockMergedM(BLOCKS_M[k]) } : null)));
  if (TH.id !== 'desert') setDressPalette(TH.ground); if (pre) { setEnemyModels(pre, k => !!BLOCKS_M[k]); ENEMY_PRE = pre; } } }       // a map's own kits (structures, far silhouettes, dressing, park pieces, enemies) from the baked models, before the first chunk is built; the desert is the default map
assets.puff = await loadPuffTexture(PLAYER ? null : 'assets/models/puff.png.b64'); // the player ships the drawn puff

document.addEventListener('contextmenu', e => { if (!/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName)) e.preventDefault(); });       // no browser menu over the game or its overlays
let menuAirOn = false, stageFogFar;       // (the start screen's clear air: menuAir below)
function applyStageLook(look) { setActorLight(look.actor); setPaletteStage(Math.max(0, STAGE_INDEX_OF(look))); scene.background.setHex(look.sky[1]); scene.fog.color.setHex(look.sky[1]); scene.fog.near = look.fogNear; scene.fog.far = look.fogFar; stageFogFar = look.fogFar; menuAirOn = false;  }
// the start screen's clear air: the land runs out to the mountains under the same light haze as the range, so the far plain never reads as a pale painted strip along
// the foot of the carving (owner's review desk, 14 Dec); the stage's own fog comes back the moment the menu goes
function menuAir(on) { const f = scene.fog, F = stageFogFar; if (F === undefined) return; if (on) { f.far = Math.max(F, 800); menuAirOn = true; } else if (menuAirOn) { f.far = F; menuAirOn = false; } }
const STAGE_INDEX_OF = look => STAGE_LOOK_LIST.indexOf(look);
let seaMesh = null, waterMesh = null, curLook = null, ripT = 0;
const ownPeak = { r: 0, t: 0 }; let capBurstDone = false;
let grassMesh = null, sceneryGroup = null, mapMesh = null, gateSeal = null, viewMapKey = '';
// the big desert's movement feel: sand kicks up behind a fast run and sprays off a slide (view only)
let dustAcc = 0, dustT = 0;
function sandDust() {
  const now = performance.now(), dt = Math.min(0.05, (now - (dustT || now)) / 1000); dustT = now; if (!game.map || !game.map.big || MODE !== 'play') return;
  const p = game.p, sp = Math.hypot(p.vx, p.vz); if (!p.grounded || !(sp > 9.6 || (p.sliding && sp > 5))) { dustAcc = 0; return; }
  dustAcc += dt * (p.sliding ? 36 : 14) * Math.min(2, sp / 9);
  while (dustAcc >= 1) { dustAcc--; const side = (Math.random() < 0.5 ? -1 : 1) * (0.45 + Math.random() * 0.3), ux = p.vx / sp, uz = p.vz / sp, bx = p.x - ux * 0.3 - uz * side, bz = p.z - uz * 0.3 + ux * side; fx.burst(bx, p.y + 0.1, bz, 1, p.sliding ? 0xf0d9a6 : 0xe2c48a, 1.3, 0.7, p.sliding ? 0.2 : 0.16, 0.55, 6); }       /* thrown off the board's edges, low: the chase camera looks over the board's tail, so dust kicked straight behind covered the rider (Hero lane) */
}
let doorMesh = null, doorKey = '';
function syncDoor() {       // the big desert's door: built when it rises, lifted out of the sand over five seconds
  const d = game.door, key = d && d.state === 'risen' ? game.map.key + '|' + d.x + '|' + d.z : '';
  if (key !== doorKey) { if (doorMesh) { scene.remove(doorMesh); doorMesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); doorMesh = null; } doorKey = key; if (key) { doorMesh = buildDoor(game.map, d.x, d.z, game.p.x, game.p.z); scene.add(doorMesh); } }
  if (doorMesh) doorMesh.userData.rise(d.t);
}
// the sky arena (sim/sky.js): shown once the run is let out onto it; while it is up the land is drawn LAND_DROP below, and its small ground life is hidden. It is made ahead a
// slice a frame (view/skyview.js skyAhead): while the last Mouth is open, and before each eighth of the rim falls; when the kit's models land late the old one stays till the new one is made
let skyMesh = null, skyKey = '';
function syncSky() {
  const S = game.sky, up = !!(S && S.P && S.state !== 'mouth'); if (S) skyModelsWanted();       // the arena's kit, if the boot did not fetch it (from the Mouth on, so it is in before the arena is made)
  const key = skyKeyOfRun(game.map.key, S);
  if (key !== skyKey && !(skyMesh && skySameArena(key, skyKey) && !skyReady(key))) { if (skyMesh) { scene.remove(skyMesh); skyMesh.traverse(o => { if (o.geometry && !o.userData.keepGeo) o.geometry.dispose(); }); skyMesh = null; } skyKey = key; if (up) { skyMesh = skyArena(S, key); scene.add(skyMesh); } }       // the kit's models share their geometry with BLOCKS: kept
  skyAhead(S, game.map.key, skyKey, 24000);       // (10 units are about a microsecond of a desktop browser)
  if (skyMesh && skyMesh.userData.tick) skyMesh.userData.tick(game.t || 0);
  if (up || sun.userData.seat78) { lightSeat(up, S, sun, hemi, curTheme); sun.userData.seat78 = up; }
  if (up) E.skyMode.value = 3;
  const dy = up ? -LAND_DROP : 0;
  for (const m of [mapMesh, sceneryGroup, grassMesh, waterMesh, seaMesh, gateSeal, doorMesh, farSil && farSil.group]) if (m) {
    // The arena looks out over the cloud tops. Keep the desert below
    // the clouds and restore each layer's own visibility on the way out.
    if (up && m.userData.seatVisible === undefined) m.userData.seatVisible = m.visible;
    if (up) m.visible = false;
    else if (m.userData.seatVisible !== undefined) {
      m.visible = m.userData.seatVisible;
      m.userData.seatVisible = undefined;
    }
    m.position.y = m === seaMesh ? (game.map.waterY || 0) + dy : dy;
  }
  if (up) groundLife.mesh.visible = false;
}
let startYawDue = false;       // a new run turns the camera to the start view even when its map is the one already built (the menu backdrop with the same seed)
let farSil = null, farKey = null, curTheme = null;
function farTick() { if (!game.map || !game.map.big || farKey === game.map.key + '|' + game.stage) return; farKey = game.map.key + '|' + game.stage; if (farSil) scene.remove(farSil.group); if (!mapMesh || !mapMesh.userData.colour) { farKey = null; return; } farSil = { group: buildHorizon(game.map, mapMesh.userData.colour, heightAt(game.map.spawn.x, game.map.spawn.z), (game.seed | 0) + game.stage * 7919, curTheme) }; scene.add(farSil.group); window.__farSil = farSil.group.userData.list; }       // the horizon range with the map's far landmarks standing in it (the old floating far silhouettes are gone)
function syncMap() {                                                       // the stage's map was generated by the sim; build its mesh and minimap once
  if (startYawDue && game.map) { startYawDue = false; if (game.sky && game.sky.rails) input.yaw = Math.PI; else if (game.map.v2) input.yaw = chooseStartYaw(game.map); }
  if (game.map.key === viewMapKey) return; viewMapKey = game.map.key;
  if (mapMesh) { scene.remove(mapMesh); mapMesh.traverse(o => { if (o.geometry) o.geometry.dispose(); }); }
  let look = lookFor(game.mode === 'classic' ? 0 : game.stage || 0);
  if (game.map.big) { const th = curTheme = themeFor(game.opts.theme, game.stage || 0), N = th.now; setGroundTheme(th); setGroundFeel(th); clearTracks(); setMinimapTheme(th); if (ENEMY_PRE && actors) { const ch = setEnemyModels(ENEMY_PRE, k => !!BLOCKS_M[k], th.time === 'night'), cb = setBossModel('b-' + ENEMY_PRE + '-' + (Math.min(2, game.stage || 0) + 1), k => !!BLOCKS_M[k]); if (ch && actors.rebuildSwarm) actors.rebuildSwarm(); void cb; }       /* the map's night creatures and the stage's own boss body */ setAmbience(th.ambience + '_' + th.time.toUpperCase()); look = Object.assign({}, lookFor(0), { name: th.id + '-' + th.time, sky: N.sky, fogNear: N.fog[0], fogFar: N.fog[1], dome: N.dome, actor: N.actor, vibe: skyVibeFor(th.id, th.time, game.opts.difficulty) }); th.storm = look.vibe && look.vibe.storm; th.kindle = look.vibe && look.vibe.kindle; sun.color.setHex(N.sun.color); sun.intensity = N.sun.k; { const sv = look.vibe && look.vibe.sun, az = sv ? sv.dir[0] * Math.PI / 180 : 0.4636; sun.position.set(Math.cos(az) * 67, 20 + 140 * N.sun.elev, Math.sin(az) * 67); }       /* the key light comes from where the map's sun stands (its height still the stage's own, so a low sun never darkens the land) */ hemi.color.setHex(N.hemi[0]); hemi.groundColor.setHex(N.hemi[1]); hemi.intensity = N.hemi[2]; }       // the map theme and its time of day (src/data/themes.js): stage 1 morning, 2 evening, 3 night
  applyStageLook(look);       // the stage's palette: ground, rim, sky and fog, seal
  mapMesh = buildMapMesh(game.map, look); scene.add(mapMesh);
  { const mp = game.map; skyLife.setMap(mp, curTheme); groundLife.setMap(mp, curTheme, (x, z) => openViewH(mp, x, z), (x, z) => heightAt(x, z), (x, z) => { const col = game.colliders; if (!col) return false; if (col.ensure) col.ensure(x - 2, z - 2, x + 2, z + 2); return !!solidAtCol(col, x, z, 0.35); }); juice.weather(mp.big ? feelFor(curTheme).weather : null, Math.cos(mp.dune ? mp.dune.wind : 0), Math.sin(mp.dune ? mp.dune.wind : 0)); }       // the map's ground life and weather
  if (game.map.v2) input.yaw = chooseStartYaw(game.map);       // a designed map: the camera starts turned toward the best view from the spawn (open ground, a landmark or the gate, two tiers; never a wall within 40 m)
  if (waterMesh) { scene.remove(waterMesh); waterMesh.geometry.dispose(); waterMesh = null; } { const pl = poolSpots(game.map); if (pl.length) { waterMesh = buildWater(pl, look); scene.add(waterMesh); } } if (seaMesh) { scene.remove(seaMesh); seaMesh.geometry.dispose(); seaMesh.material.dispose(); seaMesh = null; } if (game.map.waterY !== undefined && curTheme && curTheme.water) { seaMesh = new T.Mesh(new T.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), waterFeel(new T.MeshLambertMaterial({ color: curTheme.water[0], transparent: true, opacity: curTheme.water[1], depthWrite: false }), feelFor(curTheme).glow[0])); seaMesh.position.y = game.map.waterY; seaMesh.renderOrder = 2; scene.add(seaMesh); }       // the open water of a water map: one sheet at the water level, following the camera
  curLook = look;
    if (gateSeal) scene.remove(gateSeal); gateSeal = buildGateSeal(game.map, look); scene.add(gateSeal);
    if (grassMesh) { scene.remove(grassMesh); grassMesh.geometry.dispose(); grassMesh = null; }
    if (sceneryGroup) { scene.remove(sceneryGroup); sceneryGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); }); sceneryGroup = null; }
    if (!/[?&]scenery=0/.test(DQ)) { sceneryGroup = buildScenery(game.map, game.stage || 0, assets); scene.add(sceneryGroup); setShadeMask(sceneryGroup.userData.mask, look); if (game.map && game.map.open) MASK.ck.value = 0; /* the open desert has no cloud shadows on the sand */ grassMesh = blocksOn ? null : buildGrass(game.map, game.stage || 0, sceneryGroup.userData.scatter, grassTheme(sceneryGroup.userData.theme), null, scene.fog.near); if (grassMesh) scene.add(grassMesh); ambient.setSpots(sceneryGroup.userData.flowerSpots, game.stage || 0, game.map.hash); } else { ambient.clear(); setShadeMask(null, look); } minimap.setMap(game.map);
    camera.far = game.map && game.map.big ? 6000 : game.map && game.map.open ? 1300 : 600; camera.updateProjectionMatrix();       // the open desert shows its far mountains
    DSB.step('Compiling shaders', 0.72);
    try { renderer.compile(scene, camera); } catch (e) { /* warm-up is best effort */ }       // shaders are built behind the stage card, so the first frames do not hitch
}
let duelist = 'wend';       // the first free duelist; a pick on the select screen (or a test hook's pickDuelist) sets another
const withProps = /[?&]props/.test(DQ);       // map objects are placed by the coming map generator; ?props shows the region-placed test set
const RUN_OPEN = !/[?&]terrain=classic/.test(DQ), RUN_ARCH = (/[?&]arch=([a-f])/.exec(DQ) || [])[1];
const MENU_SEED = +((/[?&]menuseed=(\d+)/.exec(DQ) || [])[1] || 47514), MENU_ARCH = (/[?&]menuarch=([a-f])/.exec(DQ) || [])[1] || 'f';       // the menu backdrop is always the open desert, from a fixed seed with a good view; runs follow the terrain option as before
// The band's clock to the sim's beat clock: a tempo record when the effective bpm changes (a new set, a rate step on a phrase line) or the sim drifts more
// than 12 ms from the band (resume after a pause, the audio clock against the frame clock). At most one every 0.25 s. View only reads; the sim takes it as input.
let tempoAt = 0;
function bandTempo() { const mc = musicClock(); if (!mc || !audio.ctx || !mc.bpm) return 0; const now = performance.now(); if (now - tempoAt < 250) return 0;
  const k = game.oaths && game.oaths.hasty ? 1.25 : 1, bpm = mc.bpm * (mc.rate || 1), bpmSim = bpm / k, beatSec = 60 / bpm, x = (audio.ctx.currentTime + 0.03 - mc.startTime) / beatSec, ph = x - Math.floor(x);       /* the sim runs 30 ms ahead of the band (plus up to one sim step), so an on-grid shot reaches the sound director just before its sixteenth: measured 391 of 392 shot sounds on it, against 351 of 398 at 50 ms (sound thread, 29 Nov) */
  if (mc.startTime > audio.ctx.currentTime) return 0;       /* a planned set whose first downbeat has not come: keep the band that is sounding */
  const B = game.beat; let send = !B || Math.abs(B.bpm - bpmSim) > 0.01;
  if (!send) { const sp = B.pos / BEAT.sub, d = (ph - (sp - Math.floor(sp)) + 1.5) % 1 - 0.5; send = Math.abs(d * beatSec) > 0.012; }
  if (!send) return 0; tempoAt = now; return encodeTempo(bpmSim, ph); }
const PROOF = devParam('proof') !== null;       /* the speed rules test on the bell court (src/view/proofcard.js); #proof on the hosted copy */
const GAME_OPTS = { duelist, mode: 'run', world: withProps ? 'regions' : 'none', sample: /[?&]sample=1/.test(DQ), terrain: 'open', roster: !/[?&]roster=0/.test(DQ), theme: BOOT_THEME, card: !/[?&]foot=1/.test(DQ), flow: /[?&]flow=1/.test(DQ) ? 'v1' : 'v2', arch: RUN_ARCH || MENU_ARCH, gym: !TEST && /[?&]gym=1/.test(DQ), test: TEST, plan: !!TEST || !/[?&]plan=0/.test(DQ), feel3: PROOF || /[?&]feel3=1/.test(DQ), beat: /[?&]beat=1/.test(DQ) };
if (!TEST && !/[?&]squares=0/.test(DQ)) { if (BOOT_THEME === 'ashen-orchard') squaresInto(GAME_OPTS, null, SQUARE_SETS['ashen-orchard'].slots, (await import('./data/squares/orchard-baked.gen.js')).SQUARES_BAKED);       /* Ashen Orchard's seven squares on its own stepped 3x3 (14 Dec), loaded only on that map */
  else squaresInto(GAME_OPTS, null, SQUARE_SLOTS, SQUARES_BAKED); }       /* the desert's five squares are the ground (owner: Good, 11 Dec); a map with no squares of its own keeps the desert's plan as before; ?squares=0 for the plain map */
const game = new Game(/[?&]seed=(\d+)/.test(DQ) ? +/[?&]seed=(\d+)/.exec(DQ)[1] : MENU_SEED, GAME_OPTS);       /* the hand-built map where one exists (src/data/plans); ?plan=0 for the seeded rooms */
const MENU_TIME = { easy: 0, medium: 1, hard: 2 }[(LAST && LAST.diff) || 'easy'] | 0;       // SCR-39 (11 Dec): the menu's world is morning for Easy, evening for Medium, night for Hard (the difficulty last played)
if (MENU_TIME > 0 && !TEST && game.stages) { try { jumpToStage(game, MENU_TIME); } catch (e) { console.warn('menu world: no later time of day', e.message); } }       // the menu world is the last map at the time of day it was last ridden (the menu game has 2 stages; jumpToStage widens the list, so Hard reaches night)
// the test drop: every new run starts at the drop point; T, the pad's Select (View) or the on-screen button puts the rider back there at once
function testReset() { if (!TEST || MODE !== 'play') return; const d = testDrop(game); if (d) { input.yaw = d.yaw; input.pitch = 0; chase.reset(); } }
if (TEST) { const r0 = game.reset.bind(game), btn = testResetButton(testReset); game.reset = (...a) => { r0(...a); if (!testDrop(game)) { btn.textContent = 'NO PLACE ' + TEST.id; console.warn('test drop: the plan has no place ' + TEST.id); } }; window.addEventListener('keydown', e => { if (e.code === 'KeyT' && !e.repeat) testReset(); }); }
const host = benchHost(createBrowserHost(canvas));       // a bench visit (src/core/bench.js) plays on a save in memory unless profile=player
const save = loadSave(host);
const AUDIO_READY = initAudio(save.settings).then(ok => { if (ok) { const warm = () => preload(['RD03', 'RD07', 'RD10', 'RD11', 'RD05', 'RD12', 'SF012', 'SF013', 'SF080', 'SF081', 'SF014', 'SF104', 'RD08', 'RD09', 'SF041', 'SF037', 'SF046', 'SF048', 'SF054', 'SF056', 'SF038', 'SF020', 'DL01', 'DL03', 'DL04', 'DL05', 'DL06', 'DL07', 'DL08', 'DL10', 'DL11', 'DL13', 'DL14', 'SF026', 'SF030', 'SF031', 'SF032', 'SF033', 'SF034', 'SF035', 'SF036', 'CRJ01', 'CRJ02', 'CRJ03', 'CRJ04', 'CRJ05', 'CRJ06', 'CRE01', 'CRE02', 'CRE03', 'CRE04', 'CRE05', 'CRE06', 'CRE07', 'CRE08', 'BK01', 'GR01', 'GR02', 'BK02', ...MOUTH_WARM /* every summoner's mouth, warm with the menus */, ...warmFor(PARKMAT[game.opts.theme] || 'stone'), ...[...audio.takes.keys()].filter(k => /^CR_/.test(k))]);       /* every summon voice too (about 400 KB), so a first cry is never lost */ window.addEventListener('pointerdown', warm, { once: true }); window.addEventListener('keydown', warm, { once: true }); } });       // the sound pack (silent without it)
const fx = new Fx(scene, save.settings);
const rideFx = new RideFx(scene, fx, window.THREE);       // the ride's feedback: the landing kind, the crouch charge glow, the slide sprays, the wall and boost pop bursts (view/ridefx.js)
const juice = new Juice(scene, (x, z) => heightAt(x, z), n => fx.shake(n)); juice.cam = camera;
const groundLife = new GroundLife(scene); const skyLife = new SkyLife(scene);       // small life on the ground of the open world: tufts, stones, flowers, shards (view only)
const actors = new Actors(scene, assets, fx); actors.ownCtx = { camera, renderer };
const showStop = new ShowStopperFx(fx, juice, actors);       // the show-stopper and God Attack looks, the status signatures and the role cues: src/view/showstopper.js
const kitFx = new KitFx(fx, juice);       /* the duelists' kits on screen (src/view/kitfx.js): the sim's 'kit' events and the passives that have none */
const fusionFx = new FusionFx(fx, juice, actors);       // the attack rule's looks the sim's own records do not draw (statuses, zones, Charge, Totem, Eruption, reaction kinds): src/view/fusionfx.js
// the approved boards (level editor DUEL-10, DUEL-21, DUEL-22): the rider stands on the character's own board in place of the ride card once the board
// engine has loaded (src/view/boards.js); ?board=3 (k) or ?board=kael-10 (id) picks one to look at, else the character's Common starter (no board picker yet)
{ const q = devParam('board'); window.__dsBoardId = q ? (/^\d+$/.test(q) ? +q : q) : null; }
const BOARDS_READY = loadBoards().then(ok => { if (ok) shadeBoards(scene); });
if (RUN_OPEN) loadVortex();       /* the opening's vortex comes in with the menu (the menu already draws the face), so a run's opening never finds it missing */
let _bBar = 0, _bLast = 0;       /* the beat as one running count (bars x 4 + beat + phase) for the board's face */
function boardBeat() { const b = beat(); if (b.bar < _bLast) _bBar++; _bLast = b.bar; return _bBar * 4 + b.bar + b.ph; }
// the sky's light on the beat (owner, 2 Dec: "a quiet treat on the horizon"): the sun disc or the moon swells a little on the band's beat, by how full the Flow meter is and how fast the rider goes
function sunBeat() { const p = MODE === 'play' && game.p, rd = p && p.ride && p.ride.on ? p.ride : null, S = save.settings, M = audio.ctx && audio.music;
  E.sunP.value = p && M ? sunPulse(beat().ph, flowFull(game.rflow && game.rflow.step), rd ? rd.speed || 0 : Math.hypot(p.vx || 0, p.vz || 0), !!(S.reduceMotion || S.reduceFlashing)) : 0; }
// the page's own offer screen (the offers the kit does not draw): its cards bounce on the band's beat, the same bounce as the kit's offer cards
const BOUNCE_K = [0, 0.15, 0.3, 0.5, 0.75, 1].map(u => ({ offset: u, translate: '0 ' + (-6 * bounceAt(u)).toFixed(2) + 'px' }));
let obLast = -1;
function offerBounce() { const el = $('offerScreen'); if (MODE !== 'offer' || !el || !el.classList.contains('on') || el.classList.contains('closing')) { obLast = -1; return; }
  const mc = musicClock(); if (!mc || !audio.ctx || !mc.bpm) return; const b = Math.floor((mc.bar || 0) * 4 + (audio.ctx.currentTime - mc.startTime) * mc.bpm / 60); if (b === obLast) return;
  const first = obLast < 0; obLast = b; if (first || save.settings.reduceMotion || document.body.classList.contains('rm')) return;
  const ms = bounceMs(mc.bpm); for (const c of el.querySelectorAll('.card')) if (c.animate) c.animate(BOUNCE_K, { duration: ms }); }
const ambient = new Ambient(scene, assets.butterflyPrep);
const threads = new LeyThreads(scene, 6);                               // crimson ribbons toward the Gate
const props = new Props(scene);
const chase = new ChaseCamera(camera);
let arenaV = null, arenaFog = null;       // the bench arena's view (src/view/arenaview.js), loaded only when the bench turns the arena on (dev only)
const input = host.input;
const minimap = new Minimap($('minimap'));
syncMap();

let touch = null, autoWalk = null, mapOpen = false;                                        // tap-to-use: walk to a far chest, then open it
const sealToast = sealToasts(showBanner);
const GUARD = { ds: 'guard' };       /* the Back guard's history entry (see popstate below) */
let kit = null;       // the UI kit over the page (src/ui/dsui-bridge.js), mounted once the sound director exists
let pendingUse = false, MODE = 'start', last = 0, frozen = false, holdT = 0, lastFusions = 0;

// settings: reduce motion turns off shake, hit-stop, flashes, the boss zoom and the follow lag
function applySettings() {
  setVolumes(save.settings || {});
  const s = save.settings; document.body.classList.toggle('rm', !!s.reduceMotion); chase.lag = !s.reduceMotion;
  { const fr = s.frameRate !== undefined ? s.frameRate : defaultFor('frameRate', deviceClass()); fpsCap = [30, 60, 90, 120].includes(+fr) ? +fr : 0; }       /* Settings > Frame rate; 'match' (the PC default) runs at the display's own rate: 120 or 144 Hz screens are never held at 60 */ for (const el of document.querySelectorAll('.setFps')) el.value = fpsCap;
  fovSetting = Math.max(80, Math.min(115, +s.fov || 100)); fitFov(); for (const el of document.querySelectorAll('.setFov')) el.value = fovSetting; for (const el of document.querySelectorAll('.setFovV')) el.textContent = fovSetting;
  { const cls = deviceClass(), V = (id, d) => { const v = s[id]; if (v !== undefined) return v; const dv = defaultFor(id, cls); return dv === null || dv === undefined ? d : dv; }; window.__dsGlyphs = V('glyphs', 'auto'); fx.dmgMode = V('damageNumbers', 'all'); if (actors.own) actors.own.setOpacity(V('fxOpacity', 'auto'));       /* Options > Visual > Effects (5 Dec plan) */ fx.gentle = !!s.reduceMotion || (devParam('moments') || V('bigMoments', 'full')) !== 'full'; /* Big moments: Full by default; Reduce motion forces Gentle */ window.__dsMarker = V('duelistMarker', true) !== false; input.mult = { pad: V('lookSpeed', 5) / 5, drag: V('dragLook', 5) / 5, mouse: V('mouseLook', 5) / 5 }; const il = V('invertLook', 'none'); input.inv = { pad: { x: il === 'horizontal' || il === 'both', y: il === 'vertical' || il === 'both' }, drag: { x: il === 'horizontal' || il === 'both', y: il === 'vertical' || il === 'both' }, mouse: { x: false, y: !!V('invertMouse', false) } }; window.__dsVib = V('vibration', 70) / 100; window.__dsRideLayout = V('rideLayout', 'classic'); window.__dsRideHelpers = V('rideHelpers', 'on') !== 'off'; window.__dsRideCam = ({ off: 0, gentle: 1.4, strong: 3 })[V('camAssist', 'gentle')] || 0;       /* Camera assist: on the card the camera eases round behind the heading */ }
  const oldDetail = detailLevel(); window.__dsDetail = s.detail === 'low' || s.detail === 'medium' || s.detail === 'high' ? s.detail : null; if (oldDetail !== detailLevel()) resize(); composite.on = detailLevel() !== 'low' && !/[?&]composite=0/.test(DQ); for (const el of document.querySelectorAll('.setDetail button')) el.classList.toggle('on', el.dataset.v === detailLevel());       // Detail: Low drops the composite pass and the blade grass; it applies live to the composite and to the next stage's grass
  for (const el of document.querySelectorAll('.setRM')) el.checked = !!s.reduceMotion;
  for (const el of document.querySelectorAll('.setShake')) { el.value = s.shake; el.disabled = !!s.reduceMotion; }
  for (const el of document.querySelectorAll('.setShakeV')) el.textContent = s.reduceMotion ? 'off' : s.shake;
}
function bindSettings() {
  for (const el of document.querySelectorAll('.setRM')) el.onchange = () => { save.settings.reduceMotion = el.checked; applySettings(); writeSave(host, save); };
  for (const el of document.querySelectorAll('.setShake')) { el.oninput = () => { save.settings.shake = +el.value; applySettings(); }; el.onchange = () => writeSave(host, save); }
  for (const el of document.querySelectorAll('.setDetail button')) el.onclick = () => { save.settings.detail = el.dataset.v; applySettings(); writeSave(host, save); };
  for (const el of document.querySelectorAll('.setFps')) el.onchange = () => { save.settings.fpsCap = +el.value; applySettings(); writeSave(host, save); };
  for (const el of document.querySelectorAll('.setFov')) { el.oninput = () => { save.settings.fov = +el.value; applySettings(); }; el.onchange = () => writeSave(host, save); }
  applySettings();
}
bindSettings();

function lock() { if (canvas.requestPointerLock) { try { const q = canvas.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch (e) {} } }       // (started with no click, a run straight from the address: the browser refuses the lock, and that refusal is not an error; the first click on the view takes it, below)
// the build in hand: when a COMMIT.txt sits beside the page, its short hash shows as one small quiet line in the bottom left corner while the game is paused, or always with ?debug=1 (no file: nothing)
fetch('./COMMIT.txt', { cache: 'no-store' }).then(r => (r.ok ? r.text() : '')).then(t => { const m = /^\s*([0-9a-f]{7,40})\b/i.exec(t || ''); if (!m) return; const el = document.createElement('div'); el.textContent = m[1].slice(0, 7);
  el.style.cssText = 'position:fixed;left:6px;bottom:4px;z-index:60;font:10px/1 monospace;color:#fff;opacity:.45;pointer-events:none;text-shadow:0 1px 2px #000;display:' + (/[?&]debug=1/.test(DQ) ? 'block' : 'none'); document.body.appendChild(el); window.__dsBuildEl = el; }).catch(() => {});
function setMode(m) {
  if (window.__dsBuildEl && !/[?&]debug=1/.test(DQ)) window.__dsBuildEl.style.display = m === 'pause' ? 'block' : 'none';
  if (m !== MODE && m === 'pause' && audio.ok && audio.ctx) play('SF117', { gain: -2 });       /* pause has its own interface sound */
  if (m === 'dead' && MODE !== 'dead') menuMus.deadAt = performance.now();       // the run's end sting plays alone for 4 s before the menu bed comes back
  MODE = m; if (m !== 'start') window.__dsHideRider = false; input.enabled = m === 'play'; clearRing(); document.body.dataset.mode = m; if (m !== 'play') clearBanners(); if (m === 'start' || m === 'dead') sealToast.clear();          // the run HUD hides under the menus (see the data-mode rules in index.html)
  for (const [id, mm] of [['startScreen', 'start'], ['pauseScreen', 'pause'], ['deadScreen', 'dead'], ['offerScreen', 'offer']]) $(id).classList.toggle('on', m === mm && !(mm === 'offer' && kit && kit.wants(game)));
  if (m !== 'play' && document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
  $('hint').textContent = m === 'play' && !document.pointerLockElement && !(touch && touch.isTouch) && !firstPad() ? 'Click to look around' : ''; if (touch) touch.setEnabled(m === 'play');
  if (m === 'pause') renderPause(game);
  if (kit) kit.mode(m, game);
  last = 0;
}
function begin(mode, sel) {       // a short loading card first: the stage is drawn by the generator (a few hundred ms), so the card must be on screen before that work starts
  if (sel && sel.entry) { entryAt = -1; entryWait = false; requestAnimationFrame(() => requestAnimationFrame(() => { beginNow(mode, sel); entryWait = true; document.body.classList.add('feWait'); })); return; }       // entered through a land's window (the kit's night wall is up): no card, and the world settles from a slight zoom once the run is there (frontEntryZoom)
  const card = loadingScreen; card.classList.add('on'); requestAnimationFrame(() => requestAnimationFrame(() => { try { beginNow(mode, sel); } finally { card.classList.remove('on'); } }));
}
// the Fusion show: the world holds for a moment while the new summon's name and its two parents cross the screen (violet is the Fusion colour; no full-screen flash)
function fuseShow(id) {
  musicSting('fusion');
  if (kit && kit.fusion) { const D = cardDef(id) || {}; if (kit.fusion(id, D.name, D.from)) return; }       // the kit's big moment: the beat's rings, the creature large, its name, its parents
  const el = $('fuseShow'); if (!el) return; const D = cardDef(id) || {}, pr = (D.from || []).map(x => (cardDef(x) || {}).name || x);
  el.innerHTML = '<i></i><small>FUSION</small><b>' + (D.name || 'Fusion') + '</b>' + (pr.length === 2 ? '<span>' + pr[0] + ' <em>+</em> ' + pr[1] + '</span>' : '');
  el.classList.remove('fu'); void el.offsetWidth; el.classList.add('fu'); clearTimeout(fuseShow.t); fuseShow.t = setTimeout(() => el.classList.remove('fu'), 1900);
}
function beginNow(mode, sel) {
  clearPin();
  sealToast.clear();
  game.opts.practice78 = (sel && sel.practice78) | 0;
  sel = sel || {};
  { const M = MAPS_ALL.find(m => m.id === (sel.map || 'ruins')), want = (M && M.theme) || 'desert'; if (sel.map && want !== BOOT_THEME && !sel.resumed) { try { window.name = 'ds-start:' + JSON.stringify({ mode: typeof mode === 'string' ? mode : 'run', sel: Object.assign({}, sel, { resumed: true }) }); } catch (e) { /* no window name */ } writeSave(host, save); const s = pageSearch().replace(/[?&](map|theme|gym)=[^&]*/g, '').replace(/^&/, '?'); try { history.replaceState(GUARD, '', location.pathname + s + '#' + want); } catch (e) { location.hash = want; } loadingScreen.classList.add('on'); location.reload(); return; } }       // another map's world (its structures, enemies and ground) is loaded when the page starts, so picking it restarts the page on that map and the run begins as soon as it is up
  if (sel.duelist) pickDuelist(sel.duelist);
  { const W = worn(save.meta, duelist), look = W.suit > 0 ? riderModel(duelist, W.suit) : null; window.__dsBoardId = duelist + '-' + (W.board + 1); window.__dsLook = look; if (look) loadMapModels([look]); }       // the Wardrobe: the skin and the board this character wears
  game.opts.terrain = RUN_OPEN ? 'open' : undefined; game.opts.arch = RUN_ARCH;       // a run builds its own map; only the menu backdrop is always the open desert
  game.opts.mode = typeof mode === 'string' ? mode : 'run'; game.opts.world = 'regions'; game.opts.autoLoot = true; game.opts.itemArt = true; game.opts.difficulty = sel.difficulty || save.settings.difficulty; game.opts.oaths = sel.oaths || []; game.opts.map = sel.map || 'ruins';
  game.opts.rideAssist = inputMode() === 'touch' && window.__dsRideHelpers !== false; game.opts.autoGrind = !(inputMode() === 'touch' && window.__dsRideHelpers === false);       // Riding helpers (touch): landing assist and auto-grind, each off with the setting
  if (!game.opts.practice78) { save.last = { duelist, map: game.opts.map, diff: game.opts.difficulty, time: 0 }; writeSave(host, save); }       // what the start screen and the menus show next time: this duelist in this map
  { const owned = save.meta.boards || ['plain-back', 'sun-back', 'tide-back']; game.opts.board = owned.includes(save.meta.board) ? save.meta.board : 'plain-back'; }       // the card back you ride       // Card Riding landing assist: on for touch (Flow x1 and x2 only)
  if (!game.opts.practice78 && !diffUnlocked(save.meta, game.opts.map, game.opts.difficulty)) { game.opts.difficulty = 'easy'; if (save.settings.difficulty !== 'easy' && !diffUnlocked(save.meta, game.opts.map, save.settings.difficulty)) save.settings.difficulty = 'easy'; }       // a locked difficulty can never be the one played (debug starts and old saves included)
  game.opts.seat78 = nextSeat(save.meta, game.opts, sel.trial78);
  if (game.opts.difficulty==='hard' && game.opts.map==='ruins' && game.opts.practice78!==4 || game.opts.seat78) loadMapModels(seatAssets(game.opts.seat78));
  { const q = (/[?&]court=([a-z]+)/.exec(DQ) || [])[1];       // the Court: a god is met only in a Hard run where its own way in is done (src/sim/court-ways.js, UNLOCK-15; its summons load then, onEvent courtway). ?court=<god> meets one in any run
    game.opts.court = COURT_GODS.includes(q) ? q : null;
    if (game.opts.court) loadMapModels(godDeck(game.opts.court)); }       // its four Court God summons, loaded long before the fight
  kitFx.reset(); ended = false; plateIdol = false; sigils.length = 0; lastFusions = 0; holdT = 0; seenSp.clear(); fx.push = 0; capBurstDone = false; tb.on = false; tb.fired = false; fx.dir.newRun(); fx.stopB.log.length = 0; fx.stopB.last = -1e9; fx.stopLog.length = 0; game.opts.meta = simMeta(save.meta); bars.reset(); mouthWant(); game.reset(/[?&]seed=(\d+)/.test(DQ) ? +/[?&]seed=(\d+)/.exec(DQ)[1] : Date.now() & 0xffff, duelist); game.acc = 0; input.yaw = 0; input.pitch = 0; startYawDue = true; chase.reset(); input.keys = {};
  for (const m of actors.monsters.values()) scene.remove(m); actors.monsters.clear();
  for (const m of actors.specials.values()) scene.remove(m); actors.specials.clear();
  for (const m of actors.spCrowns.values()) scene.remove(m); actors.spCrowns.clear();       /* the elites' crowns go with them */
  for (const m of actors.chests.values()) scene.remove(m); actors.chests.clear();
  if (skyFor(game)) skyPrep();       // a run that can reach the sky arena: its place made now, behind the loading card, so the last Mouth only lays it (view/skyview.js)
  drawHud(game, true); setMode('play'); lock();
  { const k = MAPKEY[game.opts.theme] || 'desert'; setRoom(SD.room(k)); introWant = k; } pov.reset();
  SD.board(actors._board3 ? actors._board3.id : null);       /* the shimmer is set again on every run start and restart */       // stage 1's room and map intro (the sim's 'stage' event comes from stage 2 on); the intro goes out once the stage music is planned, on the next beat of the music you hear (see rideJuice)
  mouthBegin(); if (!mouthI && kit && kit.hudIn) kit.hudIn();       // no opening: the HUD slides in now
  const blind = !!game.oaths.blind; for (const id of ['minimap', 'boss', 'plate']) $(id).style.visibility = blind ? 'hidden' : '';      // Blind Oath
}
function pickDuelist(id) { duelist = id; }
// ---- the run's opening (LOAD-08): the summoner's mouth (src/view/mouthplan.js, src/view/mouthintro.js). The sim waits (game.intro) while it plays.
// In full the first time on each map and time of day (save.meta.mouthsSeen), then a 2 s cut; Reduce motion plays it twice as fast, with no shudder or shake.
// A tap, A, Space or Enter skips it: the sim starts at once and the camera eases into the run camera. No mouth model (or none in 2 s): the run starts as before.
let mouthI = null; const mouthHold = 14;       // the sim's own cap on the wait, past any load and the longest opening
function mouthWant() {
  if (mouthI) mouthEnd(true);
  const m = game.opts.mode, ok = RUN_OPEN && !(game.opts.practice78 > 1) && (m === 'run' || m === 'quick') && !game.opts.test && !game.opts.gym && !PROOF && devParam('mouth') !== '0';       // (mouth=0: a dev visit without it)
  game.opts.intro = ok ? mouthHold : 0; if (!ok) return;
  const time = themeFor(game.opts.theme, 0).time, id = mouthId(duelist, time), key = seenKey(game.opts.map, time), seen = save.meta.mouthsSeen || (save.meta.mouthsSeen = []), rm = !!save.settings.reduceMotion;
  const mode = seen.includes(key) ? 'cut' : rm ? 'reduce' : 'full'; if (!seen.includes(key)) { seen.push(key); writeSave(host, save); }       // seen once it has started: a skip still counts
  const TL = mouthTimeline(id); mouthI = { id, duelist, time, mode, rm, TL, len: playLength(mode, TL), c: 0, t: 0, wait: 0, m: null, opened: false, shut: false, tail: null };
  { const h = parseFloat(devParam('mouth')); if (h > 0) { mouthI.mode = rm ? 'reduce' : 'full'; mouthI.len = playLength(mouthI.mode, TL); mouthI.hold = Math.min(mouthI.len - 0.01, h); } }       // mouth=<s> (dev): a still of the opening at s seconds, for pictures
  loadMapModels([id]); loadVortex();
}
function mouthBegin() { if (!mouthI) return; document.body.classList.add('mouthOn'); const el = $('mouthSkip'); if (el) el.textContent = inputMode() === 'touch' ? 'Tap to skip' : document.body.dataset.input === 'pad' ? 'A to skip' : 'Space to skip'; }
function mouthHud(on) { const was = document.body.classList.contains('mouthOn'); document.body.classList.toggle('mouthOn', on); if (!on && was && kit && kit.hudIn) kit.hudIn(); /* the run is first seen: the HUD slides in */ if (!on) { const nm = $('mouthName'); if (nm) nm.classList.remove('on'); } }
function mouthEnd() { const I = mouthI; if (!I) return; mouthI = null; window.__dsMouthT = -1; disposeMouth(I.m); mouthHud(false); game.skipIntro(); }
// a skip: the sim starts now; the face drops away and the camera eases from where it is into the run camera over 0.45 s (no snap)
function mouthSkip() {
  const I = mouthI; if (!I || MODE !== 'play' || I.c < 0.3 || I.tail) return false;
  if (!I.m) { mouthEnd(); return true; }
  if (I.opened && !I.shut) SD.ui('mouth-shut', I.id);       // skipped while open: the lips meet now
  I.tail = { k: 0, pos: camera.position.clone(), q: camera.quaternion.clone(), y: I.m.bg.root.position.y }; mouthHud(false); game.skipIntro(); return true;
}
window.addEventListener('keydown', e => { if (mouthI && (e.code === 'Space' || e.code === 'Enter') && mouthSkip()) e.preventDefault(); }, true);
window.addEventListener('pointerdown', () => { if (mouthI) mouthSkip(); }, true);
// each frame before the camera is final: wait for the model, place the mouth, play the timeline
function mouthFrame(dt) {
  const I = mouthI; if (!I) return;
  if (I.tail) { if (MODE === 'play') I.tail.k += dt / 0.45; if (I.tail.k >= 1) mouthEnd(); else if (I.m) { const e = smooth(I.tail.k); I.m.bg.root.position.y = I.tail.y - e * 12; } return; }
  if (!game.intro) { mouthEnd(); return; }       // the sim's cap ran out first
  if (MODE !== 'play' || mapOpen) return;
  const p = game.p;
  if (!I.m) {
    I.wait += dt; const M = BLOCKS_M[I.id];
    if (!M || !vortexReady() || !curTheme || viewMapKey !== game.map.key) { if (I.wait > (I.hold !== undefined ? 90 : 2)) mouthEnd(); return; }       /* (a dev still waits for a slow machine's load) */
    I.m = buildMouth(M, I.duelist, I.time, (curTheme.now && curTheme.now.ground) || curTheme.ground); if (!I.m) { mouthEnd(); return; }
    const free = (x, z) => { const col = game.colliders; if (col && col.ensure) col.ensure(x - 2, z - 2, x + 2, z + 2); return !(col && solidAtCol(col, x, z, 0.4)) && Math.abs(heightAt(x, z) - p.y) < 1.6; };
    const S = I.spot = mouthSpot(p.x, p.z, input.yaw, free); I.sx = p.x; I.sz = p.z; I.sy = p.y;
    I.m.group.position.set(S.x, Math.min(heightAt(S.x, S.z), p.y + 0.3), S.z); I.m.group.rotation.y = Math.atan2(S.dx, S.dz); scene.add(I.m.group);
    input.yaw = Math.atan2(-S.dx, -S.dz); input.pitch = 0; chase.reset();       // the rider lands facing away from the mouth, and the run camera waits behind them for the fall
    if (I.mode !== 'cut') play('SF065', { gain: -7 });       // the stone grind as the face rises
    const nm = $('mouthName'); if (nm) { const MP = MAPS_ALL.find(q => q.id === game.opts.map); nm.innerHTML = '<small>' + (MP ? MP.name : '') + '</small><b>' + I.time.charAt(0).toUpperCase() + I.time.slice(1) + '</b>'; }
  }
  if (Math.hypot(p.x - I.sx, p.z - I.sz) > 3) { mouthEnd(); return; }       // something moved the rider (a dev drop): no opening
  I.c = I.hold !== undefined ? I.hold : Math.min(I.len, I.c + dt); const TL = I.TL, t = I.t = timeAt(I.c, I.mode, TL); window.__dsMouthT = I.c;
  if (!I.opened && t >= TL.open - 0.03) { I.opened = true; SD.ui('mouth-open', I.id); const nm = $('mouthName'); if (nm && I.mode !== 'cut' && !(kit && kit.ui && kit.ui._fe)) nm.classList.add('on'); }       // (entered through a land's window, the kit's own place name is up)       // the open hit, on the downbeat the cue puts at open
  if (!I.shut && t >= TL.shut - 0.03) { I.shut = true; SD.ui('mouth-shut', I.id); const nm = $('mouthName'); if (nm) nm.classList.remove('on'); }       // the lips meet
  I.pose = poseMouth(I.m, t, TL, I.rm || I.mode === 'cut', camera.position); I.rider = riderAt(t, TL);
  if (I.c >= I.len) { mouthEnd(); return; }       // the camera is already the run camera: nothing moves at the hand-over
}
const _mq = new T.Quaternion(), _mL = new T.Vector3(), _mo = new T.PerspectiveCamera(), _mS = new T.Vector3();       // (_mo: a camera, so lookAt points its -z at the target)
function mouthCam() {
  const I = mouthI; if (!I || !I.m) return;
  if (I.tail) { const e = smooth(Math.min(1, I.tail.k)); camera.position.lerpVectors(I.tail.pos, camera.position, e); _mq.copy(camera.quaternion); camera.quaternion.copy(I.tail.q).slerp(_mq, e); return; }
  if (!I.pose) return;
  const S = I.spot, TL = I.TL, t = I.t, g = I.m.group.position, rx = -S.dz, rz = S.dx, C = camAt(t, TL, I.rm || I.mode === 'cut'), R = I.rider;       // (dx, dz): out of the mouth toward the spawn; (rx, rz) to its right
  const n = I.rm || I.mode === 'cut' ? 0 : I.pose.ground, tt = performance.now() / 1000, j = n * 0.021;       // the soft ground shake: a slow, smooth wobble, never a jolt
  _mo.position.set(I.sx + S.dx * C.d + rx * C.side + j * Math.sin(tt * 31), I.sy + C.h + j * Math.sin(tt * 37 + 1.3), I.sz + S.dz * C.d + rz * C.side + j * Math.sin(tt * 29 + 2.1));
  _mS.set(g.x, g.y + 4.2 + C.lift * 0.8, g.z); _mL.set(g.x + S.dx * R.z, I.sy + 1.2 + R.y * 0.5, g.z + S.dz * R.z); _mS.lerp(_mL, C.look); _mo.lookAt(_mS);
  if (C.fall <= 0) camera.position.copy(_mo.position);
  else {       // the fall circles round the rider (radius and height eased, the shorter way round), so the camera never cuts through the rider on its way behind them
    const ax = _mo.position.x - I.sx, az = _mo.position.z - I.sz, bx = camera.position.x - I.sx, bz = camera.position.z - I.sz, ra = Math.hypot(ax, az), rb = Math.hypot(bx, bz), a0 = Math.atan2(ax, az);
    let da = Math.atan2(bx, bz) - a0; da = Math.atan2(Math.sin(da), Math.cos(da)); const f = C.fall, an = a0 + da * f, r = ra + (rb - ra) * f;
    camera.position.set(I.sx + Math.sin(an) * r, _mo.position.y + (camera.position.y - _mo.position.y) * f, I.sz + Math.cos(an) * r); }
  _mq.copy(camera.quaternion); camera.quaternion.copy(_mo.quaternion).slerp(_mq, C.fall);       // the fall: from the intro camera into the run camera, which it equals at the end
}
// the rider as the view draws it: out of the vortex on the card; the sim's own rider is put back right after the actors are drawn
let mouthRide = null;
function mouthRiderOn() {
  const I = mouthI; if (!I || !I.m || !I.rider || I.tail) return null; const p = game.p, R = I.rider, S = I.spot, g = I.m.group.position;
  const keep = { x: p.x, y: p.y, z: p.z, px: p.px, py: p.py, pz: p.pz, face: p.face, pface: p.pface, ride: p.ride };
  const x = g.x + S.dx * R.z, z = g.z + S.dz * R.z, y = R.on ? (R.landed ? I.sy : Math.max(heightAt(x, z), g.y)) + R.y : g.y - 30, h = Math.atan2(S.dx, S.dz);
  if (!mouthRide) mouthRide = makeRide(); mouthRide.on = true; mouthRide.heading = h; mouthRide.speed = R.speed;
  p.x = p.px = x; p.y = p.py = y; p.z = p.pz = z; p.face = p.pface = h; p.ride = mouthRide;
  return () => Object.assign(p, keep);
}
let _lmKey = '', _lm = null;
function menuLandmark() {       // what the menu camera looks toward: the nearest big mesa 45 to 220 m from the spawn (the gate has no beacon any more); the gate only if there is none
  const m = game.map; if (!m) return null; if (_lmKey === m.key) return _lm; _lmKey = m.key; let best = null, bd = 1e9;
  for (const b of m.blocks || []) { const d = Math.hypot(b.cx - m.spawn.x, b.cz - m.spawn.z); if (b.tone > 0 && b.rz >= 5 && d > 45 && d < 220 && d < bd) { bd = d; best = { x: b.cx, z: b.cz }; } }
  return (_lm = best || (m.gate ? { x: m.gate.x, z: m.gate.z } : null)); }
// ---- the menu world: the last map at its last time of day, the last duelist on their board, and a camera per screen (the spec's front screens).
// A kit screen names its view (start, menu, duelist, map, loadout) and the bridge hands it here; the rider keeps the ride pose's idle on the band's beat.
let entryAt = -1, entryWait = false, mouthPre = '';       // when a run entered through a land's window opened (the zoom settle), or -1; entryWait: begun, its window not open yet
// the land's window opens only once the run is really there behind it: the map built and, with an opening, the mouth placed (its model loads in under 2 s, or the opening is dropped), so what is seen through it never cuts
function entryReady() { if (!entryWait) return; if (MODE !== 'play' || !game.map || viewMapKey !== game.map.key || (mouthI && !mouthI.m && !mouthI.tail)) { if (kit && kit.frontHold) kit.frontHold(); return; }       /* still coming: the kit keeps its night wall up (to its own cap) */ entryWait = false; document.body.classList.remove('feWait'); entryAt = performance.now(); if (kit && kit.frontOpen) kit.frontOpen(); }
let riderReady = null, menuView = { name: 'start', duelist: null, hide: false, focus: null }, menuFov = 0, menuOff = false, menuT = 0;
const front = frontState();       // the front of the game's camera and rider (src/view/frontCam.js): one world, no cuts between the title, the menu, duelist select and land select
function menuHeading() {       // the way the menu looks: toward the map's best opening view (the Four Graves wall on the desert)
  const m = game.map; if (!m) return 0; if (m._menuH !== undefined) return m._menuH;
  let yaw = 0.7 + Math.PI; if (m.v2 || m.startYaw !== undefined) { try { yaw = chooseStartYaw(m); } catch (e) { /* the fallback */ } } else { const lm = menuLandmark(); if (lm) return (m._menuH = Math.atan2(lm.x - m.spawn.x, lm.z - m.spawn.z)); }
  return (m._menuH = yaw + Math.PI);       // the view's direction is (-sin yaw, -cos yaw); a heading h faces (sin h, cos h)
}
let frontNow = null;       // this frame's front pose (frontCam): the rider's draw offset and head turn, put on after the sim's rider is placed
function menuCamera(tc) {
  const pc = game.p; if (!pc) return; const rm = !!save.settings.reduceMotion, dt = menuT ? Math.min(0.1, tc - menuT) : 0; menuT = tc;
  frontStep(front, menuView, dt, rm, riderLoaded);
  if (front.shown && front.shown !== game.duelist) wearRider(front.shown);       // the new duelist goes on only once the old one has ridden out
  window.__dsHideRider = !!menuView.roster || (!!menuView.hide && front.shown === menuView.duelist) || front.gone;       // a duelist not yet won: its place holds the kit's dark ghost of its portrait; land select: ridden out of the frame
  const C = frontNow = frontCam(front, pc.x, pc.y, pc.z, menuHeading(), tc, rm), rd = pc.ride;
  if (rd && rd.on) { rd.heading = C.face; rd.speed = C.speed; } pc.face = C.face;
  camera.position.set(C.x, C.y, C.z); camera.lookAt(C.lx, C.ly, C.lz); menuFov = C.fov; frameRider(pc);
  { const W = window.innerWidth, Hh = window.innerHeight, h2 = W * 9 / 16;       // a screen taller than 16:9 draws the kit's stage at the top; the world fills that stage (same width of view, centred on it), not the whole canvas
    if (Hh > h2 + 2) { menuFov = 2 * Math.atan(Math.tan(C.fov * Math.PI / 360) * Hh / h2) * 180 / Math.PI; camera.setViewOffset(W, Hh, 0, (Hh - h2) / 2, W, Hh); menuOff = true; } else if (menuOff) { camera.clearViewOffset(); menuOff = false; } }
}
// duelist select: the rider stands whole in the gap between the two panels, centred in it, as tall as the gap allows (owner, 14 Dec: "rider is not centered in a way
// that's scaled right and in view of the screen"). Where the rider lands on the screen is measured each frame against the panels and the framing eased toward it, so it
// fits a phone, a tablet or an open fold and any layout the kit draws, never a pose tuned for one screen
const RIDER_H = 3.0, frameV = new T.Vector3();
function frameRider(pc) { const A = front.adj; if (menuView.name !== 'duelist' || !kit) { A.k += (1 - A.k) * 0.1; A.s *= 0.9; A.l *= 0.9; return; } if (front.swap) return;
  const g = document.querySelector('.dsui .stage .cs-g'), pl = document.querySelector('.dsui .stage .cs-plate'); if (!g || !pl) return;
  const a = g.getBoundingClientRect(), b = pl.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight; if (!a.width || !b.width || b.left <= a.right) return;
  const top = Math.min(a.top, b.top), bot = Math.max(a.bottom, b.bottom), want = Math.min(0.88 * (bot - top), 0.85 * (b.left - a.right) / 0.62), cx = (a.right + b.left) / 2, cy = (top + bot) / 2;
  camera.updateMatrixWorld(); const pr = y => { frameV.set(pc.x, y, pc.z).project(camera); return [(frameV.x + 1) / 2 * W, (1 - frameV.y) / 2 * H]; };
  const f = pr(pc.y - 0.05), h = pr(pc.y + RIDER_H), hs = f[1] - h[1]; if (!(hs > 4) || frameV.z > 1) return;
  const mpp = RIDER_H / hs, k = 0.15;       // metres a pixel at the rider; eased: a fifth of the way a frame or so
  A.k = Math.max(0.4, Math.min(3, A.k * Math.pow(hs / want, k)));
  A.l -= ((f[1] + h[1]) / 2 - cy) * mpp * k; A.s += ((f[0] + h[0]) / 2 - cx) * mpp * k; }
// the rider as the menu draws it: moved aside while a duelist rides out or in (the sim's own rider is put back right after the actors are drawn)
function frontRiderOn() { const C = frontNow, p = game.p; actors.menuHead = MODE === 'start' && C ? [C.headYaw, C.headPitch] : null; if (MODE !== 'start' || !C || !p || (!C.dx && !C.dz)) return null;
  const keep = { x: p.x, z: p.z, px: p.px, pz: p.pz }; p.x += C.dx; p.px += C.dx; p.z += C.dz; p.pz += C.dz; return () => Object.assign(p, keep); }
function riderLoaded(id) { const m = riderModel(id), W = worn(save.meta, id), look = W.suit > 0 ? riderModel(id, W.suit) : null; return !!(m && BLOCKS_M[m] && (!look || BLOCKS_M[look])); }
function loadRider(id) {       // the duelist the menu shows: their model and the skin they wear (the Wardrobe), loaded before they are drawn
  if (!id || !riderModel(id)) return; const W = worn(save.meta, id), look = W.suit > 0 ? riderModel(id, W.suit) : null;
  return loadMapModels([riderModel(id)].concat(look ? [look] : []));
}
function wearRider(id) { if (!id || !riderModel(id)) return; duelist = id; game.duelist = id;       // the duelist on the board now, in the skin and on the board they wear
  const W = worn(save.meta, id), look = W.suit > 0 ? riderModel(id, W.suit) : null; window.__dsBoardId = id + '-' + (W.board + 1); window.__dsLook = look; }
let freshSeals = [];
initThumbs(renderer);
const menus = initMenus({ kitMain: () => (kit ? kit.showTitle() : false), save, freshSeals: () => freshSeals, persist: () => writeSave(host, save), begin, bindSettings: () => { bindSettings(); },
  showDeckBox: () => { document.body.dataset.menu = 'shop'; showDeckBox(save, () => writeSave(host, save), () => menus.showMain()); } });
$('restartBtn').addEventListener('click', () => begin(game.opts.mode, { duelist, difficulty: game.opts.difficulty, oaths: game.opts.oaths, map: game.opts.map }));
$('menuBtn').addEventListener('click', () => { setMode('start'); menus.showMain(); });
document.body.dataset.mode = MODE; menus.showMain();
const proofCard = PROOF ? makeProofCard(game, { renderSize: () => renderer.internalSize ? renderer.internalSize.x + 'x' + renderer.internalSize.y : '' }) : null;
if (proofCard) proofCard.go.addEventListener('click', () => { const b = proofCard.state.build(), on = proofCard.state.rules(); beginNow('run', {}); game.god = true; game.opts.offers = false; game.pendingLevels = 0; proofCard.setRules(on); proofCard.applyBuild(b); });       /* the test: no level-up panels and no death, so the ride is all there is */
{ let rs = null; try { if (typeof window.name === 'string' && window.name.indexOf('ds-start:') === 0) { rs = JSON.parse(window.name.slice(9)); window.name = ''; } } catch (e) { rs = null; } if (rs && rs.sel) setTimeout(() => begin(rs.mode, rs.sel), 0); }       // a map picked on the last page: its world is loaded now, so the run starts
       // the run HUD is hidden under the menus from the first frame
$('endBtn').addEventListener('click', () => { game.endRun(); results(); });
$('resumeBtn').addEventListener('click', () => { setMode('play'); lock(); });
bindHolds($('pmActions'));       // End run and Restart: a 1.0 s hold with a pointer, or two presses from a pad or keys
for (const t of document.querySelectorAll('#pmTabs [data-pt]')) t.addEventListener('click', () => pauseTab(t.dataset.pt));
$('pmMap').addEventListener('click', () => { qlCur = 'map'; toggleMap(true); });
$('qlClose').addEventListener('click', () => toggleMap(false)); for (const t of document.querySelectorAll('#qlTabs [data-qt]')) t.addEventListener('click', () => qlTab(t.dataset.qt));
$('pmSettings').addEventListener('click', () => { $('pauseScreen').style.display = 'none'; menus.showSettings('game', { inRun: true, back: () => { $('menuScreen').classList.remove('on'); $('pauseScreen').style.display = ''; } }); });
$('pmRestart').addEventListener('click', () => { const o = game.opts; game.endRun(); results(); begin(o.mode, { duelist, difficulty: o.difficulty, oaths: o.oaths, map: o.map }); });       // Restart pays like End run and goes straight to a new run with the same duelist and rules
canvas.addEventListener('mousedown', () => { if (MODE === 'play') lock(); });
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && MODE === 'play' && !mapOpen) setMode('pause');       // (the map overlay lets the pointer go itself)
  else if (MODE === 'play') $('hint').textContent = '';
});
let qlCur = 'map';
function qlTab(t) { qlCur=t; showQuick(game,t,() => minimap.drawFull($('fullmap'),game,input.yaw)); }
quickKeys(()=>mapOpen && qlCur, qlTab);
function toggleMap(force) { const want = force === undefined ? !mapOpen : force; if (want && MODE !== 'play' && MODE !== 'pause') return; mapOpen = want; $('mapOverlay').style.display = want ? 'flex' : 'none'; if (want) qlTab(qlCur); if (want) { if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock(); } else if (MODE === 'play' && !document.pointerLockElement) lock(); }       // a mouse gets its pointer back to use the overlay (the mode stays play: the overlay pauses the sim, and the lock's loss does not open the pause screen while it is open); closed in play, the view takes the pointer again (refused without a click or key: the next click on the view takes it)
window.addEventListener('keydown', e => { if (e.code === 'KeyM' && !e.repeat && (MODE === 'play' || mapOpen)) { e.preventDefault(); toggleMap(); } else if (e.code === 'Escape' && mapOpen) { e.preventDefault(); toggleMap(false); } });
$('minimap').addEventListener('click', () => { if (MODE === 'play') toggleMap(true); }); $('mapOverlay').addEventListener('click', e => { if (e.target === e.currentTarget) toggleMap(false); });       // a tap on the dim backdrop closes it; a tap inside the panel (a tab, the map, the legend) never does (its clicks bubble up to here)
let statsOpen = false;
// With the HUD focused, the kit consumes keys before the window's
// bubbling handler. Catch pause once, and only at the root of a run.
// An offer owns P, Quick Look owns Escape, and Options owns its Back key.
window.addEventListener('keydown', e => {
  if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || mapOpen || e.isComposing) return;
  if (e.target && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
  if (MODE === 'play' && (e.code === 'KeyP' || e.code === 'Escape')) {
    e.preventDefault(); e.stopImmediatePropagation(); setMode('pause');
  } else if (MODE === 'pause' && e.code === 'KeyP' && !(kit && kit.canBack()) && !$('menuScreen').classList.contains('on')) {
    e.preventDefault(); e.stopImmediatePropagation(); $('resumeBtn').click();
  }
}, true);
window.addEventListener('keydown', e => { if (e.code === 'Tab' && (MODE === 'play' || MODE === 'pause')) { e.preventDefault(); statsOpen = !statsOpen; drawStatPanel(game, statsOpen); } });
window.addEventListener('keydown', e => {
  if (MODE === 'offer' && !e.repeat && !(kit && kit.on)) offerKey(game, e.code, menu);       // the kit's own offer screens read the keys themselves
});
// Pad in every mode: Start pauses and resumes, Select opens the map, B backs out, d-pad and stick move the gold ring, A presses, X redraws and Y passes in an offer.
const inAppPad = () => / CardStashyDS/.test(navigator.userAgent || '');
const padEdges = new PadEdges(); let fitN = 0;
// the proof overlay (engine plan 0a): enemies on screen, frames a second (median over 2 s), draw calls, triangles, internal size, WebGL version and the download size. View only; hidden by default.
// Its first line is the device's real numbers for a test on the device (three fingers on the screen, F9, or Select + Y): frame time at the middle and at the slow end (95%), and how much of a
// frame the game's own work takes (sim, view, draw calls), so a slow frame reads as the game's work (cpu near the frame) or the graphics chip's (cpu well under it). Cap: Settings > Frame rate.
let proofOn = false; const proofEl = $('proof'), frameMs = [], cpuMs = { sim: [], view: [], draw: [] }, dl = { mb: null };
function toggleProof() { proofOn = !proofOn; proofEl.classList.toggle('on', proofOn); proofEl.setAttribute('aria-hidden', proofOn ? 'false' : 'true'); }
{ const pe = performance.getEntriesByType ? performance.getEntriesByType('resource') : []; let b = 0; for (const e of pe) b += e.encodedBodySize || e.transferSize || 0; dl.mb = b > 0 ? b / 1048576 : null;       // the build manifest is the target; until one exists, the bytes the page actually fetched
  fetch('build-manifest.json', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(m => { if (m && typeof m.totalBytes === 'number') dl.mb = m.totalBytes / 1048576; }).catch(() => {}); }
function proofLine() {
  const s = frameMs.slice().sort((a, b) => a - b), med = s.length ? s[s.length >> 1] : 0, p95 = s.length ? s[Math.min(s.length - 1, Math.floor(s.length * 0.95))] : 0, r = renderer.info.render, sz = renderer.internalSize;
  const avg = a => (a.length ? a.reduce((t, v) => t + v, 0) / a.length : 0), cs = avg(cpuMs.sim), cv = avg(cpuMs.view), cd = avg(cpuMs.draw);
  return (med > 0 ? (1000 / med).toFixed(0) : '-') + ' fps  frame ' + med.toFixed(1) + ' ms (95%: ' + p95.toFixed(1) + ')  cpu ' + (cs + cv + cd).toFixed(1) + ' ms (sim ' + cs.toFixed(1) + ' view ' + cv.toFixed(1) + ' draw ' + cd.toFixed(1) + ')  cap ' + (fpsCap || 'off')
    + '\n' + game.enemyCount() + ' enemies  ' + r.calls + ' draws  ' + (r.triangles / 1000).toFixed(1) + 'k tris  ' + sz.x + 'x' + sz.y + '  ' + (renderer.capabilities.isWebGL2 ? 'GL2' : 'GL1') + '  ' + (dl.mb === null ? 'dl n/a' : dl.mb.toFixed(1) + ' MB');
}
let proofT = 0, proofTouch = 0;
window.addEventListener('touchstart', e => { if (e.touches.length === 3) { toggleProof(); proofTouch = performance.now(); } }, { passive: true });
window.addEventListener('keydown', e => { if (e.key === 'F9') { e.preventDefault(); toggleProof(); } });
for (const ev of ['keydown', 'mousedown']) window.addEventListener(ev, () => { if (document.body.dataset.input === 'pad') document.body.dataset.input = 'keys'; }, { passive: true });       /* back to key prompts the moment the keyboard or mouse is used */
function padFrame(now) {
  const pad = firstPad(), names = padEdges.poll(pad, now / 1000);
  if (names.includes('y') && pad && pad.buttons && pad.buttons[8] && pad.buttons[8].pressed) { toggleProof(); if (mapOpen) toggleMap(false); return; }       // hold Select and press Y
  if (pad && pad.buttons && pad.buttons.some(b => b && b.pressed)) padSeen = now / 1000;       /* the Back guard: a Back that comes with a pad press is the pad's own */
  if (pad && padEdges.any(pad)) { if (touch && touch.padUsed() && kit && kit.padIn) kit.padIn(pad.id); if (document.body.dataset.input !== 'pad') document.body.dataset.input = 'pad'; if (window.__dsPadId !== pad.id) window.__dsPadId = pad.id; }       /* prompts follow the pad in hand, live */
  if (!names.length) return;
  const rv = document.getElementById('reveal');
  if (rv) { if (names.includes('a') || names.includes('b') || names.includes('start')) rv.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); return; }       // A skips the chest reveal (once you have seen it)
  for (const n of names) padPress(n);
}
// The Back guard (src/core/backguard.js): one history entry of the game's own sits on top, so a system Back (and the Back Android makes from
// a controller's B) lands here and does what fits the screen. It never ends a run; only a second Back on the main menu leaves.
let padSeen = -1e9, backArmed = null, backTip = null;
function pushGuard() { try { if (!(history.state && history.state.ds === 'guard')) history.pushState(GUARD, ''); } catch (e) { /* no history */ } }
function backHint(text) { if (!backTip) { backTip = document.createElement('div'); backTip.id = 'backTip'; backTip.setAttribute('role', 'status'); document.body.appendChild(backTip); } backTip.textContent = text; backTip.classList.add('on'); clearTimeout(backTip._t); backTip._t = setTimeout(() => backTip.classList.remove('on'), 2400); }
pushGuard();
function systemBack(viaHistory) {
  const now = performance.now() / 1000, kitBack = !!(kit && kit.canBack && kit.canBack());       // a UI kit screen with somewhere to step back to (its screens are out of padHasBack's sight)
  const mainMenu = MODE === 'start' && (kit && kit.on ? !kitBack : document.body.dataset.menu === 'main');       // (the kit's menus over the page: its start screen and main menu; the page's own menu flag stays 'main' under them)
  { const p = firstPad(); if (p && p.buttons && p.buttons.some(b => b && b.pressed)) padSeen = now; }       /* read the pad at the Back itself too, so a slow frame never misses it */
  const canStepBack = MODE === 'offer' ? !!(game.offer && game.offer.leave) : !mainMenu && (mapOpen || kitBack || padHasBack());
  const overPause = MODE === 'pause' && ($('menuScreen').classList.contains('on') || kitBack), d = decideBack({ mode: overPause ? 'menu' : MODE, now, padSeen, canStepBack: canStepBack || overPause, armedAt: backArmed });
  if (d === 'leave') { if (viaHistory) { try { history.back(); } catch (e) { /* nowhere to go */ } } return d; }
  if (viaHistory) pushGuard(); backArmed = d === 'arm' ? now : null;
  if (d === 'pause') { if (mapOpen) toggleMap(false); else setMode('pause'); }
  else if (d === 'resume') $('resumeBtn').click();
  else if (d === 'menu') { if (mapOpen) toggleMap(false); else if (MODE === 'offer') offerKey(game, 'KeyL', menu); else if (kitBack) kit.back(); else padBack(); }
  else if (d === 'arm') backHint('Press Back again to leave the game');
  return d;
}
window.addEventListener('popstate', () => { systemBack(true); });
installBridge(() => systemBack(false));       /* inside the app the system Back comes as window.DS_BACK() instead (src/core/appbridge.js) */
function padPress(n) {
  if (mouthI && n === 'a' && mouthSkip()) return;       // A skips the run's opening (LOAD-08)
  if (MODE === 'play' && n === 'select' && game.opts.test && game.opts.test.id === 'custom') return;       // a park from the Level builder: Select + RT goes back to the editor, a Select tap alone resets (src/core/bench.js reads the pad)
  if (TEST && MODE === 'play' && n === 'select') { testReset(); return; }       // a test drop: Select (View) puts the rider back at the drop point
  if (kit && kit.on && inAppPad()) { kit.press(n); return; }       // inside the app the kit cannot read the pad itself; in a browser it does
  if (MODE === 'offer' && kit && kit.on) return;       // the kit reads the pad itself in a browser
  if (mapOpen) { if (n === 'select' || n === 'b') toggleMap(false); else if (n === 'start') { toggleMap(false); setMode('pause'); } else if (n === 'lb' || n === 'rb') { const T = ['map', 'build', 'stats']; qlTab(T[(T.indexOf(qlCur) + (n === 'rb' ? 1 : 2)) % 3]); } else quickPad(n,qlCur); return; }
  if (MODE === 'play') {
    if (mapOpen) { if (n === 'select' || n === 'b') toggleMap(false); else if (n === 'start') { toggleMap(false); setMode('pause'); } else if (n === 'lb' || n === 'rb') { const T = ['map', 'build', 'stats']; qlTab(T[(T.indexOf(qlCur) + (n === 'rb' ? 1 : 2)) % 3]); } else quickPad(n,qlCur); return; }
    if (n === 'a' || n === 'b') skipIntro();       // the boss name card is skipped by A or B (no prompt is drawn for it)
    if (n === 'start') setMode('pause'); else if (n === 'select') toggleMap(true);
    return;
  }
  if (MODE === 'offer') {
    if (!game.offer) return;
    if (n === 'x') { offerKey(game, 'KeyR', menu); return; } if (n === 'y') { offerKey(game, 'KeyP', menu); return; } if (n === 'b') { offerKey(game, 'KeyL', menu); return; }
    if (offerGuard()) return;                                                         // nothing is taken in the first 0.3 s
  }
  if (MODE === 'pause' && (n === 'start' || n === 'b') && !$('menuScreen').classList.contains('on')) { $('resumeBtn').click(); return; }       /* B on the pause menu resumes; on Options opened from it, B steps back to the pause menu */
  if (n === 'lb' || n === 'rb' || n === 'y') { const r = padTopRoot(), el = r && r.querySelector('[data-pad-' + n + ']'); if (el) { el.click(); return; } }       /* a screen names its own shoulder and Y actions (Options: tabs and Defaults) */
  if (n === 'start' && MODE === 'start') { const r = padTopRoot(), el = r && (r.querySelector('[data-pad-start]:not([disabled])') || r.querySelector('.navRow button:not(.small):not([disabled]), #mPlay:not([disabled]), #pfGo:not([disabled])')); if (el) { el.click(); return; } }       /* Start takes a menu's main button (Next, Play) from anywhere on the screen */
  if (n === 'b') { padBack(); return; }
  if (n === 'a') { if (!ringEl()) padMove('down'); else if (!padPressEl()) padMove('down'); return; }       /* a ring left on a screen that has gone is put on the new screen, not lost */
  if (n === 'left' || n === 'right') { if (padAdjust(n)) return; }
  if (n === 'up' || n === 'down' || n === 'left' || n === 'right') padMove(n);
}
window.addEventListener('blur', () => { if (MODE === 'play') setMode('pause'); });
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => fitHud()).observe($('topright'));       /* the clock box grows when goals are added: the minimap follows it */
// the prompt and the fusion line sit just above the zone bar, and the items list stays clear of it, whatever the bar's height is
function fitHud() {
  placeTop(); const tl = $('topleft').getBoundingClientRect(); $('stats').style.top = Math.round(tl.bottom + 6) + 'px';       // (before the zone bar check: the kit's run HUD hides the bar, and the minimap was left where it was, over the goals)
  const z = $('zones').getBoundingClientRect(); if (!z.width) return;
  const top = innerHeight - z.top, ps = $('prompt'), fu = $('fusion');
  ps.style.bottom = Math.round(top + 8) + 'px'; fu.style.bottom = Math.round(top + 8 + ps.offsetHeight + 4) + 'px';
  // the items list sits beside the zone bar when there is room, else just above it; it never grows into the stats list above it
  const il = $('itemsList'), room = z.left - 64; il.style.overflow = 'hidden';
  const ib = room >= 150 ? 14 : Math.round(top + 8); il.style.bottom = ib + 'px'; il.style.maxWidth = room >= 150 ? Math.round(room) + 'px' : '';
  const st = $('stats'), stb = st.textContent ? st.getBoundingClientRect().bottom : tl.bottom;
  il.style.maxHeight = Math.max(48, Math.round(innerHeight - ib - stb - 30)) + 'px';
}
window.addEventListener('resize', fitHud);
// The top right. A phone on its side (under 520 px tall, the kit's run HUD): the minimap goes small into the corner, left of the kit's coins, and the goals box sits on its left,
// clear of the kit's clock plate in the middle (9 Dec: the 136 px minimap hung in the middle of the right side and covered the goals). Elsewhere the minimap hangs under the
// goals box as before. The goals box hides while it has nothing to say (on touch it shows only the next event, and it was an empty glass strip).
function placeTop() {
  const T = $('topright'), mm = $('minimap'); if (!T || !mm) return;
  if (fitSkyDisc(mm,game,kit)) return;
  T.style.visibility = ''; T.style.visibility = (T.innerText || '').trim() ? '' : 'hidden';       // (shown first: a hidden box's innerText is empty, it would never come back)
  const hudUp = document.body.classList.contains('kit-hud');
  if (innerHeight < 520 && innerWidth > innerHeight && (hudUp || mm.dataset.right)) {
    if (!hudUp) return;       // the kit's HUD is away for a moment (a level-up, the pause): the corner place stays as it was
    let edge = innerWidth - 8; for (const r of (kit && kit.hudRects ? kit.hudRects() : [])) if (r.top < 70 && r.left > innerWidth * 0.7) edge = Math.min(edge, r.left);
    const right = Math.round(innerWidth - edge + 8); let low = Infinity; for (const r of (kit && kit.touchRects ? kit.touchRects() : [])) if (r.right > innerWidth - right - 130 && r.left < innerWidth - right + 6) low = Math.min(low, r.top);       // (and it ends above the highest touch button under it, so touchFit never pushes it out into the view)
    const s = Math.round(Math.max(72, Math.min(124, innerHeight * 0.26, low - 22))), at = 'calc(8px + env(safe-area-inset-top, 0px))', tr = right + s + 8;
    mm.dataset.right = right; for (const [k, v] of [['width', s + 'px'], ['height', s + 'px'], ['top', at], ['right', right + 'px']]) mm.style.setProperty(k, v, 'important');
    for (const [k, v] of [['right', tr + 'px'], ['top', at], ['max-width', Math.max(72, Math.round(innerWidth / 2 - tr - Math.max(62, innerHeight * .18) - 8)) + 'px'], ['min-width', '0']]) T.style.setProperty(k, v, 'important');
    return;
  }
  if (mm.dataset.right) { delete mm.dataset.right; for (const k of ['width', 'height', 'right']) mm.style.removeProperty(k); for (const k of ['right', 'top', 'max-width', 'min-width']) T.style.removeProperty(k); }
  mm.style.setProperty('top', Math.max(Math.round(T.getBoundingClientRect().bottom + 6), 0) + 'px', 'important');
}
document.addEventListener('visibilitychange', () => { if (document.hidden && MODE === 'play') setMode('pause'); });

// Menu choices enter the sim as input on a tick, like movement does.
const idleRec = emptyRecord(), liveRec = emptyRecord();
const showOfferX = () => { if (!(kit && kit.offer(game))) showOffer(game, menu); };       // the kit takes level-ups, shrines and item chests; the old screen keeps the rest
function menu(code) { idleRec.menu = code; game.tick(idleRec); idleRec.menu = 0; afterOfferChange(); }
function afterOfferChange() {
  if (game.fusions > lastFusions) { lastFusions = game.fusions; actors.fusionAt = actors.vt; holdT = 1.4; fuseShow(game.fusionIds[game.fusionIds.length - 1]); }            // Fusion set piece: the sim waits, as it does for an offer
  if (game.offer) showOfferX();                 // redraw / banish / shop buy: same screen, new cards
  else { setMode('play'); lock(); drawHud(game, true); }
}
let ended = false, lastNewSummons = [];
function results() {
  if (game.opts.practice78 && kit) {
    if (!ended && (game.won || game.p.hp <= 0)) musicSting(game.won ? 'victory' : 'defeat');
    ended = true; setMode('dead'); kit.results(game, { chips:0 }); return;
  }
  let info = { record: { bestTime: 0 }, newBest: false };
  let unlocked = [];
  if (!ended) {                                                          // saved once per run
    ended = true; if (game.won) musicSting('victory'); else if (game.p.hp <= 0) musicSting('defeat');       /* a quit or restart plays no sting */ const chips = Math.floor(game.starChips() * (game.big ? 1 : DIFF_CHIPS[game.difficulty] || 1));         // Star Chips scale with difficulty (separate from the score multiplier)
    if (save.last && game.stage) save.last.time = Math.min(2, game.stage | 0);       // the time of day it was last ridden (morning, evening, night)
    info = recordRun(host, save, duelist, { time: game.t, kills: game.kills, level: game.level, bossKilled: game.bossKilled, chips });
    const report = game.results({ runId: 'ds-' + game.seed + '-' + save.runs }); unlocked = applyRun(save.meta, report); lastNewSummons = report.newSummons || []; freshSeals = (report.newSeals || []).slice(); for (const q of unlocked) if (q.reward && q.reward.chips) save.starChips += q.reward.chips; writeSave(host, save);
    // the verifiable replay (seed, difficulty, mode, build, the run-length input tape and the final state hash) rides along with the report
    packReplay(game.replayRaw(), typeof CompressionStream !== 'undefined' ? deflateInBrowser : null).then(r => { report.replay = r; host.reportRun(report); const base = boardUrl(save.settings); if (base) sendAndFollow(base, r, t => { $('dBoard').textContent = t; }); }).catch(() => host.reportRun(report));
  }
  $('dSeals').innerHTML = freshSeals.length && ended ? freshSeals.map(id => '<div class="unseal"><span class="sealBig"><i></i><i></i></span><span class="unsealTxt"><b>' + (OATH_BY_ID[id] ? OATH_BY_ID[id].name : id) + ' unsealed</b><br>' + (OATH_BY_ID[id] ? OATH_BY_ID[id].text : '') + '<br><span class="dim">' + (SEALS[id] ? SEALS[id].feat : '') + '</span></span></div>').join('') : '';
  { const el = $('dSummons'), ns = (lastNewSummons || []); if (el) el.innerHTML = ns.length ? '<b>New summon' + (ns.length > 1 ? 's' : '') + ' unlocked</b> ' + ns.map((id, i) => { const b = BASICS.find(x => x.id === id) || {}, g = gameId(id); return '<span class="newSum" style="--n:' + i + ';--ec:' + (SUM_COL[b.element] || '#E8C46E') + '"><img alt="" hidden data-art="' + (b.id ? summonArt(b, 0) : '') + '">' + ((cardDef(g) || {}).name || b.name || id) + '</span>'; }).join('') : ''; if (el) for (const im of el.querySelectorAll('img[data-art]')) thumbInto(im, im.dataset.art); let n = 0; for (const c of $('deadScreen').children) c.style.setProperty('--n', n++); }
  $('dQuests').textContent = unlocked.length ? unlocked.map(q => q.reward.duelist ? q.reward.duelist[0].toUpperCase() + q.reward.duelist.slice(1) + ' unlocked. ' + q.text : 'Achievement: ' + q.name + ' (' + (q.reward.chips ? '+' + q.reward.chips + ' Tribute' : 'unlocked ' + (q.reward.card || q.reward.item || q.reward.duelist || q.reward.outfit || q.reward.regalia)) + ')' + '.').join(' ') : '';
  $('resTitle').textContent = game.bossKilled ? 'VICTORY' : game.ended ? 'RUN ENDED' : 'DEFEATED';
  $('dTime').textContent = clock(game.t); countUp('dLevel', game.level); countUp('dKills', game.kills); countUp('dFusions', game.fusions);
  $('dOvertime').textContent = clock(game.overtimeSeconds()); countUp('dChips', Math.floor(game.starChips() * (game.big ? 1 : DIFF_CHIPS[game.difficulty] || 1))); countUp('dScore', game.score()); $('dDiff').textContent = DIFFICULTY[game.difficulty].name + (game.mode === 'quick' ? ' (Quick Duel)' : ''); $('dBest').textContent = clock(save.records[duelist] ? save.records[duelist].bestTime : 0) + (info.newBest ? '  NEW BEST' : '');
  const stg = game.mode !== 'classic' && game.stages.length > 1 ? ' in Stage ' + (game.stage + 1) : '';
  const why = game.bossKilled ? (game.mode !== 'classic' ? 'The Hollow King fell. ' + (game.duelOn ? 'You Dueled On into Overtime.' : 'The Vault is closed.') : 'The Hollow Pharaoh fell. Overtime goes on until you fall.') : game.ended ? 'You ended the run' + stg + '.' : 'Downed by ' + (game.killedBy || 'the horde') + stg;
  $('dCause').textContent = why; $('dBoard').textContent = '';
  const top = Object.entries(game.damageBy).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' ' + Math.round(v)).join('  /  ');
  $('dBreakdown').textContent = top ? 'Damage taken: ' + top : '';
  { const BD = game.bracketDmg; let tot = 0, best = 0; for (let i = 1; i < 10; i++) { tot += BD[i]; if (BD[i] > BD[best]) best = i; }          // which bracket the extra damage came from
    $('dBracket').textContent = tot > 0 && best ? 'Biggest damage boost: ' + BRACKET_NAMES[best] + ' (' + Math.round(BD[best] / tot * 100) + '% of your extra damage)' : ''; }
  { const rows = Object.entries(game.dealtLog).map(([k, a]) => [k, a.reduce((s, v) => s + (v || 0), 0)]).filter(r => r[1] > 0).sort((a, b) => b[1] - a[1]), tot = rows.reduce((s, r) => s + r[1], 0);      // a bar for every source with its share of all the damage you dealt
    $('dShare').innerHTML = tot > 0 ? '<div class="dim" style="margin:6px 0 2px">Damage dealt, by source</div>' + rows.slice(0, 7).map(r => { const p = Math.round(r[1] / tot * 100); return '<div style="display:grid;grid-template-columns:38% 1fr 3.2em;gap:6px;align-items:center;margin:2px 0"><span style="overflow:hidden;white-space:nowrap;text-transform:capitalize">' + r[0].replace(/-/g, ' ') + '</span><span style="background:#2a2036;height:0.9em;display:block"><i style="display:block;height:100%;width:' + Math.max(2, p) + '%;background:#ffd23f"></i></span><span style="text-align:right">' + p + '%</span></div>'; }).join('') : ''; }
  drawHud(game, true); setMode('dead');
  if (kit) kit.results(game, { chips: Math.floor(game.starChips() * (game.big ? 1 : DIFF_CHIPS[game.difficulty] || 1)) });
}
// count-ups on the results screen (instant with reduce motion)
function countUp(id, to) {
  const el = $(id); if (save.settings.reduceMotion || to < 2) { el.textContent = to; return; }
  const t0 = performance.now(), dur = 700; el.textContent = 0;
  (function step(now) { const u = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * (1 - (1 - u) * (1 - u))); if (u < 1) requestAnimationFrame(step); })(t0);
}
const KCOL = KIND_LIST.map(k => k.color), PCOL = [0x46e0ff, 0xe0b765, 0xff5a7a]; for (const k of Object.keys(POWERUPS)) if (+k >= 3) PCOL[+k] = POWERUPS[k].color;       // every pickup kind, 12 and 13 too
let lastBlockTick = 0;
const groundY = (x, z) => Math.min(heightAt(x, z), 40);       // the one ground height for marks drawn on the map (view only: sim events carry no y)
// ---- sound: the game's events to the pack's cues (codes from design/art-book/audio.mjs and the pack's README; the mix rules are in mix.json) ----
// ---- sound: the sound thread's director (src/view/sound-director.js) picks every cue, where it sits, when it lands and how crowds thin; this only feeds it the sim's events ----
const _sdV = new T.Vector3(), JOBOF = { Touch: 'melee', Shot: 'ranged', Drop: 'area', Ground: 'area', plant: 'guard', mark: 'trick', breath: 'area' };       /* by the move's family (src/data/moves.js); a Totem guards, an old Brand tricks, a Breath is an area */
const DUELTELL = ['RV05', 'RV04', 'RV09', 'RV10'];       // dueltell kind (src/sim/duel.js): 0 a thrown line (0.7 s tell), 1 a marked ring, 2 the show-stopper (1.5 s), 3 a summon called back (1.2 s)
const MAPKEY = { desert: 'desert', ash: 'ashen', 'ashen-orchard': 'ashen', 'frostbound-archive': 'frost', 'kite-steppe': 'steppe', 'stormglass-flats': 'storm', sporefen: 'fen', 'dawn-causeway': 'dawn', 'starless-vault': 'vault' };
const heraldOnField = () => { const L = game && game.sp; if (!L) return null; for (const s of L) if (s.id === 'herald' && s.hp > 0) return s; return null; };       // the desert's 3:00 elite, the Grave Herald, while he lives (his bell is the bell in the music)
const SD = createDirector({ play, now: () => (audio.ctx ? audio.ctx.currentTime : 0), clock: musicClock, key: () => audio.musicKey, buildOf,
  herald: () => { const h = heraldOnField(); return h ? { x: h.x, z: h.z } : null; },
  listener: () => { camera.getWorldDirection(_sdV); return { x: ip.x, z: ip.z, rightX: -_sdV.z, rightZ: _sdV.x }; },
  cryOf: id => { const D = MONSTERS[id] || FUSIONS[id]; if (!D) return null; let B = null; try { B = buildOf(id); } catch (e) { /* not a build */ } const m = game && game.field && (game.field.monsters || []).find(q => q && q.id === id);
    return { name: D.name, job: (B && B.chain[0] ? JOBOF[B.chain[0].d] || JOBOF[famOf(B.chain[0].d)] : null) || 'melee', els: (B && B.els) || D.elements || [], tier: m ? formOf(id, m.level) + 1 : 1, rank: (B && B.rank) || 0, god: !!(D.god || D.tier === 'god'), secret: !!D.secret }; },
  hp: () => (game && game.p && game.p.maxHp ? game.p.hp / game.p.maxHp : 1), drive: () => (runSignal.mods || 0) / 4, loop: loopStart, preload, has: code => audio.takes.has(code) });
kit = mountKit({ view: v => { menuView = Object.assign({}, menuView, v); if (v.duelist) { const pr = loadRider(v.duelist); if (pr && !riderReady) riderReady = pr; if (front.shown === null) wearRider(v.duelist); }
    if (menuView.name === 'vista' && menuView.duelist && RUN_OPEN) { const id = mouthId(menuView.duelist, themeFor('desert', 0).time); if (id !== mouthPre) { mouthPre = id; loadMapModels([id]); } } },       /* land select: the duelist's mouth is loaded before the window is gone through (no wait, no cut) */ last: () => save.last || null, offerOpen: () => MODE === 'offer' && !!game.offer, offerAct: (name, i) => menu(name === 'take' ? takeCode(i) : name === 'banish' ? MENU_BANISH + 1 + i : name === 'redraw' ? MENU_REDRAW : name === 'pass' ? MENU_PASS : MENU_LEAVE), save, sel: () => menus.sel, persist: () => writeSave(host, save), begin, applySettings: () => { bindSettings(); },
  audio: () => audio, musicClock, sfx: (name, arg, step) => SD.ui(name, arg, step),
  touch: e => { if (touch) touch.event(e); }, pause: () => { if (MODE === 'play') setMode('pause'); },
  resume: () => $('resumeBtn').click(), endRun: () => { game.endRun(); results(); }, toMenu: () => { setMode('start'); menus.showMain(); },
  leaveLegacy: () => { $('menuScreen').classList.remove('on'); $('metaScreen').classList.remove('on'); $('startScreen').classList.remove('on'); },
  legacy: (w, tab) => { if (w === 'quests') menus.showQuests(); else menus.showLibrary(tab); } });
if (kit && MODE === 'start') kit.showTitle();
fx.hudMore = () => (kit && kit.hudRects ? kit.hudRects() : []);       // damage numbers and world labels keep off the kit's HUD panels too (fx._underHud)
{ // the loading screen ends when every real step is done and the start screen under it is warm: the last duelist's model and board, the boards engine, the band's lists, the menu pictures
  const ids = ['wend', 'senna'].concat(RIDER_IDS).filter((x, n, A) => A.indexOf(x) === n).map(d => riderModel(d)).filter(Boolean);
  const bake = Promise.all(ids.map(id => new Promise(res => { const t = setTimeout(res, 8000); thumbInto({ hidden: true, set src(u) { clearTimeout(t); res(u); } }, id); })));       // the menu's duelist pictures, drawn once and kept
  DSB.step('Waking the riders', 0.78); Promise.all([BOARDS_READY, riderReady || Promise.resolve()]).then(() => { DSB.step('Tuning the band', 0.88); return AUDIO_READY; }).then(() => { DSB.step('Drawing the menus', 0.95); return bake; })
    .catch(e => console.warn('boot step', e && e.message)).then(() => requestAnimationFrame(() => requestAnimationFrame(() => DSB.done()))); }
const pov = createParkObjView({ scene, groundY, fx, beat, sound: (t, a, b, c, d) => { if (audio.ok && audio.ctx) SD.event(t, a, b, c, d); }, calm: () => !!save.settings.reduceMotion });       // park objectives and pickups: beacons, the card and tracker, the ground meter (src/view/parkObjView.js)
actors.onBoard = id => SD.board(id);       /* an Epic board's landing shimmer (CALL-38) follows the board the rider stands on */
function soundFor(type, a, b, c, data) {
  if (!audio.ok || !audio.ctx) return;
  if (type === 'summon' || type === 'evolve' || type === 'fused') { SD.event(type, data); return; }
  if (type === 'lootdrop') { SD.event(type, 0, a, b); return; }       // (x, z): the tier is rolled when it opens
  if (type === 'stage') { const k = MAPKEY[game && game.opts && game.opts.theme] || 'desert'; setRoom(SD.room(k)); pov.relight(); SD.event('mapintro', k); return; }
  if (type === 'lipair') { SD.event('liptrick', parkMat(), a, b); return; }       // a park bowl's lip: the hit of what the lip is made of
  if (type === 'parkland') { SD.event('parkland', parkMat(), c); return; }
  if (type === 'line') { const r = game && game.p && game.p.ride; SD.event('line', data, r ? r.chainUp | 0 : 0, BOWL.chainMax + 1); return; }       // the bowl line's pay step and its top: the ride ladder climbs exactly with the multiplier
  if (type === 'dueltell') { const code = DUELTELL[c | 0], P = SD.place(a, b, 0); if (code && P.gain > -32) play(code, { pan: P.pan, lp: P.lp, wet: P.wet, gain: P.gain }); return; }       // a world duelist's tell, placed and at once (the pack's rival cues, made to the duel's own tell lengths)
  if (type === 'slide180') { play('SF010', { gain: -4 }); return; }
  if (type === 'placeEnter') { SD.event('placename', 0, 0, 0, data); return; }       /* UI-11: the sound director's Place chime (PL_PLACE), tuned to the band's chord and landed on the next beat */
  if (type === 'parkin' || type === 'objlit') return;       // (park objectives: the view sends the beacons and the card's figure; zonefill and parkpick go on to the director)       // the Powerslide 180: the pack's slide (the carve's spray loop goes on under it)
  // Keep the recorded skymouth event stable. Only the mixer needs the visual downbeat.
  if (type === 'skymouth') { const portal = game; if (portal && portal.sky) c = portal.sky.down78 || 0; }
  SD.event(type, a, b, c, data);
}
// ---- park rooms: what the map's parks are built of (the sound of a lip, a landing and a grind), the park the rider is in, and how far the bowl line has grown (the music's park layers follow it)
const PARKMAT = { desert: 'stone', ash: 'wood', 'ashen-orchard': 'wood', 'frostbound-archive': 'ice', 'kite-steppe': 'plank', 'stormglass-flats': 'glass', sporefen: 'wood', 'dawn-causeway': 'gold', 'starless-vault': 'metal' };
const parkMat = () => (curTheme && PARKMAT[curTheme.id]) || 'stone';
const parkNow = { id: null, level: 0, grind: false, seen: {} };
function parkQuiet() { if (parkNow.grind) { parkNow.grind = false; SD.event('grindloop', parkMat(), false, 0, 1); } }       // out of play (a pause, an offer, the end of a run): the lip's grind loop stops
function parkJuice() {
  const W = game && game.map && game.map.world, PK = W && W.parks, p = game.p, r = p && p.ride; if (!PK || !p) { parkNow.id = null; parkNow.level = 0; return 0; }
  const near = PK.near(p.x, p.z, 0), d2 = q => (p.x - q.x) * (p.x - q.x) + (p.z - q.z) * (p.z - q.z), P = near.find(q => d2(q) < (q.R0 + q.deck + (q.id === parkNow.id ? 8 : 0)) * (q.R0 + q.deck + (q.id === parkNow.id ? 8 : 0))) || null, id = P ? P.id : null;       // (8 m further out to leave than to enter, so the edge never flickers)
  if (id !== parkNow.id) { parkNow.id = id; const now = performance.now(); if (id && !(parkNow.seen[id] > now - 20000) && !pov.hasObjectives(P)) SD.event('parkenter'); if (id) parkNow.seen[id] = now; }
  const n = r && r.chain ? r.chain : 0; parkNow.level = id ? (n >= 7 ? 3 : n >= 3 ? 2 : 1) : 0;       // in a park the groove comes in; a bowl line of 3 links adds the chords, 7 the hook (medals take this over when park goals land)
  const gr = !!(r && r.grind && r.grind.s), on = gr && r.grind.s[6] === 'coping'; if (on !== parkNow.grind) { parkNow.grind = on; SD.event('grindloop', parkMat(), on, r ? Math.min(1, r.speed / 30) : 0.5, 1); } else if (on) SD.event('grindloop', parkMat(), true, Math.min(1, r.speed / 30), 1);
  return parkNow.level;
}
// interface sounds: a press on any button or card outside play (confirm, back, pick), a quiet tick when keyboard or pad focus moves
document.addEventListener('click', e => { if (MODE === 'play' || !audio.ok || !audio.ctx) return; const el = e.target.closest && e.target.closest('button, .card, [role=button], .tab, .chip'); if (!el) return; const t = (el.id + ' ' + el.className + ' ' + el.textContent).slice(0, 80);
  play(el.closest('#offerScreen') && !/redraw|banish|skip|exile|pass/i.test(t) ? 'SF112' : /redraw/i.test(t) ? 'SF113' : /banish|exile/i.test(t) ? 'SF114' : /\b(back|close|resume|cancel|quit)\b/i.test(t) ? 'SF102' : el.disabled || /locked/.test(el.className) ? 'SF103' : 'SF101', { gain: -2 }); }, true);
document.addEventListener('focusin', e => { if (MODE !== 'play' && audio.ok && audio.ctx && e.target.matches && e.target.matches('button, .card, [tabindex]')) play('SF100', { gain: -6 }); });
function onEvent(type, a, b, c, data) {
  // the world's part of an event that also has a sound: it runs with the sound off or not yet unlocked too (soundFor returns at once then)
  if (type === 'parkland') { if (!fx.settings.reduceMotion) rj.punch = Math.max(rj.punch, Math.min(0.14, 0.05 + 0.012 * Math.max(0, c - 3))); fx.ring(a, groundY(a, b) + 0.06, b, 1.6 + Math.min(1.6, c * 0.12), 0xf3e3c2, 0.32); fx.burst(a, groundY(a, b) + 0.2, b, 8, 0xead2a0, 2.2, 1.2, 0.18, 0.4, 8); }       // back down a park wall (the bowl loop, the heart of riding): every landing has weight, a camera dip by the drop and a thin ring where the card meets the floor
  soundFor(type, a, b, c, data); if (type === 'seatcue' && c && typeof data === 'string' && /_TELL$/.test(data)) bossHushAsk();       // a keeper's tell: the band holds its breath for the hit
  if (type === 'parkin' || type === 'objdone' || type === 'objlit' || type === 'parkclear' || type === 'parktime') pov.event(type, a, b, c, data);
  rideFx.event(type, a, b, c, data, game.p);
  if (type === 'showstopper' || type === 'stopper' || type === 'rolemoment' || type === 'rolemend') showStop.event(game, type, a, b, c, data);
  if (type === 'kit') kitFx.event(game, a, b, c, data); else if (type === 'slam') kitFx.slam(game, a, b, c); else if (type === 'banked') kitFx.banked(game);
  if (type === 'fire') fusionFx.onFire(game, a, b, c, data); else if (type === 'reaction') fusionFx.onReaction(game, a, b, data); else if (type === 'fxrider') fusionFx.onRider(game, a, b, c, data); else if (type === 'fxtotem') fusionFx.onTotem(game, a, b, c, data); else if (type === 'fxtwist') fusionFx.onTwist(game, a, b, c, data); else if (type === 'reaction2') fusionFx.onBeat2(game, a, b, data);
  if (type === 'hurt' && !c) actors.riderShot(b ? 'hit_heavy' : 'hit_light');       // the rider's flinch, once, on the hit itself
  if (type === 'courtway' && data) loadMapModels(godDeck(data));       // a Court way in was done (UNLOCK-15): the god's four summons load while the run goes on to the sky arena
  if (type === 'sleeve') actors.riderShot('sleeve_on');
  if (type === 'wire') actors.riderShot('wire_pin');       /* Rook lays a tripwire: he ducks and pins it, on top of the landing (animations thread, 5 Dec) */       /* a Sleeve picked: the rider slides it along the deck (animations thread, 5 Dec) */
  if (type === 'bosscard') { const el = $('bosscard'); if (kit && kit.bossCard(data, game)) { /* the kit's boss bar slams the name */ } else if (el) { el.textContent = data; el.classList.add('on'); document.body.classList.add('cardon'); clearTimeout(el._t); el._t = setTimeout(() => { el.classList.remove('on'); document.body.classList.remove('cardon'); }, 2500); } }       // the stage boss's name, in the top third, 2.5 s
  else if (type === 'bannerdrop') dropBanner(data);
  else if (type === 'banked') { rideBanked(data); schoolDid('banked'); }
  else if (type === 'flowup') { showBanner('FLOW x' + data); if (data >= 2) musicSting('gearUp', data); }
  else if (type === 'sealcrack') { sealToast.crack(); fx.ring(ip.x, ip.y + 0.2, ip.z, 2.4, 0xb8913f, 0.5); fx.burst(ip.x, ip.y + 0.2, ip.z, 14, 0xd8b86a, 3, 1.2, 0.16, 0.6, 8); }       // a feat broke an Oath seal: the Oath itself is named on the results screen
  else if (type === 'placeEnter') { if (kit && kit.place) kit.place(data); }       /* UI-11: the Place's name slides in on the next beat (the kit's area plate), the chime is in soundFor */
  else if (type === 'brokerTier' || type === 'brokerStart') { const B = game.world && game.world.broker, hx = [0xd9cfb8, 0x4f9bf0, 0xb06cf0, 0xffbf2a][c | 0] || 0xd9cfb8; if (B) { fx.ring(B.x, B.y + 2.2, B.z, 1.6 + (c | 0) * 0.4, hx, 0.5); fx.burst(B.x, B.y + 2.3, B.z, 10 + 6 * (c | 0), hx, 2.5, 1.2, 0.2, 0.7, 6); } }       /* GOAL-19: his hat changes colour as a mark is reached; a small pop at the hat says it changed */
  else if (type === 'duelmeet') { if (kit && kit.meet) kit.meet(data); }       /* a duelist met: the kit shows the meeting over the ride until the duel begins */
  else if (type === 'duelon') { if (kit && kit.meetEnd) kit.meetEnd().forEach(t => onEvent('banner', 0, 0, 0, t)); }       /* the meeting ends as the duel starts, and a banner that waited for it (a Hard hint) shows now */
  else if (type === 'banner' && kit && kit.meeting && kit.meeting(data)) { /* the meeting's own line is on its plate; any other banner waits for the duel */ }
  else if (type === 'banner') { const sc = /\.\s*Run code \S+$/.test(String(data)); if (!(sc && document.body.classList.contains('kit-hud'))) showBanner(keyWords(sc ? String(data).replace(/\.\s*Run code \S+$/, '') : data, inputMode())); }       /* a stage's own banner (its name and the map's Seal Code, src/sim/stages.js): the player never sees the code, and the kit HUD's place plate already names the stage */
  else if (type === 'offer') { drawHud(game, true); setMode('offer'); showOfferX(); if (game.mode !== 'classic' && game.opts.terrain !== 'open' && (game.stage || 0) < 2) setTimeout(() => prewarmStage(game.seed, (game.stage || 0) + 1), 60); }       // the next stage is drawn while the player reads the offer
  else if (type === 'levelup') { host.haptic('levelup'); fx.ring(ip.x, ip.y, ip.z, game.big ? 9 : 3.2, 0xffd56a, 0.55); fx.burst(ip.x, ip.y + 0.15, ip.z, game.big ? 44 : 22, 0xffe08a, game.big ? 7 : 4, 1.2, 0.2, 0.7, 8);       /* low along the ground: a level-up's sparks never fountain up over the rider (Hero lane) */ if (game.big) { fx.ring(ip.x, ip.y + 0.1, ip.z, 5, 0xfff2c0, 0.35); fx.shake(0.18); } }       // the level-up nova punches
  else if (type === 'hit') { actors.hitAt(b, c, data); juice.hit(b, heightAt(b, c) + 0.9, c, data >> 1, data & 1); const near = (b - ip.x) * (b - ip.x) + (c - ip.z) * (c - ip.z) < 2.6; fx.number(b, near ? ip.y + 3 : Math.min(heightAt(b, c), 40) + 1.7, c, a, data); }       // a number never sits on the duelist: from an enemy beside him it floats above his head       // at the target's own height, not a fixed 1.7 m
  else if (type === 'relic') { fx.ring(a, game.p.y + 0.3, b, 30, 0xffffff, 0.7); fx.ring(a, game.p.y + 0.3, b, 14, 0xffe08a, 0.5); fx.burst(a, game.p.y + 0.2, b, 40, 0xffe08a, 8, 1.5, 0.24, 0.8, 8); fx.moment('relic', 'B', { shake: 0.35 }); }
  else if (type === 'block') { fx.burst(data.x, data.y, data.z, 5, 0xc8d0e0, 2.6, 1.5, 0.1, 0.22, 8); fx.ring(data.x, data.y, data.z, 0.7, 0xc8d0e0, 0.18);  }      // the Warden's shield took a hit: a small grey spark and a dull tick, nothing else
  else if (type === 'ace') { musicSting('elite'); fx.ring(a, b, c, 4, 0xffd23f, 0.5); fx.moment('ace', 'C'); showBanner('An elite approaches'); }
  else if (type === 'trophy') { fx.ring(a, b, c, 4.5, 0xffe9a0, 0.6); fx.burst(a, b + 0.2, c, 24, 0xffe9a0, 4, 1.4, 0.22, 0.8, 8); fx.moment('trophy', 'C'); }
  else if (type === 'kill') { const KB = game.big ? 1.7 : 1; juice.kill(b, groundY(b, c) + 0.5, c, KCOL[a] || 0xc8a070); fx.burst(b, groundY(b, c) + 0.9, c, 4, KCOL[a] || 0xaaaaaa, 3.5 * KB, 4, 0.2, 0.35, 22); /* (fewer, smaller, quicker-falling kill bits: the floating grey squares in the owner's shot) */ if (KB > 1) fx.ring(b, groundY(b, c) + 0.3, c, 1.6, KCOL[a] || 0xaaaaaa, 0.22); if (!actors.corpse(a, b, c)) { actors.pop(a, b, c, ip.x, ip.z); fx.burst(b, groundY(b, c) + 0.3, c, 5, 0xd8c08a, 2.2, 1.2, 0.25, 0.35, 6); } }       // a quick pop, then sand puffs; the XP gem is already dropped by the sim at the same spot
  else if (type === 'lootdrop') { const y = heightAt(a, b); fx.ring(a, y + 0.2, b, 5, 0xffd56a, 0.8); fx.burst(a, y + 0.2, b, 26, 0xffe9a8, 5, 1.4, 0.22, 0.7, 8); }       // a drop lands: a gold ring and a burst where it fell (its beam and its mini-map pin stay until it is taken)
  else if (type === 'elitefall') fx.hitstop(0.02);       // hit-stop scaled by impact (AI v1 feel table): an elite or Ace kill 0.02 s, a slam kill 0.04 s, a boss stagger 0.06 s, all under the stop budget
  else if (type === 'pickup') { fx.burst(ip.x, ip.y + 0.3, ip.z, 3, PCOL[a] || 0xffffff, 1.6, 1.2, 0.14, 0.35, 6); if (a >= 3) { fx.ring(ip.x, ip.y + 0.3, ip.z, 4.5, PCOL[a], 0.4); fx.burst(ip.x, ip.y + 0.2, ip.z, 16, PCOL[a], 4, 1.4, 0.22, 0.6, 8); if (a === 10) { fx.ring(ip.x, ip.y + 0.3, ip.z, 30, 0xfff2c0, 0.6); fx.shake(0.3); } } }       // a power-up reads at a glance: a ring and a burst in its own colour, a wide flash for the Seal Burst
  else if (type === 'hurt') { if (!c) host.haptic('hurt'); if (!c) fx.shake(b ? 0.55 : 0.28, true); }       // the player's own cost (c is 1) neither flinches nor shakes
  else if (type === 'announce') sigils.push({ x: b, z: c, until: actors.vt + 6.5, next: 0 });
  else if (type === 'landmark') { fx.ring(a, game.p.y + 0.3, b, 12, 0xffe08a, 0.8); fx.burst(a, game.p.y + 0.2, b, 50, 0xffe08a, 7, 1.6, 0.24, 0.8, 8); fx.shake(0.25); }       // a landmark reached: a golden ring and a fountain of sparks
  else if (type === 'slam') { const rr = c || 6, y0 = groundY(a, b); if (rr < 4.4) { fx.burst(a, y0 + 0.1, b, 10, 0xd9b872, 3, 1.2, 0.2, 0.5, 9); } else {       // a small bank: a puff of sand, no ring (rings only on a real slam: a combo of about 400 or more)
    fx.ring(a, y0 + 0.2, b, Math.min(rr, 6), 0xffd56a, 0.4); fx.hitstop(FEEL.hit.hitstop); for (let k = 0; k < 1; k++) fx.burst(a, y0 + 0.1, b, 18, k ? 0xd9b872 : 0xffd56a, 4 + Math.min(rr, 6) * 0.5, 1.4, 0.22, 0.6, 10);       /* (no effect may cover the rider: the sand of a slam goes out low along the ground under the card; it used to be thrown up at 5 m/s in 0.34 m chunks round him and hid him for 0.4 s on a deck with the ramp camera close above) */ fx.shake(Math.min(0.6, 0.22 + rr * 0.03)); } }       // the landing slam: a gold shockwave, chunky sand and sparks, a weighty shake       // the ring at most 6 m and 0.4 s, so it never sweeps over the Flow meter
  else if (type === 'land') { if (c > 4) { if (!fx.settings.reduceMotion) rj.punch = Math.max(rj.punch, Math.min(0.16, 0.04 + 0.014 * (c - 4))); fx.ring(a, groundY(a, b) + 0.05, b, Math.min(3, 1.4 + 0.15 * c), 0xead2a0, 0.4); if (c > 11) fx.shake(0.06); } }       // every real landing is felt, graded by how hard it came down: a camera dip and a sand ring, a small shake only from big air       // a landing from big air: a small camera punch and a thin sand ring
  else if (type === 'brace') { const y = groundY(a, b); fx.ring(a, y + 0.3, b, 2.6, 0x7fd4ff, 1.0); fx.ring(a, y + 1.4, b, 1.8, 0xbfe8ff, 1.0); }       // a line blocker braces: a shield glow, its 1 s tell
  else if (type === 'stagger') { fx.shake(0.12); fx.burst(a, game.p.y + 0.3, b, 14, 0xfff0d0, 5, 1.4, 0.22, 0.4, 8); fx.word(a, game.p.y + 2.8, b, 'Stagger', '#ffd0a0'); }
  else if (type === 'bracebreak') { const y = groundY(a, b); fx.burst(a, y + 0.3, b, 40, 0xbfe8ff, 9, 1.6, 0.26, 0.7, 8); fx.ring(a, y + 0.3, b, 4, 0x7fd4ff, 0.5); fx.word(a, y + 3.2, b, 'Brace Break', '#bfe8ff'); fx.shake(0.15); }       // the brace shatters       // the card hit a big body: a stagger
  else if (type === 'swipe') fx.shake(0.05);       // a Fusion's claws: the swipe is drawn by the sim's fan; a small kick
  else if (type === 'reaction') { const y = Math.min(heightAt(a, b), 40) + 2.6; fx.word(a, y, b, data || '', '#ffe9a8'); fx.burst(a, y - 1.2, b, 14, 0xfff0c0, 5, 4, 0.3, 0.5, 4); fx.shake(0.04); }       // a reaction: its name over the enemy, a spray of light
  else if (type === 'stopper') { if (c !== undefined && data) fx.moment('god-attack', 'A', { shake: 0.3 }); else fx.shake(0.22); }       // a show-stopper: one firm shake, inside the comfort limit, no strobe
  else if (type === 'smash') { smashProp(b, c); groundLife.flatten(b, c, 3.2); const y = groundY(b, c), G0 = curTheme && curTheme.id !== 'desert' && curTheme.ground, cols = a === 3 ? [0xd6b98a, 0x8a5a3a, 0xc9a24a] : G0 ? [G0.tintA, G0.lee, G0.lit] : [0x8f8372, 0x6a4a30, 0xe6dcc4];       /* a broken prop throws blocks in its own map's colours */ for (const h of cols) juice.debris(b, y + 0.4, c, 7, h, 7, 0.44); juice.ring(b, y + 0.12, c, 2.8, null, 0xe8d8b0, 0.4); juice.flash(b, y + 1, c, 0xfff0d0, 3.2, 0.16); if ((b - ip.x) * (b - ip.x) + (c - ip.z) * (c - ip.z) < 200) fx.shake(0.1); }       // a prop smashed: it leaves the map in a burst of its own blocks, a dust ring and a kick
  else if (type === 'chip') { const y = groundY(a, b), G0 = curTheme && curTheme.id !== 'desert' && curTheme.ground, big = (c || 5) >= 4; juice.debris(a, y + 0.6, b, big ? 5 : 3, G0 ? G0.lee : 0x8f8372, 5, 0.26); juice.debris(a, y + 0.6, b, big ? 3 : 2, G0 ? G0.lit : 0xd9b872, 4, 0.2); juice.flash(a, y + 0.9, b, 0xfff0d0, big ? 2.4 : 1.4, 0.14); if (big) juice.ring(a, y + 0.12, b, 1.6, null, G0 ? G0.lit : 0xe8d8b0, 0.25); }       // something hit rock or a prop: chips in the map's own stone colours
  else if (type === 'knock') { actors.throwEnemy(a, b, c); fx.shake(0.08); }       // a small enemy ridden through: thrown up and away in an arc       // a small enemy ridden through: thrown up and away
  else if (type === 'flowdown') musicSting('gearDrop');       // a real Flow drop (a bail above x1, or the idle decay), not every bail
  else if (type === 'bail') { fx.shake(0.22); fx.burst(a, groundY(a, b) + 0.3, b, 16, 0xd9b872, 3, 1.3, 0.24, 0.6, 8); }
  else if (type === 'ollie') { schoolDid('ollie'); fx.burst(ip.x, ip.y + 0.1, ip.z, 10, 0xe2c48a, 2.4, 1.6, 0.24, 0.45, 6); }
  else if (type === 'ride') { if (a) { fx.burst(ip.x, ip.y + 0.2, ip.z, 14, 0xffe08a, 2.6, 1.3, 0.22, 0.5, 8); } }
  else if (type === 'crest') { const y0 = groundY(a, b); fx.burst(a, y0 + 0.2, b, 16, 0xe8c890, 3.5, 1.4, 0.24, 0.6, 8); }       // sand thrown off a crest
  else if (type === 'arch') { const y0 = groundY(a, b); fx.burst(a, y0 + 3.4, b, 10 + (c || 1) * 3, 0xffe08a, 3, 1.2, 0.22, 0.5, 8); }       // an arch threaded (the ring grows with each)
  else if (type === 'shrineride') { const y0 = groundY(a, b); fx.ring(a, y0 + 0.3, b, 8, 0xfff2c0, 0.6); for (let k = 0; k < 3; k++) fx.burst(a, y0 + 0.2, b, 26, k ? 0xffd56a : 0xfff2c0, 6 + k, 1.4 + k * 0.3, 0.26, 0.8, 9); fx.shake(0.3); }
  else if (type === 'loop') { const y0 = groundY(a, b); fx.burst(a, y0 + (c || 5) * 2, b, 24, 0xfff2c0, 5, 1.2, 0.24, 0.7, 8); }       // round the full pipe
  else if (type === 'flourish') { const y0 = groundY(a, b), el = (c || 0) % 10, fm = Math.floor((c || 0) / 10) % 10, fu = (c || 0) >= 100, col = el === 1 ? 0xff8a30 : el === 2 ? 0x7fe8ff : 0xffd56a, col2 = el === 1 ? 0xffd56a : el === 2 ? 0xeafcff : 0xfff2c0; fx.burst(a, y0 + 0.3, b, 10 + fm * 8 + (fu ? 20 : 0), col, 3 + fm * 1.5 + (fu ? 3 : 0), 1.4 + fm * 0.2, 0.24, 0.6, 8); }       // a summon's element on the slam: fire embers or lightning sparks, bigger with its form, a double ring for a Fusion
  else if (type === 'volley') { const y0 = groundY(a, b), k = Math.min(1, Math.max(0, ((c || 600) - 600) / 4000)); if (k > 0.3 && !fx.rm_) { for (let q = 0; q < 2; q++) fx.burst(a, y0 + 0.3, b, 5 + Math.round(7 * k), q ? 0xffd56a : 0xfff2c0, 4 + 6 * k, 1.6, 0.26, 0.8, 8); fx.shake(0.09 + 0.23 * k); } }       // RideFx marks the chorus. Keep the landing and its threats visible.
  else if (type === 'trick') { if (FLIPS.includes(data)) schoolDid('flip'); if (TRICKTEST.line) TRICKTEST.line.hit(data); }
  else if (type === 'cardlit') { const y0 = (c || groundY(a, b)); fx.burst(a, y0 + 0.2, b, 26, 0xffd56a, 5, 1.6, 0.24, 0.7, 8); }       // a stone card lights for good
  else if (type === 'seal') { const y0 = groundY(a, b); fx.burst(a, y0 + 0.2, b, 10 + (c || 1) * 4, 0xffe08a, 3, 1.4, 0.22, 0.5, 8); }       // a seal stone lit (the ring grows with each stone of the set)
  else if (type === 'sealset') { const y0 = groundY(a, b); fx.ring(a, y0 + 0.2, b, 7, 0xfff2c0, 0.7); fx.ring(a, y0 + 0.3, b, 4, 0xffd56a, 0.5); for (let k = 0; k < 3; k++) fx.burst(a, y0 + 1, b, 30, k ? 0xffd56a : 0xfff2c0, 6, 8 + k * 2, 0.36, 0.9, 9); fx.shake(0.35); }       // the whole set: the chest rises
  else if (type === 'grind') { schoolDid('grind'); if (!school().grind) { school().grind = true; writeSave(host, save); } fx.burst(ip.x, ip.y + 0.2, ip.z, 12, 0xffd56a, 3, 1.3, 0.22, 0.4, 8); }
  /* Hero lane (10 Dec): every burst at or by the rider starts low (0.2 to 0.3 m up), lifts at most about 1.6 and falls fast (gravity 8), so the sparks go out along the ground and never fountain up over the rider */
  else if (type === 'special') { fx.ring(a, game.p.y + 0.3, b, 16, 0xfff2c0, 0.8); fx.burst(a, game.p.y + 0.2, b, 60, 0xffd56a, 9, 1.6, 0.26, 0.9, 8); fx.shake(0.6); }
  else if (type === 'procfx') { fx.ring(ip.x, ip.y + 0.2, ip.z, 4.5, 0xffd56a, 0.4); fx.burst(ip.x, ip.y + 0.2, ip.z, 14, 0xffe08a, 4, 1.3, 0.22, 0.5, 8); }       // an item's effect fired
  else if (type === 'surge') { fx.shake(0.2); }
  else if (type === 'doorrise') { rumble.t = 3; rumble.x = a; rumble.z = b; rumble.acc = 0; }
  if (type === 'doorrise') { const y0 = Math.min(heightAt(a, b), 40); fx.moment('gatewake', 'A', { shake: 0.45 }); for (let k = 0; k < 4; k++) fx.burst(a + (k - 1.5) * 3, y0 + 0.5, b, 18, 0xd9b872, 3, 3, 0.3, 1.4, 8); fx.ring(a, y0 + 0.3, b, 10, 0xd9b872, 1.4); }       // sand and a low tremor: no beam, no light
  else if (type === 'gatewake') { fx.moment('gatewake', 'A', { shake: 0.5 }); fx.beam(game.map.gate.x, 4, game.map.gate.z, 0xffe9a0, 6); fx.ring(game.map.gate.x, 4, game.map.gate.z, 8, 0xffe9a0, 1); }
  else if (type === 'descent') { musicSting('descent'); fx.moment('descent', 'A', { flash: 1, shake: 0.4 }); }
  else if (type === 'stage') { fx.dir.newStage(); fx.moment('stage', 'A', { flash: 0.8 }); }
  else if (type === 'gatedown') { fx.moment('gatedown', 'A', { flash: 0.6, shake: 0.6 }); const m = audio.music && /^boss:(.+)$/.exec(audio.music.set || ''); if (m) musicSting('bossFall', m[1]); }       // a remade boss's fall sting on the next beat (none for a set without one)
  else if (type === 'bossphase') { fx.moment('bossphase', 'A', { hitstop: 0.06, shake: 0.7, flash: 0.3 }); fx.ring(ip.x, ip.y, ip.z, 8, 0xe8b84a, 0.7); }
}
const sigils = [];                                                      // boss rings announced 5 s ahead: a sigil scorches the ground
const av = { x: 0, y: 0, z: 0 };
function fusionMarker() {                                               // light beam and an edge-of-screen arrow toward the nearest guaranteed Fusion chest; once the portal has come, the arrow points at it
  const arrow = $('arrow'); let best = null, bd = 1e9;
  const portalArrow = game.mode !== 'classic' && game.circle && game.circle.portal ? { x: game.circle.x, y: groundY(game.circle.x, game.circle.z) + 1, z: game.circle.z } : null;       // the 5 Dec plan: a pin on the map and this arrow, only once the portal has opened
  if (arrow.dataset.to !== (portalArrow ? 'portal' : 'chest')) { arrow.dataset.to = portalArrow ? 'portal' : 'chest'; arrow.style.color = portalArrow ? '#ff5a40' : '#ffe08a'; }
  if (portalArrow) best = portalArrow;
  else for (const c of game.chests) if (c.guaranteed && !c.open) { const d = (c.x - game.p.x) ** 2 + (c.z - game.p.z) ** 2; if (d < bd) { bd = d; best = c; } }
  if (!best) { if (arrow.style.display !== 'none') arrow.style.display = 'none'; return; }
  if (!portalArrow && actors.vt >= (fusionMarker.next || 0)) { fusionMarker.next = actors.vt + 2.5; fx.beam(best.x, best.y, best.z, 0xffe9a0, 3); }
  av.x = best.x; av.y = best.y + 1; av.z = best.z; const v = camera.position.clone ? null : null;
  const P = fusionMarker.v || (fusionMarker.v = new T.Vector3()); P.set(av.x, av.y, av.z).project(camera);
  let sx = P.x, sy = P.y; const behind = P.z > 1; if (behind) { sx = -sx; sy = -sy; }
  const off = behind || Math.abs(sx) > 0.92 || Math.abs(sy) > 0.88;
  if (!off) { if (arrow.style.display !== 'none') arrow.style.display = 'none'; return; }
  const k = Math.max(Math.abs(sx) / 0.92, Math.abs(sy) / 0.88, 1e-3); sx /= k; sy /= k;
  arrow.style.display = 'block'; arrow.style.left = ((sx * 0.5 + 0.5) * innerWidth) + 'px'; arrow.style.top = ((-sy * 0.5 + 0.5) * innerHeight) + 'px';
  arrow.style.transform = 'translate(-50%,-50%) rotate(' + Math.atan2(sx, sy) + 'rad)';
}
function ringMarks() {
  const now = actors.vt;
  fusionMarker();
  for (let i = sigils.length - 1; i >= 0; i--) { const s = sigils[i]; if (now > s.until) { sigils.splice(i, 1); continue; } if (now >= s.next) { s.next = now + 0.5; fx.ring(s.x, groundY(s.x, s.z) + 0.1, s.z, 4, 0xe8b84a, 0.7); } }
  if (game.mode !== 'classic') {
    if (game.circle && game.circle.portal) { const c = game.circle, p = game.p, dx = c.x - p.x, dz = c.z - p.z, d = Math.hypot(dx, dz) || 1;       // flow v2: the portal, and a red wind toward it within 60 m (no beam)
      if (now >= (ringMarks.p || 0)) { ringMarks.p = now + 0.25; const y = groundY(c.x, c.z); fx.ring(c.x, y + 0.2, c.z, 4.5, 0xff4a3a, 0.6); fx.ring(c.x, y + 1.6, c.z, 3, 0xffb0a0, 0.5); fx.ring(c.x, y + 3.2, c.z, 2.2, 0xff4a3a, 0.5); fx.burst(c.x, y + 1.2, c.z, 6, 0xff5040, 3, 3, 0.25, 0.8, -1); }
      if (d < 60 && d > 5) for (let k = 0; k < 2; k++) { const a = Math.random() * 6.283, r = 2 + Math.random() * 6, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; fx.spark(x, p.y + 0.6 + Math.random() * 1.6, z, dx / d * 18, 0.2, dz / d * 18, 0xff5a40, 0.08, 0.45); } }
    if (game.circle && now >= (ringMarks.c || 0)) { ringMarks.c = now + 0.5; fx.ring(game.circle.x, groundY(game.circle.x, game.circle.z) + 0.1, game.circle.z, 3.5, 0xc9a3ff, 0.7); }
    { const C = game.court; if (C && C.state === 'gate' && now >= (ringMarks.g || 0)) { ringMarks.g = now + 0.3; const y = groundY(C.x, C.z) + 0.08; fx.ring(C.x, y, C.z, 4, 0xe8c56a, 0.7); fx.ring(C.x, y + 0.04, C.z, 2.6, 0xb080ff, 0.6); fx.ring(C.x, y + 0.08, C.z, 1.2, 0xfff0b0, 0.5); } }       // the mouth laid flat (RUN-32): rings on the ground where the Court opens
    { const T = game.secrets; if (T && now >= (ringMarks.h || 0)) { ringMarks.h = now + 0.6; const p = game.p; for (const id in T.at) { const q = T.at[id]; if (!q || T.woke[id]) continue; const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < 12) fx.ring(q.x, q.y + 0.05, q.z, 2.2 + Math.random() * 0.6, 0xd8c08e, 0.25 * (1 - d / 12)); } } }       // a secret area: only a faint ring of dust, and only within a few metres (sim/secret.js)
    { const S = game.sky; if (S && now >= (ringMarks.s || 0)) { ringMarks.s = now + 0.3;       // the sky arena's marks: the last Mouth on the land, then the seal rings, the gate in the middle and the card at the rim
      if (S.state === 'mouth') { const y = groundY(S.x, S.z) + 0.08; fx.ring(S.x, y, S.z, 4, 0xe8c56a, 0.8); fx.ring(S.x, y + 1.4, S.z, 3, 0x9ad0ff, 0.6); fx.ring(S.x, y + 2.8, S.z, 2, 0xffffff, 0.5); }
      else { if (S.state === 'fight' && S.open <= 0) for (const q of S.seals) if (!q.done) fx.ring(q.x, q.y + 0.1, q.z, 5, 0x9ad0ff, 0.7);
        if (S.state === 'won' || S.state === 'waves') { const y = groundY(S.gate.x, S.gate.z) + 0.1; fx.ring(S.gate.x, y, S.gate.z, 4, S.state === 'waves' ? 0xff4a3a : 0xe8c56a, 0.7); fx.ring(S.gate.x, y + 2, S.gate.z, 2.6, 0xb080ff, 0.5); }
        if (S.state === 'won') fx.ring(S.card.x, groundY(S.card.x, S.card.z) + 0.1, S.card.z, 3, 0xfff0b0, 0.8); } } }
    if (game.altar && !game.altar.used && now >= (ringMarks.a || 0)) { ringMarks.a = now + 0.5; fx.ring(game.altar.x, groundY(game.altar.x, game.altar.z) + 0.1, game.altar.z, 3.5, 0xffd56a, 0.7); }
  }
}
const seenSp = new Set(), PLATES = { warden: 'THE SEALED WARDEN', idol: 'TWIN JACKAL IDOLS', pharaoh: 'THE HOLLOW PHARAOH' };
let plateIdol = false, fovDirty = false, hopFov = 0, speedLines = 0;
function bossIntro() {                                              // name plate for elites and the boss, plus a 2 s zoom (skipped by A, B, Enter or a tap; no prompt is drawn)
  for (const sp of game.sp) {
    if (!sp.alive || seenSp.has(sp)) continue; seenSp.add(sp);
    if (game.openFlow) { if (sp.asleep) { seenSp.delete(sp); continue; } if (sp.role === 'gate') fx.push = fx.settings.reduceMotion ? 0 : 2; continue; }       // the open desert: no centre plate; a sleeper has no intro until it wakes (a ribbon says so); the stage boss gets the short push and the card at the top
    if (sp.kind === 'idol') { if (plateIdol) continue; plateIdol = true; }
    const pl = $('plate'); pl.innerHTML = sp.role ? sp.name.toUpperCase() : (PLATES[sp.kind] || ''); pl.classList.remove('on'); void pl.offsetWidth; pl.classList.add('on'); fx.push = fx.settings.reduceMotion ? 0 : 2;
  }
}
const skipIntro = () => { fx.push = 0; };
window.addEventListener('keydown', e => { if (e.code === 'Enter') skipIntro(); }); canvas.addEventListener('pointerdown', skipIntro);
// ride school (the first runs on the big desert): five short chips, each cleared by doing it, about 20 s in all; the beam line just ahead and right of the spawn is there for the grind
const SCHOOL = [['ollie', k => 'Hold ' + k.jump + ', let go: ollie'], ['flip', k => 'In the air: ' + k.dash + ' flips the card'], ['banked', () => 'Land straight: bank it and slam'], ['grind', k => 'Ollie onto the bowl\'s lip to grind (' + k.use + ' snaps onto it)']];
const SCHOOL_KEYS = { keys: { slide: 'C', jump: 'SPACE', dash: 'J', use: 'F' }, pad: { slide: 'RB', jump: 'A', dash: 'B', use: 'X' }, classic: { slide: 'RB', jump: 'A', dash: 'X', use: 'Y' }, touch: { slide: 'SLIDE', jump: 'OLLIE', dash: 'FLIP', use: 'GRIND' } };
const padSchoolKeys = () => ({ slide: faceNow(1), jump: faceNow(0), dash: faceNow(2), use: faceNow(3) });       /* the skate layout, in the marks of the pad in hand (src/core/padmap.js) */
const school = () => save.meta.rideSchool || (save.meta.rideSchool = { step: 0, grind: false });       // ride-school progress lives in the save: a fresh save starts the school again
function schoolDid(what) { const S = school(); if (S.step >= SCHOOL.length || SCHOOL[S.step][0] !== what) return; S.step++; writeSave(host, save); if (S.step === SCHOOL.length) showBanner('Ride school done. Chain tricks, keep Flow up.'); }
// the school beams glint gold until the first grind ever
let glintT = 0;
function schoolGlint(dt) { const S = game.big && !school().grind && game.map && game.map.world && game.map.world.school; if (!S || MODE !== 'play') return; glintT -= dt; if (glintT > 0) return; glintT = 0.5; for (const s of S) { const t0 = Math.random(), x = s[0] + (s[2] - s[0]) * t0, z = s[1] + (s[3] - s[1]) * t0, y = groundY(x, z) + 0.75; fx.burst(x, y, z, 9, 0xffe08a, 1.6, 2.2, 0.3, 0.7, 4); fx.ring((s[0] + s[2]) / 2, y - 0.5, (s[1] + s[3]) / 2, 2.6, 0xffd56a, 0.35); } }
const bowlHint = { t: 0, shown: 0, was: false };       // a bowl has no doors (owner, 28 Nov 9:57 PM ET): the first times you ride one, a hint says how to air out of it
function rideHint(riding) { schoolGlint(1 / 60); rumbleTick(1 / 60); const el = document.getElementById('rideHint'); if (!el) return; if (riding) schoolDid('ride'); const im = inputMode(), k = im === 'pad' && window.__dsRideLayout !== 'onfoot' ? padSchoolKeys() : SCHOOL_KEYS[im] || SCHOOL_KEYS.keys;
  const PK = game.big && game.map && game.map.world && game.map.world.parks, ps = riding && PK ? PK.surface(game.p.x, game.p.z) : null, inBowl = !!ps && ps.P.type !== 'halfpipe' && ps.kind !== 'skirt' && ps.kind !== 'deck'; bowlHint.t = inBowl ? bowlHint.t + 1 / 60 : 0; const bh = inBowl && bowlHint.shown < 3 && bowlHint.t > 6 && bowlHint.t < 14; if (bh && !bowlHint.was) bowlHint.shown++; bowlHint.was = bh;
  const sch = school().step < SCHOOL.length && game.big && MODE === 'play' && game.t > 0.5, on = sch || (bh && MODE === 'play'); if (el.classList.contains('on') !== on) el.classList.toggle('on', on); if (on) { const txt = sch ? SCHOOL[school().step][1](k) : 'Hold ' + k.jump + ' as you reach the lip to air out of the bowl'; if (el.textContent !== txt) el.textContent = txt; } }
// on the card, once the look has been left alone for 0.5 s the camera eases round behind the card's heading (Settings: Camera assist; Gentle by default on phones, Off on handhelds and PC)
const rcam = { yaw: null, idle: 0 };
// ride juice (feel pass, 27 Nov): the camera rolls 2 to 3 degrees into a hard carve and pulls back on a downhill rush; a landing from big air punches it down 0.15 m and back over 0.12 s;
// a hard carve or a powerslide throws voxel sand off the card's back edge. View only.
const rj = { h: null, roll: 0, pull: 0, punch: 0, sprayT: 0 };
// braced line blockers (AI v1): a pale blue shield shell round the body that pulses through the 1 s tell and holds solid while braced, and a ground ring that reads from 40 m. Pooled: one material, eight shells.
const braceFx = { pool: [] };
function braceTick() { const e = game.en; if (!braceFx.mat) { braceFx.mat = new T.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.35, depthWrite: false, side: T.DoubleSide }); braceFx.ringMat = new T.MeshBasicMaterial({ color: 0x7fd4ff, transparent: true, opacity: 0.7, depthWrite: false, side: T.DoubleSide }); braceFx.geo = new T.SphereGeometry(1, 16, 10); braceFx.ringGeo = new T.RingGeometry(2.4, 2.8, 32).rotateX(-Math.PI / 2); for (let k = 0; k < 8; k++) { const s = new T.Mesh(braceFx.geo, braceFx.mat), r = new T.Mesh(braceFx.ringGeo, braceFx.ringMat); s.visible = r.visible = false; scene.add(s); scene.add(r); braceFx.pool.push([s, r]); } }
  let n = 0; const now = performance.now() / 1000; if (game.map && game.map.big) for (let i = 0; i < e.max && n < 8; i++) { if (!e.alive[i] || !e.brace || e.brace[i] === 0) continue; const [s, r] = braceFx.pool[n++], tell = e.brace[i] > 0, k = tell ? 0.85 + 0.25 * Math.sin(now * 18) : 1; s.visible = r.visible = true; s.position.set(e.x[i], e.y[i] + 1.4, e.z[i]); s.scale.set(1.9 * k, 2.1 * k, 1.9 * k); r.position.set(e.x[i], groundY(e.x[i], e.z[i]) + 0.12, e.z[i]); r.scale.setScalar(k); }
  for (let k = n; k < 8; k++) { braceFx.pool[k][0].visible = braceFx.pool[k][1].visible = false; } }
// the carve hiss's ground per map (the sound pack's README table); sand when a map is not listed
const CARVE = { desert: 'sand', ash: 'ash', 'ashen-orchard': 'ash', 'frostbound-archive': 'ice', 'kite-steppe': 'grass', 'stormglass-flats': 'glass', sporefen: 'mud', 'dawn-causeway': 'marble', 'starless-vault': 'stone' };
const carveSurface = th => (th && CARVE[th.id]) || 'sand';
// a themed map's grass takes its ground colours (charred on the ash, frosted on the snow); the desert keeps its own
function grassTheme(th) { return curTheme && curTheme.id !== 'desert' ? Object.assign({}, th, { bladeCols: [curTheme.ground.lee, curTheme.ground.tintA], grass: [curTheme.ground.tintA, curTheme.ground.lit] }) : th; }
// the menu music (owner, 29 Nov: "make sure menu music and main menu music is working"): on the start screens the title, select and shop pieces play (one key and tempo, so a switch melds on the same loop offset);
// hovering a button lifts it one layer, a chosen duelist or map one more. A run's pause and offer screens keep the stage music; the results screen goes back to the title piece.
const menuMus = { hover: 0, pick: 0, deadAt: -1e9 };
let introWant = null;       // stage 1's map intro, sent once the stage set is installed (the engine leaves the menu piece a beat or more, and the title plays on its next beat)
document.addEventListener('pointerover', e => { menuMus.hover = e.target && e.target.closest && e.target.closest('button:not(:disabled), .card, .qcard, .slot') ? 1 : 0; });
document.addEventListener('focusin', e => { if (e.target && e.target.tagName === 'BUTTON') menuMus.hover = 1; });
function menuMusic() { if (!audio.ctx || !audio.ok || (MODE !== 'start' && MODE !== 'dead') || (MODE === 'dead' && performance.now() - menuMus.deadAt < 4000)) return; const m = document.body.dataset.menu, scene = MODE === 'dead' ? 'title' : m === 'shop' ? 'shop' : m === 'select' ? 'select' : 'title';
  musicPlan({ scene, map: (curTheme && curTheme.music) || 'MU03', time: (curTheme && curTheme.time) || 'morning', menuLevel: MODE === 'dead' ? 0 : Math.min(3, menuMus.hover + (scene === 'select' && document.querySelector('#startScreen .picked, #startScreen .on.card') ? 1 : 0)) }); }
// the boss fight's music state (BOSS-MUSIC-GUIDE, 20 Dec): watch until the boss's first attack or first wound (a sealed sky boss stays watched until a seal breaks; once
// fighting it stays so, even when the seal comes back), phase two from half health, and the rider in danger under 25% life until back over 35%. arena: the sky arena's set
const bossMus = { fight: new WeakSet(), danger: false, hushAt: -1e9, hushTo: -1e9, bar: 2 };
function bossMusic(sp) {
  const p = game.p, f = p && p.maxHp ? p.hp / p.maxHp : 1; bossMus.danger = bossMus.danger ? f < 0.35 : f < 0.25;
  if (!sp) return { fight: true, two: false, danger: false, arena: null };
  if (!bossMus.fight.has(sp) && !(sp.sealK < 1) && (sp.st === 1 || sp.hp < sp.maxHp)) bossMus.fight.add(sp);
  const S = game.sky, nm = String(sp.name || '').toLowerCase(), arena = S && S.state === 'fight' && S.boss === sp && !game.court ? (/bellwether/.test(nm) ? 'bellwether' : /black-?sun|colossus/.test(nm) ? 'blacksun' : /gravedigger/.test(nm) ? 'gravedigger' : /arbiter/.test(nm) ? 'arbiter' : null) : null;
  const t = audio.ctx ? audio.ctx.currentTime : 0, hush = t < bossMus.hushTo, back = !hush && t < bossMus.hushTo + bossMus.bar;
  return { fight: bossMus.fight.has(sp), two: !!sp.maxHp && sp.hp / sp.maxHp <= 0.5, danger: bossMus.danger, arena, hush, back };
}
// a keeper's attack tell (the Fifth Seat's seat cues): drive, tune and fury drop at once and come back whole on the hit's bar line, at most once every 4 bars
function bossHushAsk() {
  const c = audio.ctx && musicClock(); if (!c || !audio.music || !/^boss:/.test(audio.music.set || '')) return; const beat = 60 / c.bpm / (c.rate || 1), t = audio.ctx.currentTime;
  if (t < (bossMus.hushAt || -1e9) + 16 * beat) return; bossMus.hushAt = t; bossMus.hushTo = t + 2 * beat; bossMus.bar = 4 * beat;
}
function rideJuice(dt) {
  menuMusic(); if (audio.ctx) SD.quiet(MODE !== 'play'); if (audio.ctx && MODE !== 'play') parkQuiet();       // out of play (pause, offer, results) the director's loops stop (grinds, the shrine ring, the braziers) and come back with play
  if (audio.ctx && game.p && MODE === 'play') { if (curTheme) setAmbience(curTheme.ambience + '_' + curTheme.time.toUpperCase()); const r0 = game.p.ride; if (r0 && r0.on) carve(carveSurface(curTheme), Math.min(1, r0.speed / 30), r0.pslide ? 1 : 0, !game.p.grounded); else stopCarve(); if (curTheme) { let alive = 0; const en = game.en; if (en && en.alive) for (let i = 0; i < en.max; i++) if (en.alive[i]) alive++; const heat = alive >= 60 ? 3 : alive >= 25 ? 2 : game.t > 12 ? 1 : 0, sp = game.sp || [], gate = sp.find(q => q.alive && q.role === 'gate'), boss = gate || sp.find(q => q.alive && (q.role === 'bossA' || q.role === 'bossB'));
      const BM = bossMusic(boss), skyBand = game.sky, arena = skyBand && skyBand.state === 'fight';       // the Fifth Seat (fight78): a keeper with a remade set plays it (BM.arena); else the seat's duel music by seals
      musicPlan({ scene: arena ? 'arena' : skyBand && skyBand.state === 'waves' ? 'overtime' : gate ? 'gate' : boss ? 'boss' : game.overtimeSeconds && game.overtimeSeconds() > 0 ? 'overtime' : 'stage',
        seals: arena ? skyBand.broken : 0, exposed: !!(arena && skyBand.open > 0), map: curTheme.music, time: curTheme.time, mods: runSignal.mods, heat, speed: runSignal.speed, gear: game.rflow ? game.rflow.step : 1, overdrive: false, park: parkJuice(), bossHp: boss && boss.maxHp ? boss.hp / boss.maxHp : 1, arenaBoss: BM.arena, bossEngaged: BM.fight, bossPhase2: BM.two, riderDanger: BM.danger, bossHush: BM.hush, bossHushBack: BM.back, difficulty: (game.opts && game.opts.difficulty) || 'medium', herald: !!heraldOnField() }); if (introWant && audio.music && /^stage:/.test(audio.music.set || '')) { SD.event('mapintro', introWant); introWant = null; } } }       // the music grows with the fight, not only with Flow: the full band plays in a horde (owner, 27 Nov: "not even music")       // the card's hiss and the music's tier
  const r = game.p && game.p.ride, p = game.p; if (!r || MODE !== 'play') return;
  if (curTheme && Math.random() < dt * 30) { const W = curTheme.wind, a = Math.random() * 6.283, d = 4 + Math.random() * 14, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y0 = groundY(x, z); if (W.drift === 'embers') fx.spark(x, y0 + 0.3 + Math.random() * 3, z, (Math.random() - 0.5) * 1.5, 1.2 + Math.random() * 1.5, (Math.random() - 0.5) * 1.5, Math.random() < 0.5 ? 0xff7a2a : 0xffc060, 0.07, 1.6); else fx.spark(x, y0 + 0.12, z, 3 * W.strength, 0.05, 1.5 * W.strength, curTheme.now.groundTint && curTheme.time === 'night' ? 0x8a9ad0 : 0xf2d9a8, 0.06, 0.9); }       // what the wind carries over the ground (the theme's drift): sand streams, or rising embers
  let turn = 0; if (r.on && rj.h !== null) { let d = r.heading - rj.h; d = Math.atan2(Math.sin(d), Math.cos(d)); turn = d / Math.max(dt, 1e-3); } rj.h = r.on ? r.heading : null;
  const hard = r.on && p.grounded && (Math.abs(turn) > 1.6 && r.speed > 10 || r.pslide), wantRoll = hard ? Math.max(-0.05, Math.min(0.05, -turn * 0.02)) : 0; rj.roll += (wantRoll - rj.roll) * Math.min(1, dt * 6);
  const down = r.on && p.grounded && r.speed > 18 && p.vy <= 0.01 ? 1 : 0; rj.pull += (down - rj.pull) * Math.min(1, dt * 1.5);
  if (rj.punch > 0) rj.punch = Math.max(0, rj.punch - dt);
  const pk = rj.punch > 0 ? Math.sin(Math.PI * Math.max(0, 1 - rj.punch / 0.12)) * 0.15 : 0;       /* (a punch set longer than 0.12 s waits, it no longer starts with the camera thrown up 13 cm) */
  if (rj.pull > 0.01) { const fx0 = camera.position.x - p.x, fz0 = camera.position.z - p.z, l = Math.hypot(fx0, fz0) || 1; camera.position.x += fx0 / l * 1.6 * rj.pull; camera.position.z += fz0 / l * 1.6 * rj.pull; camera.position.y += 0.5 * rj.pull; }
  camera.position.y -= pk; if (Math.abs(rj.roll) > 1e-4) camera.rotateZ(rj.roll);
  if (hard) { rj.sprayT -= dt; if (rj.sprayT <= 0) { rj.sprayT = 0.04; const bx = p.x - Math.sin(r.heading) * 0.9, bz = p.z - Math.cos(r.heading) * 0.9, side = turn > 0 ? -1 : 1, sx = Math.cos(r.heading) * side, sz = -Math.sin(r.heading) * side; for (let k = 0; k < 3; k++) fx.spark(bx, p.y + 0.15, bz, sx * (4 + Math.random() * 4) - Math.sin(r.heading) * 2, 2 + Math.random() * 3, sz * (4 + Math.random() * 4) - Math.cos(r.heading) * 2, 0xe3bf7e, 0.16, 0.5); } }
}
// in a ramp ridden along its arcs the view comes in close over the shoulder; over the lip it lifts higher and looks down into the ramp, and settles back behind the rider on the way down (eased both ways, about a third of a second)
const pcam = { t: 0, k: 0 };
function pipeCam(dt) {
  const p = game.p, r = p && p.ride, on = !!(r && r.on && MODE === 'play'), air = on && !p.grounded && r.vert && r.vertPark && r.vertTan > 0, wall = on && p.grounded && !!r.arc;
  if (air || wall) pcam.t = 1.2; else pcam.t -= dt; const to = air ? 1.5 : pcam.t > 0 ? 0.8 : 0; pcam.k += (to - pcam.k) * Math.min(1, dt * (to > pcam.k ? 3.5 : 2)); if (pcam.k < 1e-3) pcam.k = 0;
  chase.pipe = document.body.classList.contains('rm') ? 0 : pcam.k; chase.hard = on && !!r.pw;
}
function rideCam(dt) {
  const r = game.p && game.p.ride, k = window.__dsRideCam === undefined ? 1.4 : window.__dsRideCam; if (rcam.yaw !== null && Math.abs(input.yaw - rcam.yaw) > 1e-5) rcam.idle = 0; else rcam.idle += dt;
  if (r && r.on && k > 0 && rcam.idle > 0.5 && MODE === 'play') { let d = (r.heading + Math.PI) - input.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); input.yaw += d * Math.min(1, dt * (r.vert && r.vertPark && chase.lag ? Math.max(k, 3) : k)); }       // in a park's lip air the camera comes round behind the card while it hangs (not with Reduce motion)
  rcam.yaw = input.yaw;
}
// the door's rumble: plumes of sand 22 m out on the side the door rose, for 3 s; a direction, never a marker
const rumble = { t: 0, x: 0, z: 0, acc: 0 };
function rumbleTick(dt) { if (rumble.t <= 0 || !game.p) return; rumble.t -= dt; rumble.acc -= dt; if (rumble.acc > 0) return; rumble.acc = 0.3; const p = game.p, dx = rumble.x - p.x, dz = rumble.z - p.z, l = Math.hypot(dx, dz) || 1, side = (Math.random() - 0.5) * 0.5, ux = dx / l, uz = dz / l, px = p.x + (ux - uz * side) * 22, pz = p.z + (uz + ux * side) * 22, y0 = groundY(px, pz); fx.burst(px, y0 + 0.4, pz, 22, 0xd9b872, 5, 7, 0.4, 1.2, 9); fx.shake(0.08); }
// a long jump of the duelist (a debug teleport, a stage change): anything still drawn from the old place to the new one is dropped (sim effects like wakes and bolts, the summons' trail), so no long stretched shape crosses the screen
const tg = { x: null, z: 0 };
function teleGuard() { const p = game.p; if (!p) return; if (tg.x !== null && Math.hypot(p.x - tg.x, p.z - tg.z) > 60) { for (const o of game.fx || []) if (o.on) o.on = false; for (const m of (game.field && game.field.monsters) || []) if (m) { m.x = m.px = p.x; m.z = m.pz = p.z; m.y = m.py = p.y + 2; } } tg.x = p.x; tg.z = p.z; }
function drainEvents() { game.drainEvents(onEvent); if (audio.ok && audio.ctx) SD.frame(); }       // the director gathers a frame's hits and kills, then plays them as a few weighted sounds

const dbg = $('debug'), showDebug = /[?&]fps=1/.test(DQ);       // the frame rate line: only with ?fps=1 (it used to come with ?debug and lay over the HUD)
dbg.style.display = showDebug ? 'block' : 'none';
{ const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 1000 560'); svg.setAttribute('preserveAspectRatio', 'none'); let sd = 7; const rr = () => { sd = (Math.imul(sd, 1664525) + 1013904223) >>> 0; return sd / 4294967296; };
  const add = (tag, at) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); svg.appendChild(e); return e; };
  add('rect', { x: 14, y: 14, width: 972, height: 532, rx: 14, fill: 'none', stroke: '#f3e6c8', 'stroke-width': 4, 'stroke-opacity': 0.55, 'stroke-dasharray': '170 9 60 5 300 12 90 6' });       // a card frame with breaks in it
  for (let i = 0; i < 18; i++) { const side = i % 4, t = rr(), len = 40 + rr() * 70; let x = side === 0 ? 1000 * t : side === 1 ? 1000 * t : side === 2 ? 14 : 986, y = side === 0 ? 14 : side === 1 ? 546 : 560 * t, d = 'M' + x.toFixed(0) + ' ' + y.toFixed(0); for (let k = 0; k < 4; k++) { x += (side < 2 ? (rr() - 0.5) * 36 : (side === 2 ? 1 : -1) * len / 4); y += (side < 2 ? (side === 0 ? 1 : -1) * len / 4 : (rr() - 0.5) * 36); d += 'L' + x.toFixed(0) + ' ' + y.toFixed(0); } add('path', { d, fill: 'none', stroke: '#c8402c', 'stroke-width': 3, 'stroke-opacity': 0.8, 'stroke-linejoin': 'bevel' }); }       // cracks running in from the frame
  $('lowhp').appendChild(svg); }
// the dev overlay (?dev=1): what the pacing checks read. Enemies on screen, spawns so far, LP %, spawn rate over the last 10 s, level-ups this minute, and the stage clock.
const dev = /[?&]dev=1/.test(DQ) ? (() => { const d = document.createElement('div'); d.id = 'dev'; d.style.cssText = 'position:fixed;left:8px;top:300px;z-index:60;font:13px/1.35 monospace;color:#9fffb0;background:#000b;padding:6px 8px;border:1px solid #3a6a44;pointer-events:none;white-space:pre'; document.body.appendChild(d); return { d, spawn: [], lv: [], last: 0, fr: new T.Frustum(), pm: new T.Matrix4(), lastLevel: 1 }; })() : null;
if (dev) { const a = document.createElement('a'); a.id = 'devSample'; const on = game.opts.sample; a.textContent = on ? 'Sample area: ON (leave)' : 'Sample area'; a.href = location.pathname + (on ? '?dev=1' : '?dev=1&sample=1'); a.style.cssText = 'position:fixed;left:8px;top:270px;z-index:61;font:13px/1.35 monospace;color:#ffe08a;background:#000b;padding:5px 8px;border:1px solid #8a6a2a;text-decoration:none;pointer-events:auto'; document.body.appendChild(a); }       // the Sunken Court sample (a hand-built Stage 1), a dev switch
if (dev) { const a = document.createElement('a'); a.id = 'devOpen'; const on = RUN_OPEN; a.textContent = on ? 'Open desert (the game): switch to the old map' : 'Old map (classic): switch back'; a.href = location.pathname + (on ? '?dev=1&terrain=classic' : '?dev=1'); a.style.cssText = 'position:fixed;left:8px;top:244px;z-index:61;font:13px/1.35 monospace;color:#9fe8ff;background:#000b;padding:5px 8px;border:1px solid #2a6a8a;text-decoration:none;pointer-events:auto'; document.body.appendChild(a); }       // the open terrain preview, a dev switch (add &arch=a..f to pick a landscape)
function devTick(now) {
  if (!dev || now - dev.last < 200) return; dev.last = now; const g = game, e = g.en, t = g.t; dev.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); dev.fr.setFromProjectionMatrix(dev.pm);
  let onScreen = 0, v = new T.Vector3(); for (let i = 0; i < e.max; i++) if (e.alive[i]) { v.set(e.x[i], e.y[i] + 0.8, e.z[i]); if (dev.fr.containsPoint(v)) onScreen++; }
  dev.spawn.push([t, g.spawned]); while (dev.spawn.length && t - dev.spawn[0][0] > 10) dev.spawn.shift(); const rate = dev.spawn.length > 1 ? (g.spawned - dev.spawn[0][1]) / Math.max(0.5, t - dev.spawn[0][0]) : 0;
  if (g.level > dev.lastLevel) for (let k = dev.lastLevel; k < g.level; k++) dev.lv.push(t); dev.lastLevel = g.level; while (dev.lv.length && t - dev.lv[0] > 60) dev.lv.shift();
  dev.d.textContent = 'enemies on screen ' + onScreen + '\nspawns so far ' + g.spawned + '\nLP ' + Math.round(g.p.hp / g.p.maxHp * 100) + '%\nspawn rate ' + rate.toFixed(2) + '/s\nlevel-ups last 60 s ' + dev.lv.length + '\nstage clock ' + Math.floor(g.sc || 0) + ' s';
}
let lowShown = false, fpsFrames = 0, fpsT = 0, stepMs = 0;
const perf = { frames: 0, t0: 0, worst: 0, lastNow: 0 };
const head = { x: 0, y: 0, z: 0 }, ip = { x: 0, y: 0, z: 0 }, prof = { sim: 0, view: 0, render: 0 };

// the page's small map keeps clear of the touch buttons: it moves left of any button that shares its rows (the Boost and Special buttons sit up the right edge)
let touchFitN = 0;
function touchFit() {
  if (touchFitN++ % 20 || game.sky?.seals) return; const mm = $('minimap'); if (!mm) return; const rs = kit && kit.touchRects ? kit.touchRects() : [], r = mm.getBoundingClientRect(); let left = Infinity;
  for (const b of rs) if (b.bottom > r.top - 6 && b.top < r.bottom + 6 && b.left > innerWidth * 0.5 && b.left < r.right + 6) left = Math.min(left, b.left);       // (a button wholly right of the map, in the corner under the coins, leaves it be)
  const base = +mm.dataset.right || 0;       // (placeTop's own place in the corner on a phone on its side)
  if (left < Infinity) mm.style.setProperty('right', Math.max(base, Math.round(innerWidth - left + 8)) + 'px', 'important'); else if (base) mm.style.setProperty('right', base + 'px', 'important'); else mm.style.removeProperty('right');
}
// Touch: the UI kit's own touch layer on the run HUD draws and reads the stick, the look drag and the buttons (src/ui/dsui-bridge.js hands its events here);
// this turns them into the one action map. Pause on a touch screen is a tap on the clock plate (and the system Back in the app).
touch = new KitTouch(input.raw || input, { look: (dx, dy) => input.look(dx * 1.6, dy * 1.6, 'drag'), onManualMove: () => { autoWalk = null; } });
const _v = new T.Vector3();
function usables() {                                              // every world thing a duelist can press E on, as { x, y, z, near }
  const out = [], p = game.p, R = 3.2, add = (o, y) => out.push({ x: o.x, y: (o.y || 0) + (y || 1), z: o.z, near: (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < R * R });
  for (const c of game.chests) if (!c.open) add(c, 1);
  const W = game.world; if (W) { for (const c of W.cchests || []) if (!c.open) add(c, 1); for (const s of W.stones || []) if (!s.used) add(s, 1.2); if (W.broker) add(W.broker, 1.5); if (W.altar && !W.altar.used) add(W.altar, 1.2); }
  return out;
}
export function pickAndUse(cx, cy) {
  const w = innerWidth, h = innerHeight; let best = null, bd = 80 * 80;                                     // 80 px: about a fingertip and a half
  for (const u of usables()) { _v.set(u.x, u.y, u.z).project(camera); if (_v.z > 1) continue; const sx = (_v.x * 0.5 + 0.5) * w, sy = (-_v.y * 0.5 + 0.5) * h, d = (sx - cx) ** 2 + (sy - cy) ** 2; if (d < bd) { bd = d; best = u; } }
  if (!best) return false;
  if (best.near) { pendingUse = true; autoWalk = null; } else autoWalk = { x: best.x, z: best.z, stop: 2.4, t0: performance.now() };
  return true;
}
// Landmark tags: a short label over every landmark you are close to, saying what it is and what it gives, so nothing has to be guessed. Spent ones turn grey and stay.
const tagEls = [], tagV = new T.Vector3();
const doneAt = new Map();
const SHRINE_ASK = { stand: 'Shrine: stand in the ring, pick a boon', ring: 'Ring Shrine: grind a lap of the ring rail', gate: 'Gate Shrine: ride through all five arches in one go', bowl: 'Bowl Shrine: ride three laps inside the stones', spire: 'Spire Shrine: air past the needle above its gold band', pipe: 'Pipe Shrine: ride a loop of its full pipe' };
const CHEST_REACH = 10;       /* a chest's name shows only within reach (10 m, under a second at speed); from further it is found by its column of light (src/view/column.js) and its pin on the map */
function landmarkTags() {
  const W = game.world, p = game.p, out = [];
  const add = (o, text, cls, y, r = 30) => { const dx = o.x - p.x, dz = o.z - p.z, d2 = dx * dx + dz * dz; if (d2 < r * r && !(d2 < 36 && game.prompt)) out.push({ x: o.x, y: (o.y || 0) + y, z: o.z, text, cls, d2 }); };       // within 6 m the hint line has taken over (Hold the ring, open, buy): the label would sit on the rider
  if (W) {
    const spentFor = o => { if (!doneAt.has(o)) doneAt.set(o, performance.now()); return performance.now() - doneAt.get(o) < 3000; };       // a 'used' label fades out after 3 s (the object keeps its used colour)
    for (const s of W.stones || []) if (!s.used || spentFor(s)) add(s, s.used ? 'Witness Stone: used' : 'Witness Stone: build score in its ring for 1 of 3', s.used ? 'spent' : 'free', 2.1);
    for (const s of W.shrines || []) if (!s.done || spentFor(s)) add(s, s.done ? 'Shrine of Tribute: done' : game.big ? (SHRINE_ASK[s.form] || SHRINE_ASK.stand) : 'Shrine of Tribute: hold the ring, pick a boon', s.done ? 'spent' : 'free', 2.4);
    if (W.broker) add(W.broker, 'The Broker', 'shop', 2.6);       /* no longer a shop (GOAL-19): his name alone; his hat shows the tier */
    if (W.altar && (!W.altar.used || spentFor(W.altar))) add(W.altar, W.altar.used ? 'Altar: used' : 'Altar of Tribute: banish or tribute', W.altar.used ? 'spent' : 'seal', 2.4);
    for (const c of W.cchests || []) if (!c.open) add(c, c.trophy ? 'Chest' : 'Chest', 'free', 1.9, CHEST_REACH);       // no chest is ever bought, so a chest's tag is its name alone (owner, 10 Dec)
  }
  for (const c of game.chests) if (!c.open) add(c, c.kind === 'reactor' ? 'Fusion Reactor' : 'Chest', 'free', 1.9, CHEST_REACH);
  return out;
}
let bannerUp = false; const mkV = new T.Vector3(); let mkUntil = 0;
// a tag whose anchor cannot be seen from the camera (a wall, a pylon, a trunk or a boulder on the line) is not drawn
function tagBlocked(t) {
  const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, N = 14, list = game.colliders ? game.colliders.list : null;
  for (let i = 1; i < N; i++) {
    const u = i / N, x = cx + (t.x - cx) * u, y = cy + (t.y - cy) * u, z = cz + (t.z - cz) * u;
    if (Math.abs(x) < 190 && Math.abs(z) < 190 && heightAt(x, z) > y + 0.1 && (t.x - x) * (t.x - x) + (t.z - z) * (t.z - z) > 1.2) return true;
    if (list) for (let k = 0; k < list.length; k++) { const c = list[k], dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < c.r * c.r && y < c.top && (t.x - c.x) * (t.x - c.x) + (t.z - c.z) * (t.z - c.z) > c.r * c.r) return true; }
  }
  return false;
}
function drawTags() {
  { const mk = $('duelMarker'), r = actors.own && actors.own.readout, heavy = !!r && (r.areas + r.volumes >= 3 || r.keptSum > 0.08), nowM = performance.now(); if (heavy) mkUntil = nowM + 700; const on = window.__dsMarker !== false && MODE === 'play' && nowM < mkUntil; if (mk) { if (on) { mkV.set(ip.x, ip.y + 3.55, ip.z).project(camera); if (mkV.z < 1) { mk.style.display = 'block'; mk.style.left = ((mkV.x + 1) / 2 * 100) + '%'; mk.style.top = ((1 - mkV.y) / 2 * 100) + '%'; } else mk.style.display = 'none'; } else mk.style.display = 'none'; } }       // the Duelist marker: a small gold chevron over the duelist while the effects are heavy
  { const bn = $('banner'); bannerUp = !!bn && bn.classList.contains('on'); }
  const list = MODE === 'play' && !mapOpen ? landmarkTags() : []; list.sort((a, b) => a.d2 - b.d2); const n = Math.min(6, list.length), host = $('tags'), w = innerWidth, h = innerHeight, placed = [];
  const hero = document.body.classList.contains('kit-hud') ? { l: w * 0.344, r: w * 0.656, t: h * 0.292, b: h * 0.827 } : null;       // the box round the rider that no label may draw in (look spec "Hero lane": x 330-630, y 120-340 at 960 x 411)
  if (n) for (const id of ['rideHint', 'prompt', 'fusion']) { const e = $(id); if (e && e.offsetWidth) { const b = e.getBoundingClientRect(); placed.push({ l: b.left, r: b.right, t: b.top, b: b.bottom }); } }       // the page's own lines (ride school, the hint line, the Fusion line) count as already placed: a label steps above them
  const overHud = (l, t, r, b) => fx._underHud(l, t) || fx._underHud(r, t) || fx._underHud(l, b) || fx._underHud(r, b) || fx._underHud((l + r) / 2, (t + b) / 2);       // the whole label box, not just its anchor
  for (let i = 0; i < Math.max(n, tagEls.length); i++) {
    if (i >= tagEls.length) { const el = document.createElement('div'); el.className = 'wtag'; host.appendChild(el); tagEls.push(el); }
    const el = tagEls[i]; if (i >= n) { el.style.display = 'none'; continue; }
    const t = list[i]; tagV.set(t.x, t.y, t.z).project(camera); if (tagV.z > 1 || tagBlocked(t)) { el.style.display = 'none'; continue; }
    if (bannerUp && (1 - tagV.y) / 2 > 0.12 && (1 - tagV.y) / 2 < 0.31) { el.style.display = 'none'; continue; }       // world labels never draw inside the announcement lane
    { const px = (tagV.x * 0.5 + 0.5) * w, py = (-tagV.y * 0.5 + 0.5) * h; if (px < 14 || px > w - 14 || py < 14 || py > h - 14 || fx._underHud(px, py)) { el.style.display = 'none'; continue; } }       // a label is whole or absent: never cut at an edge, never over a HUD panel
    el.style.display = 'block'; el.className = 'wtag ' + t.cls; if (el.textContent !== t.text) el.textContent = t.text;
    const bw = el.offsetWidth, bh = el.offsetHeight, hw = bw / 2 + 10; let L = Math.max(hw, Math.min(w - hw, (tagV.x * 0.5 + 0.5) * w)), B = (-tagV.y * 0.5 + 0.5) * h;
    if (hero && L + bw / 2 > hero.l && L - bw / 2 < hero.r && B > hero.t && B - bh < hero.b) { L = L < w / 2 ? hero.l - bw / 2 - 6 : hero.r + bw / 2 + 6; if (L < hw || L > w - hw) { el.style.display = 'none'; continue; } }       /* the hero lane: a label is pushed out to the side of the box round the rider, or left out */       // kept 10 px inside the screen edges; the box is L +- bw/2 across, B - bh to B down
    for (let k = 0; k <= placed.length; k++) { const hit = placed.find(r => L - bw / 2 < r.r + 4 && L + bw / 2 > r.l - 4 && B - bh < r.b + 3 && B > r.t - 3); if (!hit) break; B = hit.t - 3; }       // labels never lie on each other: nearest first keeps its place, a farther one stacks just above what it would cover
    if (B - bh < 14 || overHud(L - bw / 2, B - bh, L + bw / 2, B) || (bannerUp && B / h > 0.12 && (B - bh) / h < 0.31)) { el.style.display = 'none'; continue; }       // stacked off the top, onto a HUD panel or into the announcement lane: left out
    placed.push({ l: L - bw / 2, r: L + bw / 2, t: B - bh, b: B }); el.style.left = L + 'px'; el.style.top = B + 'px';
  }
}
// Upload only what changed: an instanced mesh with no instances this frame and last frame is not re-uploaded (its version is put back), and one with instances uploads just the first count rows,
// not the whole pool (a 4000-slot particle mesh with 90 live is 6 KB, not 300 KB). three.js sends an attribute whenever its version moves, so this runs just before the render.
const instMeshes = []; let instStamp = -1;
function trimUploads() {
  if (instStamp !== scene.children.length) { instStamp = scene.children.length; instMeshes.length = 0; scene.traverse(m => { if (m.isInstancedMesh) instMeshes.push(m); }); }
  for (const m of instMeshes) {
    const im = m.instanceMatrix, ic = m.instanceColor, dead = m.count === 0 && m._lastCount === 0;
    if (dead) { if (m._imV !== undefined) im.version = m._imV; if (ic && m._icV !== undefined) ic.version = m._icV; }
    else { im.updateRange.offset = 0; im.updateRange.count = m.count * 16; if (ic) { ic.updateRange.offset = 0; ic.updateRange.count = m.count * 3; } }
    m._lastCount = m.count; m._imV = im.version; m._icV = ic ? ic.version : undefined;
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  if (fpsCap && now - lastRender < 1000 / fpsCap - 2) return; lastRender = now;
  syncMap(); farTick(); if (farSil && farSil.group.userData.follow) farSil.group.userData.follow(camera.position); if (farSil && farSil.group.userData.bell) { const on = audio.ok && audio.ctx, A = on ? musicAccents() : { bell: 0, hush: 0 }; farSil.group.userData.bell(A.bell, A.hush, on ? audio.ctx.currentTime : performance.now() / 1000, !!(save.settings && save.settings.reduceMotion), curTheme && curTheme.kindle, setSunRing); } padFrame(now); if (++fitN % 10 === 1) fitHud();
  const dtReal = last ? Math.min(0.1, (now - last) / 1000) : 0;
  let alpha = game.alpha;
  if (MODE === 'play') {
    last = now;
    const s0 = performance.now();
    if (fx.stop > 0) fx.stop -= dtReal;                                   // hit-stop on boss phase breaks: the view waits, the sim keeps its tick count
    if (holdT > 0) holdT -= dtReal;
    if (dtReal > 0 && !frozen && !mapOpen && fx.stop <= 0 && holdT <= 0) {
      // a one-tick press (E) must survive frames that run no sim tick (above 60 fps most frames run none): latch it until a tick has consumed it
      const cmd = input.command(dtReal); cmd.camHand = rcam.idle < 0.5;
      if (autoWalk) {                                                        // smart tap: steer to the thing you tapped, open it on arrival; any stick or key input cancels
        const p = game.p, dx = autoWalk.x - p.x, dz = autoWalk.z - p.z, d = Math.hypot(dx, dz), sy = Math.sin(input.yaw), cy = Math.cos(input.yaw);
        if (cmd.f || cmd.r || (performance.now() - autoWalk.t0) > 6000) autoWalk = null;
        else if (d < autoWalk.stop) { cmd.use = true; autoWalk = null; }
        else { const fx = -sy, fz = -cy, rx = -fz, rz = fx; cmd.f = (dx * fx + dz * fz) / d; cmd.r = (dx * rx + dz * rz) / d; }
      }
      if (game.opts.beat && !cmd.menu) { const tc = bandTempo(); if (tc) cmd.menu = tc; }       /* the band's tempo and phase into the sim as input (src/sim/beat.js) */
      if (cmd.use) pendingUse = true; cmd.use = pendingUse; const t0 = game.tickN;
      if (TRICKTEST.special) flowOf(game).meter = 1;       /* ?special=inf: the Special meter stays full */
      alpha = game.fixed(dtReal, quantise(cmd, liveRec)); if (game.tickN !== t0) pendingUse = false;
    }
    bossIntro(); { const riding = !!(game.p && game.p.ride && game.p.ride.on); window.__dsRiding = riding; window.__dsActionNear = /\{use\}/.test(game.prompt || ''); window.__dsBig = !!game.big; touch.poll(window.DSUI && window.DSUI.touchState); touchFit(); if (kit && kit.touchFeed) kit.touchFeed({ boost: game.rflow && game.rflow.boost !== undefined ? game.rflow.boost : 1, special: riding && !!(game.rflow && game.rflow.meter >= 1), use: window.__dsActionNear }); rideHint(riding); }
    prof.sim = performance.now() - s0; stepMs += prof.sim;
    drainEvents();
    if (game.offer && MODE === 'play') { drawHud(game, true); setMode('offer'); showOfferX(); }       // safety net: the sim is waiting on an offer the screen never opened (its event was lost), so open it from the state
    if (game.over && MODE === 'play') results();
    if (MODE === 'play') { drawHud(game, false); if (kit) kit.frame(game); if (statsOpen) drawStatPanel(game, true); }
  }
  const a0 = performance.now(), p = game.p;
  ip.x = p.px + (p.x - p.px) * alpha; ip.y = p.py + (p.y - p.py) * alpha; ip.z = p.pz + (p.z - p.pz) * alpha;
  if (Math.abs(p.x - p.px) > 3 || Math.abs(p.z - p.pz) > 3) { ip.x = p.x; ip.y = p.y; ip.z = p.z; }
  {   // camera: the bigger the nearest big boss, the further back and higher it sits (gate bosses 6x to 10x get the most)
    let big = 0; for (const sp of game.sp) if (sp.alive && !sp.dead && sp.size > big && (sp.x - ip.x) ** 2 + (sp.z - ip.z) ** 2 < 2500) big = sp.size;
    const bossZoom = fx.rm_ ? 1 : 1 + Math.min(0.95, Math.max(0, (big - 4) / 11));
    // own-size pull-back (spec 2.9): R = the largest radius of a persistent own effect (alive at least 1.0 s) or own summon body (half its height); the peak is held for 2.0 s so a pulsing effect does not pump the camera.
    // ownZoom = R / 5.4, capped at a size FLOOR: the duelist never goes under 7.5% of the screen height (cap = dMax / (arm x fovK), dMax = 1.8 m / (2 x minShare x tan(fovV / 2))). Max, not product, with the boss zoom.
    let R = 0; actors.monsters.forEach(m => { const h = (m.userData.size || 0) / 2; if (h > R) R = h; }); for (const o of game.fx) if (o.on && o.owner === 0 && o.dur >= 1 && o.r > R) R = o.r; if (window.__ds && window.__ds.ownRForce) R = window.__ds.ownRForce;
    const nowS = performance.now() / 1000; if (R >= ownPeak.r || nowS - ownPeak.t > 2) { ownPeak.r = R; ownPeak.t = nowS; }
    const arm = Math.hypot(CFG.cam.back, CFG.cam.up), minShare = Math.min(innerWidth, innerHeight) < 600 ? 0.085 : 0.075, dMax = 1.8 / (2 * minShare * Math.tan(defV * Math.PI / 360)), cap = Math.max(1, dMax / (arm * fovK));
    const ownZoom = Math.max(1, Math.min(cap / Math.max(0.5, chase.spd), ownPeak.r / 5.4));
    chase.zoomCap = cap; chase.zoomRate = fx.rm_ ? 0.5 : 0;
    chase.zoomTo = game.sky && game.sky.rails ? Math.min(1.33, Math.max(bossZoom, ownZoom)) : Math.max(bossZoom, ownZoom);
  }

  if (MODE === 'play') { const dv = new T.Vector3(ip.x, ip.y + 1, ip.z).project(camera); window.__dealFrom = { x: (dv.x + 1) / 2 * innerWidth, y: (1 - dv.y) / 2 * innerHeight }; }       // where the level-up cards fan out from
  devTick(now); bars.tick(dtReal || 0.016, game, document.body.classList.contains('rm'), performance.now());
  chase.cols = game.colliders; chase.fovK = fovK; chase.lagT = FEEL.cam.lag; chase.lookAhead = game.p.ride && game.p.ride.on ? FEEL.cam.lookAhead : 0; sky.position.copy(camera.position); if (gateSeal) gateSeal.userData.update(camera.position, performance.now() / 1000); teleGuard(); rideCam(dtReal || 0.016); pipeCam(dtReal || 0.016); if (arenaV && arenaV.on) arenaV.cam(camera, game, input, dtReal || 0.016); else chase.update(ip, input.yaw, input.pitch, dtReal || 0.016, game.sky); rideJuice(dtReal || 0.016); braceTick();
  // the menu camera: lower and almost level, so the horizon sits about 47% down and the dunes, the mesa and the gate beam show behind the panels, while Kael stays where he was on screen
  if (MODE === 'start' && game.p && !(game.p.ride && game.p.ride.on)) { game.p.ride = Object.assign(makeRide(), { on: true, heading: game.p.face || 0, speed: 0 }); game.p.grounded = true; }       // the menu: the duelist stands on the hovering card (the ride pose's idle sway), never on foot
  if (MODE === 'start' && !(window.__ds && window.__ds.camHold)) menuCamera(performance.now() / 1000);       // the menu views (see menuCamera)
  if (mouthI) { mouthFrame(dtReal || 0); mouthCam(); }       // the run's opening owns the camera until it falls in behind the rider
  entryReady();
  if (window.__ds && window.__ds.camHold) { const h = window.__ds.camHold; camera.position.set(h.x, h.y, h.z); camera.lookAt(h.lx, h.ly, h.lz); }   // test hook: fixed camera for pictures
  updateSee(camera, ip, renderer);                                         // the see-through uniforms, from the unshaken camera and the smoothed duelist
  if (MODE === 'play') ambient.update(dtReal, camera, game.en);
  threads.update(game.mode !== 'classic' && game.map && !(arenaV && arenaV.on) ? game.map.gate : null, ip, MODE === 'play' ? dtReal : 0, camera, MODE === 'play' && game.boss.state === 'idle' && !game.offer, !!(game.p && game.p.ride && game.p.ride.on));
  fx.applyShake(camera);
  if (fx.push > 0) { fx.push = Math.max(0, fx.push - dtReal); const u = 1 - fx.push / 2; camera.fov = baseV * (1 - 0.24 * Math.sin(Math.PI * Math.min(1, u))); camera.updateProjectionMatrix(); fovDirty = true; }
  else if (fovDirty) { camera.fov = baseV; camera.updateProjectionMatrix(); fovDirty = false; }
  {   // slide-hop feel (view only): the field of view widens up to 6% with the speed bonus, speed lines appear above 1.3x run speed (both off under Reduce motion)
    const R = CFG.player.speed * (1 + game.mods.move), hv = (window.__ds && window.__ds.hv > 0) ? window.__ds.hv : Math.sqrt(game.p.vx * game.p.vx + game.p.vz * game.p.vz), rm = fx.rm_ || MODE !== 'play';       // __ds.hv: a test hook that pretends the duelist is that fast
    const bonus = rm ? 0 : Math.max(0, Math.min(1, (hv / R - 1) / (K.hopCap - 1)));
    hopFov += (bonus - hopFov) * Math.min(1, (dtReal || 0.016) * 6); if (hopFov < 0.001) hopFov = 0;
    const rd = game.p.ride && game.p.ride.on ? game.p.ride : null, FC = FEEL.cam, rk = rd && !rm ? Math.max(0, Math.min(1, (rd.speed - FEEL.ride.cruise) / Math.max(1, FEEL.ride.top - FEEL.ride.cruise))) : 0; rideFov += (rk - rideFov) * Math.min(1, (dtReal || 0.016) * 4);       // the feel table: on the card the view widens from 70 to 85 degrees with speed
    const ez = entryWait ? frontEntryZoom(0) : entryAt >= 0 ? frontEntryZoom((performance.now() - entryAt) / 1000) : 1; if (ez === 1) entryAt = -1;
    const fovWant = baseV * (1 + 0.06 * hopFov) * (1 + (FC.fovMax / FC.fovMin - 1) * rideFov) * ez;
    if (fx.push <= 0 && !fovDirty && Math.abs(camera.fov - fovWant) > 0.01) { camera.fov = fovWant; camera.updateProjectionMatrix(); }
    const sv = rd ? rd.speed : hv, sl = rm ? 0 : (rd ? Math.max(0, Math.min(1, (sv - FC.speedLines) / 6)) : Math.max(0, Math.min(1, (hv / R - 1.3) / 0.3))) * 0.85;       /* speed lines from 18 m/s on the card */ if (Math.abs(sl - speedLines) > 0.01) { speedLines = sl; $('speedlines').style.opacity = sl.toFixed(2); }
  }
  if (MODE !== 'start' && menuOff) { camera.clearViewOffset(); menuOff = false; }
  if (MODE === 'start' && menuFov && Math.abs(camera.fov - menuFov) > 0.01) { camera.fov = menuFov; camera.updateProjectionMatrix(); }       // the menu view's own field of view (menuCamera)
  if (!capBurstDone && (game.mods.reach || 0) >= 1.5 - 1e-9) { capBurstDone = true; fx.moment('capburst', 'B', { hitstop: 0.04 }, { once: 'run' }); { const lead = game.field.monsters.find(m => m), D0 = lead && (MONSTERS[lead.id] || FUSIONS[lead.id]), el0 = D0 && D0.elements && D0.elements[0]; actors.capBurst = { t: 0, x: ip.x, y: ip.y, z: ip.z, hex: el0 && RAMP[el0] ? ownColour(el0) : 0xf3e3c2 }; } fx.cardRing(ip.x, ip.y + 0.6, ip.z, 12, 6); showBanner('Reach has hit its cap'); }
  { const t5 = ((game.otStep || 0) > 0 && (game.mods.reach || 0) >= 1.5 - 1e-9) || !!(window.__ds && window.__ds.tier5Force); actors.tier5 = t5;       // the screen tier: Tier 5 (Tablebreak) when Overtime is running and Reach is at its +150% ceiling
    if (t5 && !tb.fired && !(window.__ds && window.__ds.tier5Force === 'quiet')) { tb.fired = true; const gm = fx.moment('tablebreak', 'A', { hitstop: 0.12 }, { once: 'run' }); if (gm.screen) { const sd = (game.seed || 1) * 0.6180339, f1 = sd % 1, f2 = (sd * 7.31) % 1, f3 = (sd * 3.97) % 1, a0 = f1 * 0.9, a1 = a0 + 1.25 + f2 * 0.8, a2 = a1 + 1.25 + f3 * 0.8; blitMat.uniforms.uTBang.value.set(a0, a1, a2); tb.on = true; tb.t0 = performance.now(); } } }
  fx.tick = Math.round(game.t * 60); fx.stage = game.stage || 0; fx.blocked = !!game.offer || mapOpen; fx.camDist = Math.hypot(camera.position.x - ip.x, camera.position.y - ip.y, camera.position.z - ip.z);
  E.pl.value.set(ip.x, ip.y, ip.z); updateEngine(dtReal || 0.016, curLook); ageRipples(dtReal || 0.016);
  if ((bodyT -= dtReal || 0.016) <= 0) { bodyT = 0.25; const want = []; const add = id => { for (const k of bodyIds(id)) if (!BLOCKS_M[k] && !bodyAsked.has(k)) { bodyAsked.add(k); want.push(k); } const F = FUSIONS[id]; if (F && F.from) F.from.forEach(add); if (F && F.rank && !F.elder && detailLevel() !== 'low') for (let r = 1; r <= F.rank; r++) { const dk = 'rd-' + ((F.elements || [])[0] || 'light') + '-' + r; if (!BLOCKS_M[dk] && !bodyAsked.has(dk)) { bodyAsked.add(dk); want.push(dk); } } };       /* and its FUS-09 rank dress kit */ if (game.offer && game.offer.cards) for (const c of game.offer.cards) add(c.id); if (game.field) for (const m of game.field.monsters) if (m) add(m.id); if (want.length) loadMapModels(want); }       // the bodies of the summons on offer and on the field are fetched as soon as they show up (three small files each)
  if (seaMesh) seaMesh.position.set(Math.round(camera.position.x / 64) * 64, game.map.waterY, Math.round(camera.position.z / 64) * 64);
  if (waterMesh) { waterMesh.userData.update(camera.position); ripT -= dtReal || 0.016; if (ripT <= 0) { const sp = Math.hypot(game.p.vx, game.p.vz); for (const q of poolSpots(game.map)) if (Math.hypot(ip.x - q.x, ip.z - q.z) < q.r + 0.3 && sp > 1) { ripple(ip.x, ip.z, Math.min(1, 0.4 + sp / 14)); ripT = 0.28; } } }       // the duelist's steps in a pool make ripples
  const lpf = game.p.hp / game.p.maxHp, low = MODE === 'play' && !game.over && (lowShown ? lpf <= 0.33 : lpf <= 0.30);       if (low !== lowShown) { lowShown = low; $('lowhp').classList.toggle('on', low); }       // on at 30% of max LP or less, off again above 33%
  head.x = ip.x; head.y = ip.y + 1.5; head.z = ip.z;
  window.__dsBeat = boardBeat(); window.__dsCalm = !!save.settings.reduceMotion;
  { const mc = musicClock(); if (mc && audio.ctx && mc.bpm) { window.__dsBeat = (mc.bar || 0) * 4 + (audio.ctx.currentTime - mc.startTime) * mc.bpm / 60; window.__dsBpm = mc.bpm; } else { window.__dsBeat = undefined; window.__dsBpm = 0; } }       // the band's beat, a smooth count, for everything that moves on it (the rider's pose, the board)
  { const back = mouthRiderOn(), back2 = frontRiderOn(); actors.update(game, alpha, camera.position, head, dtReal); clearSight(actors); drawSeat(actors,game,dtReal); if (back) presentRider(mouthI, actors); if (back2) back2(); if (back) back(); }
  rideFx.trail(game, actors.boardG, MODE === 'play' && !(arenaV && arenaV.on), dtReal || 0.016, !!save.settings.reduceMotion);
  if (window.__dsHideRider && MODE === 'start') { if (actors._bRide) actors._bRide.root.visible = false; if (actors.boardG) actors.boardG.visible = false; if (actors.player) actors.player.visible = false; if (actors._bFoot) for (const k in actors._bFoot) actors._bFoot[k].visible = false; }       // a duelist not yet won: the menu shows a silhouette in the rider's place
  ringMarks(); pov.update(game, dtReal, camera); pov.show(MODE !== 'start'); menuAir(MODE === 'start');       // the menus show the land and the mountain, not the parks' sky signs and beams (owner's review desk, 14 Dec: their beams ran up through the carved faces)
  { const S = updateSignal(game, Math.min(0.1, dtReal || 0.016), MODE === 'play', MODE === 'offer' || MODE === 'pause'), st = document.documentElement.style; st.setProperty('--speed', S.speed.toFixed(2)); st.setProperty('--mods', String(S.mods)); }       // the shared signal: the music, the enemies and the screen all read these two
  { const rm = save.settings.reduceMotion, A = MODE === 'play' && game.p && audio.ok && audio.ctx ? musicAccents() : null; actors.tune = A && !rm ? A.tune : 0; }       // the summons shed a few sparks on the tune's notes (the sky's lift on the music's hits, tied to the crowd's heat, is gone: owner, 2 Dec)
  { const B = beat(), rm = save.settings.reduceMotion; blitMat.uniforms.uVibeT.value = (performance.now() / 1000 * 0.03) % 1; document.documentElement.style.setProperty('--beat', rm ? '0' : B.pulse.toFixed(2)); { const U = blitMat.uniforms, on = MODE === 'play' && game.p && save.settings.vision !== false && !(arenaV && arenaV.on); if (arenaV && arenaV.on) U.uVis.value = 0; U.uPortrait.value = MODE === 'start' && menuView.roster ? 1 : 0; U.uVis.value += ((on ? (rm ? 0.14 : 0.31) : (MODE !== 'play' && save.settings.vision !== false ? (rm ? 0.05 : 0.11) : 0)) - U.uVis.value) * 0.05; /* the menus keep a quiet share of the vision look behind them */ U.uVisT.value = (performance.now() / 1000) % 2000; if (MODE === 'play' && game.p) U.uVisP.value.set(game.p.x, game.p.z);       /* the vision's centre and the mist's (groundfx.js MIST_GLSL) */ juice.motes(on ? game.p.x : 0, on ? game.p.y : 0, on ? game.p.z : 0, U.uVisT.value, on ? U.uVis.value / 0.62 : 0, camera.position.x, camera.position.y, camera.position.z, MODE === 'play' && !!game.p); const pl = MODE === 'play' && game.p; WT.value = U.uVisT.value; setMist(curTheme, pl ? heightAt(game.p.x, game.p.z) : 0, U.uVisT.value, pl && game.map && game.map.big && !(arenaV && arenaV.on)); if (pl && detailLevel() !== 'low') groundLife.update(game.p.x, game.p.z, dtReal || 0.016); if (pl) skyLife.update(game.p.x, game.p.z, dtReal || 0.016, heightAt); if (pl) { const gy = heightAt(game.p.x, game.p.z); groundTrack(game.p.x, game.p.z, game.p.y - gy < 0.2, dtReal || 0.016); { const PK = game.map && game.map.world && game.map.world.parks; setGroundParks(PK ? PK.near(camera.position.x, camera.position.z, 260).sort((p1, p2) => ((p1.x - camera.position.x) ** 2 + (p1.z - camera.position.z) ** 2) - ((p2.x - camera.position.x) ** 2 + (p2.z - camera.position.z) ** 2)) : []); } } } }       // the vision look: flowing colour over the land, contour light bands and floating motes, none of it on the beat (owner, 2 Dec: no world-wide beat look); --beat stays for the UI's own glow
  sunBeat();       // the one beat left in the world: the sky's light swells a little on the beat, by Flow and speed (view/beatvis.js)
  muffle(muffleWanted(MODE)); offerBounce();       // a pick-3 offer or the pause screen: the music muffled, the offer cards bounce on the beat
  if (MODE === 'play') { kitFx.frame(game, Math.min(0.05, dtReal || 0.016)); fusionFx.frame(game, Math.min(0.05, dtReal || 0.016)); showStop.frame(game, Math.min(0.05, dtReal || 0.016)); } blitMat.uniforms.uDim.value = MODE === 'play' ? showStop.dim : 0;
  juice.focus = arenaV && arenaV.on ? null : game.p; for (const o of game.fx || []) if (o.on) juice.rec(o); juice.amount = save.settings.reduceMotion ? 0.4 : 1; juice.update(Math.min(0.05, dtReal || 0.016));
  if (!(arenaV && arenaV.on)) rideFx.frame(game, Math.min(0.1, dtReal || 0.016));
  fx.update(dtReal, camera);
  props.cam = camera.position; props.update(game);
  syncDoor(); syncSky(); sandDust(); drawTags(); minimap.draw(game, input.yaw); if (mapOpen && qlCur==='map') minimap.drawFull($('fullmap'), game, input.yaw);
  if (arenaV) arenaV.frame(game, [mapMesh, sceneryGroup, grassMesh, farSil && farSil.group, gateSeal, waterMesh, seaMesh, doorMesh, skyMesh, groundLife.mesh, skyLife.m, props.group], actors);       // the bench arena (dev only): no world, no rider
  showFlash(game);
  const a1 = performance.now();
  trimUploads();
  renderer.info.autoReset = false; renderer.info.reset(); drawFrame();       // calls and triangles are summed over every pass of the frame, so a later post pass is counted too
  prof.view = a1 - a0; prof.render = performance.now() - a1;

  if (proofCard) proofCard.update(dtReal);
  if (perf.lastNow) { frameMs.push(now - perf.lastNow); while (frameMs.length > 120) frameMs.shift(); }
  if (proofOn) { const put = (a, v) => { a.push(v); if (a.length > 120) a.shift(); }; put(cpuMs.sim, MODE === 'play' ? prof.sim : 0); put(cpuMs.view, prof.view); put(cpuMs.draw, prof.render); }
  if (proofOn && now - proofT >= 250) { proofT = now; proofEl.textContent = proofLine(); }
  fpsFrames++; if (now - fpsT >= 500) {
    const fps = fpsFrames * 1000 / (now - fpsT); fpsFrames = 0; fpsT = now;
    if (showDebug) dbg.textContent = fps.toFixed(0) + ' fps  enemies ' + game.enemyCount() + '  sim ' + (stepMs / 30).toFixed(2) + ' ms  view ' + prof.view.toFixed(2) + ' ms';
    stepMs = 0;
  }
  if (perf.lastNow) { const f = now - perf.lastNow; perf.frames++; perf.worst = Math.max(perf.worst, f); }
  perf.lastNow = now;
}
requestAnimationFrame(frame);

// Test hooks: read and drive the run without touching its rules.
// debug: the duelist's pixels, alone (everything else hidden) and in the full scene (everything depth-tested and dithered as drawn), as flat id colour in an off-screen target at the buffer size; silhouette is 0 until the stencil silhouette exists
function pxRT(w, h) { if (!pxRT.rt || pxRT.w !== w || pxRT.h !== h) { if (pxRT.rt) pxRT.rt.dispose(); pxRT.rt = new T.WebGLRenderTarget(w, h, { depthBuffer: true, stencilBuffer: true }); pxRT.buf = new Uint8Array(w * h * 4); pxRT.w = w; pxRT.h = h; } return pxRT.rt; }       // one target reused by every call (a new one each call ran the GPU out of memory over 200 calls)
// debug: the median lit lightness (L*) of an object's visible pixels in the real frame, and of the floor in a ring just outside it (the actor readability rule: 12 L* or more)
function measureObject(root, inst) {
  const size = renderer.internalSize, w = size.x, h = size.y, rt = pxRT(w, h), A = new Uint8Array(w * h * 4), B = pxRT.buf; const draw = () => { renderer.setRenderTarget(rt); renderer.render(scene, camera); renderer.readRenderTargetPixels(rt, 0, 0, w, h, B); renderer.setRenderTarget(null); };
  draw(); A.set(B);
  const mag = new T.MeshBasicMaterial({ color: 0xff00ff, fog: false }); mag.skinning = true; const saved = []; const swap = o => { if (o.isMesh) { saved.push([o, o.material]); o.material = mag; } };
  if (inst) swap(inst); else root.traverse(swap); const hid = []; for (const c of scene.children) if (c.userData && c.userData.extra) { hid.push(c); }
  draw(); for (const [o, m] of saved) o.material = m; mag.dispose();
  const L = (r, g, b) => { const f = v => { v /= 255; return v > 0.04045 ? Math.pow((v + 0.055) / 1.055, 2.4) : v / 12.92; }, Y = 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); return 116 * (Y > 0.008856 ? Math.cbrt(Y) : 7.787 * Y + 16 / 116) - 16; };
  const m = new Uint8Array(w * h); let x0 = w, x1 = 0, y0 = h, y1 = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (B[i] > 200 && B[i + 1] < 60 && B[i + 2] > 200) { m[y * w + x] = 1; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (!n) return { n: 0 }; const body = [], floor = [];
  for (let y = Math.max(0, y0 - 14); y <= Math.min(h - 1, y1 + 14); y++) for (let x = Math.max(0, x0 - 14); x <= Math.min(w - 1, x1 + 14); x++) { const i = (y * w + x) * 4, k = y * w + x; if (m[k]) body.push(L(A[i], A[i + 1], A[i + 2])); else { const near = (x < x0 - 3 || x > x1 + 3 || y < y0 - 3 || y > y1 + 3) ? 1 : 0; if (near && y <= y0 + (y1 - y0) * 0.35 + 0) floor.push(L(A[i], A[i + 1], A[i + 2])); } }
  const med = a => { a.sort((p, q) => p - q); return a.length ? a[a.length >> 1] : 0; }, q = (a, p) => { a.sort((u, v) => u - v); return a.length ? a[Math.floor((a.length - 1) * p)] : 0; };
  return { n, bodyL: +med(body).toFixed(1), darkestL: +q(body, 0.05).toFixed(1), lightestL: +q(body, 0.95).toFixed(1), floorL: +med(floor).toFixed(1), delta: +(med(body) - med(floor)).toFixed(1) };
}
feelPanel();       // the feel sliders (?debug) and the gym control card (?gym=1)
const DS_HOOKS = {
  frontPose: FRONT_POSE, front: () => front,       // the front of the game's camera poses and state (src/view/frontCam.js), for pictures and checks while tuning
  toggleMap: v => toggleMap(v),       // the Thor bottom screen opens the full map from its small map
  // debug lists for walking to the riding landforms: every full pipe within r metres of the start, and the two great drops (x, z, and which way the drop faces)
  pipes: (r = 2000) => { const m = game.map, sp = m.world && m.world.spawn; if (!sp || !m.big) return []; const out = []; for (let qz = Math.floor((sp.z - r) / 256); qz <= Math.floor((sp.z + r) / 256); qz++) for (let qx = Math.floor((sp.x - r) / 256); qx <= Math.floor((sp.x + r) / 256); qx++) for (const q of m.dressCell(qx, qz).pipes || []) out.push({ x: q[0], z: q[2], radius: q[5], dist: Math.round(Math.hypot(q[0] - sp.x, q[2] - sp.z)) }); return out.sort((a, b) => a.dist - b.dist); },
  drops: () => { const m = game.map, W = m.world; return W && W.drops ? W.drops.map(d => ({ x: Math.round(d.x), z: Math.round(d.z), faceX: +d.c.toFixed(2), faceZ: +d.s.toFixed(2), shelf: +d.H.toFixed(1) })) : []; },
  blitU: blitMat.uniforms, maskRead: () => { const w = maskRT.width, h = maskRT.height, b = new Uint8Array(w * h * 4); renderer.readRenderTargetPixels(maskRT, 0, 0, w, h, b); return { w, h, b: Array.from(b.filter((_, i) => i % 4 === 0)) }; }, tablebreak: hold => { tb.hold = !!hold; tb.fired = true; blitMat.uniforms.uTBang.value.set(0.5, 2.1, 3.9); tb.on = true; tb.t0 = performance.now(); }, composite, get grass() { return grassMesh; }, chaseZoom: () => chase.zoom, chaseCap: () => chase.zoomCap,
  see: SEE, tagBlocked, menus, scene,       // (scene: a test hook for the block look checks)
  bars,
  summonPos: () => { const g = actors.monsters.values().next().value; return g ? { x: g.position.x, y: g.position.y, z: g.position.z } : null; },
  measure: kind => { const A = actors; if (kind === 'duelist') return measureObject(A._bRide && A._bRide.root); if (kind === 'summon') { const g = A.monsters.values().next().value; return g ? measureObject(g) : { n: 0 }; } if (String(kind).startsWith('enemy')) return measureObject(null, A.kinds[+String(kind).slice(6) || 0].body); return { n: 0 }; },
  renderer, get water() { return waterMesh; }, blitNow: drawFrame, paletteStrength: v => { blitMat.uniforms.strength.value = v; },
  kit: () => kit,       // the UI kit's bridge (test hook)
  skyView: () => skyMesh,       // test hook: the sky arena's view group (its kit list, userData.kit, and the altar slabs, userData.slabs(k, sec))
  courtNow: god => { game.opts.court = god; loadMapModels(godDeck(god)); skyArm(game, game.p.x, game.p.z); return enterSky(game); },       // test hook: meet a god in the sky arena here and now
  skyNow: () => { skyArm(game, game.p.x, game.p.z); return enterSky(game); },       // test hook: up to the sky arena from here
  fitHud, minimap, props, game, input, chase, fusionFx, showStop, touch, pickAndUse, threads, ambient, toggleMap, mapIsOpen: () => mapOpen, cfg: CFG, camera, scene, actors, assets, prof,
  mode: () => MODE, SD,
  beatVis: () => ({ sunP: E.sunP.value, muffleOn: !!audio.muffleOn, lowpass: audio.muffleF ? audio.muffleF.frequency.value : null, musicGain: audio.muffleG ? audio.muffleG.gain.value : null, sunDir: E.sunD.value.toArray(), sunOn: E.sunOn.value }),       // test hook: the sun's swell and the music's muffle (view/beatvis.js)
  kitFx, start: begin, begin, results, setMode, menus, fx, onEvent, save,
  pickDuelist, freeze: v => { frozen = !!v; }, signal: runSignal, audio,
  yaw: v => { input.yaw = v; },
  drive: (secs, cmd) => { const c = Object.assign({ f: 0, r: 0, yaw: input.yaw, jump: false, dash: false, slide: false, use: false }, cmd || {}); for (let t = 0; t < secs && !game.over && !game.offer; t += 1 / 60) game.step(1 / 60, c); drainEvents(); if (game.over && MODE === 'play') results(); drawHud(game, true); },
  setFov: v => { save.settings.fov = v; applySettings(); },
  unseal: ids => { unseal(save.meta, ids); freshSeals = ids.slice(); },
  fillSwarm: (n, kind) => { for (let i = 0; i < n; i++) spawnEnemy(game, kind); },
  perfReset: () => { perf.frames = 0; perf.worst = 0; perf.lastNow = 0; perf.t0 = performance.now(); },
  perfRead: () => ({ frames: perf.frames, ms: performance.now() - perf.t0, worstFrameMs: perf.worst }),
  renderRead: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles })       // test hook: draw calls and triangles of the last frame (all passes)
};
bootBench({ chimera: chimeraState, game, host, save, begin, menus, maps: MAPS_ALL, input, chase, camera, arenaView: (on, o) => { const go = () => { arenaV.set(on, o); if (on) { arenaFog = arenaFog || { near: scene.fog.near, far: scene.fog.far }; } else if (arenaFog) { scene.fog.near = arenaFog.near; scene.fog.far = arenaFog.far; arenaFog = null; } }; if (arenaV) go(); else if (on) import('./view/arenaview.js').then(M => { arenaV = arenaV || new M.ArenaView(scene); go(); }); }, mode: () => MODE, resume: () => { if (MODE === 'pause') $('resumeBtn').click(); }, missingKits: m => setMissingKits(m), propLooks: async ids => { const want = ids.filter(id => !BLOCKS_M[id]); if (want.length) await loadMapModels(want); for (const id of ids) if (!placeKitIds_.includes(id)) placeKitIds_.push(id); setPlaceKit(placeKitIds_.filter(k => BLOCKS_M[k]).map(k => ({ id: k, geo: blockMergedM(BLOCKS_M[k]) }))); return ids.filter(id => !!BLOCKS_M[id]); }, kit: () => kit, trick: TRICKTEST, writeSave, simMeta, fresh: freshSave, boardsOf, riderOk: id => !!BLOCKS_M[riderModel(id)], afterSave: () => { applySettings(); if (kit && MODE === 'start') kit.showTitle(); } });       // the straight drop and window.__dsBench (dev only)
exposeDev('__ds', DS_HOOKS);       // the test hooks: never on the page in a player build (src/core/devgate.js)
window.DSPanelLink = { game, toggleMap: v => toggleMap(v) };       // what the second screen's panel reads (src/view/thorpanel.js): the running game and the map toggle, nothing else
if (/[?&]fxlab\b/.test(DQ)) import('./view/fxlab.js').then(m => m.startLab(DS_HOOKS));



























