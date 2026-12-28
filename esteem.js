// 자존감 연구소: 계단실을 돌아 올라가 옥상에서 저격한다.
// 조작·총·붙잡힘·칼질·화면 표시는 고시원·찜질방과 같은 코드다 (room-touch.js를 같이 쓰고, 나머지도 같은 값이다). 여기만 다르게 바꾸지 않는다.
// 계단실은 층마다 두 번 꺾어 도는 진짜 계단이고, 사람들은 나를 보면 달려든다. 옥상에서는 맨눈과 조준경을 오가며
// 광장에서 정신건강한 사람에게 달려드는 사람들을 쏜다. 나를 알아본 사람은 건물로 뛰어 들어와 옥상 문으로 올라온다.
// 광장 풍경과 세 사람을 구해 내는 장면은 esteem-plaza.js 에 있다.
import { bindRoomTouch, makeTapAim, makeFollow, tapButton } from './room-touch.js?v=tap4';
import { makeSfxBank, makeSweeper, recordLoop, glide, softCeiling, makeLagWatch } from './sfx-bank.js';
import { glGuard } from './gl-guard.js';
import { makePlaza } from './esteem-plaza.js?v=kr1';
import * as THREE from './three.module.min.js';
// 순화버전(window.HG_MILD): 총은 물총. 피 대신 물이 튀고, 맞은 사람은 드러누워 운다. 원본은 그대로다.
const MILD = !!window.HG_MILD, alt = (a, b) => MILD ? b : a;
if (MILD) document.head.insertAdjacentHTML('beforeend', '<style>:root{--knife:#2f9be6}svg.gun>path:first-child,svg.sg>path:first-child{fill:#ff8b2e}svg.knife>path:first-child{fill:#ffdc45}svg.knife>path:last-child{stroke:#ff74b1}:is(.site .tag,#perks,#perkNotice) svg [fill="#b8642c"]{fill:#7bd02f}:is(.site .tag,#perks,#perkNotice) svg [fill="#c9742f"]{fill:#7bd02f}:is(.site .tag,#perks,#perkNotice) svg [fill="#8a4f2a"]{fill:#7bd02f}:is(.site .tag,#perks,#perkNotice) svg [fill="#aab0bd"]{fill:#ff9d4a}:is(.site .tag,#perks,#perkNotice) svg [fill="#737885"]{fill:#ff8b2e}:is(.site .tag,#perks,#perkNotice) svg [fill="#494955"]{fill:#4fb4f0}:is(.site .tag,#perks,#perkNotice) svg [fill="#454f2c"]{fill:#1f7fc4}:is(.site .tag,#perks,#perkNotice) svg [fill="#6f8040"]{fill:#2f9be6}:is(.site .tag,#perks,#perkNotice) svg [fill="#93a64c"]{fill:#ff7db8}:is(.site .tag,#perks,#perkNotice) svg [stroke="#a9bb6c"]{stroke:#a9dcfb}:is(svg.rk,svg.sg,#swapIcon) [fill="#56653a"]{fill:#2f9be6}:is(svg.rk,svg.sg,#swapIcon) [fill="#77843f"]{fill:#ff7db8}:is(svg.rk,svg.sg,#swapIcon) [fill="#3c4728"]{fill:#1f7fc4}:is(svg.rk,svg.sg,#swapIcon) [fill="#8a4f2a"]{fill:#7bd02f}#swapIcon>path:first-child[fill="#1f1a24"]{fill:#ff8b2e}</style>');
window.__fhReady = true;
roomOpened();

// ───────────────────────── 기본 도구 ─────────────────────────
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const TAU = Math.PI * 2;
const approach = (cur, target, k, dt) => cur + (target - cur) * (1 - Math.exp(-k * dt));
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOutCubic = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
const easeInQuad = (t) => { t = clamp(t, 0, 1); return t * t; };
const easeInOutSine = (t) => { t = clamp(t, 0, 1); return -(Math.cos(Math.PI * t) - 1) / 2; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장이 막힌 환경 */ } },
};
const QS = new URLSearchParams(location.search);
// 처음엔 주 입력장치로 짐작하고, 실제로 손가락·마우스가 들어오면 그쪽으로 바꾼다
let IS_TOUCH = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
if (QS.has('desk')) IS_TOUCH = false;
if (QS.has('touch')) IS_TOUCH = true;
document.body.classList.toggle('touch', IS_TOUCH);
const LINK = FHStage.entry;
const LINK_KILLS = Math.max(0, LINK.kills | 0);
function goMainTitle() { location.replace('./' + location.search); }

// ───────────────────────── 렌더러 / 장면 ─────────────────────────
const canvas = $('c');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); fitNearPlane(renderer); glGuard(canvas, FHLocale.t('다시 시도'));
} catch (e) {
  roomIssue(FHLocale.t('3D 화면을 시작할 수 없어요.'));
  throw e;
}
const PR_MAX = Math.min(window.devicePixelRatio || 1, 2);
let PR = PR_MAX;
renderer.setPixelRatio(PR);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.autoClear = false;
renderer.setClearColor(0x000000, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.04, 70);
camera.rotation.order = 'YXZ';
scene.add(camera);
// 손과 총은 따로 그린다 (벽에 파묻히지 않게)
const vmScene = new THREE.Scene();
const vmCamera = new THREE.PerspectiveCamera(56, 1, 0.01, 10);
// 들어가는 장면
const doorScene = new THREE.Scene();
const doorCamera = new THREE.PerspectiveCamera(42, 1, 0.05, 30);

// 윤곽선: 화면 픽셀 단위로 일정한 두께
const OUTLINE = { px: { value: 2.0 }, res: { value: new THREE.Vector2(1, 1) } };

let VW = 1, VH = 1;
const _bufSize = new THREE.Vector2();
function fovFor(aspect, landscapeV, portraitH, cap) {
  // 가로 화면은 세로 시야각 고정, 좁은 화면은 가로 시야각이 너무 좁아지지 않게 세로를 넓힌다
  const needV = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(portraitH) / 2) / aspect);
  return Math.min(cap, Math.max(landscapeV, THREE.MathUtils.radToDeg(needV)));
}
function onResize() {
  VW = window.innerWidth; VH = window.innerHeight;
  renderer.setPixelRatio(PR);
  renderer.setSize(VW, VH, false);
  const a = VW / VH;
  camera.aspect = a; camera.fov = fovFor(a, 64, 70, 120); camera.updateProjectionMatrix();
  vmCamera.aspect = a; vmCamera.fov = fovFor(a, 52, 48, 78); vmCamera.updateProjectionMatrix();
  doorCamera.aspect = a; doorCamera.fov = fovFor(a, 42, 34, 74); doorCamera.updateProjectionMatrix();
  renderer.getDrawingBufferSize(_bufSize);
  OUTLINE.res.value.copy(_bufSize);
  OUTLINE.px.value = 1.5 * PR;
  if (typeof vmLayout === 'function') vmLayout();
  overResize();
}
window.addEventListener('resize', onResize);

// 느린 휴대폰: 해상도를 조금씩 낮춘다 (1초에 50장 밑으로 떨어지면 손가락을 늦게 따라와 조작이 무겁게 느껴진다)
const PERF = { ema: 16, slowT: 0, fastT: 0 };
function perfTick(rawDt) {
  PERF.ema = lerp(PERF.ema, rawDt * 1000, 0.05);
  if (PERF.ema > 20.5) { PERF.slowT += rawDt; PERF.fastT = 0; } else if (PERF.ema < 14) { PERF.fastT += rawDt; PERF.slowT = 0; } else { PERF.slowT = Math.max(0, PERF.slowT - rawDt); PERF.fastT = 0; }
  if (PERF.slowT > 1.2 && PR > 1) { PR = Math.max(1, PR - 0.25); PERF.slowT = 0; onResize(); }
  if (PERF.fastT > 6 && PR < PR_MAX) { PR = Math.min(PR_MAX, PR + 0.25); PERF.fastT = 0; onResize(); }
}

const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
const _up = new THREE.Vector3(0, 1, 0);
const _zeroM = new THREE.Matrix4().makeScale(0, 0, 0), _white = new THREE.Color(1, 1, 1);
const _col = new THREE.Color();

// ───────────────────────── 소리 ─────────────────────────
let ac = null;
const A = {};
let MUTED = !!store.get('fh_muted', false);
const VO = {};
const activeVoices = new Set();

function audioInit() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ac = new AC({ latencyHint: 'interactive' });
  A.master = ac.createGain(); A.master.gain.value = MUTED ? 0 : 0.95;
  A.comp = ac.createDynamicsCompressor();
  A.comp.threshold.value = -12; A.comp.knee.value = 8; A.comp.ratio.value = 4.5; A.comp.attack.value = 0.002; A.comp.release.value = 0.16;
  const top = softCeiling(ac);
  A.comp.connect(A.master); A.master.connect(top.input); top.output.connect(ac.destination);
  A.sfx = ac.createGain(); A.sfx.gain.value = 0.95; A.sfx.connect(A.comp);
  A.voice = ac.createGain(); A.voice.gain.value = 1.08; A.voice.connect(A.comp);
  // 좁은 실내 울림
  A.ir = makeIR(1.5, 3.1, 1.0);
  A.verb = ac.createConvolver(); A.verb.buffer = A.ir;
  A.verbOut = ac.createGain(); A.verbOut.gain.value = 0.5; A.verb.connect(A.verbOut); A.verbOut.connect(A.comp);
  A.noise = makeNoise(2.5);
  A.shaper = makeCurve(2.4);
  A.shaperHard = makeCurve(4.5);
  decodeVoices();
  recordSounds();
  if (ac.state === 'suspended') ac.resume();
}
// 소리 녹음은 하나씩 차례로 (문 여는 장면 동안 끝난다). 실패하면 그 소리만 그때그때 합성한다
async function recordSounds() {
  try { HUM.buf = await recordLoop(ac.sampleRate, 2, bakeSwap, () => humTone(A.sfx)); } catch (e) { /* 실시간 합성으로 */ }
  await BANK.record(ac.sampleRate);
}
function audioPoke() {
  if (!ac || ac.state === 'running' || ac.state === 'closed') return;
  try { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* 무시 */ }
}
function setMuted(m) {
  MUTED = m; store.set('fh_muted', m);
  $('mute').classList.toggle('muted', m);
  $('mute').setAttribute('aria-label', m ? FHLocale.t('소리 켜기') : FHLocale.t('소리 끄기'));
  if (ac) { const t = ac.currentTime; A.master.gain.cancelScheduledValues(t); A.master.gain.setTargetAtTime(m ? 0 : 0.95, t, 0.03); }
}
function makeNoise(sec) {
  const n = Math.floor(ac.sampleRate * sec), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return b;
}
function makeIR(sec, decay, cut = sec) {
  const n = Math.floor(ac.sampleRate * sec), m = Math.floor(ac.sampleRate * cut), b = ac.createBuffer(2, m, ac.sampleRate);   // cut: 거의 안 들리는 꼬리를 접어 계산을 줄임
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < m; i++) {
      const t = i / n;
      // 앞부분은 벽에 부딪힌 짧은 반사들
      const er = i < ac.sampleRate * 0.06 && Math.random() < 0.004 ? (Math.random() * 2 - 1) * 1.6 : 0;
      d[i] = ((Math.random() * 2 - 1) * Math.pow(1 - t, decay) * (i < 120 ? i / 120 : 1) + er) * (cut < sec ? Math.min(1, (1 - i / m) / 0.3) : 1);
    }
  }
  return b;
}
function makeCurve(k) {
  const n = 1024, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = i / (n - 1) * 2 - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); }
  return c;
}
function b64ToBuf(b64) {
  const s = atob(b64), n = s.length, u = new Uint8Array(n);
  for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i);
  return u.buffer;
}
// 목소리는 고시원에 들어 있는 것과 같은 파일이다. 먼저 받아 두고, 소리가 켜지면 푼다
const VOICES = fetch('./room-voice.json').then((r) => r.json()).catch(() => ({}));
async function decodeVoices() {
  const data = await VOICES;
  for (const k of Object.keys(data)) {
    const ab = b64ToBuf(data[k].b);
    try {
      const p = ac.decodeAudioData(ab, (buf) => { VO[k] = buf; }, () => {});
      if (p && p.catch) p.catch(() => {});
    } catch (e) { /* 디코드 실패는 무음으로 */ }
  }
}

function gainN(v) { const g = ac.createGain(); g.gain.value = v; return g; }
function filt(type, f, q) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q !== undefined) b.Q.value = q; return b; }
function oscN(type, f) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; return o; }
function noiseN(rate) { const s = ac.createBufferSource(); s.buffer = A.noise; s.loop = true; if (rate) s.playbackRate.value = rate; return s; }
function envAD(param, t, a, peak, d) {
  param.cancelScheduledValues(t);
  param.setValueAtTime(0.0001, t);
  param.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  param.exponentialRampToValueAtTime(0.0001, t + a + d);
}
// 은행에 녹음하는 동안에는 좌우·울림·먹먹함 없이 소리만 담는다 (틀 때 붙인다)
let BAKING = false;
const SWEEP = makeSweeper();
function outChain(vol, pan, verb, lp) {
  const g = gainN(vol);
  if (BAKING) { g.connect(A.sfx); return g; }
  let head = g, tail = g;
  if (lp) { const f = filt('lowpass', lp, 0.7); f.connect(g); head = f; }
  if (pan && Math.abs(pan) > 0.04 && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); tail = p; }
  tail.connect(A.sfx);
  const nodes = [head, g, tail];
  if (verb && verb > 0.05) { const s = gainN(verb); g.connect(s); s.connect(A.verb); nodes.push(s); }
  // 끝난 소리는 뽑는다. 꽂아 둔 채로 두면 아무 소리가 안 나도 엔진이 계속 계산한다.
  if (!OFFLINE) { SWEEP.sweep(ac.currentTime); SWEEP.add(ac.currentTime, nodes); }
  return head;
}
// 녹음해 둔 효과음을 튼다. 아직 녹음 전이면 false → 그때만 그 자리에서 합성
function bank(name, vol, pan, wet, lp, delay) {
  if (OFFLINE) return false;
  SWEEP.sweep(ac.currentTime);
  return BANK.play(ac, A, name, vol, pan, wet, lp, delay);
}
let OFFLINE = false;
const ok = () => ac && (OFFLINE || ac.state === 'running');
// 동시에 너무 많이 울리면 휴대폰 소리 엔진이 버티지 못한다.
let SFX_MAX = 16, VOICE_MAX = 4;
const sfxEnds = [];
let sfxWinT = -1, sfxWinN = 0;
function sfxGate(prio, dur) {
  if (BAKING) return true;
  if (!ok() || (MUTED && !OFFLINE)) return false;
  const now = ac.currentTime;
  for (let i = sfxEnds.length - 1; i >= 0; i--) if (sfxEnds[i] <= now) sfxEnds.splice(i, 1);
  if (now - sfxWinT > 0.05) { sfxWinT = now; sfxWinN = 0; }
  if (prio < 3) {
    const cap = prio === 2 ? SFX_MAX + 4 : prio === 1 ? SFX_MAX : SFX_MAX - 8;
    const win = prio === 2 ? 7 : prio === 1 ? 4 : 2;
    if (sfxEnds.length >= cap || sfxWinN >= win) return false;
  }
  sfxEnds.push(now + dur); sfxWinN++;
  return true;
}

// 그래도 휴대폰이 못 따라오면: 먼저 한꺼번에 나는 소리 수를 줄이고, 또 밀리면 울림을 끈다
let lagN = 0;
const lagWatch = makeLagWatch(() => {
  if (++lagN === 1) { SFX_MAX = 9; VOICE_MAX = 2; } else if (lagN === 2) A.verb.disconnect();
});

// ── 총 ──
function sfxPistol(pan = 0) {
  if (!sfxGate(2, 0.6)) return;
  if (bank('pistol', 1, pan * 0.5, 0.85)) return;
  const t = ac.currentTime + 0.002, r = rand(0.93, 1.07);
  const out = outChain(0.95, pan * 0.5, 0.85);
  if (MILD) {   // 물총: 찍!
    const j = noiseN(1), jb = filt('bandpass', 4200, 1), jg = gainN(0), jp = oscN('sine', 1200), jo = gainN(0);
    jb.frequency.setValueAtTime(5600, t); jb.frequency.exponentialRampToValueAtTime(1500, t + 0.13); envAD(jg.gain, t, 0.004, 0.75, 0.13);
    j.connect(jb).connect(jg).connect(out); j.start(t, rand(0, 2)); j.stop(t + 0.13 + 0.06);
    jp.frequency.setValueAtTime(rand(1300, 1600), t); jp.frequency.exponentialRampToValueAtTime(420, t + 0.09); envAD(jo.gain, t, 0.003, 0.2, 0.09);
    jp.connect(jo).connect(out); jp.start(t); jp.stop(t + 0.15); return;
  }
  const sh = ac.createWaveShaper(); sh.curve = A.shaper; sh.connect(out);
  const n1 = noiseN(rand(0.9, 1.15)); const hp = filt('highpass', 2300, 0.7); const g1 = gainN(0);
  envAD(g1.gain, t, 0.0007, 1.0, 0.05); n1.connect(hp).connect(g1).connect(sh); n1.start(t, rand(0, 2)); n1.stop(t + 0.08);
  const n2 = noiseN(); const lp = filt('lowpass', 6500, 0.8);
  lp.frequency.setValueAtTime(7200 * r, t); lp.frequency.exponentialRampToValueAtTime(240, t + 0.24);
  const g2 = gainN(0); envAD(g2.gain, t, 0.0015, 1.0, 0.26); n2.connect(lp).connect(g2).connect(sh); n2.start(t, rand(0, 2)); n2.stop(t + 0.32);
  const o = oscN('sine', 160 * r); o.frequency.setValueAtTime(170 * r, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.11);
  const g3 = gainN(0); envAD(g3.gain, t, 0.002, 1.2, 0.18); o.connect(g3).connect(sh); o.start(t); o.stop(t + 0.24);
  // 기계음 (슬라이드가 튕기는 짧은 쇳소리)
  const o2 = oscN('square', 2900 * r); const b2 = filt('bandpass', 3100, 6); const g4 = gainN(0);
  envAD(g4.gain, t + 0.012, 0.001, 0.08, 0.03); o2.connect(b2).connect(g4).connect(out); o2.start(t + 0.01); o2.stop(t + 0.06);
}
function sfxClick(t, f, v, dur = 0.02, q = 5) {
  const out = outChain(v, 0, 0.12);
  const n = noiseN(rand(0.9, 1.2)); const bp = filt('bandpass', f, q); const g = gainN(0);
  envAD(g.gain, t, 0.0008, 1, dur); n.connect(bp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + dur + 0.03);
  const o = oscN('square', f * 0.5); const g2 = gainN(0); envAD(g2.gain, t, 0.0005, 0.12, dur * 0.6);
  o.connect(g2).connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function sfxMagOut(d = 0) { if (!sfxGate(2, 0.2)) return; if (bank('magout', 1, 0, 0.12, 0, d)) return; const t = ac.currentTime + d; sfxClick(t, 2200, 0.45, 0.025); sfxClick(t + 0.05, 1300, 0.3, 0.04, 3); }
function sfxMagIn(d = 0) { if (!sfxGate(2, 0.2)) return; if (bank('magin', 1, 0, 0.12, 0, d)) return; const t = ac.currentTime + d; sfxClick(t, 1500, 0.55, 0.03, 3); sfxClick(t + 0.045, 3200, 0.5, 0.02, 7); }
function sfxSlide(d = 0) { if (!sfxGate(2, 0.25)) return; if (bank('slide', 1, 0, 0.12, 0, d)) return; const t = ac.currentTime + d; sfxClick(t, 2600, 0.5, 0.03, 4); sfxClick(t + 0.09, 3800, 0.65, 0.025, 8); }
function sfxSwitch() { if (!sfxGate(2, 0.3)) return; if (bank('switch', 1, 0, 0.12)) return; const t = ac.currentTime; sfxClick(t, 1700, 0.3, 0.04, 2); sfxClick(t + 0.16, 2600, 0.35, 0.03, 5); }
let tinkBudget = 0;
function sfxTink(v = 1, pan = 0) {
  if (!BAKING && tinkBudget > 3 || !sfxGate(0, 0.17)) return;
  tinkBudget++;
  if (bank('tink', v, pan * 0.5, 0.1)) return;
  if (TNS) { TNS.wet('drop', outChain(0.3 * v, pan * 0.5, 0.1)); return; }
  const t = ac.currentTime, r = rand(0.88, 1.12);
  const out = outChain(0.14 * v, pan * 0.5, 0.1);
  for (const [f, d, a] of [[3150, 0.16, 1], [6820, 0.07, 0.5]]) {
    const o = oscN('sine', f * r); const g = gainN(0); envAD(g.gain, t, 0.0008, a, d * rand(0.8, 1.2));
    o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.05);
  }
}
// 벽에 박히는 소리: 석고보드 '퍽' + 부스러기
function sfxWallHit(v = 1, pan = 0) {
  if (!sfxGate(0, 0.12)) return;
  if (bank('wall', v, pan * 0.5, 0.25)) return;
  if (TNS) { TNS.wet('wall', outChain(0.45 * v, pan * 0.5, 0.25)); return; }
  const t = ac.currentTime + 0.01;
  const out = outChain(0.4 * v, pan * 0.5, 0.25);
  const n = noiseN(rand(0.8, 1.1)); const bp = filt('bandpass', rand(900, 1400), 1.2); const g = gainN(0);
  envAD(g.gain, t, 0.001, 0.9, 0.05); n.connect(bp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.08);
  const n2 = noiseN(1.4); const hp = filt('highpass', 3500, 0.7); const g2 = gainN(0);
  envAD(g2.gain, t + 0.02, 0.004, 0.25, 0.09); n2.connect(hp).connect(g2).connect(out); n2.start(t, rand(0, 2)); n2.stop(t + 0.14);
}
function sfxAmmo() {
  if (!ok()) return;
  const t = ac.currentTime + 0.002, out = outChain(0.42, 0, 0.1);
  [[1318.51, 0, 0.07], [1760, 0.075, 0.07], [2637.02, 0.15, 0.16]].forEach(([f, d, decay]) => {
    const tt = t + d;
    const o = oscN('triangle', f), g = gainN(0);
    const ov = oscN('sine', f * 2), og = gainN(0);
    envAD(g.gain, tt, 0.002, 0.68, decay); envAD(og.gain, tt, 0.001, 0.14, decay * 0.65);
    o.connect(g).connect(out); ov.connect(og).connect(out);
    o.start(tt); ov.start(tt); o.stop(tt + decay + 0.03); ov.stop(tt + decay + 0.03);
  });
  sfxClick(t, 1400, 0.3, 0.04, 2);
}

// ── 몸 ──
function sfxFlesh(v = 1, pan = 0, lp = 0) {
  if (!sfxGate(1, 0.14)) return;
  if (bank('flesh', v, pan * 0.5, 0.2, lp)) return;
  if (TNS) { TNS.wet('hit', outChain(0.95 * v, pan * 0.5, 0.2, lp)); return; }
  const t = ac.currentTime + 0.004;
  const out = outChain(0.85 * v, pan * 0.5, 0.2, lp);
  const n = noiseN(rand(0.7, 0.9)); const l = filt('lowpass', 1100, 1.4); const g = gainN(0);
  envAD(g.gain, t, 0.002, 0.9, 0.07); n.connect(l).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.12);
  const o = oscN('sine', 95); o.frequency.exponentialRampToValueAtTime(52, t + 0.09); const g2 = gainN(0);
  envAD(g2.gain, t, 0.002, 0.9, 0.1); o.connect(g2).connect(out); o.start(t); o.stop(t + 0.14);
  const n2 = noiseN(rand(1, 1.3)); const bp = filt('bandpass', 1500, 1.6); const g3 = gainN(0);
  envAD(g3.gain, t + 0.012, 0.002, 0.55, 0.06); n2.connect(bp).connect(g3).connect(out); n2.start(t + 0.01, rand(0, 2)); n2.stop(t + 0.1);
}
function sfxHead(pan = 0) {
  if (!sfxGate(2, 0.2)) return;
  if (bank('head', 1, pan * 0.5, 0.3)) return;
  if (TNS) { TNS.wet('hit', outChain(0.6, pan * 0.5, 0.3)); return; }
  const t = ac.currentTime + 0.006;
  const out = outChain(0.9, pan * 0.5, 0.3);
  // 껍질이 깨지는 '빡' + 젖은 터짐
  const n = noiseN(rand(1.1, 1.3)); const bp = filt('bandpass', 2400, 2); const g = gainN(0);
  envAD(g.gain, t, 0.0006, 1.0, 0.03); n.connect(bp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.05);
  const n2 = noiseN(0.7); const lp = filt('lowpass', 1800, 4); lp.frequency.setValueAtTime(2400, t); lp.frequency.exponentialRampToValueAtTime(300, t + 0.14);
  const g2 = gainN(0); envAD(g2.gain, t + 0.008, 0.002, 1.0, 0.13); n2.connect(lp).connect(g2).connect(out); n2.start(t, rand(0, 2)); n2.stop(t + 0.2);
  const o = oscN('sine', 140); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
  const g3 = gainN(0); envAD(g3.gain, t, 0.002, 1.0, 0.13); o.connect(g3).connect(out); o.start(t); o.stop(t + 0.18);
}
function sfxHitTick(kill) {
  if (!BAKING && (!ok() || (MUTED && !OFFLINE))) return;
  if (bank(kill ? 'tickKill' : 'tick', 1, 0, 0)) return;
  const t = ac.currentTime + 0.01;
  const out = outChain(kill ? 0.3 : 0.2, 0, 0);
  const o = oscN('triangle', kill ? 1650 : 2300); const g = gainN(0); envAD(g.gain, t, 0.0008, 1, kill ? 0.07 : 0.035);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.1);
}
function sfxSplat(v = 1, pan = 0) {
  if (!sfxGate(0, 0.1)) return;
  if (bank('splat', v, pan * 0.5, 0)) return;
  if (TNS) { TNS.wet('drop', outChain(0.6 * v, pan * 0.5, 0.05)); return; }
  const t = ac.currentTime;
  const out = outChain(0.42 * v, pan * 0.5, 0.05);
  for (let i = 0; i < 2; i++) {
    const tt = t + i * rand(0.012, 0.03);
    const n = noiseN(rand(0.8, 1.4)); const bp = filt('bandpass', rand(700, 1400), 2.2); const g = gainN(0);
    envAD(g.gain, tt, 0.001, rand(0.4, 0.8), rand(0.03, 0.06)); n.connect(bp).connect(g).connect(out); n.start(tt, rand(0, 2)); n.stop(tt + 0.1);
  }
}
function sfxFall(v = 1, pan = 0, lp = 0) {
  if (!sfxGate(0, 0.25)) return;
  if (bank('fall', v, pan * 0.5, 0.15, lp)) return;
  const t = ac.currentTime;
  const out = outChain(0.8 * v, pan * 0.5, 0.15, lp);
  const o = oscN('sine', 78); o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.16);
  const g = gainN(0); envAD(g.gain, t, 0.003, 1, 0.2); o.connect(g).connect(out); o.start(t); o.stop(t + 0.26);
  const n = noiseN(0.6); const l = filt('lowpass', 380, 0.8); const g2 = gainN(0);
  envAD(g2.gain, t, 0.002, 0.75, 0.12); n.connect(l).connect(g2).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.16);
}
function sfxStab(pan = 0, v = 1) {
  if (!sfxGate(2, 0.2)) return;
  if (bank('stab', v, pan * 0.4, 0.2)) return;
  if (TNS) { TNS.wet('poke', outChain(0.9 * v, pan * 0.4, 0.2)); return; }
  const t = ac.currentTime;
  const out = outChain(0.95 * v, pan * 0.4, 0.2);
  const n = noiseN(); const bp = filt('bandpass', 900, 2.4); bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(4200, t + 0.07);
  const g = gainN(0); envAD(g.gain, t, 0.01, 0.5, 0.06); n.connect(bp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.1);
  const t2 = t + 0.055;
  const n2 = noiseN(0.8); const lp = filt('lowpass', 2000, 9); lp.frequency.setValueAtTime(2200, t2); lp.frequency.exponentialRampToValueAtTime(320, t2 + 0.13);
  const g2 = gainN(0); envAD(g2.gain, t2, 0.002, 1.0, 0.14); n2.connect(lp).connect(g2).connect(out); n2.start(t2, rand(0, 2)); n2.stop(t2 + 0.2);
  const o = oscN('sine', 120); o.frequency.setValueAtTime(130, t2); o.frequency.exponentialRampToValueAtTime(55, t2 + 0.1);
  const g3 = gainN(0); envAD(g3.gain, t2, 0.002, 0.95, 0.12); o.connect(g3).connect(out); o.start(t2); o.stop(t2 + 0.16);
  const o2 = oscN('triangle', 5200); const g4 = gainN(0); envAD(g4.gain, t2 - 0.01, 0.001, 0.05, 0.05);
  o2.connect(g4).connect(out); o2.start(t2 - 0.01); o2.stop(t2 + 0.06);
}
function sfxSwing(v = 1) {
  if (!sfxGate(1, 0.25)) return;
  if (bank('swing', v, 0, 0)) return;
  const t = ac.currentTime;
  const out = outChain(0.42 * v, 0, 0);
  const n = noiseN(rand(0.9, 1.1)); const bp = filt('bandpass', 450, 1.6);
  bp.frequency.setValueAtTime(420, t); bp.frequency.exponentialRampToValueAtTime(2300, t + 0.11); bp.frequency.exponentialRampToValueAtTime(900, t + 0.2);
  const g = gainN(0); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
  n.connect(bp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.24);
}
// 붙잡히는 소리: 몸이 부딪히는 '쿵' + 옷을 움켜쥐는 '부스럭' + 짧은 '헉'
function sfxGrab(pan = 0, v = 1) {
  if (!sfxGate(v >= 1 ? 2 : 0, 0.18)) return;
  if (bank('grab', v, pan * 0.5, 0.12)) return;
  const t = ac.currentTime;
  const out = outChain(1.05 * v, pan * 0.5, 0.12);
  const n = noiseN(0.5); const lp = filt('lowpass', 700, 1); const g = gainN(0);
  envAD(g.gain, t, 0.008, 0.85, 0.11); n.connect(lp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.16);
  const o = oscN('sine', 140); o.frequency.exponentialRampToValueAtTime(85, t + 0.08); const g2 = gainN(0);
  envAD(g2.gain, t, 0.004, 0.75, 0.09); o.connect(g2).connect(out); o.start(t); o.stop(t + 0.12);
  const n2 = noiseN(rand(1.0, 1.3)); const bp = filt('bandpass', 1300, 1.2); bp.frequency.setValueAtTime(1700, t); bp.frequency.exponentialRampToValueAtTime(650, t + 0.1); const g3 = gainN(0);
  envAD(g3.gain, t + 0.004, 0.003, 0.85, 0.09); n2.connect(bp).connect(g3).connect(out); n2.start(t, rand(0, 2)); n2.stop(t + 0.15);
  const o2 = oscN('triangle', 330); o2.frequency.setValueAtTime(360, t + 0.01); o2.frequency.exponentialRampToValueAtTime(180, t + 0.1); const g4 = gainN(0);
  envAD(g4.gain, t + 0.01, 0.006, 0.4, 0.1); o2.connect(g4).connect(out); o2.start(t + 0.01); o2.stop(t + 0.16);
}
function sfxHeart(v = 1) {
  if (!sfxGate(3, 0.4)) return;
  if (bank('heart', v, 0, 0)) return;
  const t = ac.currentTime + 0.005;
  const out = outChain(0.95 * v, 0, 0);
  for (const [d, a] of [[0, 1], [0.16, 0.7]]) {
    const o = oscN('sine', 62); o.frequency.setValueAtTime(70, t + d); o.frequency.exponentialRampToValueAtTime(42, t + d + 0.12);
    const g = gainN(0); envAD(g.gain, t + d, 0.006, a, 0.14); o.connect(g).connect(out); o.start(t + d); o.stop(t + d + 0.18);
  }
}
// 발소리: 장판(탁 + 가끔 쩍 달라붙음), 카펫(먹먹), 마루(딱딱하고 가벼움), 타일(또각)
function sfxStep(surface, v = 1) {
  if (!sfxGate(0, 0.12)) return;
  if (bank('step_' + surface, v, rand(-0.12, 0.12), surface === 'carpet' ? 0 : 0.12)) return;
  const t = ac.currentTime;
  const out = outChain(v, rand(-0.12, 0.12), surface === 'carpet' ? 0.04 : 0.12);
  if (surface === 'vinyl') {
    const n = noiseN(rand(0.55, 0.7)); const lp = filt('lowpass', rand(280, 360), 0.8); const g = gainN(0);
    envAD(g.gain, t, 0.005, 1.05, 0.08); n.connect(lp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.12);
    const n2 = noiseN(rand(0.9, 1.15)); const bp = filt('bandpass', rand(1250, 1600), 1.6); const g2 = gainN(0);
    envAD(g2.gain, t + 0.004, 0.002, 0.5, 0.035); n2.connect(bp).connect(g2).connect(out); n2.start(t, rand(0, 2)); n2.stop(t + 0.07);
    if (Math.random() < 0.35) { const n3 = noiseN(1.2); const hp = filt('bandpass', rand(2600, 3400), 2.2); const g3 = gainN(0); envAD(g3.gain, t + rand(0.05, 0.08), 0.003, 0.14, 0.022); n3.connect(hp).connect(g3).connect(out); n3.start(t, rand(0, 2)); n3.stop(t + 0.13); }
  } else if (surface === 'carpet') {
    // 젖은 카펫: 둔한 쿵 + 휴대폰 스피커에서도 들리게 눅눅한 '척' 대역 + 천 스치는 소리
    const n = noiseN(rand(0.5, 0.7)); const lp = filt('lowpass', rand(380, 520), 0.8); const g = gainN(0);
    envAD(g.gain, t, 0.008, 0.8, 0.1); n.connect(lp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.16);
    const n3 = noiseN(rand(0.85, 1.1)); const bp3 = filt('bandpass', rand(820, 1050), 1.3); const g3 = gainN(0);
    envAD(g3.gain, t + 0.012, 0.004, 0.2, 0.05); n3.connect(bp3).connect(g3).connect(out); n3.start(t, rand(0, 2)); n3.stop(t + 0.09);
    const n2 = noiseN(1.1); const bp = filt('bandpass', 1900, 1.5); const g2 = gainN(0);
    envAD(g2.gain, t + 0.025, 0.01, 0.09, 0.07); n2.connect(bp).connect(g2).connect(out); n2.start(t, rand(0, 2)); n2.stop(t + 0.12);
  } else {
    const hard = surface === 'tile';
    const n = noiseN(rand(0.9, 1.2)); const bp = filt('bandpass', hard ? rand(2400, 3000) : rand(1100, 1500), hard ? 3 : 2); const g = gainN(0);
    envAD(g.gain, t, 0.001, hard ? 0.5 : 0.4, hard ? 0.03 : 0.04); n.connect(bp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.06);
    const o = oscN('sine', hard ? 180 : 120); o.frequency.exponentialRampToValueAtTime(70, t + 0.06); const g2 = gainN(0);
    envAD(g2.gain, t, 0.002, 0.35, 0.06); o.connect(g2).connect(out); o.start(t); o.stop(t + 0.09);
  }
}

// 다가오는 사람 발소리: 젖은 카펫을 끄는 소리 (뛰는 사람은 짧고 세게)
function sfxCrowdStep(v, pan, runner) {
  if (!sfxGate(0, 0.12)) return;
  if (bank(runner ? 'run' : 'drag', v, pan, 0.1)) return;
  const t = ac.currentTime;
  const out = outChain(v, pan, 0.1);
  const n = noiseN(rand(0.5, 0.7)); const lp = filt('lowpass', rand(420, 560), 0.8); const g = gainN(0);
  envAD(g.gain, t, runner ? 0.004 : 0.012, 0.85, runner ? 0.07 : 0.12); n.connect(lp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.18);
  const n2 = noiseN(rand(0.85, 1.05)); const bp = filt('bandpass', rand(850, 1150), 1.2); const g2 = gainN(0);
  envAD(g2.gain, t + 0.01, 0.004, runner ? 0.3 : 0.22, 0.05); n2.connect(bp).connect(g2).connect(out); n2.start(t, rand(0, 2)); n2.stop(t + 0.1);
  if (!runner) { const n3 = noiseN(1); const bp3 = filt('bandpass', 2200, 1.4); const g3 = gainN(0); envAD(g3.gain, t + 0.05, 0.03, 0.06, 0.09); n3.connect(bp3).connect(g3).connect(out); n3.start(t, rand(0, 2)); n3.stop(t + 0.2); }
}

// ── 누운 사람이 장판 위로 끌려오는 소리 ──
// 몸이 비닐 장판에 쓸리는 '쓰으윽'이 끊기지 않고 이어지고, 가끔 살갗이 장판에 붙었다 떨어지며 '찌익'
const DRAG = { v: [] };
function dragVoice() {
  const t = ac.currentTime;
  const n = noiseN(rand(0.85, 1.1));
  const body = filt('bandpass', 560, 0.75), low = filt('lowpass', 240, 0.7), lowG = gainN(0.9);
  const lp = filt('lowpass', 2400, 0.7), g = gainN(0);
  n.connect(body).connect(lp); n.connect(low).connect(lowG).connect(lp);
  // 찌익: 톱니파를 좁은 대역으로 (평소엔 꺼 둠)
  const sq = oscN('sawtooth', 900), sqB = filt('bandpass', 1500, 7), sqG = gainN(0);
  sq.connect(sqB).connect(sqG).connect(lp);
  lp.connect(g);
  let pn = null;
  if (ac.createStereoPanner) { pn = ac.createStereoPanner(); g.connect(pn); pn.connect(A.sfx); } else g.connect(A.sfx);
  const vs = gainN(0.3); g.connect(vs); vs.connect(A.verb);
  n.start(t, rand(0, 2)); sq.start(t);
  return { n, sq, sqB, sqG, lp, g, pn, vs, still: 0, p: null, lv: 0, target: 0, pan: 0, occl: false, ph: rand(0, 10), sqT: rand(0.4, 1.5) };
}
function dragAssign(items, dt = 1 / 60) {
  if (!ok() || OFFLINE) return;
  const t = ac.currentTime;
  for (const v of DRAG.v) if (v.p && !items.some((it) => it.p === v.p)) v.p = null;
  for (const it of items) {
    let v = DRAG.v.find((q) => q.p === it.p);
    if (!v) {
      v = DRAG.v.find((q) => !q.p && q.lv < 0.03);
      if (!v && DRAG.v.length < 3) { v = dragVoice(); DRAG.v.push(v); }
      if (!v) continue;
      v.p = it.p;
    }
    v.target = it.lv; v.pan = it.pan; v.occl = it.occl;
  }
  // 한동안 끌려오는 사람이 없으면 부품째 치운다
  DRAG.v = DRAG.v.filter((v) => {
    v.still = v.p || v.lv > 0.01 ? 0 : v.still + dt;
    if (v.still < 1.2) return true;
    try { v.n.stop(); v.sq.stop(); } catch (e) { /* 이미 멈춤 */ }
    for (const n of [v.n, v.sq, v.lp, v.g, v.pn, v.vs]) if (n) n.disconnect();
    return false;
  });
  for (const v of DRAG.v) {
    const tgt = v.p ? v.target : 0;
    v.lv += (tgt - v.lv) * (1 - Math.exp(-dt * (tgt > v.lv ? 9 : 5)));
    // 고르지 않게 미끄러짐: 느리게 출렁이고 가끔 턱 걸린다
    v.ph += dt * (1.2 + v.lv * 2.6);
    const wob = 0.66 + 0.34 * Math.sin(v.ph * 2.3) * Math.sin(v.ph * 0.71 + 1.3);
    glide(v.g.gain, v.lv * 0.62 * wob, t, 0.05);
    glide(v.lp.frequency, v.occl ? 650 : 2600, t, 0.12);
    if (v.pn) glide(v.pn.pan, clamp(v.pan, -1, 1), t, 0.06);
    v.sqT -= dt;
    if (v.sqT <= 0) {
      v.sqT = rand(0.5, 1.8);
      if (v.lv > 0.08) {
        const f = rand(700, 1150), d = rand(0.07, 0.17);
        v.sq.frequency.cancelScheduledValues(t); v.sq.frequency.setValueAtTime(f, t); v.sq.frequency.exponentialRampToValueAtTime(f * rand(0.62, 0.8), t + d);
        v.sqB.frequency.setValueAtTime(f * 1.6, t);
        v.sqG.gain.cancelScheduledValues(t); v.sqG.gain.setValueAtTime(0.0001, t); v.sqG.gain.exponentialRampToValueAtTime(0.42 * Math.min(1, v.lv * 1.6), t + 0.012);
        v.sqG.gain.linearRampToValueAtTime(0.3 * Math.min(1, v.lv * 1.6), t + d * 0.6); v.sqG.gain.exponentialRampToValueAtTime(0.0001, t + d);
      }
    }
  }
}
function sfxDragStop(p) {
  if (!ac) return;
  for (const v of DRAG.v) if (v.p === p) { v.p = null; v.lv = 0; try { v.g.gain.setTargetAtTime(0, ac.currentTime, 0.03); } catch (e) { /* 무시 */ } }
}
function sfxDragAllStop() { if (!ac) return; for (const v of DRAG.v) { v.p = null; v.lv = 0; try { v.g.gain.setTargetAtTime(0, ac.currentTime, 0.03); } catch (e) { /* 무시 */ } } }
// 방문이 벽까지 쾅 열림: 나무 울림 + 낮은 쿵 + 손잡이 덜컹
function sfxDoorBang(pan = 0, v = 1, lp = 0) {
  if (!sfxGate(2, 0.5)) return;
  if (bank('bang', v, pan * 0.7, 0.55, lp)) return;
  const t = ac.currentTime + 0.005;
  const out = outChain(1.1 * v, pan * 0.7, 0.55, lp);
  const o = oscN('sine', 92); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.22);
  const g = gainN(0); envAD(g.gain, t, 0.003, 1.0, 0.26); o.connect(g).connect(out); o.start(t); o.stop(t + 0.32);
  const n = noiseN(rand(0.8, 1.0)); const bp = filt('bandpass', rand(620, 760), 1.4); const g2 = gainN(0);
  envAD(g2.gain, t, 0.002, 1.0, 0.16); n.connect(bp).connect(g2).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.22);
  const n2 = noiseN(0.5); const l2 = filt('lowpass', 400, 0.8); const g3 = gainN(0);
  envAD(g3.gain, t, 0.004, 0.8, 0.3); n2.connect(l2).connect(g3).connect(out); n2.start(t, rand(0, 2)); n2.stop(t + 0.36);
  for (const [d, f, a] of [[0.05, 2600, 0.5], [0.09, 3400, 0.35], [0.14, 2200, 0.25]]) sfxClick(t + d, f, a * v, 0.02, 6);
}

// ── 문 ──
function sfxLatch(t, v = 1) {
  if (!ok()) return;
  sfxClick(t, 900, 0.7 * v, 0.05, 2); sfxClick(t + 0.03, 2400, 0.45 * v, 0.03, 6);
}
// 무기를 집어 듦: 노리쇠 + 짧은 낮은 울림
function sfxGetGun() {
  if (!ok()) return;
  const t = ac.currentTime;
  sfxBolt(0.05);
  const out = outChain(0.8, 0, 0.9);
  const o = oscN('sawtooth', 55); const l = filt('lowpass', 420, 2); const g = gainN(0); envAD(g.gain, t, 0.02, 0.6, 1.4);
  o.connect(l).connect(g).connect(out); o.start(t); o.stop(t + 1.6);
  const o2 = oscN('sine', 82.4); const g2 = gainN(0); envAD(g2.gain, t, 0.02, 0.5, 1.6); o2.connect(g2).connect(out); o2.start(t); o2.stop(t + 1.8);
}
// 문 밖 하얀 공간으로 나갈 때
function sfxOut() {
  if (!ok()) return;
  const t = ac.currentTime;
  sfxLatch(t, 1.2);
  const out = outChain(0.6, 0, 0.7);
  const n = noiseN(); const bp = filt('bandpass', 400, 0.8); bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(5000, t + 1.1);
  const g = gainN(0); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
  n.connect(bp).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 1.6);
}

// ── 형광등 웅 ──
const HUM = { on: false };
function humTone(dest) {
  const t = ac.currentTime;
  const o1 = oscN('sawtooth', 120); const b1 = filt('bandpass', 360, 0.9); const g1 = gainN(0.22);
  o1.connect(b1).connect(g1).connect(dest);
  const o2 = oscN('square', 240); const b2 = filt('bandpass', 960, 3.5); const g2 = gainN(0.05);
  o2.connect(b2).connect(g2).connect(dest);
  const o3 = oscN('sine', 120); const g3 = gainN(0.2); o3.connect(g3).connect(dest);
  const n = noiseN(); const hp = filt('highpass', 5200, 0.7); const g4 = gainN(0.014); n.connect(hp).connect(g4).connect(dest);
  for (const s of [o1, o2, o3, n]) s.start(t);
  return { src: [o1, o2, o3, n], tone: [o1.frequency, o2.frequency, o3.frequency] };
}
function humStart() {
  if (HUM.on || !ac) return;
  const t = ac.currentTime;
  HUM.g = gainN(0); HUM.lp = filt('lowpass', 380, 0.5);
  let q;
  if (HUM.buf) {
    const s = ac.createBufferSource(); s.buffer = HUM.buf; s.loop = true; s.connect(HUM.lp); s.start(t);
    q = { src: [s], tone: [s.playbackRate] };
  } else q = humTone(HUM.lp);
  HUM.lp.connect(HUM.g); HUM.g.connect(A.sfx);
  const lfo = oscN('sine', 0.23); const lg = gainN(0.012); lfo.connect(lg).connect(HUM.g.gain); lfo.start(t);
  HUM.src = [...q.src, lfo]; HUM.tone = q.tone;
  HUM.on = true; HUM.dead = false;
}
function humSet(level, open) {
  if (!HUM.on) return;
  const t = ac.currentTime;
  glide(HUM.g.gain, HUM.dead ? 0 : level * 0.17, t, 0.07);
  glide(HUM.lp.frequency, open ? 3600 : 330, t, 0.25);
}
function humStop() {
  if (!HUM.on) return;
  const t = ac.currentTime;
  try { for (const s of HUM.src) s.stop(t + 0.05); } catch (e) { /* 무시 */ }
  SWEEP.add(t, [HUM.lp, HUM.g]);
  HUM.on = false;
}

// ── 목소리 ──
function voicesPlaying() { let n = 0; for (const h of activeVoices) if (!h.stopped) n++; return n; }
const crowdCaption = $('crowdCaption');
let nextCrowdVoice = 0, nextCrowdCaption = 0, crowdCaptionEnd = 0;
function playCrowdVoice(key, options) {
  let voice = null;
  if (ok() && !MUTED && ac.currentTime >= nextCrowdVoice && voicesPlaying() < Math.min(VOICE_MAX, IS_TOUCH ? 3 : 4)) {
    voice = playVoice(key, options);
    if (voice) nextCrowdVoice = ac.currentTime + 0.12;
  }
  if (FHLocale.language !== 'ko' && (voice || MUTED || !VO[key]) && G.state === 'play' && !PAUSED && G.t >= nextCrowdCaption) {
    crowdCaption.textContent = FHLocale.t(key.startsWith('g_') ? '친구해주세요!' : '친구해주세요…');
    crowdCaption.hidden = false;
    nextCrowdCaption = G.t + 3;
    crowdCaptionEnd = G.t + Math.max(1.3, Math.min(2.1, voice?.dur || 1.5));
  }
  return voice;
}
function playVoice(key, o = {}) {
  if (!ok() || !VO[key]) return null;
  const buf = VO[key];
  const rate = o.rate || 1;
  const src = ac.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
  const g = gainN(o.gain === undefined ? 1 : o.gain);
  let node = src;
  let lfo = null, lfo2 = null;
  if (o.sob) {
    lfo = oscN('sine', rand(5.6, 7.4)); const lg = gainN(o.sob * rate); lfo.connect(lg); lg.connect(src.playbackRate);
    const trem = gainN(0.78); lfo2 = oscN('sine', rand(4.5, 6)); const tg = gainN(0.22); lfo2.connect(tg); tg.connect(trem.gain);
    node.connect(trem); node = trem;
    lfo.start(); lfo2.start();
  }
  if (o.lp) { const f = filt('lowpass', o.lp, 0.7); node.connect(f); node = f; }
  node.connect(g);
  let tail = g;
  if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(o.pan || 0, -1, 1); g.connect(p); tail = p; }
  tail.connect(A.voice);
  const vs = gainN(o.verb === undefined ? 0.3 : o.verb); g.connect(vs); vs.connect(A.verb);
  const nodes = [src, node, g, tail, vs];
  const t0 = ac.currentTime + (o.delay || 0);
  src.start(t0);
  const h = {
    key, src, g, t0, rate, dur: buf.duration / rate, stopped: false,
    stop(fast = 0.012) {
      if (h.stopped) return; h.stopped = true;
      const t = ac.currentTime;
      try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + fast); src.stop(t + fast + 0.01); } catch (e) { /* 이미 끝남 */ }
      try { if (lfo) lfo.stop(t + fast + 0.02); if (lfo2) lfo2.stop(t + fast + 0.02); } catch (e) { /* 이미 끝남 */ }
    },
  };
  src.onended = () => { h.stopped = true; activeVoices.delete(h); try { if (lfo) lfo.stop(); if (lfo2) lfo2.stop(); } catch (e) { /* 무시 */ } for (const n of nodes) n.disconnect(); };
  activeVoices.add(h);
  return h;
}
function stopAllVoices() { for (const h of activeVoices) h.stop(0.05); activeVoices.clear(); }

// ── 저격총: 찢어지는 총성, 몸을 때리는 저음, 건물에 부딪혀 되돌아오는 메아리 ──
function sfxRifle() {
  if (!sfxGate(3, 1.2)) return;
  if (bank('rifle', 1, 0, 0.35)) return;
  const t = ac.currentTime + 0.002, out = outChain(1.2, 0, 0.35);
  if (MILD) {   // 물총: 찍!
    const j = noiseN(1), jb = filt('bandpass', 4200, 1), jg = gainN(0), jp = oscN('sine', 1200), jo = gainN(0);
    jb.frequency.setValueAtTime(5600, t); jb.frequency.exponentialRampToValueAtTime(1500, t + 0.42); envAD(jg.gain, t, 0.004, 1.1, 0.42);
    j.connect(jb).connect(jg).connect(out); j.start(t, rand(0, 2)); j.stop(t + 0.42 + 0.06);
    jp.frequency.setValueAtTime(rand(1300, 1600), t); jp.frequency.exponentialRampToValueAtTime(420, t + 0.09); envAD(jo.gain, t, 0.003, 0.2, 0.09);
    jp.connect(jo).connect(out); jp.start(t); jp.stop(t + 0.15); return;
  }
  const sh = ac.createWaveShaper(); sh.curve = A.shaperHard; sh.connect(out);
  const crack = noiseN(rand(1.1, 1.3)), hp = filt('highpass', 2600, 0.7), g1 = gainN(0); envAD(g1.gain, t, 0.0005, 1.3, 0.045); crack.connect(hp).connect(g1).connect(sh); crack.start(t, rand(0, 2)); crack.stop(t + 0.08);
  const body = noiseN(0.85), lp = filt('lowpass', 7000, 0.9); lp.frequency.setValueAtTime(8200, t); lp.frequency.exponentialRampToValueAtTime(130, t + 0.62); const g2 = gainN(0); envAD(g2.gain, t, 0.0015, 1.35, 0.66); body.connect(lp).connect(g2).connect(sh); body.start(t, rand(0, 2)); body.stop(t + 0.75);
  const o = oscN('sine', 150); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(27, t + 0.42); const g3 = gainN(0); envAD(g3.gain, t, 0.002, 1.9, 0.46); o.connect(g3).connect(sh); o.start(t); o.stop(t + 0.55);
  const o2 = oscN('triangle', 48), g4 = gainN(0); envAD(g4.gain, t + 0.01, 0.01, 0.8, 0.6); o2.connect(g4).connect(out); o2.start(t); o2.stop(t + 0.7);
  for (const [d, v, f] of [[0.21, 0.5, 1500], [0.39, 0.3, 1000], [0.62, 0.16, 650]]) { const e = noiseN(rand(0.6, 0.8)), b = filt('lowpass', f, 0.8), g = gainN(0); envAD(g.gain, t + d, 0.012, v, 0.34); e.connect(b).connect(g).connect(out); e.start(t + d, rand(0, 2)); e.stop(t + d + 0.42); }
}
function sfxBolt(d = 0) {
  if (!sfxGate(2, 0.4)) return;
  if (bank('bolt', 1, 0, 0.12, 0, d)) return;
  const t = ac.currentTime + d;
  sfxClick(t, 1900, 0.5, 0.025, 4); sfxClick(t + 0.07, 1100, 0.7, 0.05, 2.4); sfxClick(t + 0.09, 3100, 0.35, 0.02, 7);
  sfxClick(t + 0.2, 1500, 0.8, 0.045, 2.6); sfxClick(t + 0.215, 3600, 0.5, 0.022, 8); sfxClick(t + 0.27, 2300, 0.55, 0.025, 5);
}
function sfxZoom(k = 1) {
  if (!sfxGate(2, 0.2)) return;
  const t = ac.currentTime, out = outChain(0.4, 0, 0);
  const n = noiseN(1), b = filt('bandpass', 700, 1.4), g = gainN(0); b.frequency.setValueAtTime(600 * k, t); b.frequency.exponentialRampToValueAtTime(2300 * k, t + 0.12); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
  n.connect(b).connect(g).connect(out); n.start(t, rand(0, 2)); n.stop(t + 0.18); sfxClick(t + 0.1, 2700, 0.3, 0.015, 7);
}
// 잠긴 유리문을 흔드는 소리 (찜질방과 같다)
function sfxGlassRattle() {
  if (!ok()) return;
  const t = ac.currentTime + 0.01;
  for (const [d, v] of [[0, 1], [0.12, 0.85], [0.23, 0.6]]) {
    const out = outChain(0.55 * v, 0, 0.3);
    const n = noiseN(0.8), lp = filt('lowpass', 900, 1.2), g = gainN(0); envAD(g.gain, t + d, 0.002, 1, 0.07); n.connect(lp).connect(g).connect(out); n.start(t + d, rand(0, 2)); n.stop(t + d + 0.1);
    for (const f of [rand(2600, 3200), rand(4100, 4800)]) { const o = oscN('sine', f), og = gainN(0); envAD(og.gain, t + d + 0.003, 0.001, 0.16 * v, 0.12); o.connect(og).connect(out); o.start(t + d); o.stop(t + d + 0.2); }
    sfxClick(t + d + 0.01, 1700, 0.45 * v, 0.03, 4);
  }
}
// 옥상 바람
const WIND = { on: false };
function windStart() {
  if (WIND.on || !ac) return;
  const t = ac.currentTime, n = noiseN(0.5), b = filt('bandpass', 320, 0.6), g = gainN(0.0001), l = oscN('sine', 0.13), lg = gainN(130), l2 = oscN('sine', 0.21), lg2 = gainN(0.03);
  l.connect(lg).connect(b.frequency); l2.connect(lg2).connect(g.gain); n.connect(b).connect(g).connect(A.sfx); g.gain.exponentialRampToValueAtTime(0.09, t + 1.5); n.start(t, rand(0, 2)); l.start(t); l2.start(t);
  WIND.on = true; WIND.src = [n, l, l2]; WIND.g = g;
}
function windStop() { if (!WIND.on) return; try { for (const s of WIND.src) s.stop(ac.currentTime + 0.05); } catch (e) { /* 무시 */ } SWEEP.add(ac.currentTime, [WIND.g]); WIND.on = false; }
// 구출 장면에서 나는 소리는 esteem-plaza.js 가 만든다. 같은 음량 조절을 지나가게만 한다
function playCue(name, make) {
  if (!ok() || MUTED) return;
  if (name === 'step' && !sfxGate(0, 0.1)) return;
  make(ac, A.sfx);
}

// ── 효과음 은행: 자주 겹치는 소리는 들어올 때 미리 녹음해 둔다 [길이, 가짓수, 합성] ──
const TNS = MILD && window.FHTiny ? FHTiny.sounds({ ac: () => ac, outChain, noiseN, filt, gainN, oscN, envAD }) : null;   // 한국판: 살·머리·칼 소리 대신 물소리
const BANK = makeSfxBank({
  pistol: [0.36, 6, () => sfxPistol(0)], rifle: [1.05, 3, () => sfxRifle()], bolt: [0.36, 2, () => sfxBolt()],
  flesh: [0.16, 5, () => sfxFlesh(1)], head: [0.24, 3, () => sfxHead(0)], tick: [0.12, 1, () => sfxHitTick(false)], tickKill: [0.12, 1, () => sfxHitTick(true)],
  drag: [0.22, 6, () => sfxCrowdStep(1, 0, false)], run: [0.2, 5, () => sfxCrowdStep(1, 0, true)],
  step_tile: [0.18, 4, () => sfxStep('tile', 1)],
  wall: [0.18, 4, () => sfxWallHit(1)], tink: [0.26, 3, () => sfxTink(1)], splat: [0.2, 3, () => sfxSplat(1)], fall: [0.3, 3, () => sfxFall(1)],
  grab: [0.2, 3, () => sfxGrab(0, 1)], stab: [0.28, 3, () => sfxStab(0, 1)], swing: [0.28, 2, () => sfxSwing(1)], heart: [0.4, 1, () => sfxHeart(1)],
  bang: [0.5, 3, () => sfxDoorBang(0, 1)],
  magout: [0.16, 1, () => sfxMagOut()], magin: [0.14, 1, () => sfxMagIn()], slide: [0.2, 1, () => sfxSlide()], switch: [0.26, 1, () => sfxSwitch()],
  ...(TNS ? TNS.bank : {}),
}, bakeSwap);
// 녹음하는 동안만 소리 엔진을 녹음용으로 바꿔 끼운다
function bakeSwap(off, make) {
  const keep = { ac, sfx: A.sfx };
  ac = off; OFFLINE = BAKING = true; A.sfx = off.destination; tinkBudget = 0;
  try { make(); } finally { ac = keep.ac; A.sfx = keep.sfx; OFFLINE = BAKING = false; tinkBudget = 0; }
}

// ───────────────────────── 캔버스 텍스처 ─────────────────────────
// 휴대폰은 앱을 내렸다 돌아올 때 그래픽을 통째로 다시 띄우면서 GPU에 둔 캔버스 그림을 지운다(바닥과 벽이 까맣게 나옴).
// 텍스처로 쓸 캔버스는 모두 CPU 메모리에 두어 그림이 남게 한다.
function cnv(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d', { willReadFrequently: true });
  return c;
}
function texOf(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4);
  return t;
}
// 시드 있는 난수 (텍스처가 매번 같은 모양이 되게)
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// 이어지는 값 잡음 (타일링)
function tileNoise(n, cells, seed) {
  const R = rng(seed), g = [];
  for (let i = 0; i < cells * cells; i++) g.push(R());
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const fx = x / n * cells, fy = y / n * cells;
    const x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const at = (i, j) => g[((j % cells) * cells + (i % cells))];
    const a = at(x0, y0), b = at(x0 + 1, y0), c = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    out[y * n + x] = lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
  }
  return out;
}

// 심사원 표시 (다른 화면들과 같은 그림)
const ONI_MARK_SRC = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent("<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 100 100\" width=\"100\" height=\"100\"><defs><linearGradient id=\"agency-pink\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#fff6fa\"/><stop offset=\"1\" stop-color=\"#ffd6e4\"/></linearGradient><clipPath id=\"agency-circle\"><circle cx=\"50\" cy=\"50\" r=\"45\"/></clipPath></defs><circle cx=\"50\" cy=\"50\" r=\"48\" fill=\"#fff\"/><g clip-path=\"url(#agency-circle)\"><circle cx=\"50\" cy=\"50\" r=\"45\" fill=\"url(#agency-pink)\"/><svg x=\"6\" y=\"6\" width=\"88\" height=\"88\" viewBox=\"58 34 84 84\"><defs>\n  <linearGradient id=\"q1gl\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#FFFFFF\"/><stop offset=\".55\" stop-color=\"#EDF2F8\"/><stop offset=\"1\" stop-color=\"#C4D2E1\"/></linearGradient>\n  <linearGradient id=\"q1hg\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"0\"><stop offset=\"0\" stop-color=\"#D92741\"/><stop offset=\".35\" stop-color=\"#FF6478\"/><stop offset=\"1\" stop-color=\"#BF1A35\"/></linearGradient>\n  <radialGradient id=\"q1bl\" cx=\".36\" cy=\".3\" r=\".78\"><stop offset=\"0\" stop-color=\"#FF97A4\"/><stop offset=\".5\" stop-color=\"#F23A53\"/><stop offset=\"1\" stop-color=\"#B0112C\"/></radialGradient>\n  <radialGradient id=\"q1ey\" cx=\".38\" cy=\".32\" r=\".75\"><stop offset=\"0\" stop-color=\"#FFFFFF\"/><stop offset=\".72\" stop-color=\"#F4F2F8\"/><stop offset=\"1\" stop-color=\"#C9C1D8\"/></radialGradient>\n  <radialGradient id=\"q1hd\" cx=\".35\" cy=\".3\" r=\".8\"><stop offset=\"0\" stop-color=\"#FFFFFF\"/><stop offset=\"1\" stop-color=\"#C9D5E2\"/></radialGradient>\n  <linearGradient id=\"q1lid\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\"><stop offset=\"0\" stop-color=\"#E6EDF5\"/><stop offset=\"1\" stop-color=\"#D3DEEA\"/></linearGradient>\n  <filter id=\"q1bl2\" x=\"-60%\" y=\"-60%\" width=\"220%\" height=\"220%\"><feGaussianBlur stdDeviation=\"4\"/></filter>\n  <clipPath id=\"q1cl\"><path d=\"M84 56 L84 244.11 A24 24 0 1 0 116 244.11 L116 56 A16 16 0 0 0 84 56 Z\"/></clipPath>\n  <clipPath id=\"q1c1\"><circle cx=\"85\" cy=\"81\" r=\"15\"/></clipPath>\n  <clipPath id=\"q1c2\"><circle cx=\"115\" cy=\"81\" r=\"15\"/></clipPath>\n  </defs><g transform=\"rotate(-2 100 280)\"><path d=\"M85 150 Q66.5 166.6 64 188\" fill=\"none\" stroke=\"#93A7BD\" stroke-width=\"5.2\" stroke-linecap=\"round\"/>\n  <circle cx=\"64\" cy=\"188\" r=\"7\" fill=\"url(#q1hd)\" stroke=\"#8FA3B8\" stroke-width=\"1.3\"/><path d=\"M115 150 Q133.5 166.6 136 188\" fill=\"none\" stroke=\"#93A7BD\" stroke-width=\"5.2\" stroke-linecap=\"round\"/>\n  <circle cx=\"136\" cy=\"188\" r=\"7\" fill=\"url(#q1hd)\" stroke=\"#8FA3B8\" stroke-width=\"1.3\"/><ellipse cx=\"100\" cy=\"292\" rx=\"32\" ry=\"6.5\" fill=\"#3B2A55\" opacity=\".18\" filter=\"url(#q1bl2)\"/>\n  <path d=\"M84 56 L84 244.11 A24 24 0 1 0 116 244.11 L116 56 A16 16 0 0 0 84 56 Z\" fill=\"url(#q1gl)\"/>\n  <g clip-path=\"url(#q1cl)\">\n    <rect class=\"oni-liquid\" x=\"95.5\" y=\"171.0\" width=\"9\" height=\"91.0\" rx=\"4.5\" fill=\"url(#q1hg)\"/>\n    <circle cx=\"100\" cy=\"262\" r=\"20.5\" fill=\"url(#q1bl)\"/>\n    <rect x=\"109\" y=\"40\" width=\"10\" height=\"220\" fill=\"#3B2A55\" opacity=\".05\"/>\n  </g>\n  <path d=\"M104 150 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M107 162 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M104 174 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M107 186 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M104 198 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M107 210 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M104 222 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/><path d=\"M107 234 H112.5\" stroke=\"#8C9FB4\" stroke-width=\"1.7\" stroke-linecap=\"round\"/>\n  <rect x=\"88.2\" y=\"112\" width=\"4.4\" height=\"112\" rx=\"2.2\" fill=\"#fff\" opacity=\".95\"/>\n  <ellipse cx=\"92.5\" cy=\"254\" rx=\"4.6\" ry=\"7\" fill=\"#fff\" opacity=\".78\" transform=\"rotate(24 92.5 254)\"/>\n  <circle cx=\"108\" cy=\"271\" r=\"2.2\" fill=\"#fff\" opacity=\".45\"/>\n  <path d=\"M84 56 L84 244.11 A24 24 0 1 0 116 244.11 L116 56 A16 16 0 0 0 84 56 Z\" fill=\"none\" stroke=\"#9EB1C6\" stroke-width=\"1.4\" opacity=\".85\"/><ellipse cx=\"88.6\" cy=\"100\" rx=\"4.6\" ry=\"2.8\" fill=\"#FF8DA8\" opacity=\".75\"/><ellipse cx=\"111.4\" cy=\"100\" rx=\"4.6\" ry=\"2.8\" fill=\"#FF8DA8\" opacity=\".75\"/><circle cx=\"85\" cy=\"81\" r=\"15\" fill=\"url(#q1ey)\"/><g clip-path=\"url(#q1c1)\"><circle cx=\"85\" cy=\"82.5\" r=\"6.8\" fill=\"#2A1F3D\"/><circle cx=\"87.3\" cy=\"79.9\" r=\"2.3\" fill=\"#fff\"/></g><circle cx=\"85\" cy=\"81\" r=\"15\" fill=\"none\" stroke=\"#B3A8C6\" stroke-width=\"1.1\"/><circle cx=\"115\" cy=\"81\" r=\"15\" fill=\"url(#q1ey)\"/><g clip-path=\"url(#q1c2)\"><circle cx=\"115\" cy=\"82.5\" r=\"6.8\" fill=\"#2A1F3D\"/><circle cx=\"117.3\" cy=\"79.9\" r=\"2.3\" fill=\"#fff\"/></g><circle cx=\"115\" cy=\"81\" r=\"15\" fill=\"none\" stroke=\"#B3A8C6\" stroke-width=\"1.1\"/><path d=\"M72 60 Q84 54 96 59\" fill=\"none\" stroke=\"#3B2A55\" stroke-width=\"4.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M104 59 Q116 54 128 60\" fill=\"none\" stroke=\"#3B2A55\" stroke-width=\"4.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M94 106 Q100 111 106 106\" fill=\"none\" stroke=\"#3B2A55\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g></svg></g></svg>");
const oniMarkImage = new Image();
oniMarkImage.src = ONI_MARK_SRC;
await oniMarkImage.decode().catch(() => {});
function drawAgencyMark(g, x, y, size, ink = '#69788c') {
  g.save();
  g.strokeStyle = ink; g.lineWidth = size * 0.025;
  g.beginPath(); g.arc(x, y, size * 0.46, 0, TAU); g.stroke();
  if (oniMarkImage.naturalWidth) g.drawImage(oniMarkImage, x - size * 0.44, y - size * 0.44, size * 0.88, size * 0.88);
  g.restore();
}

function makeGlowTex() {
  const c = cnv(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.5)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return texOf(c, { srgb: false });
}
function makeDirtTex() {
  const N = 256, c = cnv(N, N), g = c.getContext('2d');
  const a = tileNoise(N, 4, 3), b = tileNoise(N, 11, 7), img = g.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const v = clamp(a[i] * 0.7 + b[i] * 0.3, 0, 1) * 255; img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  return texOf(c, { repeat: true, srgb: false });
}
// 권총 탄약 상자
function makeAmmoTex() {
  const c = cnv(256, 128), g = c.getContext('2d');
  g.fillStyle = '#3f6b3c'; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#e8d27a'; g.fillRect(0, 34, 256, 60);
  g.fillStyle = '#2b2a24';
  for (let i = 0; i < 5; i++) {
    const x = 30 + i * 46;
    g.beginPath(); g.moveTo(x, 84); g.lineTo(x, 52); g.quadraticCurveTo(x + 9, 36, x + 18, 52); g.lineTo(x + 18, 84); g.closePath(); g.fill();
    g.fillStyle = '#a8742e'; g.fillRect(x, 70, 18, 14); g.fillStyle = '#2b2a24';
  }
  g.strokeStyle = '#1f1a17'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 122);
  return texOf(c);
}
// 그림자 얼룩
function makeBlobTex() {
  const c = cnv(128, 128), g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.75)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.42)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return texOf(c, { srgb: false });
}

// ── 군중 얼굴 (3×2 아틀라스, 칸 512: 우는 얼굴 넷 + 무표정) ──
const FACE_OFF = [[0, 0.5], [1 / 3, 0.5], [0, 0], [1 / 3, 0], [2 / 3, 0.5]];
function drawTears(g, cx, ey, ex, alpha) {
  for (const sx of [-1, 1]) {
    const x0 = cx + sx * (ex + 11), y0 = ey + 15;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = `rgba(95, 190, 255, ${0.85 * alpha})`; g.lineWidth = 11;
    g.beginPath(); g.moveTo(x0, y0);
    g.bezierCurveTo(x0 + sx * 8, y0 + 30, x0 - sx * 6, y0 + 58, x0 + sx * 6, y0 + 112);
    g.stroke();
    g.strokeStyle = `rgba(235, 250, 255, ${0.9 * alpha})`; g.lineWidth = 3.5;
    g.beginPath(); g.moveTo(x0 - sx * 2, y0 + 6);
    g.bezierCurveTo(x0 + sx * 5, y0 + 30, x0 - sx * 8, y0 + 56, x0 + sx * 3, y0 + 100);
    g.stroke();
    g.fillStyle = `rgba(95, 190, 255, ${0.9 * alpha})`;
    g.beginPath(); g.ellipse(x0 + sx * 7, y0 + 118, 6, 8, 0, 0, TAU); g.fill();
  }
}
function drawCrowdDeadEyes(g, cx, ey, ex) {
  const ink = '#2a1d26';
  for (const sx of [-1, 1]) {
    const x = cx + sx * ex, inner = x - sx * 20, outer = x + sx * 20;
    g.save();
    g.beginPath(); g.moveTo(inner, ey - 3);
    g.quadraticCurveTo(x, ey + 1, outer, ey + 8);
    g.quadraticCurveTo(x, ey + 24, inner, ey + 13); g.closePath();
    g.fillStyle = '#ddd6da'; g.fill(); g.clip();
    g.fillStyle = ink; g.beginPath(); g.ellipse(x, ey + 12, 8, 11, 0, 0, TAU); g.fill();
    g.restore();
    g.strokeStyle = ink; g.lineWidth = 7;
    g.beginPath(); g.moveTo(inner, ey - 3); g.quadraticCurveTo(x, ey + 1, outer, ey + 8); g.stroke();
    g.strokeStyle = 'rgba(70, 45, 58, 0.3)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(inner + sx * 3, ey + 20); g.quadraticCurveTo(x, ey + 28, outer - sx * 2, ey + 22); g.stroke();
  }
}
function drawCrowdFace(g, ox, oy, st) {
  g.save(); g.translate(ox, oy);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  const cx = 128, ey = 120, ex = 40;
  for (const sx of [-1, 1]) {
    const x = cx + sx * 64, y = 160;
    const gr = g.createRadialGradient(x, y, 2, x, y, 30);
    gr.addColorStop(0, st === 2 ? 'rgba(255, 110, 140, 0.55)' : 'rgba(240, 80, 90, 0.42)');
    gr.addColorStop(1, 'rgba(240, 80, 90, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, 30, 0, TAU); g.fill();
  }
  g.fillStyle = 'rgba(230, 85, 92, 0.6)';
  g.beginPath(); g.ellipse(cx, 156, 9, 6.5, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.7)';
  g.beginPath(); g.ellipse(cx - 3, 154, 2.5, 1.6, 0, 0, TAU); g.fill();
  const ink = '#2a1d26';
  g.lineCap = 'round'; g.lineJoin = 'round';
  g.strokeStyle = ink; g.lineWidth = 7;
  for (const sx of [-1, 1]) {
    const inner = cx + sx * 14, outer = cx + sx * 64;
    g.beginPath();
    if (st === 2) { g.moveTo(outer, 86); g.quadraticCurveTo(cx + sx * 40, 76, inner, 84); }
    else if (st === 3) { g.moveTo(outer, 88); g.lineTo(inner, 86); }
    else { g.moveTo(outer, 94); g.quadraticCurveTo(cx + sx * 40, 90, inner, 72); }
    g.stroke();
  }
  if (st === 3) {
    g.strokeStyle = ink; g.lineWidth = 8;
    for (const sx of [-1, 1]) {
      const x = cx + sx * ex;
      if (MILD) { g.beginPath(); g.moveTo(x + sx * 15, ey - 12); g.lineTo(x - sx * 13, ey); g.lineTo(x + sx * 15, ey + 12); g.stroke(); continue; }
      g.beginPath(); g.moveTo(x - 13, ey - 13); g.lineTo(x + 13, ey + 13); g.moveTo(x + 13, ey - 13); g.lineTo(x - 13, ey + 13); g.stroke();
    }
  } else if (st === 2) {
    g.strokeStyle = ink; g.lineWidth = 7;
    for (const sx of [-1, 1]) {
      const x = cx + sx * ex;
      g.beginPath(); g.moveTo(x - 18, ey); g.quadraticCurveTo(x, ey + 13, x + 18, ey); g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(x + sx * 17, ey + 1); g.lineTo(x + sx * 24, ey + 5); g.stroke(); g.lineWidth = 7;
    }
  } else {
    drawCrowdDeadEyes(g, cx, ey, ex);
    for (const sx of [-1, 1]) {
      const x = cx + sx * ex;
      g.fillStyle = 'rgba(110, 200, 255, 0.65)';
      g.beginPath(); g.moveTo(x - 18, ey + 12); g.quadraticCurveTo(x, ey + 28, x + 18, ey + 12); g.quadraticCurveTo(x, ey + 22, x - 18, ey + 12); g.fill();
    }
  }
  drawTears(g, cx, ey, ex, st === 0 || st === 1 || MILD && st === 3 ? 1 : 0.55);
  g.strokeStyle = ink; g.lineWidth = 4.5;
  if (st === 0) {
    g.fillStyle = '#5a1f2c';
    g.beginPath(); g.moveTo(105, 206);
    g.quadraticCurveTo(111, 196, 117, 200); g.quadraticCurveTo(123, 190, 129, 194); g.quadraticCurveTo(135, 188, 141, 196); g.quadraticCurveTo(147, 194, 151, 206);
    g.quadraticCurveTo(128, 214, 105, 206); g.closePath(); g.fill(); g.stroke();
  } else if (st === 1) {
    g.fillStyle = '#4a1724';
    g.beginPath(); g.moveTo(102, 202);
    g.quadraticCurveTo(110, 186, 120, 192); g.quadraticCurveTo(128, 182, 136, 192); g.quadraticCurveTo(146, 186, 154, 202);
    g.quadraticCurveTo(152, 232, 128, 233); g.quadraticCurveTo(104, 232, 102, 202); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e8697a'; g.beginPath(); g.ellipse(128, 225, 15, 7, 0, 0, TAU); g.fill();
    g.fillStyle = '#ffffff'; g.fillRect(117, 193, 22, 5);
  } else if (st === 2) {
    g.lineWidth = 5; g.beginPath(); g.moveTo(113, 199); g.quadraticCurveTo(128, 211, 143, 199); g.stroke();
  } else {
    g.fillStyle = '#3a1520'; g.beginPath(); g.ellipse(128, 206, 11, 14, 0, 0, TAU); g.fill(); g.stroke();
  }
  g.restore();
}
function drawCrowdNeutralFace(g, ox, oy) {
  g.save(); g.translate(ox, oy);
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
  const ink = '#2a1d26';
  g.strokeStyle = ink; g.lineCap = 'round'; g.lineWidth = 6;
  drawCrowdDeadEyes(g, 128, 120, 40);
  g.strokeStyle = ink; g.lineWidth = 6;
  for (const x of [88, 168]) { g.beginPath(); g.moveTo(x - 18, 88); g.lineTo(x + 18, 88); g.stroke(); }
  g.strokeStyle = 'rgba(120, 75, 70, 0.45)'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(124, 155); g.quadraticCurveTo(128, 159, 132, 155); g.stroke();
  g.strokeStyle = ink; g.lineWidth = 5;
  g.beginPath(); g.moveTo(109, 202); g.lineTo(147, 202); g.stroke();
  g.restore();
}
function makeCrowdFaceAtlas() {
  // 코앞에서 보이니 두 배 해상도로 그린다
  const c = cnv(1536, 1024), g = c.getContext('2d');
  g.scale(2, 2);
  drawCrowdFace(g, 0, 0, 0);
  drawCrowdFace(g, 256, 0, 1);
  drawCrowdFace(g, 0, 256, 2);
  drawCrowdFace(g, 256, 256, 3);
  drawCrowdNeutralFace(g, 512, 0);
  return texOf(c);
}

// ── 자국 아틀라스 (4×2): 0,1 튄 피 / 2 길게 튄 피 / 3 웅덩이 / 4 총알 구멍 / 5 벽에 번진 피 ──
const DEC_OFF = [];
for (let k = 0; k < 8; k++) DEC_OFF.push([(k % 4) / 4, k < 4 ? 0.5 : 0]);
function makeDecalAtlas() {
  const c = cnv(1024, 512), g = c.getContext('2d');
  const blob = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const dark = alt('#8e0014', '#58aee0'), mid = alt('#bb0019', '#86cbf4'), hi = alt('#e0152f', '#d6f0ff');
  const cell = (k, fn) => { g.save(); g.translate((k % 4) * 256 + 128, (k < 4 ? 0 : 256) + 128); fn(); g.restore(); };
  for (const k of [0, 1]) cell(k, () => {
    g.fillStyle = mid; g.beginPath();
    for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = 48 + (i % 2 ? rand(10, 34) : rand(-6, 6)); const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.fill(); blob(0, 0, 44, mid);
    g.fillStyle = hi; g.beginPath(); g.ellipse(-12, -14, 20, 12, -0.5, 0, TAU); g.fill();
    for (let i = 0; i < 16; i++) { const a = rand(0, TAU), d = rand(66, 112); blob(Math.cos(a) * d, Math.sin(a) * d, rand(2.5, 8), i % 2 ? dark : mid); }
  });
  cell(2, () => {
    g.rotate(0.15); g.fillStyle = mid;
    g.beginPath(); g.ellipse(-30, 0, 44, 30, 0, 0, TAU); g.fill();
    for (let i = 0; i < 14; i++) { const d = 30 + i * 6.5, r = Math.max(2.5, 16 - i * 1.0); blob(d, rand(-10, 10), r, i % 3 ? mid : dark); }
    for (let i = 0; i < 10; i++) blob(rand(-70, 110), rand(-50, 50), rand(2, 5), dark);
  });
  cell(3, () => {
    g.fillStyle = dark; g.beginPath();
    for (let i = 0; i <= 28; i++) { const a = i / 28 * TAU, r = 92 + Math.sin(a * 3 + 1) * 10 + Math.sin(a * 7) * 6; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.fill();
    g.fillStyle = mid; g.beginPath(); g.ellipse(-6, -6, 76, 70, 0, 0, TAU); g.fill();
    g.fillStyle = alt('rgba(255, 120, 130, 0.45)', 'rgba(255, 255, 255, 0.6)'); g.beginPath(); g.ellipse(-30, -34, 26, 11, -0.6, 0, TAU); g.fill();
  });
  cell(4, () => {
    if (MILD) { blob(0, 0, 46, mid); blob(-10, -12, 16, hi); for (let i = 0; i < 14; i++) { const a = rand(0, TAU), d = rand(58, 112); blob(Math.cos(a) * d, Math.sin(a) * d, rand(4, 13), i % 2 ? dark : mid); } return; }   // 총알 자국 대신 물 튄 자국
    const gr = g.createRadialGradient(0, 0, 4, 0, 0, 60); gr.addColorStop(0, 'rgba(60, 40, 20, 0.6)'); gr.addColorStop(1, 'rgba(60, 40, 20, 0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 60, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255, 240, 200, 0.55)'; g.beginPath(); g.arc(0, 0, 26, 0, TAU); g.fill();
    g.fillStyle = '#1a120c'; g.beginPath(); for (let i = 0; i <= 12; i++) { const a = i / 12 * TAU, r = 15 + (i % 2 ? 5 : 0); if (i) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(r, 0); } g.fill();
  });
  cell(5, () => {
    g.fillStyle = mid; g.beginPath(); g.ellipse(0, -30, 60, 46, 0, 0, TAU); g.fill();
    for (let i = 0; i < 7; i++) { const x = rand(-50, 50), len = rand(40, 110); g.fillStyle = i % 2 ? mid : dark; g.fillRect(x - 4, -20, rand(5, 10), len); blob(x, -20 + len, rand(5, 8), i % 2 ? mid : dark); }
    for (let i = 0; i < 14; i++) { const a = rand(0, TAU), d = rand(50, 110); blob(Math.cos(a) * d, Math.sin(a) * d * 0.8 - 30, rand(2, 6), dark); }
  });
  return texOf(c);
}
function makeFlashTex() {
  const c = cnv(128, 128), g = c.getContext('2d');
  g.translate(64, 64);
  g.fillStyle = alt('#ff9a1a', '#5cbcf5'); g.beginPath();
  for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 22 : 62; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.fill();
  g.fillStyle = alt('#ffe14d', '#cfefff'); g.beginPath();
  for (let i = 0; i <= 16; i++) { const a = i / 16 * TAU + 0.2, r = i % 2 ? 14 : 40; const px = Math.cos(a) * r, py = Math.sin(a) * r; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.fill();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill();
  return texOf(c);
}

// ── 계단실 그림 ──
const paintTex = (w, h, fn, o) => { const c = cnv(w, h); fn(c.getContext('2d'), w, h); return texOf(c, o); };
function fitText(g, s, x, y, size, col, max, align = 'center', weight = 900) {
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col; g.font = `${weight} ${size}px "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif`; g.fillText(s, x, y, max || 9999);
}
// 갈아 낸 돌바닥
const makeTerrazzoTex = () => paintTex(512, 512, (g, w, h) => {
  g.fillStyle = '#cfc6b4'; g.fillRect(0, 0, w, h);
  const R = rng(11), cols = ['#8d8478', '#f3ecdd', '#a4614a', '#5f6a68', '#e2d5b9', '#b8a98c'];
  for (let i = 0; i < 2300; i++) {
    const x = R() * w, y = R() * h, r = 1.2 + R() * R() * 5.5, a = R() * TAU; g.fillStyle = cols[(R() * cols.length) | 0];
    for (const ox of [0, x < 8 ? w : x > w - 8 ? -w : null]) for (const oy of [0, y < 8 ? h : y > h - 8 ? -h : null]) {
      if (ox === null || oy === null) continue;
      g.beginPath(); for (let k = 0; k < 5; k++) { const b = a + k * TAU / 5, q = r * (0.7 + 0.5 * ((k * 7 + i) % 5) / 5); g[k ? 'lineTo' : 'moveTo'](x + ox + Math.cos(b) * q, y + oy + Math.sin(b) * q); } g.fill();
    }
  }
  g.strokeStyle = 'rgba(150, 120, 70, 0.85)'; g.lineWidth = 5; g.strokeRect(0, 0, w, h);
}, { repeat: true });
// 벽 페인트: 색은 셰이더가 칠하고 여기는 결만
const makePlasterTex = () => paintTex(512, 512, (g, w, h) => {
  g.fillStyle = '#ffedc6'; g.fillRect(0, 0, w, h);
  const R = rng(5);
  for (let i = 0; i < 9000; i++) { g.fillStyle = R() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(110,95,70,0.07)'; g.fillRect(R() * w, R() * h, 1 + R() * 3, 1 + R() * 4); }
}, { repeat: true });
const makeStepTex = () => paintTex(256, 128, (g, w, h) => {
  g.fillStyle = '#ded5c3'; g.fillRect(0, 0, w, h);
  const R = rng(23), cols = ['#a79d8c', '#f4eee1', '#b27a62', '#87908c'];
  for (let i = 0; i < 520; i++) { g.fillStyle = cols[(R() * 4) | 0]; g.beginPath(); g.arc(R() * w, R() * h, 0.8 + R() * 2.4, 0, TAU); g.fill(); }
}, { repeat: true });
// 연구실 문: 하얀 철문에 층 색 띠와 작은 창
const makeLabDoorTex = (band) => paintTex(256, 448, (g, w, h) => {
  g.fillStyle = '#eef1ee'; g.fillRect(0, 0, w, h);
  g.fillStyle = band; g.fillRect(0, h * 0.5, w, 34); g.fillRect(0, h - 58, w, 58);
  g.fillStyle = '#5c6a70'; g.fillRect(w * 0.27, 62, w * 0.46, 128);
  const gr = g.createLinearGradient(0, 70, 0, 184); gr.addColorStop(0, '#f4fdff'); gr.addColorStop(1, '#a9d3dc'); g.fillStyle = gr; g.fillRect(w * 0.27 + 8, 70, w * 0.46 - 16, 112);
  g.strokeStyle = 'rgba(70, 95, 105, 0.45)'; g.lineWidth = 2; for (let i = -6; i < 14; i++) { g.save(); g.beginPath(); g.rect(w * 0.27 + 8, 70, w * 0.46 - 16, 112); g.clip(); g.beginPath(); g.moveTo(60 + i * 14, 70); g.lineTo(60 + i * 14 + 60, 190); g.moveTo(60 + i * 14 + 60, 70); g.lineTo(60 + i * 14, 190); g.stroke(); g.restore(); }
  g.strokeStyle = 'rgba(40, 50, 55, 0.55)'; g.lineWidth = 5; g.strokeRect(2, 2, w - 4, h - 4);
});
const makeRoofDoorTex = () => paintTex(320, 560, (g, w, h) => {
  g.fillStyle = '#6f8b92'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#7f9ba1'; g.fillRect(28, 34, w - 56, h * 0.4); g.fillRect(28, h * 0.52, w - 56, h * 0.42);
  g.strokeStyle = '#4d666c'; g.lineWidth = 5; g.strokeRect(28, 34, w - 56, h * 0.4); g.strokeRect(28, h * 0.52, w - 56, h * 0.42); g.strokeRect(3, 3, w - 6, h - 6);
  g.fillStyle = '#fff6dd'; g.fillRect(44, 96, w - 88, 92); g.strokeStyle = '#b3261e'; g.lineWidth = 6; g.strokeRect(44, 96, w - 88, 92);
  fitText(g, FHLocale.t('관계자 외 출입금지'), w / 2, 143, 38, '#b3261e', w - 112);
});
const makePlacardTex = (no, name, col) => paintTex(768, 160, (g, w, h) => {
  g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(0, 0, 190, h);
  fitText(g, no, 95, 84, 92, '#ffffff', 170); fitText(g, FHLocale.t(name), 214, 84, 74, '#ffffff', 530, 'left');
});
const makeFloorNoTex = (s) => paintTex(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); fitText(g, s, w / 2, h / 2 + 8, 168, '#ffffff', 246); });
const makeExitTex = () => paintTex(512, 128, (g, w, h) => { g.fillStyle = '#0f7a55'; g.fillRect(0, 0, w, h); g.strokeStyle = '#d8fff0'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); fitText(g, '↑  ' + FHLocale.t('옥상') + '  RF', w / 2, 68, 70, '#ffffff', 450); });
const makePosterTex = () => paintTex(448, 640, (c, w, h) => {
  c.fillStyle = '#fffef4'; c.fillRect(0, 0, w, h); fitText(c, FHLocale.t('정신건강 캠페인'), 224, 60, 30, '#3f6b67', 397);
  c.fillStyle = '#3f8f86'; c.fillRect(35, 103, 378, 4);
  ['마음이 건강한', '사람을', '곁에 두세요'].forEach((s, i) => fitText(c, FHLocale.t(s), 224, 179 + i * 69, 54, '#252936', 398));
  c.strokeStyle = '#2f8f86'; c.lineCap = 'round'; c.lineWidth = 11;
  for (const i of [-1, 1]) { const x = 224 + i * 57; c.beginPath(); c.arc(x, 412, 20, 0, TAU); c.moveTo(x, 434); c.lineTo(x, 498); c.moveTo(x - 55, 469); c.lineTo(x + 55, 469); c.moveTo(x - 29, 539); c.lineTo(x, 498); c.lineTo(x + 29, 539); c.stroke(); }
  drawAgencyMark(c, 69, 592, 44); fitText(c, FHLocale.t('국가정신건강등급심사원'), 253, 592, 26, '#345f70', 324);
});
const makePoster2Tex = () => paintTex(448, 640, (c, w, h) => {
  c.fillStyle = '#ffd34d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fffdf2'; c.fillRect(24, 24, w - 48, h - 48);
  ['나를 아프게 하는', '관계는', '정리하세요'].forEach((s, i) => fitText(c, FHLocale.t(s), 224, 112 + i * 70, 52, '#d1343a', 372));
  // 끊어진 끈을 사이에 둔 두 사람
  c.strokeStyle = '#2b2a35'; c.fillStyle = '#2b2a35'; c.lineCap = 'round'; c.lineWidth = 13;
  for (const s of [-1, 1]) { const x = 224 + s * 112; c.beginPath(); c.arc(x, 368, 27, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x, 400); c.lineTo(x, 474); c.moveTo(x, 474); c.lineTo(x - 24, 530); c.moveTo(x, 474); c.lineTo(x + 24, 530); c.moveTo(x, 420); c.lineTo(x - s * 40, 446); c.moveTo(x, 420); c.lineTo(x + s * 30, 458); c.stroke(); }
  c.strokeStyle = '#d1343a'; c.lineWidth = 7; c.beginPath(); c.moveTo(154, 446); c.quadraticCurveTo(180, 470, 204, 448); c.moveTo(294, 446); c.quadraticCurveTo(268, 470, 246, 440); c.stroke();
  drawAgencyMark(c, 69, 588, 40); fitText(c, FHLocale.t('국가정신건강등급심사원'), 250, 588, 25, '#345f70', 316);
});
// 층계참 창문 너머: 하늘과 건물
const makeWindowTex = () => paintTex(512, 320, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6fb9e6'); gr.addColorStop(0.7, '#cfeefb'); gr.addColorStop(1, '#fff3d6'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.9)'; for (const [x, y, r] of [[96, 74, 34], [138, 66, 44], [184, 80, 32], [372, 48, 26], [404, 42, 34], [440, 54, 24]]) { g.beginPath(); g.ellipse(x, y, r * 1.3, r * 0.62, 0, 0, TAU); g.fill(); }
  const R = rng(41);
  for (let i = 0; i < 9; i++) { const bw = 44 + R() * 50, bh = 60 + R() * 110, x = i * 60 - 20; g.fillStyle = ['#8fb0bf', '#a9c1c6', '#7f9fb4', '#c2cfc9'][i % 4]; g.fillRect(x, h - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,0.55)'; for (let y = h - bh + 10; y < h - 6; y += 16) for (let q = x + 7; q < x + bw - 9; q += 14) g.fillRect(q, y, 7, 8); }
});
const makeFireBoxTex = () => paintTex(256, 320, (g, w, h) => {
  g.fillStyle = '#d23a32'; g.fillRect(0, 0, w, h); g.strokeStyle = '#8f1f1a'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
  g.fillStyle = '#f7f1e4'; g.beginPath(); g.arc(w / 2, 108, 52, 0, TAU); g.fill();
  g.fillStyle = '#d23a32'; g.beginPath(); g.moveTo(w / 2, 66); g.bezierCurveTo(w / 2 + 40, 100, w / 2 + 34, 148, w / 2, 148); g.bezierCurveTo(w / 2 - 34, 148, w / 2 - 40, 108, w / 2 - 8, 96); g.bezierCurveTo(w / 2 + 2, 88, w / 2 - 2, 76, w / 2, 66); g.fill();
  g.strokeStyle = '#8f1f1a'; g.lineWidth = 4; for (let y = 196; y < 300; y += 14) { g.beginPath(); g.moveTo(40, y); g.lineTo(w - 40, y); g.stroke(); }
});
// 현관 유리: 옅은 물빛에 비스듬한 반사, 눈높이에 뿌연 띠
const makeFilmTex = () => paintTex(128, 448, (g, w, h) => {
  g.clearRect(0, 0, w, h); g.fillStyle = 'rgba(126, 200, 212, 0.42)'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255, 255, 255, 0.5)'; g.beginPath(); g.moveTo(w * 0.2, 0); g.lineTo(w * 0.72, 0); g.lineTo(w * 0.12, h * 0.4); g.lineTo(0, h * 0.4); g.lineTo(0, h * 0.13); g.fill();
  g.beginPath(); g.moveTo(w, h * 0.62); g.lineTo(w, h * 0.78); g.lineTo(w * 0.5, h); g.lineTo(w * 0.24, h); g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.72)'; g.fillRect(0, h * 0.44, w, h * 0.1);
});
const TEX = {
  glow: makeGlowTex(), dirt: makeDirtTex(), ammo: makeAmmoTex(), blob: makeBlobTex(), face: makeCrowdFaceAtlas(), decal: makeDecalAtlas(), flash: makeFlashTex(),
  terrazzo: makeTerrazzoTex(), plaster: makePlasterTex(), step: makeStepTex(), poster: makePosterTex(), poster2: makePoster2Tex(), window: makeWindowTex(), exit: makeExitTex(), fireBox: makeFireBoxTex(), roofDoor: makeRoofDoorTex(),
  placard: [['1F', '기초 검사실'], ['2F', '자기 평가실'], ['3F', '대인관계 연구실']].map(([n, s], i) => makePlacardTex(n, s, ['#1f7f86', '#3355a8', '#b04a22'][i])),
  film: makeFilmTex(), labDoor: ['#1f8a90', '#3a62b8', '#c4572a'].map(makeLabDoorTex), floorNo: ['1F', '2F', '3F', 'RF'].map(makeFloorNoTex),
};

// ───────────────────────── 계단실 치수 ─────────────────────────
// 층마다: 층 바닥(문 있는 쪽, z+) → 왼쪽 계단으로 오름(-z) → 층계참(창문 쪽) → 오른쪽 계단으로 오름(+z) → 다음 층 바닥. 늘 오른쪽으로 돈다.
const SH = 4.08;                       // 층 높이
const SW = 2.55, GAP = 0.35;           // 벽까지 반너비, 가운데 뚫린 틈의 반너비
const RUN = 1.8, ZS = 4.4, ZN = -4.2;  // 계단 절반 길이, 문 쪽 벽, 창문 쪽 벽
const NST = 12, SLAB = 0.32, FLOORS = 3;
const RISE = SH / 2 / NST, TREAD = RUN * 2 / NST, SLOPE = SH / 2 / (RUN * 2), SLOPE_A = Math.atan(SLOPE);
const ROOF_Y = FLOORS * SH, TOP = ROOF_Y + 3.1;
const DOOR_X = 1.25, DOOR_HW = 0.62, DOOR_H = 2.12;   // 층마다 있는 연구실 문 (맨 위는 옥상 문)
const STRIPE = [0x1f8a90, 0x3a62b8, 0xc4572a, 0x1f8a90];
let AREA = 'stairs';                   // 'stairs' 계단실, 'roof' 옥상

// ───────────────────────── 빛 ─────────────────────────
// 층계참마다 천장에 형광등이 하나씩, 층마다 같은 자리에 있다. 그래서 밝기 지도 없이 바로 위 등까지의 거리로 계산한다.
const LU = {
  uAmb: { value: 0.3 }, uFlash: { value: new THREE.Vector4(0, -50, 0, 0) }, uOut: { value: 0 },
  uFogColor: { value: new THREE.Color(0x8fa6ad) }, uFogNear: { value: 6 }, uFogFar: { value: 26 }, uFogMax: { value: 0.42 },
  uDirt: { value: TEX.dirt },
};
const LIGHT_GLSL = `
uniform float uAmb; uniform vec4 uFlash; uniform float uOut;
uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uFogMax;
const float SH = ${SH.toFixed(4)};
float baseH(vec2 p) {
  if (p.y > ${RUN.toFixed(2)}) return 0.0;
  if (p.y < -${RUN.toFixed(2)}) return SH * 0.5;
  return p.x < 0.0 ? (${RUN.toFixed(2)} - p.y) * ${SLOPE.toFixed(5)} : SH * 0.5 + (p.y + ${RUN.toFixed(2)}) * ${SLOPE.toFixed(5)};
}
float upTo(float y, float c) { float d = c - y; return d - SH * floor(d / SH); }
float lamp(vec3 p, vec3 n, float dy, float z) {
  vec3 d = vec3(-p.x, dy, z - p.z); float q = dot(d, d);
  return 1.75 / (1.0 + q * 0.17) * (0.5 + 0.5 * clamp(dot(n, d) / sqrt(q + 0.001) + 0.25, 0.0, 1.0));
}
float lightAt(vec3 p, vec3 n) {
  if (uOut > 0.5) return 1.0;
  float L = lamp(p, n, upTo(p.y, SH - 0.42), 3.1) + lamp(p, n, upTo(p.y, SH * 0.5 - 0.42), -3.0);
  // 층계참 창문으로 드는 햇빛
  float wy = abs(mod(p.y - 1.5, SH) - SH * 0.5);
  L += 0.62 * exp(-(p.z + 4.2) * 0.75) * smoothstep(2.4, 0.3, wy);
  return L;
}
float lightAt(vec3 p) { return lightAt(p, vec3(0.0, 1.0, 0.0)); }
vec3 lightTint(vec3 p) { return uOut > 0.5 ? vec3(1.0) : mix(vec3(1.0, 0.965, 0.9), vec3(0.94, 1.0, 1.08), smoothstep(-1.5, -4.0, p.z)); }
float flashAt(vec3 wp) { vec3 d = wp - uFlash.xyz; return uFlash.w / (1.0 + dot(d, d) * 1.5); }
vec3 applyFog(vec3 col, vec3 wp, float L) {
  float ff = smoothstep(uFogNear, uFogFar, distance(wp, cameraPosition)) * uFogMax;
  return mix(col, uFogColor * clamp(L * 0.85, 0.3, 1.1), ff);
}
`;
const ENV_VS = `
varying vec2 vUv; varying vec3 vWP; varying vec3 vWN;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  #ifdef USE_INSTANCING
    wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  #else
    vWN = normalize(mat3(modelMatrix) * normal);
  #endif
  vWP = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
// uKind 0 벽(발밑에서 1.2m까지 층마다 다른 색 페인트, 계단에서는 비스듬히 따라 오른다) 1 바닥 2 천장·계단 밑면 3 소품
const ENV_FS = LIGHT_GLSL + `
uniform sampler2D map; uniform vec3 uTint; uniform float uKind; uniform float uDirtAmt; uniform float uGain; uniform vec3 uBand[4];
uniform sampler2D uDirt;
varying vec2 vUv; varying vec3 vWP; varying vec3 vWN;
void main() {
  vec3 alb = texture2D(map, vUv).rgb * uTint;
  vec2 duv = abs(vWN.y) > 0.5 ? vWP.xz * 0.16 : vec2(vWP.x + vWP.z, vWP.y * 1.3) * 0.13;
  float dirt = mix(1.0 - uDirtAmt, 1.0 + uDirtAmt * 0.35, texture2D(uDirt, duv).r);
  vec3 n = normalize(vWN);
  float L = lightAt(vWP, n);
  if (uKind < 0.5) {
    // 맨 위층 위로는 더 올라가는 계단이 없으니 띠도 없다
    float hh = vWP.y - baseH(vWP.xz) + 0.02, k = min(floor(hh / SH), vWP.z > ${(RUN - 0.01).toFixed(2)} ? ${FLOORS.toFixed(1)} : ${(FLOORS - 1).toFixed(1)}), h = hh - k * SH;
    int i = int(clamp(k, 0.0, 3.0));
    float w = fwidth(h);
    alb = mix(alb * uBand[i], alb, smoothstep(1.2 - w, 1.2 + w, h));
    alb = mix(alb, vec3(0.99, 0.95, 0.82), smoothstep(w, 0.0, abs(h - 1.215) - 0.022));
    alb = mix(vec3(0.16, 0.15, 0.17), alb, smoothstep(0.115 - w, 0.115 + w, h));
    L *= mix(0.62, 1.0, smoothstep(0.0, 0.5, h));
    L *= mix(0.66, 1.0, smoothstep(0.0, 0.45, abs(SH - ${SLAB.toFixed(2)} - h)));
  } else if (uKind > 1.5 && uKind < 2.5) {
    L = 0.34 + L * 0.42;
  }
  // 등 바로 밑에서도 하얗게 날아가지 않게 눌러 준다
  L = 1.16 * (1.0 - exp(-1.2 * (L * uGain + uAmb))) + flashAt(vWP);
  vec3 col = alb * dirt * L * lightTint(vWP);
  col = applyFog(col, vWP, L);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;
const WHITE_TEX = (() => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; t.colorSpace = THREE.SRGBColorSpace; return t; })();
const BAND = STRIPE.map((c) => new THREE.Color(c));
function envMat(o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: Object.assign({
      map: { value: o.map || WHITE_TEX }, uTint: { value: new THREE.Color(o.color === undefined ? 0xffffff : o.color) }, uBand: { value: BAND },
      uKind: { value: o.kind || 0 }, uDirtAmt: { value: o.dirt === undefined ? 0.16 : o.dirt }, uGain: { value: o.gain === undefined ? 1 : o.gain },
    }, LU),
    vertexShader: ENV_VS, fragmentShader: ENV_FS, side: o.side || THREE.FrontSide,
  });
  return m;
}

// 사람·소품용 툰 재질에 같은 빛과 안개를 넣는다
function patchLit(mat, key, outline = false, extra = null) {
  mat.onBeforeCompile = (sh) => {
    if (extra) extra(sh);
    Object.assign(sh.uniforms, LU);
    if (outline) { sh.uniforms.uPx = OUTLINE.px; sh.uniforms.uRes = OUTLINE.res; }
    let vs = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;' + (outline ? '\nuniform float uPx;\nuniform vec2 uRes;' : ''));
    vs = vs.replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 w4 = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          w4 = instanceMatrix * w4;
        #endif
        vWP2 = (modelMatrix * w4).xyz; }` + (outline ? `
      { vec3 oN = normal;
        #ifdef USE_INSTANCING
          oN = mat3(instanceMatrix) * oN;
        #endif
        vec3 oV = normalize(normalMatrix * oN);
        vec2 oD = oV.xy; float oL = length(oD);
        oD = oL > 0.0001 ? oD / oL : vec2(0.0);
        gl_Position.xy += oD * uPx * 2.0 / uRes * gl_Position.w; }` : ''));
    sh.vertexShader = vs;
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP2;\n' + LIGHT_GLSL)
      .replace('#include <opaque_fragment>', `float Lc = lightAt(vWP2) + uAmb * (1.0 - uOut) + flashAt(vWP2);
        outgoingLight = applyFog(outgoingLight * ${outline ? 'min(Lc, 1.0)' : 'Lc * lightTint(vWP2)'}, vWP2, Lc);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
function makeGradient(stops) {
  const d = new Uint8Array(stops.length * 4);
  stops.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(d, stops.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
const GRAD = makeGradient([118, 196, 255]);
function toonLit(color, extra = {}, key = 'toonlit') { return patchLit(new THREE.MeshToonMaterial({ color, gradientMap: GRAD, ...extra }), key); }
const OUT_LIT = patchLit(new THREE.MeshBasicMaterial({ color: 0x221a2b, side: THREE.BackSide }), 'outline-lit', true);

// 사람을 비추는 빛 (벽은 밝기 지도만 쓰고 이 빛은 툰 재질만 받는다)
const hemi = new THREE.HemisphereLight(0xffffff, 0x8f7a46, 1.35);
scene.add(hemi);
const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
scene.add(keyLight, keyLight.target);


// ── 면 쌓기 ──
class GB {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; this.c = 0; }
  quad(a, b, c, d, n, ua, ub, uc, ud) {
    for (const v of [a, b, c, d]) this.p.push(v[0], v[1], v[2]);
    for (let k = 0; k < 4; k++) this.n.push(n[0], n[1], n[2]);
    for (const uv of [ua, ub, uc, ud]) this.u.push(uv[0], uv[1]);
    const o = this.c; this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); this.c += 4;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}
function flatUp(gb, x0, x1, z0, z1, y, us, vs, ox = 0, oz = 0) {
  gb.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [0, 1, 0], [(x0 + ox) * us, -(z1 + oz) * vs], [(x1 + ox) * us, -(z1 + oz) * vs], [(x1 + ox) * us, -(z0 + oz) * vs], [(x0 + ox) * us, -(z0 + oz) * vs]);
}
function flatDown(gb, x0, x1, z0, z1, y, us, vs, ox = 0, oz = 0) {
  gb.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [0, -1, 0], [(x0 + ox) * us, (z0 + oz) * vs], [(x1 + ox) * us, (z0 + oz) * vs], [(x1 + ox) * us, (z1 + oz) * vs], [(x0 + ox) * us, (z1 + oz) * vs]);
}
// 고정 좌표 f에 선 벽 한 장. nrm: 면이 바라보는 쪽 (n:-z s:+z w:-x e:+x), [a,b] 구간
function wallFace(gb, nrm, f, a, b, y0, y1, us = 1, vs = 1) {
  if (nrm === 'n') gb.quad([b, y0, f], [a, y0, f], [a, y1, f], [b, y1, f], [0, 0, -1], [-b * us, y0 * vs], [-a * us, y0 * vs], [-a * us, y1 * vs], [-b * us, y1 * vs]);
  else if (nrm === 's') gb.quad([a, y0, f], [b, y0, f], [b, y1, f], [a, y1, f], [0, 0, 1], [a * us, y0 * vs], [b * us, y0 * vs], [b * us, y1 * vs], [a * us, y1 * vs]);
  else if (nrm === 'e') gb.quad([f, y0, b], [f, y0, a], [f, y1, a], [f, y1, b], [1, 0, 0], [-b * us, y0 * vs], [-a * us, y0 * vs], [-a * us, y1 * vs], [-b * us, y1 * vs]);
  else gb.quad([f, y0, a], [f, y0, b], [f, y1, b], [f, y1, a], [-1, 0, 0], [a * us, y0 * vs], [b * us, y0 * vs], [b * us, y1 * vs], [a * us, y1 * vs]);
}


// 가까이서 움직이는 것들(사람·피·탄피·탄약·길 화살표)은 한 묶음에 담아 계단실에서 옥상으로 통째로 옮긴다
const NEAR = new THREE.Group(); scene.add(NEAR);
// 광장 (esteem-plaza.js)
const OVG = $('over2d').getContext('2d');
const PZA = makePlaza({ renderer, OUTLINE, camera, ctx: OVG, crowdAtlas: TEX.face, FACE_OFF, drawAgencyMark, playCue });

// ───────────────────────── 계단실 ─────────────────────────
// 가장 가까운 층의 발밑 높이. 같은 자리에 층이 여럿 겹쳐 있어서 지금 높이(y)로 어느 층인지 가른다
function baseH(x, z) {
  if (z > RUN) return 0;
  if (z < -RUN) return SH / 2;
  return x < 0 ? (RUN - z) * SLOPE : SH / 2 + (z + RUN) * SLOPE;
}
function floorAt(x, z, y) {
  if (AREA === 'roof') return PZA.ROOF.y;
  const h = baseH(x, z), k = clamp(Math.round((y - h) / SH), 0, z > RUN ? FLOORS : FLOORS - 1);
  return h + k * SH;
}
// 실제로 밟히는 단 높이 (핏자국·탄피·쓰러진 사람)
function stepAt(x, z, y) {
  const f = floorAt(x, z, y);
  if (AREA === 'roof' || z > RUN || z < -RUN) return f;
  const d = x < 0 ? RUN - z : z + RUN, i = Math.min(NST, Math.floor(d / TREAD + 1e-4));
  return f - d * SLOPE + i * RISE;
}
// 계단이면 내리막 쪽 (z 방향 +1 / -1), 평지면 0
function downhill(x, z) { return AREA === 'roof' || z > RUN || z < -RUN ? 0 : x < 0 ? 1 : -1; }
// 계단실을 따라 올라온 만큼. 층 바닥 → 왼쪽 계단 → 층계참 → 오른쪽 계단이 저마다 1, 한 층이 4. 1층 바닥은 -1~0, 옥상 문 앞은 11~12
function pathS(x, z, y) {
  const k = Math.round((y - baseH(x, z)) / SH);
  if (z > RUN) return 4 * k - 1 + clamp((SW - x) / (2 * SW), 0, 1);
  if (z < -RUN) return 4 * k + 1 + clamp((x + SW) / (2 * SW), 0, 1);
  return x < 0 ? 4 * k + (RUN - z) / (2 * RUN) : 4 * k + 2 + (z + RUN) / (2 * RUN);
}
// 가운데 길 위의 자리 (d: 1층 바닥 한가운데에서 걸어온 m). 층계참에서는 반원을 그리며 돈다
const LANE = 1.45, ARC = Math.PI * LANE, LAP = 2 * (2 * RUN + ARC), GOAL_D = FLOORS * LAP;
function laneAt(d, out) {
  // 0: 층 바닥 반원의 한가운데 (0, RUN+LANE)
  let e = ((d + ARC / 2) % LAP + LAP) % LAP;
  const k = Math.floor((d + ARC / 2) / LAP);
  if (e < ARC) { const a = e / LANE; out.x = Math.cos(a) * LANE; out.z = RUN + Math.sin(a) * LANE; out.y = k * SH; out.dx = -Math.sin(a); out.dz = Math.cos(a); out.up = 0; return out; }
  e -= ARC;
  if (e < 2 * RUN) { out.x = -LANE; out.z = RUN - e; out.y = k * SH + e * SLOPE; out.dx = 0; out.dz = -1; out.up = 1; return out; }
  e -= 2 * RUN;
  if (e < ARC) { const a = e / LANE; out.x = -Math.cos(a) * LANE; out.z = -RUN - Math.sin(a) * LANE; out.y = k * SH + SH / 2; out.dx = Math.sin(a); out.dz = -Math.cos(a); out.up = 0; return out; }
  e -= ARC;
  out.x = LANE; out.z = -RUN + e; out.y = k * SH + SH / 2 + e * SLOPE; out.dx = 0; out.dz = 1; out.up = 1; return out;
}
function laneD(x, z, y) {
  const k = Math.round((y - baseH(x, z)) / SH);
  if (z > RUN) return k * LAP - ARC / 2 + clamp(Math.atan2(z - RUN, x), 0, Math.PI) * LANE;
  if (z < -RUN) return k * LAP + ARC / 2 + 2 * RUN + clamp(Math.atan2(-RUN - z, -x), 0, Math.PI) * LANE;
  return x < 0 ? k * LAP + ARC / 2 + RUN - z : k * LAP + ARC * 1.5 + 2 * RUN + z + RUN;
}

// ── 막힌 면 (총알·시야): 층 바닥과 계단 판. 기운 판은 기운 만큼 펴서 상자로 본다 ──
const SLABS = [];
function slab(x0, x1, z0, z1, top, m = 0, th = SLAB, kind = 'floor') { SLABS.push({ x0, x1, z0, z1, m, c: top, th, kind, off: false }); return SLABS[SLABS.length - 1]; }
const RAY = { t: 0, nx: 0, ny: 0, nz: 0, hit: false, surf: '' };
function rayWalls(ox, oy, oz, dx, dy, dz, maxT) {
  let best = maxT, nx = 0, ny = 0, nz = 0, surf = '';
  const list = AREA === 'roof' ? DECK_BOXES : SLABS;
  for (const s of list) {
    if (s.off) continue;
    // 면을 따라 펴면 y - m·z 가 평평한 상자가 된다
    const of = oy - s.m * oz, df = dy - s.m * dz;
    let t0 = 0, t1 = best, ax = -1, sg = 0;
    let a, b, q;
    if (Math.abs(dx) < 1e-9) { if (ox < s.x0 || ox > s.x1) continue; } else { a = (s.x0 - ox) / dx; b = (s.x1 - ox) / dx; q = -1; if (a > b) { const w = a; a = b; b = w; q = 1; } if (a > t0) { t0 = a; ax = 0; sg = q; } if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (Math.abs(dz) < 1e-9) { if (oz < s.z0 || oz > s.z1) continue; } else { a = (s.z0 - oz) / dz; b = (s.z1 - oz) / dz; q = -1; if (a > b) { const w = a; a = b; b = w; q = 1; } if (a > t0) { t0 = a; ax = 2; sg = q; } if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (Math.abs(df) < 1e-9) { if (of < s.c - s.th || of > s.c) continue; } else { a = (s.c - s.th - of) / df; b = (s.c - of) / df; q = -1; if (a > b) { const w = a; a = b; b = w; q = 1; } if (a > t0) { t0 = a; ax = 1; sg = q; } if (b < t1) t1 = b; if (t0 > t1) continue; }
    if (ax < 0 || t0 < 1e-4 || t0 >= best) continue;
    best = t0; nx = ax === 0 ? sg : 0; nz = ax === 2 ? sg : 0; ny = ax === 1 ? sg : 0;
    if (ax === 1 && s.m) { const l = Math.hypot(1, s.m); ny = sg / l; nz = -sg * s.m / l; }
    surf = ax === 1 ? (sg > 0 ? 'floor' : 'ceil') : s.kind === 'floor' ? 'wall' : s.kind;
  }
  if (AREA !== 'roof') {
    // 바깥벽
    if (Math.abs(dx) > 1e-9) { const t = ((dx > 0 ? SW : -SW) - ox) / dx; if (t > 1e-4 && t < best) { best = t; nx = dx > 0 ? -1 : 1; ny = nz = 0; surf = 'wall'; } }
    if (Math.abs(dz) > 1e-9) {
      const t = ((dz > 0 ? ZS : ZN) - oz) / dz;
      if (t > 1e-4 && t < best && !(dz > 0 && doorGap(ox + dx * t, oy + dy * t))) { best = t; nz = dz > 0 ? -1 : 1; nx = ny = 0; surf = 'wall'; }
    }
  }
  RAY.t = best; RAY.hit = !!surf; RAY.nx = nx; RAY.ny = ny; RAY.nz = nz; RAY.surf = surf;
  return RAY;
}
function losClear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz);
  if (L < 1e-4) return true;
  rayWalls(ax, ay, az, dx / L, dy / L, dz / L, L);
  return RAY.t >= L - 0.02;
}
// ── 걷다가 막히는 곳: 바깥벽, 가운데 난간, 맨 아래·맨 위의 막힌 계단 자리 ──
function pushRect(p, r, x0, x1, z0, z1) {
  const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
  if (d2 >= r * r) return false;
  if (d2 < 1e-10) {
    const l = p.x - x0, rr = x1 - p.x, t = p.z - z0, b = z1 - p.z, m = Math.min(l, rr, t, b);
    if (m === l) p.x = x0 - r; else if (m === rr) p.x = x1 + r; else if (m === t) p.z = z0 - r; else p.z = z1 + r;
  } else { const d = Math.sqrt(d2), k = (r - d) / d; p.x += dx * k; p.z += dz * k; }
  return true;
}
function collideCircle(p, r) {
  if (AREA === 'roof') {
    const R = PZA.ROOF, w = 7.9;
    p.x = clamp(p.x, R.x - w + r, R.x + w - r); p.z = clamp(p.z, R.z + 0.12 + r, R.z + 8.4 - r);
    for (let i = 0; i < 2; i++) for (const b of DECK_BOXES) if (b.solid && !b.off) pushRect(p, r, b.x0, b.x1, b.z0, b.z1);
    return;
  }
  p.x = clamp(p.x, r - SW, SW - r);
  if (p.z < ZN + r) p.z = ZN + r;
  if (p.z > ZS - r) {
    // 열린 문으로 드나드는 사람 (나는 올라갈 때 옥상 문만. 1층 현관으로 나가는 것은 entTick 이 받는다)
    const d = DOORS.find((q) => Math.abs(q.y - p.y) < 0.6);
    if (p !== PL && ENT.a > 0.5 && p.y < 0.6 && Math.abs(p.x - ENT.x) < ENT.hw) { p.x = clamp(p.x, ENT.x - ENT.hw + r, ENT.x + ENT.hw - r); p.z = Math.min(p.z, ZS + 1.5); }
    else if (!(d && d.a > 0.7 && (p !== PL || (d.roof && !G.down)) && Math.abs(p.x - DOOR_X) < DOOR_HW)) p.z = ZS - r;
    else { p.x = clamp(p.x, DOOR_X - DOOR_HW + r, DOOR_X + DOOR_HW - r); p.z = Math.min(p.z, ZS + 1.5); }
  }
  pushRect(p, r, -GAP, GAP, -RUN - 0.06, RUN + 0.06);
  if (p.z < RUN + r && p.z > 0) {
    if (p.x > 0 && p.y < 0.6) p.z = RUN + r;                    // 1층: 오른쪽은 계단 밑 창고
    if (p.x < 0 && p.y > ROOF_Y - 0.4) p.z = RUN + r;           // 맨 위: 더 올라가는 계단이 없다
  }
}
// 사람이 걸어갈 방향: 곧장 갈 수 있으면 곧장, 아니면 계단실을 돌아서
const _dir = { x: 0, z: 0, direct: false };
function crossRail(ax, az, bx, bz) {
  // 두 점을 잇는 선이 가운데 난간을 가로지르는지
  const x0 = -GAP - 0.2, x1 = GAP + 0.2, z0 = -RUN - 0.22, z1 = RUN + 0.22;
  let t0 = 0, t1 = 1;
  for (const [o, d, lo, hi] of [[ax, bx - ax, x0, x1], [az, bz - az, z0, z1]]) {
    if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; }
    let a = (lo - o) / d, b = (hi - o) / d; if (a > b) { const q = a; a = b; b = q; }
    t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
  }
  return true;
}
function navDir(p) {
  const dx = PL.x - p.x, dz = PL.z - p.z, L = Math.hypot(dx, dz) || 1;
  _dir.x = dx / L; _dir.z = dz / L; _dir.direct = true;
  if (AREA === 'roof') return _dir;
  if (p.z > ZS - 0.3) { const tx = (p.y < 0.6 && p.x < 0 ? ENT.x : DOOR_X) - p.x, tz = ZS - 0.9 - p.z, l = Math.hypot(tx, tz) || 1; _dir.x = tx / l; _dir.z = tz / l; _dir.direct = false; return _dir; }   // 문에서 막 나오는 사람
  const s = pathS(p.x, p.z, p.y), ds = PL.s - s;
  if (Math.abs(ds) < 2.1 && !crossRail(p.x, p.z, PL.x, PL.z)) return _dir;
  _dir.direct = false;
  const up = ds > 0 ? 1 : -1, w = LANE + p.lane;
  if (p.z <= RUN && p.z >= -RUN) {
    // 계단: 자기 줄을 지키며 위로 또는 아래로
    const side = p.x < 0 ? -1 : 1;
    _dir.x = clamp((side * w - p.x) * 1.4, -0.7, 0.7); _dir.z = side * up;
  } else {
    // 층계참·층 바닥: 난간 끝을 가운데에 두고 돈다 (올라가는 쪽은 언제나 위에서 보아 시계 방향)
    const cz = p.z > 0 ? RUN : -RUN, rx = p.x, rz = p.z - cz, r = Math.hypot(rx, rz) || 0.01, k = clamp((w - r) * 1.6, -0.8, 0.8);
    _dir.x = -rz / r * up + rx / r * k; _dir.z = rx / r * up + rz / r * k;
  }
  const l = Math.hypot(_dir.x, _dir.z) || 1; _dir.x /= l; _dir.z /= l;
  return _dir;
}

// ───────────────────────── 외로운 사람들 ─────────────────────────
const C = { HIP_Y: 0.52, TORSO_H: 0.39, HEAD_R: 0.3, HEAD_UP: 0.262, SH_X: 0.2, SH_Y: 0.33, UARM: 0.19, FARM: 0.17, HIP_X: 0.095, THIGH: 0.22, SHIN: 0.22 };
const MAXA = 34, MAXD = 90;
const G3 = {
  sphere: (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h),
  ell: (sx, sy, sz, w = 16, h = 12) => { const g = new THREE.SphereGeometry(1, w, h); g.scale(sx, sy, sz); return g; },
  cap: (r, len, rs = 12) => new THREE.CapsuleGeometry(r, len, 5, rs),
};
function mergeGeos(geos) {
  let vc = 0, ic = 0;
  for (const g of geos) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = new Uint32Array(ic);
  let vo = 0, io = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos[(vo + i) * 3] = p.getX(i); pos[(vo + i) * 3 + 1] = p.getY(i); pos[(vo + i) * 3 + 2] = p.getZ(i);
      nor[(vo + i) * 3] = n.getX(i); nor[(vo + i) * 3 + 1] = n.getY(i); nor[(vo + i) * 3 + 2] = n.getZ(i);
      if (u) { uv[(vo + i) * 2] = u.getX(i); uv[(vo + i) * 2 + 1] = u.getY(i); }
    }
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; io += g.index.count; }
    else { for (let i = 0; i < p.count; i++) idx[io + i] = vo + i; io += p.count; }
    vo += p.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  m.computeBoundingSphere();
  return m;
}
function headGeo(r, ws = 28, hs = 20) {
  const front = new THREE.SphereGeometry(r, ws, hs, 0, Math.PI);
  const back = new THREE.SphereGeometry(r, ws, hs, Math.PI, Math.PI);
  const fp = front.attributes.position, fu = front.attributes.uv;
  for (let i = 0; i < fp.count; i++) fu.setXY(i, 0.5 + fp.getX(i) / (2 * r) * 0.98, 0.5 + fp.getY(i) / (2 * r) * 0.98);
  const bu = back.attributes.uv;
  for (let i = 0; i < bu.count; i++) bu.setXY(i, 0.03, 0.97);
  return mergeGeos([front, back]);
}
function noisify(g, amt, f1, f2) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 1 + amt * Math.sin(x * f1 + y * 13.1) * Math.cos(z * f2 - y * 7.7);
    p.setXYZ(i, x * n, y * n, z * n);
  }
  g.computeVertexNormals();
  return g;
}
function crowdHairGeo(r) {
  const parts = [];
  const back = new THREE.SphereGeometry(r * 1.06, 20, 12, Math.PI / 2 + 1.0, TAU - 2.0, 0, Math.PI * 0.6);
  const front = new THREE.SphereGeometry(r * 1.07, 10, 6, Math.PI / 2 - 1.02, 2.04, 0, Math.PI * 0.27);
  noisify(back, 0.04, 31, 27); noisify(front, 0.035, 29, 23);
  parts.push(back, front);
  for (const [a, h, tilt] of [[-0.5, 0.55, 0.22], [-0.18, 0.62, 0.0], [0.15, 0.6, -0.15], [0.48, 0.52, 0.3]]) {
    const st = G3.ell(0.055, 0.12, 0.045, 8, 5);
    st.rotateZ(tilt); st.rotateX(-0.35);
    st.translate(Math.sin(a) * r * 0.82, r * h, Math.cos(a) * r * 0.86);
    parts.push(st);
  }
  for (const [x, z, rz] of [[0.04, -0.05, -0.5], [-0.07, 0.02, 0.6], [0.09, 0.05, -0.2]]) {
    const c = new THREE.ConeGeometry(0.045, 0.14, 5); c.rotateZ(rz); c.translate(x, r * 1.05, z); parts.push(c);
  }
  for (const sx of [-1, 1]) { const e = G3.ell(0.06, 0.1, 0.09, 8, 5); e.translate(sx * r * 0.93, r * 0.05, -0.02); parts.push(e); }
  const m = mergeGeos(parts);
  m.translate(0, C.HEAD_UP, 0);
  return m;
}
const CROWD_GEO = (() => {
  const torso = new THREE.CapsuleGeometry(0.17, 0.11, 5, 14); torso.scale(1.18, 1, 0.8); torso.translate(0, 0.195, 0);
  const pelvis = G3.ell(0.182, 0.12, 0.135, 14, 8);
  const head = headGeo(C.HEAD_R, 30, 22); head.translate(0, C.HEAD_UP, 0);
  const hair = crowdHairGeo(C.HEAD_R);
  const cap10 = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);
  const uarm = cap10(0.062, 0.12); uarm.translate(0, -0.1, 0);
  const farm = cap10(0.056, 0.1); farm.translate(0, -0.088, 0);
  const hand = G3.sphere(0.066, 12, 8); hand.translate(0, -0.035, 0);
  const thigh = cap10(0.083, 0.08); thigh.translate(0, -0.1, 0);
  const shin = cap10(0.073, 0.1); shin.translate(0, -0.1, 0);
  const shoe = G3.ell(0.078, 0.052, 0.125, 10, 7); shoe.translate(0, -0.03, 0.04);
  return { torso, pelvis, head, hair, uarm, farm, hand, thigh, shin, shoe };
})();
const CROWD_COLORS = {
  shirt: ['#e0474f', '#f08a2c', '#4fae4c', '#25a39d', '#3a7cd6', '#7a58d0', '#d1559c', '#8a8794', '#34456a', '#9c5530', '#2f2d3a', '#c95b2e', '#5b8f3a', '#ffffff'],
  pants: ['#2c3a5c', '#393a42', '#6a6e78', '#7a6a50', '#232630', '#4a5c7c'],
  shoe: ['#f1f1f1', '#2a2a2e', '#c44a3a', '#6b7888', '#e7d9bf'],
  hair: ['#1d181b', '#2b211b', '#3c2a1f', '#55392a', '#141414', '#4a3b33'],
  skin: ['#f6d0b2', '#eec09c', '#e2ac88', '#f8dac4', '#d69f7c', '#f3c9a6'],
};
const PART_DEFS = [
  ['torso', 'torso', 'shirt', 'torso'], ['pelvis', 'pelvis', 'pants', 'hips'],
  ['head', 'head', 'skin', 'neck'], ['hair', 'hair', 'hair', 'neck'],
  ['uarmL', 'uarm', 'shirt', 'shL'], ['uarmR', 'uarm', 'shirt', 'shR'],
  ['farmL', 'farm', 'shirt', 'elL'], ['farmR', 'farm', 'shirt', 'elR'],
  ['handL', 'hand', 'skin', 'wrL'], ['handR', 'hand', 'skin', 'wrR'],
  ['thighL', 'thigh', 'pants', 'hipL'], ['thighR', 'thigh', 'pants', 'hipR'],
  ['shinL', 'shin', 'pants', 'knL'], ['shinR', 'shin', 'pants', 'knR'],
  ['shoeL', 'shoe', 'shoe', 'anL'], ['shoeR', 'shoe', 'shoe', 'anR'],
];
const crowdMat = toonLit(0xffffff, {}, 'crowd-lit');
const crowdHeadMat = patchLit(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRAD, map: TEX.face }), 'crowd-head-lit', false, (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 aFace;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = vMapUv * vec2(1.0 / 3.0, 0.5) + aFace;\n#endif');
});
function makeCrowdSet(max, face, geos = CROWD_GEO, parent = NEAR) {
  const set = { parts: [], max, count: 0 };
  const hg = geos.head.clone();
  const af = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2);
  af.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < max; i++) af.setXY(i, FACE_OFF[face][0], FACE_OFF[face][1]);
  hg.setAttribute('aFace', af);
  set.aFace = af;
  for (const [name, geoKey, kind, node] of PART_DEFS) {
    const geo = name === 'head' ? hg : geos[geoKey];
    const m = new THREE.InstancedMesh(geo, name === 'head' ? crowdHeadMat : crowdMat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < max; i++) m.setMatrixAt(i, _zeroM);
    m.setColorAt(0, _white);
    m.count = 0; m.frustumCulled = false;
    const o = new THREE.InstancedMesh(geo, OUT_LIT, max);
    o.instanceMatrix = m.instanceMatrix;
    o.count = 0; o.frustumCulled = false;
    parent.add(m, o);
    set.parts.push({ name, m, o, node, kind });
  }
  return set;
}
const CA = makeCrowdSet(MAXA, 0);
// 쓰러진 몸을 바닥 모양대로 눕힐 때 쓰는 조각마다의 가운데. 머리는 바닥에 파묻히지 않게 제 반지름만큼 떠 있어야 한다
CROWD_GEO.head.computeBoundingSphere();
for (const q of CA.parts) { const up = q.node === 'neck'; if (!up) q.m.geometry.computeBoundingSphere(); const b = (up ? CROWD_GEO.head : q.m.geometry).boundingSphere; q.mid = b.center.clone(); q.min = up ? b.radius * 0.82 : 0; }
const CD = makeCrowdSet(MAXD, 3, PZA.lowGeo);
function setSetCount(set, n) { set.count = n; for (const part of set.parts) { part.m.count = n; part.o.count = n; } }

// 정신건강 책 (넷 중 하나가 들고 있음)
function makeCareBookTex() {
  const c = cnv(1024, 512), g = c.getContext('2d');
  const colors = ['#376da8', '#637d58'];
  for (let k = 0; k < 2; k++) {
    const x = k * 512, color = colors[k];
    g.fillStyle = color; g.fillRect(x, 0, 512, 512);
    g.fillStyle = '#f9f5e8'; g.fillRect(x + 12, 12, 232, 488);
    g.fillStyle = color; g.fillRect(x + 12, 12, 17, 488);
    g.textAlign = 'center'; g.fillStyle = '#1e2a35';
    g.font = '900 51px "Noto Sans KR", "Malgun Gothic", sans-serif';
    (k === 0 ? [FHLocale.t('마음'), FHLocale.t('건강')] : [FHLocale.t('건강한'), FHLocale.t('관계')]).forEach((line, j) => g.fillText(line, x + 136, 171 + j * 69, 195));
    g.strokeStyle = color; g.lineWidth = 5; g.beginPath(); g.arc(x + 135, 351, 36, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(x + 117, 352); g.quadraticCurveTo(x + 135, 375, x + 153, 352); g.stroke();
    g.fillStyle = color; g.fillRect(x + 57, 442, 155, 6);
    g.fillStyle = '#f1eadc'; g.fillRect(x + 256, 256, 256, 256);
    g.strokeStyle = '#c9bcab'; g.lineWidth = 2;
    for (let y = 263; y < 512; y += 12) { g.beginPath(); g.moveTo(x + 256, y); g.lineTo(x + 512, y); g.stroke(); }
  }
  return texOf(c);
}
const bookTex = makeCareBookTex();
const bookGeo = new THREE.BoxGeometry(0.265, 0.355, 0.065);
{
  const uv = bookGeo.attributes.uv;
  for (let face = 0; face < 6; face++) for (let j = 0; j < 4; j++) {
    const i = face * 4 + j, u = uv.getX(i), v = uv.getY(i);
    if (face === 4) uv.setXY(i, 0.02 + u * 0.22, 0.02 + v * 0.96);
    else if (face === 5) uv.setXY(i, 0.26 + u * 0.22, 0.52 + v * 0.46);
    else uv.setXY(i, 0.26 + u * 0.23, 0.02 + v * 0.46);
  }
  bookGeo.setAttribute('aBook', new THREE.InstancedBufferAttribute(new Float32Array(MAXA), 1));
}
const bookMat = patchLit(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: GRAD, map: bookTex }), 'book-lit', false, (sh) => {
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float aBook;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv.x += aBook * 0.5;\n#endif');
});
const books = new THREE.InstancedMesh(bookGeo, bookMat, MAXA);
books.instanceMatrix.setUsage(THREE.DynamicDrawUsage); books.frustumCulled = false; books.count = MAXA;
for (let i = 0; i < MAXA; i++) books.setMatrixAt(i, _zeroM);
const booksO = new THREE.InstancedMesh(bookGeo, OUT_LIT, MAXA); booksO.instanceMatrix = books.instanceMatrix; booksO.frustumCulled = false; booksO.count = MAXA;
NEAR.add(books, booksO);
const _bookLocal = new THREE.Matrix4(), _bookRot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.22), _bookPos = new THREE.Vector3(), _bookScale = new THREE.Vector3(1, 1, 1);

// 발밑 그림자
const blobMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({ map: { value: TEX.blob } }, LU), transparent: true, depthWrite: false,
  vertexShader: `varying vec2 vUv; varying vec3 vWP; void main(){ vUv = uv; vec4 wp = modelMatrix * instanceMatrix * vec4(position,1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: LIGHT_GLSL + `uniform sampler2D map; varying vec2 vUv; varying vec3 vWP; void main(){ float a = texture2D(map, vUv).r * (uOut > 0.5 ? 0.42 : 0.5); gl_FragColor = vec4(0.0, 0.0, 0.0, a); }`,
  polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
});
const blobGeo = new THREE.PlaneGeometry(0.95, 0.95); blobGeo.rotateX(-Math.PI / 2);
const blobs = new THREE.InstancedMesh(blobGeo, blobMat, MAXA);
blobs.frustumCulled = false; blobs.count = MAXA; for (let i = 0; i < MAXA; i++) blobs.setMatrixAt(i, _zeroM);
NEAR.add(blobs);

// 리그
function mkNode(parent, x, y, z, order) { const n = new THREE.Object3D(); n.position.set(x, y, z); if (order) n.rotation.order = order; if (parent) parent.add(n); return n; }
function buildRig(D) {
  const R = {};
  R.root = mkNode(null, 0, 0, 0, 'YXZ');
  R.hips = mkNode(R.root, 0, D.HIP_Y, 0);
  R.torso = mkNode(R.hips, 0, 0.03, 0, 'YXZ');
  R.neck = mkNode(R.torso, 0, D.TORSO_H, 0, 'YXZ');
  R.shL = mkNode(R.torso, D.SH_X, D.SH_Y, 0, 'YXZ'); R.shR = mkNode(R.torso, -D.SH_X, D.SH_Y, 0, 'YXZ');
  R.elL = mkNode(R.shL, 0, -D.UARM, 0, 'XYZ'); R.elR = mkNode(R.shR, 0, -D.UARM, 0, 'XYZ');
  R.wrL = mkNode(R.elL, 0, -D.FARM, 0); R.wrR = mkNode(R.elR, 0, -D.FARM, 0);
  R.hipL = mkNode(R.hips, D.HIP_X, 0, 0, 'YXZ'); R.hipR = mkNode(R.hips, -D.HIP_X, 0, 0, 'YXZ');
  R.knL = mkNode(R.hipL, 0, -D.THIGH, 0); R.knR = mkNode(R.hipR, 0, -D.THIGH, 0);
  R.anL = mkNode(R.knL, 0, -D.SHIN, 0); R.anR = mkNode(R.knR, 0, -D.SHIN, 0);
  return R;
}
const CR = buildRig(C);
const P = { RP: 0, RR: 1, HY: 2, SX: 3, SY: 4, SZ: 5, HX: 6, HW: 7, HZ: 8, LSX: 9, LSY: 10, LSZ: 11, LEX: 12, LEZ: 13, RSX: 14, RSY: 15, RSZ: 16, REX: 17, REZ: 18, LHX: 19, LHZ: 20, LKX: 21, RHX: 22, RHZ: 23, RKX: 24, LIFT: 25 };
const NPOSE = 26;
function applyRig(R, pose, x, y, z, yaw) {
  R.root.position.set(x, y + pose[P.LIFT], z);
  R.root.rotation.set(pose[P.RP], yaw, pose[P.RR]);
  R.hips.position.y = pose[P.HY];
  R.torso.rotation.set(pose[P.SX], pose[P.SY], pose[P.SZ]);
  R.neck.rotation.set(pose[P.HX], pose[P.HW], pose[P.HZ]);
  R.shL.rotation.set(pose[P.LSX], pose[P.LSY], pose[P.LSZ]);
  R.shR.rotation.set(pose[P.RSX], pose[P.RSY], pose[P.RSZ]);
  R.elL.rotation.set(pose[P.LEX], 0, pose[P.LEZ]);
  R.elR.rotation.set(pose[P.REX], 0, pose[P.REZ]);
  R.hipL.rotation.set(pose[P.LHX], 0, pose[P.LHZ]);
  R.hipR.rotation.set(pose[P.RHX], 0, pose[P.RHZ]);
  R.knL.rotation.set(pose[P.LKX], 0, 0);
  R.knR.rotation.set(pose[P.RKX], 0, 0);
  R.root.updateMatrixWorld(true);
}

// ── 사람 ──
const persons = [];       // 인스턴스 칸 번호 = 배열 번호
const live = [];
const freeA = [];
let highA = 0;
const F_KEYS_F = ['f_F1', 'f_F2', 'f_F3', 'f_F4', 'f_F5'], F_KEYS_M = ['f_M2', 'f_M3', 'f_M4', 'f_M5'];
const G_KEYS = ['g_F1', 'g_F3', 'g_F5', 'g_M2', 'g_M4'];
function allocAlive() {
  if (freeA.length) return freeA.pop();
  if (highA < MAXA) { const i = highA++; setSetCount(CA, highA); return i; }
  return -1;
}
function freeAlive(i) { for (const part of CA.parts) part.m.setMatrixAt(i, _zeroM); books.setMatrixAt(i, _zeroM); blobs.setMatrixAt(i, _zeroM); freeA.push(i); persons[i] = null; }
function setCrowdColors(i, cols) {
  for (const part of CA.parts) { _col.set(cols[part.kind]); part.m.setColorAt(i, _col); part.m.instanceColor.needsUpdate = true; }
}
function setFace(p, f) {
  if (p.faceSet === f) return;
  p.faceSet = f;
  CA.aFace.setXY(p.i, FACE_OFF[f][0], FACE_OFF[f][1]); CA.aFace.needsUpdate = true;
}
// kind 0 걷는 사람, 1 뛰는 사람, 2 누운 사람 (무기력해서 누운 채로 미끄러져 옴)
const LIE_SHIRT = ['#8a8794', '#5b6b7c', '#4f5d4a', '#9c8f7a', '#3f4656', '#b8b2a6', '#6d5a72'], LIE_PANTS = ['#6a6e78', '#393a42', '#4a4f5c', '#55524c'];
function newPerson(x, z, opt = {}) {
  const i = allocAlive();
  if (i < 0) return null;
  const kind = opt.kind || 0, female = Math.random() < 0.5;
  const p = {
    i, x, z, y: floorAt(x, z, opt.y || 0), vx: 0, vz: 0, yaw: opt.yaw === undefined ? rand(0, TAU) : opt.yaw,
    state: opt.state || 'chase', kind, idle: opt.idle || 0,
    speed: kind === 1 ? rand(3.0, 3.7) : kind === 2 ? rand(1.9, 2.3) : rand(1.25, 1.65) * (opt.fast || 1), spd: 0,
    phase: rand(0, TAU), seed: rand(0, 100),
    pose: new Float32Array(NPOSE), tgt: new Float32Array(NPOSE), tmp: new Float32Array(NPOSE),
    reach: 0, rise: opt.state === 'idle' ? 0 : 1, look: 0, hp: kind === 1 ? 70 : 100,
    faceSet: -1, speakCD: rand(0.4, 2.2), vo: null, voiceKey: kind === 1 ? pick(G_KEYS) : pick(female ? F_KEYS_F : F_KEYS_M), vrate: kind === 2 ? rand(0.7, 0.78) : rand(0.93, 1.07),
    slot: -1, clingT: 0, ca: 0, cr: 0.5, dieT: 0, fallT: 0.5, back: true, fallRoll: 0, fly: 0, corpse: null, landed: false, how: '',
    noticeT: -1, losT: rand(0, 0.2), los: false, stagger: 0, kbx: 0, kbz: 0, dirx: 0, dirz: 0,
    tearT: rand(0, 0.5), book: kind !== 2 && Math.random() < 0.25, bookCover: Math.random() < 0.5 ? 0 : 1, dragLv: 0,
    lane: rand(-0.65, 0.65),   // 계단에서 지키는 줄
    skew: kind === 2 ? (Math.random() < 0.5 ? -1 : 1) * rand(0.6, 0.85) : 0,   // 누운 사람은 비스듬히 누운 채 미끄러진다
    hc: new THREE.Vector3(x, 1.2, z), ta: new THREE.Vector3(), tb: new THREE.Vector3(), la: new THREE.Vector3(), lb: new THREE.Vector3(),
    e1: new THREE.Vector3(), e2: new THREE.Vector3(),
  };
  persons[i] = p;
  if (kind === 2) setCrowdColors(i, { shirt: pick(LIE_SHIRT), pants: pick(LIE_PANTS), shoe: pick(['#d9d4c7', '#6b7888', '#2a2a2e']), hair: pick(CROWD_COLORS.hair), skin: pick(CROWD_COLORS.skin) });
  else setCrowdColors(i, { shirt: pick(CROWD_COLORS.shirt), pants: pick(CROWD_COLORS.pants), shoe: pick(CROWD_COLORS.shoe), hair: pick(CROWD_COLORS.hair), skin: pick(CROWD_COLORS.skin) });
  books.geometry.attributes.aBook.setX(i, p.bookCover); books.geometry.attributes.aBook.needsUpdate = true;
  setFace(p, 0);
  computePose(p, 0, p.pose);
  live.push(p);
  return p;
}
const DEAD = { list: [], y: -99 };
function addCorpse(p) {
  const d = { x: p.ta.x, y: p.y, z: p.ta.z, h: p.pile || 0, m: new Float32Array(256), c: new Float32Array(48) }, hsl = {};
  for (let k = 0; k < CA.parts.length; k++) {
    const a = CA.parts[k].m; d.m.set(a.instanceMatrix.array.subarray(p.i * 16, p.i * 16 + 16), k * 16);
    a.getColorAt(p.i, _col); _col.getHSL(hsl); _col.setHSL(hsl.h, hsl.s * 0.7, hsl.l * 0.85); d.c.set([_col.r, _col.g, _col.b], k * 3);
  }
  DEAD.list.push(d); if (DEAD.list.length > 160) DEAD.list.shift();
  DEAD.y = -99;
}
// 먼저 쓰러진 사람 위에는 얹혀서 눕는다 (서로 파묻혀 뭉개져 보이지 않게). 옆으로 비킬 자리가 있으면 비켜 눕는다
function pileUp(p) {
  let h = 0;
  for (const d of DEAD.list) { if (Math.abs(d.y - p.y) > 0.7) continue; const q = Math.hypot(d.x - p.ta.x, d.z - p.ta.z); if (q < 0.7) h = Math.max(h, d.h + 0.2 * (1 - q / 0.7)); }
  return Math.min(h, 0.26);
}
function pileOff(p, dt) {
  for (const d of DEAD.list) { if (Math.abs(d.y - p.y) > 0.5) continue; const dx = p.ta.x - d.x, dz = p.ta.z - d.z, q = Math.hypot(dx, dz) || 0.01; if (q < 0.62) { const k = (0.62 - q) * 2.6 * dt / q; p.x += dx * k; p.z += dz * k; } }
}
function deadSync() {
  if (Math.abs(PL.y - DEAD.y) < 0.8) return; DEAD.y = PL.y; let n = 0;
  for (let i = DEAD.list.length - 1; i >= 0 && n < MAXD; i--) {
    const d = DEAD.list[i]; if (Math.abs(d.y - PL.y) > 4.6) continue;
    for (let k = 0; k < CD.parts.length; k++) { const m = CD.parts[k].m; m.instanceMatrix.array.set(d.m.subarray(k * 16, k * 16 + 16), n * 16); m.instanceColor.array.set(d.c.subarray(k * 3, k * 3 + 3), n * 3); }
    n++;
  }
  for (const q of CD.parts) { q.m.instanceMatrix.needsUpdate = true; q.m.instanceColor.needsUpdate = true; }
  setSetCount(CD, n);
}
function clearCrowd() {
  if (TN) TN.clear();
  for (const p of live) if (p.vo) p.vo.stop(0.05);
  for (const set of [CA, CD]) {
    for (const part of set.parts) { for (let i = 0; i < set.max; i++) part.m.setMatrixAt(i, _zeroM); part.m.instanceMatrix.needsUpdate = true; }
    setSetCount(set, 0);
  }
  for (let i = 0; i < MAXA; i++) { books.setMatrixAt(i, _zeroM); blobs.setMatrixAt(i, _zeroM); }
  books.instanceMatrix.needsUpdate = true; blobs.instanceMatrix.needsUpdate = true;
  live.length = 0; persons.length = 0; freeA.length = 0; highA = 0; DEAD.list.length = 0; DEAD.y = -99;
}

// ── 자세 (본편과 같은 몸짓) ──
function lookAtMe(p, o, w) {
  const dx = PL.x - p.x, dz = PL.z - p.z, dist = Math.hypot(dx, dz) || 0.001;
  const headY = p.state === 'idle' ? 0.9 : 1.2;
  const rel = wrapAngle(Math.atan2(dx, dz) - p.yaw - o[P.SY]);
  const hw = clamp(rel, -1.15, 1.15);
  const pitch = -Math.atan2(PL.eye - headY - p.y, dist) - 0.06 - o[P.SX];
  o[P.HW] = lerp(o[P.HW], hw, w);
  o[P.HX] = lerp(o[P.HX], clamp(pitch, -1.0, 0.8), w);
}
function poseIdle(p, t, o) {
  o.fill(0); o[P.HY] = C.HIP_Y;
  const hic = Math.pow(Math.max(0, Math.sin(t * 5.1 + p.seed * 3)), 3);
  const side = (p.seed % 2) < 1 ? 1 : -1;
  if (p.idle === 0) {
    o[P.HY] = C.HIP_Y - 0.012;
    o[P.SX] = 0.4 + hic * 0.07; o[P.HX] = 0.6 + hic * 0.1; o[P.HZ] = side * 0.14;
    o[P.LSX] = -0.3; o[P.RSX] = -0.3; o[P.LSZ] = 0.04; o[P.RSZ] = -0.04; o[P.LEX] = -0.15; o[P.REX] = -0.15;
    o[P.LHX] = -0.05; o[P.RHX] = -0.05; o[P.LKX] = 0.1; o[P.RKX] = 0.1;
  } else if (p.idle === 1) {
    o[P.HY] = 0.15; o[P.RP] = -0.1;
    o[P.LHX] = -1.95; o[P.RHX] = -1.95; o[P.LHZ] = 0.1; o[P.RHZ] = -0.1; o[P.LKX] = 2.5; o[P.RKX] = 2.5;
    o[P.SX] = 0.66 + hic * 0.06; o[P.HX] = 0.7; o[P.HZ] = side * 0.18;
    o[P.LSX] = -0.95; o[P.RSX] = -0.95; o[P.LSY] = -0.35; o[P.RSY] = 0.35; o[P.LEX] = -0.5; o[P.REX] = -0.5; o[P.LEZ] = -0.75; o[P.REZ] = 0.75;
  } else if (p.idle === 2) {
    o[P.HY] = 0.24;
    o[P.LHX] = -1.7; o[P.RHX] = -1.7; o[P.LHZ] = 0.28; o[P.RHZ] = -0.28; o[P.LKX] = 2.45; o[P.RKX] = 2.45;
    o[P.SX] = 0.72 + hic * 0.06; o[P.HX] = 0.5;
    o[P.LSX] = -1.3; o[P.RSX] = -1.3; o[P.LSY] = -0.3; o[P.RSY] = 0.3; o[P.LEX] = -1.95; o[P.REX] = -1.95;
  } else {
    // 책상 의자에 앉아 모니터 쪽으로 구부정하게 (발은 바닥에 안 닿음)
    o[P.HY] = 0.6;
    o[P.LHX] = -1.5; o[P.RHX] = -1.5; o[P.LHZ] = 0.08; o[P.RHZ] = -0.08; o[P.LKX] = 1.45; o[P.RKX] = 1.45;
    o[P.SX] = 0.34 + hic * 0.05; o[P.HX] = 0.12 + hic * 0.05; o[P.HZ] = side * 0.08;
    o[P.LSX] = -1.2; o[P.RSX] = -1.2; o[P.LSY] = -0.25; o[P.RSY] = 0.25; o[P.LEX] = -0.75; o[P.REX] = -0.75;
  }
  if (p.look > 0) lookAtMe(p, o, p.look);
}
function poseChase(p, t, o) {
  o.fill(0);
  const run = p.kind === 1;
  const s = Math.sin(p.phase), c = Math.cos(p.phase);
  const g = clamp(p.spd / (run ? 2.8 : 1.3), 0, 1.15);
  const amp = (run ? 0.85 : 0.44) * g;
  const hic = Math.pow(Math.max(0, Math.sin(t * 5 + p.seed * 3)), 4);
  o[P.HY] = C.HIP_Y - Math.abs(c) * (run ? 0.045 : 0.02) * g - (run ? 0.035 : 0.012);
  o[P.RR] = s * (run ? 0.05 : 0.035) * g;
  o[P.SX] = (run ? 0.48 : 0.3) + hic * 0.06;
  o[P.SY] = -s * (run ? 0.16 : 0.07) * g;
  o[P.LHX] = -s * amp; o[P.RHX] = s * amp;
  o[P.LKX] = Math.max(0, c) * amp * 1.25 + 0.06; o[P.RKX] = Math.max(0, -c) * amp * 1.25 + 0.06;
  o[P.LHZ] = 0.03; o[P.RHZ] = -0.03;
  const tr = Math.sin(t * 13 + p.seed) * 0.05;
  if (run) {
    o[P.LSX] = -1.75 + Math.sin(p.phase) * 0.35; o[P.RSX] = -1.75 - Math.sin(p.phase) * 0.35;
    o[P.LSZ] = 0.22; o[P.RSZ] = -0.22; o[P.LEX] = -0.35; o[P.REX] = -0.35;
  } else {
    const r = p.reach, hang = -o[P.SX] + 0.1, sw = s * 0.2 * g;
    o[P.LSX] = lerp(hang + sw, -1.72 + tr, r); o[P.RSX] = lerp(hang - sw, -1.66 - tr, r);
    o[P.LSZ] = lerp(0.05, 0.13, r); o[P.RSZ] = -o[P.LSZ];
    o[P.LSY] = lerp(0, -0.12, r); o[P.RSY] = -o[P.LSY];
    o[P.LEX] = lerp(-0.12, -0.28, r); o[P.REX] = o[P.LEX];
  }
  if (p.stagger > 0) { const k = Math.sin(clamp(p.stagger / 0.3, 0, 1) * Math.PI); o[P.SX] -= 0.55 * k; o[P.HX] -= 0.6 * k; o[P.LSX] += 0.6 * k; o[P.RSX] += 0.5 * k; }
  lookAtMe(p, o, 1);
}
const SLOT_KIND = ['stand', 'kneel', 'side', 'low', 'stand', 'side', 'kneel', 'low'];
function poseCling(p, t, o) {
  o.fill(0);
  const kind = p.kindC || SLOT_KIND[p.slot];
  const br = Math.sin(t * 2.8 + p.seed) * 0.025;
  const side = (p.seed % 2) < 1 ? 1 : -1;
  if (kind === 'low') {
    o[P.HY] = 0.27; o[P.LHX] = -0.55; o[P.RHX] = -0.55; o[P.LKX] = 2.1; o[P.RKX] = 2.1; o[P.LHZ] = 0.14; o[P.RHZ] = -0.14;
    o[P.SX] = 0.95 + br;
    o[P.LSX] = -1.0; o[P.RSX] = -1.0; o[P.LSY] = -0.55; o[P.RSY] = 0.55; o[P.LEZ] = -1.0; o[P.REZ] = 1.0; o[P.LEX] = -0.3; o[P.REX] = -0.3;
    o[P.HX] = -0.45; o[P.HZ] = side * 0.5; o[P.HW] = side * 0.35;
  } else if (kind === 'kneel') {
    o[P.HY] = 0.31; o[P.LHX] = -0.12; o[P.RHX] = -0.12; o[P.LKX] = 1.62; o[P.RKX] = 1.62; o[P.LHZ] = 0.1; o[P.RHZ] = -0.1;
    o[P.SX] = 0.3 + br;
    o[P.LSX] = -1.3; o[P.RSX] = -1.3; o[P.LSY] = -0.6; o[P.RSY] = 0.6; o[P.LEZ] = -1.0; o[P.REZ] = 1.0; o[P.LEX] = -0.2; o[P.REX] = -0.2;
    o[P.HX] = -0.35; o[P.HZ] = side * 0.3; o[P.HW] = side * 0.15;
  } else if (kind === 'side') {
    o[P.HY] = C.HIP_Y - 0.19; o[P.LHX] = -0.85; o[P.RHX] = -0.85; o[P.LKX] = 1.35; o[P.RKX] = 1.35;
    o[P.SX] = 0.62 + br;
    o[P.LSX] = -1.2; o[P.RSX] = -1.2; o[P.LSY] = -0.5; o[P.RSY] = 0.5; o[P.LEZ] = -1.1; o[P.REZ] = 1.1; o[P.LEX] = -0.2; o[P.REX] = -0.2;
    o[P.HX] = -0.25; o[P.HZ] = side * 0.35; o[P.HW] = side * 0.2;
  } else {
    // 앞에서 매달려 올려다봄 (팔은 내 몸을 붙잡으러 뻗음)
    o[P.HY] = C.HIP_Y - 0.05; o[P.SX] = 0.34 + br; o[P.LKX] = 0.2; o[P.RKX] = 0.2; o[P.LHX] = -0.12; o[P.RHX] = -0.12;
    o[P.LSX] = -1.75; o[P.RSX] = -1.7; o[P.LSY] = -0.35; o[P.RSY] = 0.35; o[P.LEZ] = -0.5; o[P.REZ] = 0.5; o[P.LEX] = -0.2; o[P.REX] = -0.2;
    o[P.HX] = -0.62; o[P.HZ] = side * 0.18; o[P.HW] = side * 0.1;
  }
}
function makeCorpse(back) {
  const o = new Float32Array(NPOSE);
  o[P.HY] = C.HIP_Y;
  o[P.LSZ] = rand(0.7, 1.6); o[P.RSZ] = -rand(0.7, 1.6);
  o[P.LSX] = rand(-0.5, 0.3); o[P.RSX] = rand(-0.5, 0.3);
  o[P.LEX] = rand(-0.9, 0); o[P.REX] = rand(-0.9, 0);
  o[P.LHX] = rand(-0.7, 0.05); o[P.RHX] = rand(-0.5, 0.1); o[P.LKX] = rand(0, 1.1); o[P.RKX] = rand(0, 0.7);
  o[P.LHZ] = rand(0, 0.35); o[P.RHZ] = -rand(0, 0.35);
  o[P.HW] = rand(-0.9, 0.9); o[P.HX] = back ? 0.5 : -0.5; o[P.HZ] = rand(-0.3, 0.3);
  o[P.SZ] = rand(-0.2, 0.2);
  return o;
}
function poseDying(p, t, o) {
  o.set(p.corpse);
  if (p.tum) { const T = p.tum, fl = T.end ? Math.max(0, 1 - T.end * 4) : 1, w = p.dieT * 11; o[P.RP] = T.a; o[P.LSX] += 0.9 * Math.sin(w) * fl; o[P.RSX] += 0.9 * Math.cos(w) * fl; o[P.LHX] -= 0.6 * Math.max(0, Math.sin(w * 0.8)) * fl; o[P.RHX] -= 0.6 * Math.max(0, Math.cos(w * 0.8)) * fl; o[P.LKX] += 0.8 * fl; o[P.RKX] += 0.6 * fl; o[P.SX] = 0.5 * fl; return; }
  const k = clamp(p.dieT / p.fallT, 0, 1);
  let a = easeInQuad(k) * Math.PI / 2;
  if (p.dieT > p.fallT) { const x = p.dieT - p.fallT; a = Math.PI / 2 - 0.09 * Math.exp(-x * 9) * Math.abs(Math.sin(x * 24)); }
  const sgn = p.back ? -1 : 1;
  o[P.RP] = sgn * a;
  o[P.RR] = p.fallRoll * easeOutCubic(k);
  o[P.LIFT] = 0.12 * easeInQuad(k) + (p.fly ? p.fly * Math.sin(k * Math.PI) : 0);
  const fl = Math.sin(k * Math.PI);
  o[P.LSX] += -1.3 * fl; o[P.RSX] += -1.1 * fl;
  o[P.HX] += (p.back ? -0.6 : 0.5) * fl;
  if (p.how === 'head') o[P.HX] += (p.back ? -0.9 : 0.6) * Math.min(1, p.dieT * 6);
  if (p.how === 'stab') o[P.HY] = lerp(C.HIP_Y, C.HIP_Y - 0.15, fl);
}
// ── 누운 사람 ──
// 등을 대고 반듯이 누움: 몸통이 머리 쪽으로 살짝 들려 큰 머리가 바닥에 닿는다. 팔다리는 움직이지 않는다.
// 발끝부터 미끄러져 오고, 고개만 들어 나를 쳐다본다.
function lieLook(p, o, w = 1) {
  const hx = p.hc.x, hz = p.hc.z, dx = PL.x - hx, dz = PL.z - hz;
  const b = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw);                // 몸의 옆쪽(로컬 +x)
  const a = dx * -Math.sin(p.yaw) + dz * -Math.cos(p.yaw);               // 머리 쪽(+) / 발 쪽(-)
  const v = Math.max(0.3, PL.eye - p.hc.y);
  const L = Math.hypot(a, b, v) || 1;
  o[P.HX] = lerp(o[P.HX], clamp(-Math.asin(clamp(a / L, -1, 1)) - 0.24, 0, 0.8), w);    // 턱을 당겨 고개를 듦
  o[P.HW] = lerp(o[P.HW], clamp(Math.atan2(b, v), -1.3, 1.3), w);                   // 옆으로 돌림
}
function poseLie(p, t, o) {
  o.fill(0);
  o[P.HY] = C.HIP_Y; o[P.RP] = -Math.PI / 2 + 0.24; o[P.LIFT] = 0.02;
  o[P.SX] = Math.sin(t * 1.5 + p.seed) * 0.012;
  o[P.LSX] = 0.34; o[P.RSX] = 0.34; o[P.LSZ] = 0.2; o[P.RSZ] = -0.2; o[P.LEX] = -0.12; o[P.REX] = -0.12;
  o[P.LHX] = 0.04; o[P.RHX] = 0.04; o[P.LHZ] = 0.07; o[P.RHZ] = -0.07;
  if (p.state !== 'idle' || p.look > 0) lieLook(p, o, p.state === 'idle' ? p.look : 1);
  else { o[P.HW] = Math.sin(p.seed) * 0.6; }
  // 맞으면 한 번 움찔
  const fl = p.flinch || 0;
  if (fl > 0) { o[P.LSZ] += fl * 0.35; o[P.RSZ] -= fl * 0.35; o[P.HX] = Math.max(0, o[P.HX] - fl * 0.4); o[P.LKX] = fl * 0.25; o[P.RKX] = fl * 0.2; }
}
// 내 발밑으로 미끄러져 들어와 두 팔로 다리를 붙잡고 올려다본다
function poseLieCling(p, t, o) {
  o.fill(0);
  o[P.HY] = C.HIP_Y; o[P.RP] = -Math.PI / 2 + 0.24; o[P.LIFT] = 0.02;
  const tug = Math.sin(t * 5.5 + p.seed) * 0.08;
  o[P.LSX] = -1.38 + tug; o[P.RSX] = -1.38 - tug; o[P.LSZ] = 0.16; o[P.RSZ] = -0.16; o[P.LEX] = -0.42; o[P.REX] = -0.42;
  o[P.LHX] = 0.04; o[P.RHX] = 0.04; o[P.LHZ] = 0.07; o[P.RHZ] = -0.07;
  lieLook(p, o, 1);
}
function poseLieDead(p, t, o) {
  poseLie(p, t, o);
  const k = clamp(p.dieT / 0.25, 0, 1);
  o[P.HW] = (p.seed % 2 < 1 ? 1 : -1) * 1.1 * easeOutCubic(k);
  o[P.HX] = 0.2;
  o[P.LSZ] = 0.6; o[P.RSZ] = -0.6; o[P.LSX] = 0.2; o[P.RSX] = 0.2;
  o[P.LIFT] = 0.02 + 0.05 * Math.sin(k * Math.PI);
}
function computePose(p, t, o) {
  if (TN && p.state === 'dying') { if (p.kind === 2) poseLie(p, t, o); TN.pose(p, t, o); return; }
  if (p.kind === 2) {
    if (p.state === 'cling') poseLieCling(p, t, o);
    else if (p.state === 'dying') poseLieDead(p, t, o);
    else poseLie(p, t, o);
    return;
  }
  switch (p.state) {
    case 'idle': poseIdle(p, t, o); break;
    case 'rise': {
      poseIdle(p, t, p.tmp); poseChase(p, t, o);
      const k = easeInOutSine(p.rise);
      for (let i = 0; i < NPOSE; i++) o[i] = lerp(p.tmp[i], o[i], k);
      break;
    }
    case 'cling': {
      poseCling(p, t, o);
      if (p.clingT < 0.25) { poseChase(p, t, p.tmp); const k = easeOutCubic(p.clingT / 0.25); for (let i = 0; i < NPOSE; i++) o[i] = lerp(p.tmp[i], o[i], k); }
      break;
    }
    case 'dying': poseDying(p, t, o); break;
    default: poseChase(p, t, o);
  }
}
const DIRECT = [P.RP, P.RR, P.LIFT];
function writeCrowdInstance(p) {
  const L7 = TN ? 0.7 * TN.scale(p) : 0.7;
  // 누운 사람은 p.x/z가 몸 한가운데: 리그 뿌리(발)는 머리 반대쪽으로 0.7m
  // 계단에서 굴러 내려가는 사람은 몸 한가운데를 축으로 구른다
  if (p.kind === 2) { p.pose[P.RP] += p.tilt || 0; applyRig(CR, p.pose, p.x + Math.sin(p.yaw) * L7, (p.fy === undefined ? p.y : p.fy) + 0.05 * (p.hop || 0), p.z + Math.cos(p.yaw) * L7, p.yaw); p.pose[P.RP] -= p.tilt || 0; }
  else if (p.tum && p.state === 'dying') { const a = p.pose[P.RP], h = 0.6; applyRig(CR, p.pose, p.x - h * Math.sin(a) * Math.sin(p.yaw), p.y + p.tum.h - h * Math.cos(a), p.z - h * Math.sin(a) * Math.cos(p.yaw), p.yaw); }
  else applyRig(CR, p.pose, p.x, p.y, p.z, p.yaw);
  if (p.state === 'dying' && AREA === 'stairs' && p.drape > 0) {
    // 쓰러진 몸은 계단 모양대로 눕는다: 조각마다 그 자리 바닥이 내 자리보다 높거나 낮은 만큼 옮긴다 (계단 판을 뚫고 아래층 천장에 매달려 보이지 않게)
    const f0 = floorAt(p.x, p.z, p.y), T = p.tum, g = T && T.slope ? T.slope : 0, sx = Math.sin(p.yaw), sz = Math.cos(p.yaw);
    for (const part of CA.parts) {
      const M = _m4.copy(CR[part.node].matrixWorld); _v.copy(part.mid).applyMatrix4(M);
      const f = floorAt(_v.x, _v.z, f0 + 0.3); let dy = f - f0 - g * ((_v.x - p.x) * sx + (_v.z - p.z) * sz); if (part.min) dy = Math.max(dy, f + part.min - _v.y);
      M.elements[13] += p.drape * dy; part.m.setMatrixAt(p.i, M);
    }
  } else for (const part of CA.parts) part.m.setMatrixAt(p.i, CR[part.node].matrixWorld);
  // 맞는 자리 (머리 구, 몸통·다리 캡슐)
  p.hc.set(0, C.HEAD_UP, 0).applyMatrix4(CR.neck.matrixWorld);
  p.ta.set(0, 0.06, 0).applyMatrix4(CR.torso.matrixWorld);
  p.tb.set(0, C.TORSO_H - 0.02, 0).applyMatrix4(CR.torso.matrixWorld);
  p.la.set(0, 0, 0).applyMatrix4(CR.hips.matrixWorld);
  _v.set(0, 0, 0).applyMatrix4(CR.anL.matrixWorld); _v2.set(0, 0, 0).applyMatrix4(CR.anR.matrixWorld);
  p.lb.copy(_v).add(_v2).multiplyScalar(0.5);
  p.e1.set(-0.15, C.HEAD_UP - 0.05, C.HEAD_R * 0.72).applyMatrix4(CR.neck.matrixWorld);
  p.e2.set(0.15, C.HEAD_UP - 0.05, C.HEAD_R * 0.72).applyMatrix4(CR.neck.matrixWorld);
  if (p.book && p.state !== 'dying') {
    const left = Math.floor(p.seed * 7) % 2 === 0;
    _bookPos.set(left ? 0.12 : -0.12, -0.115, 0.036);
    _bookLocal.compose(_bookPos, _bookRot, _bookScale);
    _m4.multiplyMatrices((left ? CR.wrL : CR.wrR).matrixWorld, _bookLocal);
    books.setMatrixAt(p.i, _m4);
  } else books.setMatrixAt(p.i, _zeroM);
  if (p.state !== 'dying') {
    // 그림자: 비탈에서는 비탈만큼 기울인다
    const dh = downhill(p.x, p.z), lift = dh ? 0.1 : 0.012;
    if (p.kind === 2) _q.setFromEuler(_e.set(-(p.tilt || 0), p.yaw, 0, 'YXZ')); else _q.setFromEuler(_e.set(dh * SLOPE_A, 0, 0, 'YXZ'));
    _m4.compose(_v.set(p.x, p.y + lift, p.z), _q, p.kind === 2 ? _v3.set(0.75, 1, 1.5) : _v3.set(1, 1, 1));
    blobs.setMatrixAt(p.i, _m4);
  } else blobs.setMatrixAt(p.i, _zeroM);
}
function animatePerson(p, dt) {
  computePose(p, G.t, p.tgt);
  const rate = p.state === 'dying' ? 16 : 18;
  for (let i = 0; i < NPOSE; i++) p.pose[i] = approach(p.pose[i], p.tgt[i], rate, dt);
  for (const i of DIRECT) p.pose[i] = p.tgt[i];
  writeCrowdInstance(p);
}
function flushCrowd() {
  for (const part of CA.parts) part.m.instanceMatrix.needsUpdate = true;
  books.instanceMatrix.needsUpdate = true; blobs.instanceMatrix.needsUpdate = true;
}

// ── 면 쌓기로 계단실 짓기 ──
const LEVEL = { group: new THREE.Group(), ammo: [] };
scene.add(LEVEL.group);
const DOORS = [];
const doorGap = (x, y) => Math.abs(x - DOOR_X) < DOOR_HW && DOORS.some((d) => d.a > 0.5 && y > d.y && y < d.y + DOOR_H);
const _q2 = new THREE.Quaternion(), _e2 = new THREE.Euler(), _s2 = new THREE.Vector3(), _p2 = new THREE.Vector3();
function trs(x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) { _q2.setFromEuler(_e2.set(rx, ry, rz, 'YXZ')); return _m4.compose(_p2.set(x, y, z), _q2, _s2.set(sx, sy, sz)); }
function buildLevel() {
  const G0 = LEVEL.group, put = (geo, mat) => { const m = new THREE.Mesh(geo, mat); G0.add(m); return m; };
  const wall = new GB(), floor = new GB(), step = new GB(), riser = new GB(), nose = new GB(), soffit = new GB(), string = new GB(), ink = new GB();
  // 바깥벽 (문 구멍은 빼고)
  wallFace(wall, 'e', -SW, ZN, ZS, 0, TOP, 0.5, 0.5); wallFace(wall, 'w', SW, ZN, ZS, 0, TOP, 0.5, 0.5); wallFace(wall, 's', ZN, -SW, SW, 0, TOP, 0.5, 0.5);
  const d0 = DOOR_X - DOOR_HW, d1 = DOOR_X + DOOR_HW;
  wallFace(wall, 'n', ZS, -SW, d0, 0, TOP, 0.5, 0.5); wallFace(wall, 'n', ZS, d1, SW, 0, TOP, 0.5, 0.5);
  for (let k = 0; k <= FLOORS; k++) wallFace(wall, 'n', ZS, d0, d1, k * SH + DOOR_H, k < FLOORS ? (k + 1) * SH : TOP, 0.5, 0.5);
  // 층 바닥과 층계참
  const flat = (x0, x1, z0, z1, y, under = true) => { flatUp(floor, x0, x1, z0, z1, y, 0.7, 0.7); if (under) flatDown(soffit, x0, x1, z0, z1, y - SLAB, 0.5, 0.5); };
  for (let k = 0; k <= FLOORS; k++) { flat(-SW, SW, RUN, ZS, k * SH, k > 0); slab(-SW, SW, RUN, ZS, k * SH, 0, k ? SLAB : 1); }
  for (let k = 0; k < FLOORS; k++) { const y = k * SH + SH / 2; flat(-SW, SW, ZN, -RUN, y); slab(-SW, SW, ZN, -RUN, y); }
  flatUp(floor, -GAP, GAP, -RUN, RUN, 0, 0.7, 0.7); slab(-SW, SW, ZN, RUN, 0, 0, 1);
  // 계단: A는 왼쪽에서 -z로, B는 오른쪽에서 +z로 오른다
  const flight = (x0, x1, y0, dir) => {
    const zAt = (d) => dir < 0 ? RUN - d : d - RUN, n = [0, 0, -dir], NW = 0.05;
    const up = (gb, a, b, y, us, vs) => flatUp(gb, x0, x1, Math.min(zAt(a), zAt(b)), Math.max(zAt(a), zAt(b)), y, us, vs);
    const face = (gb, d, ya, yb, us, vs) => wallFace(gb, dir < 0 ? 's' : 'n', zAt(d), x0, x1, ya, yb, us, vs);
    up(floor, 0, TREAD, y0, 0.7, 0.7);
    for (let i = 0; i < NST; i++) {
      const d = (i + 1) * TREAD, y = y0 + (i + 1) * RISE;
      face(riser, d, y - RISE, y - 0.035, 1.2, 1.2); face(nose, d, y - 0.035, y, 1, 1);
      if (i < NST - 1) { up(nose, d, d + NW, y, 1, 1); up(step, d + NW, d + TREAD, y, 1.2, 1.2); }
      else up(nose, d, d + NW, y + 0.004, 1, 1);
    }
    const za = zAt(0), zb = zAt(RUN * 2), ya = y0, yb = y0 + SH / 2, l = Math.hypot(1, SLOPE), dn = [0, -1 / l, dir * SLOPE / l];
    // 밑면
    const q = dir < 0 ? [[x0, ya - SLAB, za], [x0, yb - SLAB, zb], [x1, yb - SLAB, zb], [x1, ya - SLAB, za]] : [[x1, ya - SLAB, za], [x1, yb - SLAB, zb], [x0, yb - SLAB, zb], [x0, ya - SLAB, za]];
    soffit.quad(...q, dn, [0, 0], [0, 2], [1, 2], [1, 0]);
    // 가운데 틈 쪽 옆판
    const xs = dir < 0 ? x1 : x0, s = dir < 0 ? 1 : -1;
    const lo = [xs, ya - SLAB, za], hi = [xs, yb - SLAB, zb], lt = [xs, ya + 0.05, za], ht = [xs, yb + 0.05, zb];
    if ((s > 0) === (dir < 0)) string.quad(lo, hi, ht, lt, [s, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]); else string.quad(hi, lo, lt, ht, [s, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
    // 옆판 윗면
    const t = 0.05, xi = xs - s * t;
    string.quad([Math.min(xs, xi), ya + 0.05, za], [Math.max(xs, xi), ya + 0.05, za], [Math.max(xs, xi), yb + 0.05, zb], [Math.min(xs, xi), yb + 0.05, zb], [0, 1, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
    // 벽 쪽 걸레받이
    const xw = dir < 0 ? x0 : x1, f = dir < 0 ? 0.012 : -0.012;
    const wa = [xw + f, ya, za], wb = [xw + f, yb, zb], wc = [xw + f, yb + 0.14, zb], wd = [xw + f, ya + 0.14, za];
    if (dir < 0) ink.quad(wa, wb, wc, wd, [1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]); else ink.quad(wa, wb, wc, wd, [-1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
  };
  for (let k = 0; k < FLOORS; k++) {
    flight(-SW, -GAP, k * SH, -1); flight(GAP, SW, k * SH + SH / 2, 1);
    slab(-SW, -GAP, -RUN, RUN, k * SH + RUN * SLOPE - 0.05, -SLOPE, SLAB - 0.05); slab(GAP, SW, -RUN, RUN, k * SH + SH / 2 + RUN * SLOPE - 0.05, SLOPE, SLAB - 0.05);
  }
  // 틈 쪽으로 보이는 바닥 옆면
  for (let k = 0; k <= FLOORS; k++) wallFace(string, 'n', RUN, k === FLOORS ? -SW : -GAP, GAP, k * SH - SLAB, k * SH, 1, 1);
  for (let k = 0; k < FLOORS; k++) wallFace(string, 's', -RUN, -GAP, GAP, k * SH + SH / 2 - SLAB, k * SH + SH / 2, 1, 1);
  // 1층: 계단 밑을 막은 벽 (오른쪽은 창고 문)
  wallFace(wall, 's', RUN, GAP, SW, 0, SH - SLAB, 0.5, 0.5); wallFace(wall, 'w', GAP, -RUN, RUN, 0, SH / 2, 0.5, 0.5); wallFace(wall, 'e', -GAP, -RUN, RUN, 0, SH / 2 - SLAB, 0.5, 0.5); wallFace(wall, 's', -RUN, -GAP, GAP, 0, SH / 2 - SLAB, 0.5, 0.5);
  slab(GAP, SW, RUN - 0.06, RUN, SH - SLAB, 0, SH - SLAB, 'wall');
  flatDown(soffit, -SW, SW, ZN, ZS, TOP, 0.5, 0.5); slab(-SW, SW, ZN, ZS, TOP + 0.3, 0, 0.3);

  put(wall.geo(), envMat({ map: TEX.plaster, kind: 0, dirt: 0.07 }));
  put(floor.geo(), envMat({ map: TEX.terrazzo, kind: 1, dirt: 0.2 }));
  put(step.geo(), envMat({ map: TEX.step, kind: 1, dirt: 0.16 }));
  put(riser.geo(), envMat({ map: TEX.step, color: 0xb9ad9a, kind: 3, dirt: 0.12 }));
  put(nose.geo(), envMat({ color: 0xffc62e, kind: 3, dirt: 0.12 }));
  put(soffit.geo(), envMat({ color: 0xfff2d8, kind: 2, dirt: 0.08 }));
  put(string.geo(), envMat({ color: 0xf3e6cd, kind: 3, dirt: 0.1, side: THREE.DoubleSide }));
  put(ink.geo(), envMat({ color: 0x3a3436, kind: 3, dirt: 0.05, side: THREE.DoubleSide }));
  buildRails(); buildLamps(); buildDoors(); buildProps();
}
// 난간: 가운데 틈을 끼고 꼭대기까지 한 줄로 이어진다. 난간살 사이로 위아래 층이 보인다
function buildRails() {
  const wood = [], iron = [], X = GAP + 0.045, up = new THREE.Vector3(0, 1, 0);
  const bar = (list, a, b, r, n = 8) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, n); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())); g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); list.push(g); };
  const knob = (p, r) => { const g = new THREE.SphereGeometry(r, 8, 6); g.translate(...p); wood.push(g); };
  const pts = [];
  for (let k = 0; k < FLOORS; k++) { const y = k * SH; pts.push([-X, y, RUN], [-X, y + SH / 2, -RUN], [X, y + SH / 2, -RUN], [X, y + SH, RUN]); }
  pts.push([-X, ROOF_Y, RUN], [-SW, ROOF_Y, RUN]);
  pts.unshift([X, 0, RUN]);
  const H = 0.94, R = 0.036;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], ha = [a[0], a[1] + H, a[2]], hb = [b[0], b[1] + H, b[2]];
    bar(wood, ha, hb, R, 10); knob(hb, R * 1.02);
    bar(iron, [a[0], a[1] + H - 0.13, a[2]], [b[0], b[1] + H - 0.13, b[2]], 0.012, 6);
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(2, Math.round(L / 0.2));
    for (let j = 0; j <= n; j++) { if (j === n && i < pts.length - 2) continue; const t = j / n, x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t), y = lerp(a[1], b[1], t); bar(iron, [x, y - 0.02, z], [x, y + H - 0.02, z], j % 6 ? 0.0085 : 0.02, 5); }
  }
  // 바깥벽 손잡이
  for (let k = 0; k < FLOORS; k++) for (const [x, y, dir] of [[-SW + 0.08, k * SH, -1], [SW - 0.08, k * SH + SH / 2, 1]]) {
    const z0 = dir < 0 ? RUN - 0.1 : -RUN + 0.1, z1 = -z0, h = 0.86; bar(wood, [x, y + h + 0.05, z0], [x, y + SH / 2 + h - 0.05, z1], 0.03, 8);
    for (const t of [0.08, 0.36, 0.64, 0.92]) bar(iron, [x, y + h + SH / 2 * t, lerp(z0, z1, t)], [x < 0 ? -SW : SW, y + h - 0.05 + SH / 2 * t, lerp(z0, z1, t)], 0.012, 5);
  }
  const m = new THREE.Mesh(mergeGeos(wood), toonLit(0xb4562a)); m.add(new THREE.Mesh(m.geometry, OUT_LIT)); LEVEL.group.add(m);
  LEVEL.group.add(new THREE.Mesh(mergeGeos(iron), toonLit(0x2c3a48)));
}
function buildLamps() {
  const geo = new THREE.BoxGeometry(1.5, 0.07, 0.3), box = [], face = [];
  const at = (y, z, len) => { const g = geo.clone(); g.translate(0, y, z); box.push(g); const p = new THREE.PlaneGeometry(1.42, 0.22); p.rotateX(Math.PI / 2); p.translate(0, y - 0.037, z); face.push(p); if (len) { for (const x of [-0.5, 0.5]) { const r = new THREE.CylinderGeometry(0.012, 0.012, len, 5); r.translate(x, y + len / 2, z); box.push(r); } } };
  for (let k = 0; k < FLOORS; k++) { at((k + 1) * SH - SLAB - 0.04, 3.1, 0); at(k * SH + SH * 1.5 - SLAB - 0.04, -3.0, k === FLOORS - 1 ? TOP - (k * SH + SH * 1.5 - SLAB) : 0); }
  at(TOP - 0.04, 3.1, 0);
  LEVEL.group.add(new THREE.Mesh(mergeGeos(box), envMat({ color: 0xe8ecec, kind: 3, dirt: 0.02 })), new THREE.Mesh(mergeGeos(face), new THREE.MeshBasicMaterial({ color: 0xfffdf0 })));
}
// 층마다 있는 문: 평소엔 닫혀 있다가 벌컥 열리고 사람들이 쏟아져 나온다. 맨 위는 옥상 문
function buildDoors() {
  const G0 = LEVEL.group, iron = envMat({ color: 0x46525a, kind: 3, dirt: 0.05 });
  for (let k = 0; k <= FLOORS; k++) {
    const y = k * SH, roof = k === FLOORS, w = DOOR_HW * 2, leaves = [];
    const n = roof ? 1 : 2, lw = w / n, tex = roof ? TEX.roofDoor : TEX.labDoor[k], mat = envMat({ map: tex, kind: 3, dirt: 0.05 }), edge = envMat({ color: 0x9fb0b2, kind: 3, dirt: 0.02 });
    for (let i = 0; i < n; i++) {
      const s = i ? -1 : 1, pv = new THREE.Group(); pv.position.set(DOOR_X - s * DOOR_HW, y, ZS + 0.05); G0.add(pv);
      const g = new THREE.BoxGeometry(lw - 0.012, DOOR_H - 0.02, 0.05); const m = new THREE.Mesh(g, [edge, edge, edge, edge, mat, mat]); m.position.set(s * lw / 2, DOOR_H / 2, 0); pv.add(m);
      const h = new THREE.Mesh(new THREE.BoxGeometry(roof ? 0.16 : 0.04, roof ? 0.03 : 0.34, 0.05), iron); h.position.set(s * (lw - (roof ? 0.16 : 0.09)), 1.04, -0.05); pv.add(h);
      leaves.push({ pv, s });
    }
    // 문틀, 문 안쪽 복도
    const fr = new GB(), z = ZS - 0.012, x0 = DOOR_X - DOOR_HW, x1 = DOOR_X + DOOR_HW, t = 0.075;
    wallFace(fr, 'n', z, x0 - t, x0, y, y + DOOR_H + t); wallFace(fr, 'n', z, x1, x1 + t, y, y + DOOR_H + t); wallFace(fr, 'n', z, x0, x1, y + DOOR_H, y + DOOR_H + t);
    G0.add(new THREE.Mesh(fr.geo(), iron));
    const inn = new GB(), e = ZS + 2.2;
    wallFace(inn, 'e', x0, ZS, e, y, y + DOOR_H); wallFace(inn, 'w', x1, ZS, e, y, y + DOOR_H); wallFace(inn, 'n', e, x0, x1, y, y + DOOR_H); flatUp(inn, x0, x1, ZS, e, y, 1, 1); flatDown(inn, x0, x1, ZS, e, y + DOOR_H, 1, 1);
    const inner = new THREE.Mesh(inn.geo(), new THREE.MeshBasicMaterial({ color: roof ? 0xffffff : 0xe9f6f4 })); inner.visible = false; G0.add(inner);
    if (!roof) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.52), envMat({ map: TEX.placard[k], kind: 3, dirt: 0.02, gain: 1.05 })); p.rotation.y = Math.PI; p.position.set(DOOR_X - 0.12, y + 2.62, ZS - 0.045); G0.add(p); const b = new THREE.Mesh(new THREE.BoxGeometry(2.56, 0.58, 0.04), iron); b.position.set(DOOR_X - 0.12, y + 2.62, ZS - 0.02); G0.add(b); }
    else { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshBasicMaterial({ map: TEX.exit })); p.rotation.y = Math.PI; p.position.set(DOOR_X, y + 2.5, ZS - 0.075); G0.add(p); const b = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.43, 0.07), iron); b.position.set(DOOR_X, y + 2.5, ZS - 0.036); G0.add(b); }
    // 문이 열리면 쏟아지는 빛
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.2), new THREE.MeshBasicMaterial({ map: TEX.glow, color: roof ? 0xfff0c8 : 0xd8fff6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    pool.rotation.x = -Math.PI / 2; pool.position.set(DOOR_X, y + 0.02, ZS - 0.9); G0.add(pool);
    DOORS.push({ k, y, roof, leaves, inner, pool, a: 0, target: 0, speed: 3 });
  }
}
function doorSet(d, target, speed = 14) { d.target = target; d.speed = speed; }
function doorTick(dt) {
  for (const d of DOORS) {
    if (Math.abs(d.a - d.target) < 0.001) continue;
    d.a = approach(d.a, d.target, d.speed, dt); if (Math.abs(d.a - d.target) < 0.004) d.a = d.target;
    for (const l of d.leaves) l.pv.rotation.y = -l.s * d.a * 1.72;
    d.inner.visible = d.a > 0.01; d.pool.material.opacity = d.a * (d.roof ? 0.85 : 0.5);
  }
}
// 1층 현관: 들어온 유리문. 올라갈 때는 밖에서 잠겨 있고, 다 구하고 내려오면 가까이 갈 때 양옆으로 열린다
const ENT = { x: -1.4, hw: 0.74, a: 0, on: false, hold: 0, jolt: 0, rattleT: 0, leaves: [], pool: null };
function buildEntrance() {
  const G0 = LEVEL.group, X = ENT.x, W = 0.75, H = 2.28, iron = envMat({ color: 0x4d6a72, kind: 3, dirt: 0.05 }), rim = envMat({ color: 0x5c7a82, kind: 3, dirt: 0.03 });
  // 문 너머는 하얀 거리
  const out = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.3), new THREE.MeshBasicMaterial({ color: 0xffffff })); out.rotation.y = Math.PI; out.position.set(X, 1.15, ZS - 0.02); G0.add(out);
  const fr = []; for (const [x, y, w, h, d] of [[X - 0.78, 1.17, 0.08, 2.34, 0.08], [X + 0.78, 1.17, 0.08, 2.34, 0.08], [X, 2.4, 1.72, 0.2, 0.2], [X, 0.012, 1.56, 0.024, 0.16]]) { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, ZS - d / 2); fr.push(g); }
  G0.add(new THREE.Mesh(mergeGeos(fr), iron));
  const glass = new THREE.MeshBasicMaterial({ map: TEX.film, transparent: true, depthWrite: false });
  for (const s of [-1, 1]) {
    const g = new THREE.Group(), bars = []; g.position.set(X + s * W / 2, 0, ZS - 0.125); G0.add(g);
    for (const [x, y, w, h] of [[-W / 2 + 0.035, H / 2 + 0.03, 0.07, H], [W / 2 - 0.035, H / 2 + 0.03, 0.07, H], [0, H, 0.62, 0.08], [0, 0.11, 0.62, 0.16]]) { const b = new THREE.BoxGeometry(w, h, 0.05); b.translate(x, y, 0); bars.push(b); }
    const h = new THREE.BoxGeometry(0.03, 0.5, 0.05); h.translate(-s * (W / 2 - 0.13), 1.08, -0.05); bars.push(h);
    g.add(new THREE.Mesh(mergeGeos(bars), rim));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.61, 2.09), glass); p.rotation.y = Math.PI; p.position.set(0, 1.225, 0); p.renderOrder = 2; g.add(p);
    ENT.leaves.push({ g, s, x: g.position.x });
  }
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.8), new THREE.MeshBasicMaterial({ map: TEX.glow, color: 0xfff6dc, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(X, 0.02, ZS - 1.1); pool.renderOrder = 1; G0.add(pool); ENT.pool = pool;
}
function entReset() { ENT.a = ENT.hold = ENT.jolt = ENT.rattleT = 0; ENT.on = false; entPlace(); }
function entPlace() { const o = ENT.a * 0.735 + Math.sin(G.t * 75) * 0.012 * ENT.jolt; for (const l of ENT.leaves) l.g.position.x = l.x + l.s * o; ENT.pool.material.opacity = ENT.a * 0.95; }
function doorsReset() { for (const d of DOORS) { d.a = d.target = 0; for (const l of d.leaves) l.pv.rotation.y = 0; d.inner.visible = false; d.pool.material.opacity = 0; } }
function buildProps() {
  const G0 = LEVEL.group, lit = (geo, col, x, y, z, line = true) => { const m = new THREE.Mesh(geo, toonLit(col)); m.position.set(x, y, z); if (line) m.add(new THREE.Mesh(geo, OUT_LIT)); G0.add(m); return m; };
  const sheet = (tex, w, h, x, y, z, ry, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), envMat({ map: tex, kind: 3, dirt: 0.04, ...o })); m.position.set(x, y, z); m.rotation.y = ry; G0.add(m); return m; };
  // 층계참 창문과 바닥에 떨어진 햇빛
  const frame = [], glass = new THREE.MeshBasicMaterial({ map: TEX.window });
  const box = (x, y, z, w, h, d) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); frame.push(g); };
  const sunG = new THREE.BufferGeometry(); sunG.setAttribute('position', new THREE.Float32BufferAttribute([-1.1, 0, -4.0, 1.1, 0, -4.0, 1.75, 0, -2.2, -0.45, 0, -2.2], 3)); sunG.setIndex([0, 2, 1, 0, 3, 2]);
  const sunM = new THREE.MeshBasicMaterial({ color: 0xfff0bf, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  for (let k = 0; k < FLOORS; k++) {
    const y = k * SH + SH / 2 + 1.72, w = 2.5, h = 1.55, z = ZN + 0.03;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glass); p.position.set(0, y, z); G0.add(p);
    for (const [dx, dy, bw, bh] of [[0, h / 2, w + 0.12, 0.09], [0, -h / 2, w + 0.2, 0.11], [-w / 2, 0, 0.09, h], [w / 2, 0, 0.09, h], [0, 0, 0.06, h], [-w / 4, 0, 0.03, h], [w / 4, 0, 0.03, h]]) box(dx, y + dy, z + 0.02, bw, bh, 0.08);
    const s = new THREE.Mesh(sunG, sunM); s.position.y = k * SH + SH / 2 + 0.018; s.renderOrder = 1; G0.add(s);
  }
  G0.add(new THREE.Mesh(mergeGeos(frame), envMat({ color: 0xf7f7f2, kind: 3, dirt: 0.05 })));
  // 층 번호, 포스터, 소화전, 소화기, 화분
  const noM = TEX.floorNo.map((t) => new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, opacity: 0.92 }));
  for (let k = 0; k <= FLOORS; k++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), noM[k]); m.rotation.y = Math.PI; m.position.set(k ? -1.5 : -0.02, k * SH + 0.62, ZS - 0.02); m.renderOrder = 1; G0.add(m); }
  for (let k = 0; k < FLOORS; k++) {
    const yA = k * SH, yB = yA + SH / 2;
    sheet(k % 2 ? TEX.poster2 : TEX.poster, 0.94, 1.34, -SW + 0.02, yA + RUN * SLOPE + 1.98, 0, Math.PI / 2);
    sheet(k % 2 ? TEX.poster : TEX.poster2, 0.94, 1.34, SW - 0.02, yB + RUN * SLOPE + 1.98, 0, -Math.PI / 2);
    // 천장에 매단 '옥상' 표지
    { const y = yA + 3.36, z = RUN + 0.1, m = envMat({ color: 0x2c3a48, kind: 3, dirt: 0.02 }); sheet(TEX.exit, 1.0, 0.25, 0, y, z + 0.022, 0, { gain: 1.3 }); const b = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.3, 0.04), m); b.position.set(0, y, z); G0.add(b); for (const x of [-0.4, 0.4]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.28, 5), m); r.position.set(x, y + 0.28, z); G0.add(r); } }
    if (k) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.78, 0.16), [0, 1, 2, 3, 5].reduce((a, i) => { a[i] = envMat({ color: 0xb52d26, kind: 3, dirt: 0.03 }); return a; }, [])); b.material[4] = b.material[5] = envMat({ map: TEX.fireBox, kind: 3, dirt: 0.03 }); b.position.set(-SW + 0.42, yA + 1.75, ZS - 0.09); G0.add(b); }
    const e = new THREE.CapsuleGeometry(0.075, 0.3, 4, 12); lit(e, 0xd8261f, SW - 0.2, yB + 0.24, ZN + 0.2); lit(new THREE.CylinderGeometry(0.03, 0.045, 0.1, 8), 0x23262b, SW - 0.2, yB + 0.5, ZN + 0.2, false);
    // 화분
    const px = -SW + 0.32, pz = ZN + 0.32; lit(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 12), 0xc9693f, px, yB + 0.17, pz);
    const leaf = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.07, 0.24 + 0.03 * (i % 3), 0.035); g.translate(0, 0.24, 0); g.rotateX(0.5 + 0.12 * (i % 3)); g.rotateY(a); leaf.push(g); } lit(mergeGeos(leaf), 0x3f9a4c, px, yB + 0.3, pz);
  }
  buildEntrance();
  // 계단 밑 창고 문
  const cd = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 2.02), envMat({ color: 0x7f8f8c, map: TEX.labDoor[0], kind: 3, dirt: 0.3 })); cd.position.set(1.5, 1.01, RUN + 0.012); G0.add(cd);
  // 권총 탄약
  const boxGeo = new THREE.BoxGeometry(0.3, 0.17, 0.2), aMat = envMat({ map: TEX.ammo, kind: 3, dirt: 0 });
  const spots = []; for (let k = 0; k < FLOORS; k++) { spots.push([-1.3, ZN + 0.42, k * SH + SH / 2]); if (k) spots.push([-1.3, ZS - 0.62, k * SH]); } spots.push([-SW + 0.7, ZS - 0.5, ROOF_Y]);
  for (let i = 0; i < 8; i++) {
    const m = new THREE.Mesh(boxGeo, aMat); m.add(new THREE.Mesh(boxGeo, OUT_LIT)); NEAR.add(m); const s = spots[i];
    LEVEL.ammo.push(s ? { x: s[0], z: s[1], y: s[2], n: 18, m, home: s, taken: false, drop: false } : { x: 0, z: 0, y: 0, n: 18, m, taken: true, drop: true });
  }
}
function ammoReset() { for (const a of LEVEL.ammo) { a.taken = a.drop; if (!a.drop) { [a.x, a.z, a.y] = a.home; } ammoPlace(a); } }
function ammoPlace(a) { a.m.visible = !a.taken; a.m.position.set(a.x, stepAt(a.x, a.z, a.y) + 0.086, a.z); a.m.rotation.y = (a.x * 7 + a.z * 3) % 1.2 - 0.6; }

// ───────────────────────── 옥상 ─────────────────────────
// 초록 방수 페인트 바닥, 앞쪽 난간에 라이플을 얹어 둔 탁자, 뒤쪽에 계단실에서 올라오는 문
const DECK_BOXES = [];
const DK = { x: 0, z: 0, a: 0, target: 0, speed: 10, leaf: null, pool: null };
function deckBox(x0, x1, z0, z1, h, solid = true, y0 = 0) { const R = PZA.ROOF; const b = { x0: R.x + x0, x1: R.x + x1, z0: R.z + z0, z1: R.z + z1, m: 0, c: R.y + y0 + h, th: h, kind: 'wall', solid, off: false }; DECK_BOXES.push(b); return b; }
function buildDeck() {
  const { box, cyl, orb, rod, plane, group, deck, roof, toon, basic, tiled, texPanel, shadow, batch, ROOF: R } = PZA;
  roof.add(new THREE.HemisphereLight(0xfff9ee, 0xb9d3c0, 1.75)); const sun = new THREE.DirectionalLight(0xffeccb, 2.5); sun.position.set(-7, 11, 5); roof.add(sun);
  const st = group(deck), ink = 0x263142, white = 0xf4f1e6;
  // 바닥: 우레탄 방수 페인트. 이음매와 얼룩
  const green = paintTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3f9d6b'; g.fillRect(0, 0, w, h); const Q = rng(8);
    for (let i = 0; i < 60; i++) { const x = Q() * w, y = Q() * h, r = 20 + Q() * 70, gr = g.createRadialGradient(x, y, 2, x, y, r), a = Q() > 0.5; gr.addColorStop(0, a ? 'rgba(20,80,52,0.20)' : 'rgba(150,220,170,0.20)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    g.strokeStyle = 'rgba(18,70,46,0.55)'; g.lineWidth = 4; g.strokeRect(0, 0, w, h);
  }, { repeat: true });
  plane(deck, 0, 0, 4.2, 16.4, 8.9, tiled(green, 5.4, 2.9), -Math.PI / 2); deckBox(-8.2, 8.2, -0.3, 8.7, 1, false, -1);
  // 난간: 앞은 낮은 턱 위에 파이프, 옆과 뒤는 벽
  box(st, 0, 0.21, -0.12, 16.6, 0.42, 0.3, 0xcfd8cf); box(st, 0, 0.44, -0.12, 16.6, 0.06, 0.4, 0xf0e6cc); deckBox(-8.3, 8.3, -0.27, 0.03, 0.46);
  for (const n of [-1, 1]) {
    for (let i = 0; i < 8; i++) cyl(st, n * (1.22 + i * 0.95), 0.7, -0.12, 0.022, 0.5, ink, 8);
    for (const y of [0.68, 0.94]) rod(st, n * 1.22, y, -0.12, n * 7.9, y, -0.12, 0.025, ink, false, 8);
    box(st, n * 8.12, 0.5, 4.2, 0.26, 1.0, 8.9, 0xd9dccd); box(st, n * 8.12, 1.03, 4.2, 0.36, 0.07, 9.0, 0xf0e6cc); deckBox(n < 0 ? -8.3 : 7.98, n < 0 ? -7.98 : 8.3, -0.3, 8.7, 1.06);
  }
  box(st, 0, 0.5, 8.62, 16.4, 1.0, 0.26, 0xd9dccd); box(st, 0, 1.03, 8.62, 16.4, 0.07, 0.36, 0xf0e6cc); deckBox(-8.3, 8.3, 8.48, 8.8, 1.06);
  // 노란 안전선
  for (let i = 0; i < 12; i++) { const m = box(st, -7.4 + i * 1.34, 0.012, 0.62, 0.72, 0.014, 0.12, 0xffcf3a); m.userData.move = Math.abs(-7.4 + i * 1.34) < 1.3; }
  // 계단실 옥탑
  const hx = 3.4, hz = 5.9; DK.x = R.x + hx; DK.z = R.z + hz;
  box(st, hx - 1.35, 1.45, hz + 1.45, 1.5, 2.9, 2.9, 0xf1ead8); box(st, hx + 1.35, 1.45, hz + 1.45, 1.5, 2.9, 2.9, 0xf1ead8); box(st, hx, 2.55, hz + 1.45, 1.2, 0.7, 2.9, 0xf1ead8); box(st, hx, 1.45, hz + 2.7, 1.2, 2.9, 0.4, 0xf1ead8);
  for (const n of [-1, 1]) box(st, hx + n * 1.35, 0.55, hz - 0.012, 1.5, 1.1, 0.03, 0x1f8a90);
  box(st, hx, 2.98, hz + 1.35, 4.7, 0.16, 3.5, 0x3b5a66); box(st, hx, 2.3, hz - 0.36, 1.7, 0.07, 0.8, 0x3b5a66);
  deckBox(hx - 2.1, hx - 0.6, hz, 8.7, 2.9); deckBox(hx + 0.6, hx + 2.1, hz, 8.7, 2.9); DK.wall = deckBox(hx - 0.6, hx + 0.6, hz + 0.02, 8.7, 2.9);
  const ex = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.3), new THREE.MeshBasicMaterial({ map: TEX.floorNo[3], transparent: true })); ex.scale.set(0.42, 1.6, 1); ex.rotation.y = Math.PI; ex.position.set(hx + 1.3, 1.75, hz - 0.03); deck.add(ex);
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.2), new THREE.MeshBasicMaterial({ color: 0x35505a })); inside.rotation.y = Math.PI; inside.position.set(hx, 1.1, hz + 0.6); deck.add(inside);
  const pv = new THREE.Group(); pv.position.set(hx - 0.6, 0, hz + 0.02); deck.add(pv);
  const dm = new THREE.MeshLambertMaterial({ map: TEX.roofDoor }), de = new THREE.MeshLambertMaterial({ color: 0x56707a });
  const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.18, 0.06), [de, de, de, de, dm, dm]); leaf.position.set(0.6, 1.1, 0); pv.add(leaf); DK.leaf = pv;
  // 물탱크, 실외기, 텃밭 상자, 빨랫줄에 널린 가운
  cyl(st, -5.6, 1.25, 6.7, 1.15, 1.9, 0x2f7fcb, 26, 1.12, true); cyl(st, -5.6, 2.32, 6.7, 1.12, 0.28, 0x2f7fcb, 26, 0.5, true); cyl(st, -5.6, 2.5, 6.7, 0.36, 0.14, 0x1f5c96, 16);
  for (const y of [0.7, 1.25, 1.8]) cyl(st, -5.6, y, 6.7, 1.17, 0.05, 0x1f5c96, 26); for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) cyl(st, -5.6 + x, 0.16, 6.7 + z, 0.08, 0.32, ink, 8); deckBox(-6.7, -4.5, 5.6, 7.8, 2.4); shadow(deck, -5.6, 0, 6.7, 3.4, 3.4);
  for (let i = 0; i < 3; i++) {
    const x = -7.35, z = 1.7 + i * 1.25; box(st, x, 0.52, z, 0.5, 0.86, 1.0, white, true); cyl(st, x + 0.262, 0.52, z, 0.33, 0.02, 0x39464f, 22).rotation.z = Math.PI / 2; const hub = cyl(st, x + 0.28, 0.52, z, 0.08, 0.02, 0xcfd6d3, 12); hub.rotation.z = Math.PI / 2;
    for (let j = 0; j < 3; j++) { const r = rod(st, x + 0.275, 0.52 + 0.3 * Math.sin(j * 1.05), z + 0.3 * Math.cos(j * 1.05), x + 0.275, 0.52 - 0.3 * Math.sin(j * 1.05), z - 0.3 * Math.cos(j * 1.05), 0.008, 0xcfd6d3, false, 5); r.userData.move = false; }
  }
  deckBox(-7.98, -7.05, 1.1, 4.8, 0.95);
  for (let i = 0; i < 3; i++) { const x = 6.9, z = 1.4 + i * 1.2; box(st, x, 0.2, z, 0.95, 0.4, 0.85, 0xb8552f, true); box(st, x, 0.4, z, 0.85, 0.04, 0.75, 0x5b3a2a); for (let j = 0; j < 6; j++) { orb(st, x - 0.28 + (j % 3) * 0.28, 0.56, z - 0.18 + (j > 2 ? 0.36 : 0), 0.13, 0.17, 0.13, [0x4fae4c, 0x79c05a, 0x3f9a4c][(i + j) % 3], true); if (i === 1) orb(st, x - 0.2 + (j % 3) * 0.26, 0.55, z - 0.32 + (j > 2 ? 0.6 : 0), 0.035, 0.05, 0.035, 0xe23b2f); } }
  deckBox(6.4, 7.98, 0.9, 4.3, 0.6);
  for (const x of [-4.2, -0.6]) { cyl(st, x, 1.05, 7.6, 0.035, 2.1, ink, 8); box(st, x, 2.05, 7.6, 0.05, 0.05, 0.6, ink); } rod(st, -4.2, 2.05, 7.6, -0.6, 2.05, 7.6, 0.008, 0x6f7f86, false, 4);
  for (let i = 0; i < 3; i++) {
    const x = -3.5 + i * 1.1, c = i === 1 ? 0xd9f3ee : 0xffffff; box(st, x, 1.52, 7.6, 0.56, 0.95, 0.05, c, true); for (const n of [-1, 1]) { const a = box(st, x + n * 0.36, 1.62, 7.6, 0.17, 0.62, 0.05, c, true); a.rotation.z = n * 0.16; }
    box(st, x + 0.13, 1.62, 7.57, 0.13, 0.12, 0.012, 0xcfe0de); rod(st, x, 1.98, 7.565, x, 1.06, 7.565, 0.005, 0x8ba4a6, false, 4);
  }
  batch(st);
  // 문이 열릴 때
  DK.leafA = 0;
  // 탁자와 의자에는 부딪힌다
  deckBox(-1.12, 1.12, 0.08, 1.3, 0.92); deckBox(-0.1, 0.66, 2.05, 2.8, 0.6);
}
function deckDoorTick(dt) {
  if (Math.abs(DK.a - DK.target) < 0.001) return;
  DK.a = approach(DK.a, DK.target, DK.speed, dt); DK.leaf.rotation.y = DK.a * 1.9; DK.wall.off = DK.a > 0.5;
}


// ───────────────────────── 나 ─────────────────────────
const EYE = 1.36;
const PL = { x: 0, z: 0, y: 0, eye: EYE, s: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, r: 0.27, stepAcc: 0, bob: 0, bobAmt: 0, kick: 0, kickYaw: 0, shake: 0, clingers: [], pressure: 0, grace: 0, lastYaw: 0, lastPitch: 0, run: 0, running: false, runBlock: 0 };
const INPUT = { mx: 0, mz: 0, keys: { x: 0, z: 0 }, stick: { x: 0, z: 0 }, fire: false, trigger: false, tapFire: false, lookIdle: 0, run: false, stickRun: false };
function playerReset(x, z, y, yaw = 0) {
  Object.assign(PL, { x, z, y, yaw, pitch: 0, vx: 0, vz: 0, stepAcc: 0, bob: 0, bobAmt: 0, kick: 0, kickYaw: 0, shake: 0, pressure: 0, grace: 0, run: 0, running: false, runBlock: 0, lastYaw: yaw, lastPitch: 0 });
  PL.clingers.length = 0;
  PL.eye = PL.y + EYE; PL.s = pathS(x, z, y);
}
function playerMove(dt, canMove) {
  let ix = INPUT.keys.x + INPUT.stick.x, iz = INPUT.keys.z + INPUT.stick.z;
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
  if (!canMove) { ix = 0; iz = 0; }
  const fx = -Math.sin(PL.yaw), fz = -Math.cos(PL.yaw), rx = Math.cos(PL.yaw), rz = -Math.sin(PL.yaw);
  // 앞으로는 조금 더 빠르게
  const fwd = -iz;
  let spd = fwd > 0 ? lerp(3.0, 3.6, fwd) : 3.0;
  const nCling = PL.clingers.length;
  // 달리기: PC는 Shift, 휴대폰은 스틱을 앞으로 끝까지. 쏘거나 붙잡히면 멈춤
  PL.runBlock -= dt;
  const run = canMove && (INPUT.run || INPUT.stickRun) && fwd > 0.55 && !nCling && PL.runBlock <= 0 && WEP.stabT <= 0 && !SC.z;
  PL.running = run;
  PL.run = approach(PL.run, run ? 1 : 0, run ? 7 : 13, dt);
  if (run) { spd = lerp(4.3, 5.0, fwd); ix *= 0.6; }
  if (SC.z) spd *= 0.4;   // 조준경을 들여다보는 동안은 천천히
  // 발목을 잡혔으면 훨씬 무겁다
  if (nCling) { let w = 0; for (const q of PL.clingers) w += q.kind === 2 ? 1.9 : 1; spd *= Math.max(0.16, 1 - 0.24 * w); }
  const tx = (fx * fwd + rx * ix) * spd, tz = (fz * fwd + rz * ix) * spd;
  const k = (tx || tz) ? 11 : 14;
  PL.vx = approach(PL.vx, tx, k, dt); PL.vz = approach(PL.vz, tz, k, dt);
  const ox = PL.x, oz = PL.z;
  PL.x += PL.vx * dt; PL.z += PL.vz * dt;
  for (let i = 0; i < 2; i++) collideCircle(PL, PL.r);
  const moved = Math.hypot(PL.x - ox, PL.z - oz);
  PL.vx = (PL.x - ox) / Math.max(dt, 1e-4); PL.vz = (PL.z - oz) / Math.max(dt, 1e-4);
  PL.y = approach(PL.y, floorAt(PL.x, PL.z, PL.y), 14, dt);
  PL.eye = PL.y + EYE;
  if (AREA === 'stairs') PL.s = pathS(PL.x, PL.z, PL.y);
  const sp = Math.hypot(PL.vx, PL.vz);
  PL.bobAmt = approach(PL.bobAmt, clamp(sp / 3.4, 0, 1.45), 8, dt);
  PL.bob += moved * (PL.running ? 2.2 : 2.55);
  PL.stepAcc += moved;
  if (PL.stepAcc > (PL.running ? 0.84 : 0.66)) { PL.stepAcc = 0; sfxStep('tile', 0.62 * (PL.running ? 1.3 : 1)); }
}
// 걸어가는 쪽이 오르막이면 위를, 내리막이면 아래를 본다 (휴대폰에서 걷는 동안에만 천천히)
function restPitch() {
  const d = downhill(PL.x, PL.z);
  if (AREA !== 'stairs') return -0.04;
  const f = -Math.cos(PL.yaw);
  if (d) return -d * f * 0.27;
  // 층계참에서 계단 쪽을 보고 있으면 미리 조금 올려다본다
  return -0.02;
}

// ── 조준경 ──
// 0 맨눈, 1·2 배율. 라이플을 들었을 때만. span: 광장 한가운데(33m)에서 화면 짧은 쪽에 들어오는 너비(m)
const SC = { z: 0, k: 0, lean: 0, spans: [0, 9.2, 4.4], fov: 20, base: 64, sens: 1, rec: 0, recT: 9, mem: null, last: 1 };
const scoped = () => SC.k > 0.5;
const AIM_D = 33;
function scopeFov(z) {
  const half = Math.atan(SC.spans[z] / 2 / AIM_D);
  return (VW < VH ? 2 * Math.atan(Math.tan(half) * VH / VW) : 2 * half) * 180 / Math.PI;
}
function zoomSet(z, quiet = false) {
  if (z && (AREA !== 'roof' || WEP.cur !== 'rifle' || PL.clingers.length)) z = 0;
  if (z === SC.z) return;
  const from = SC.z; SC.z = z; if (z) SC.last = z;
  // 엉뚱한 데(건물 벽이나 하늘)를 보다가 눈을 대면 가장 가까운 사람 쪽으로 돌려 준다
  if (z && !from && !quiet) aimAssist();
  if (!quiet) sfxZoom(z ? 1 : 0.8);
  hudZoom();
}
function aimAssist() {
  const fy = Math.tan(PL.pitch), up = PL.eye, dist = fy < -0.05 ? up / -fy : 999, gx = PL.x - Math.sin(PL.yaw) * dist, gz = PZA.ROOF.z - Math.cos(PL.yaw) * dist;
  if (gx > -43 && gx < 17 && gz > -7 && gz < 17) return;
  let best = -1, bd = 1e9; for (let j = 0; j < 3; j++) { if (!open(j)) continue; const a = Math.abs(wrapAngle(Math.atan2(PL.x - GX[j], PZA.ROOF.z) - PL.yaw)); if (a < bd) { bd = a; best = j; } }
  if (best >= 0) swing(Math.atan2(PL.x - GX[best], PZA.ROOF.z - 0.4), aimPitch(GX[best]), 0.22, SC.z);
}
const aimPitch = (x) => -Math.atan2(PL.eye - 0.95, Math.hypot(PL.x - x, PZA.ROOF.z - 0.4));
function zoomCycle() { zoomSet((SC.z + 1) % SC.spans.length); }
function scopeTick(dt) {
  // 붙잡히거나 총을 바꾸거나 광장을 등지면 조준경에서 눈을 뗀다
  if (SC.z && (WEP.cur !== 'rifle' || WEP.switchT > 0 || PL.clingers.length || Math.abs(wrapAngle(PL.yaw)) > 1.25)) zoomSet(0, true);
  SC.k = clamp(SC.k + dt * (SC.z ? 6 : -7), 0, 1);
  // 저격총을 들고 난간 앞에서 광장을 보면 몸을 내밀어, 맨눈으로도 광장이 한눈에 들어온다
  const lean = AREA === 'roof' && WEP.cur === 'rifle' && WEP.switchT <= 0 && !PL.clingers.length && Math.abs(wrapAngle(PL.yaw)) < 1.1 && PL.z < PZA.ROOF.z + 2.5;
  SC.lean = approach(SC.lean, lean ? 1 : 0, lean ? 6 : 12, dt); if (SC.lean < 0.002) SC.lean = 0;
  const want = SC.z ? scopeFov(SC.z) : scopeFov(SC.last);
  SC.fov = SC.k < 0.05 ? want : approach(SC.fov, want, 14, dt);
  SC.recT += dt;
  SC.rec = Math.exp(-SC.recT * 6.5) * (1 - Math.exp(-SC.recT * 70));
}
// 조준경은 광장 안에서만 돈다: 사람들이 들어오는 양 끝, 바로 아래, 건너편 건물 앞까지. 손가락을 끈 채로 둬도 하늘이나 벽으로 흘러가지 않는다
function scopeLimit(dt) {
  if (!SC.z || QT.t > 0) return;
  const k = 1 - Math.exp(-18 * dt), y = wrapAngle(PL.yaw), z = PZA.ROOF.z - 12;
  PL.yaw += (clamp(y, Math.max(-1.2, Math.atan2(PL.x - 19.6, z)), Math.min(1.2, Math.atan2(PL.x + 45.6, z))) - y) * k;
  PL.pitch += (clamp(PL.pitch, -1.12, -0.42) - PL.pitch) * k;
}
const _tan = (f) => Math.tan(f * Math.PI / 360);
function applyCamera(dt) {
  PL.kick = approach(PL.kick, 0, 9, dt);
  PL.kickYaw = approach(PL.kickYaw, 0, 10, dt);
  PL.shake = approach(PL.shake, 0, 7, dt);
  const sh = PL.shake, base = fovFor(VW / VH, 64, 70, 120);
  let fov = base, z = lerp(PL.z, Math.min(PL.z, PZA.ROOF.z - 0.4), SC.lean), up = 0;
  if (SC.k > 0) {
    // 눈을 조준경에 대면 총이 난간 위로 나가 있는 자리에서 본다
    const k = easeInOutSine(SC.k); fov = Math.atan(lerp(_tan(base), _tan(SC.fov), k)) * 360 / Math.PI; z = lerp(z, PZA.ROOF.z - 0.4, k); up = 0.02 * k;
    fov *= 1 + 0.05 * SC.rec * k;
  }
  const zr = _tan(fov) / _tan(base);
  SC.sens = zr < 0.98 ? clamp(zr * 1.55, 0.03, 1) : 1;
  camera.position.set(PL.x + (sh ? rand(-1, 1) * sh * 0.02 : 0), PL.eye + up + (sh ? rand(-1, 1) * sh * 0.02 : 0), z);
  camera.rotation.set(PL.pitch + PL.kick * lerp(1, zr, SC.k) + SC.rec * 0.2 * _tan(fov) * SC.k, PL.yaw + PL.kickYaw * lerp(1, zr, SC.k), SC.rec * 0.025 * SC.k * (SC.side || 1));
  if (Math.abs(camera.fov - fov) > 0.001) { camera.fov = fov; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  // 사람 비추는 빛: 내 머리 위 뒤쪽에서 얼굴 쪽으로
  const fx = -Math.sin(PL.yaw), fz = -Math.cos(PL.yaw);
  keyLight.position.set(PL.x - fx * 1.5, PL.eye + 2.2, PL.z - fz * 1.5);
  keyLight.target.position.set(PL.x + fx * 4, PL.eye - 0.4, PL.z + fz * 4);
}


// ───────────────────────── 손과 총 (따로 그림) ─────────────────────────
const VM_OUT = (() => {
  const m = new THREE.MeshBasicMaterial({ color: 0x1f1a24, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPx = OUTLINE.px; sh.uniforms.uRes = OUTLINE.res;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPx;\nuniform vec2 uRes;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 oV = normalize(normalMatrix * normal);
        vec2 oD = oV.xy; float oL = length(oD); oD = oL > 0.0001 ? oD / oL : vec2(0.0);
        gl_Position.xy += oD * uPx * 1.6 / uRes * gl_Position.w;`);
  };
  m.customProgramCacheKey = () => 'vm-outline';
  return m;
})();
const vmToon = (c, extra = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: GRAD, ...extra });
const VMM = { skin: vmToon('#ffcfb0'), sleeve: vmToon('#4fb0ee'), cuff: vmToon('#ffffff'), gun: vmToon(alt('#26252c', '#74cc2c')), gunHi: vmToon(alt('#848793', '#ff8b2e')), blade: vmToon(alt('#e6eaef', '#ffdc45')), handle: vmToon(alt('#1b1a1f', '#ff74b1')), brass: vmToon(alt('#d8a840', '#8fd6fb')), mag: vmToon(alt('#3a3940', '#8fd6fb')) };
const vmHemi = new THREE.HemisphereLight(0xffffff, 0x8f7a46, 1.4);
const vmKey = new THREE.DirectionalLight(0xffffff, 1.5); vmKey.position.set(-0.6, 1.2, 0.6);
vmScene.add(vmHemi, vmKey, vmCamera);
function vmPart(geo, mat, parent, outline = true) {
  const m = new THREE.Mesh(geo, mat); parent.add(m);
  if (outline) m.add(new THREE.Mesh(geo, VM_OUT));
  return m;
}
const VGS = 1.15;              // 손에 든 권총 크기 (본편 3인칭은 1.6배)
const _down = new THREE.Vector3(0, -1, 0);
function pistolGeo() {
  const slide = new THREE.BoxGeometry(0.046, 0.054, 0.2); slide.translate(0, 0.03, 0.06);
  const muzzle = new THREE.CylinderGeometry(0.013, 0.013, 0.014, 10); muzzle.rotateX(Math.PI / 2); muzzle.translate(0, 0.035, 0.162);
  const sight = new THREE.BoxGeometry(0.012, 0.014, 0.012); sight.translate(0, 0.062, 0.14);
  const rsight = new THREE.BoxGeometry(0.03, 0.012, 0.012); rsight.translate(0, 0.062, -0.03);
  const grip = new THREE.BoxGeometry(0.04, 0.12, 0.058); grip.rotateX(-0.28); grip.translate(0, -0.04, -0.02);
  const guard = new THREE.TorusGeometry(0.026, 0.008, 6, 12, Math.PI); guard.rotateY(Math.PI / 2); guard.rotateX(Math.PI); guard.translate(0, -0.002, 0.03);
  const frame = new THREE.BoxGeometry(0.042, 0.03, 0.15); frame.translate(0, -0.006, 0.05);
  const top = mergeGeos([slide, muzzle, sight, rsight]), low = mergeGeos([grip, guard, frame]);
  for (const g of [top, low]) { g.scale(VGS, VGS, VGS); g.rotateY(Math.PI); }
  return { top, low };
}
function gripHandGeo() {
  // 본편의 손잡이 쥔 손 (본편 총 1.6배 기준 → 지금 크기로 줄이고 총구가 -Z를 보게 돌림)
  const palm = G3.ell(0.050, 0.050, 0.047, 16, 12); palm.translate(0.026, -0.065, -0.070);
  const parts = [palm];
  for (let f = 0; f < 4; f++) { const finger = G3.ell(0.051, 0.018, 0.045, 14, 10); finger.translate(0.025, -0.027 - f * 0.022, -0.038); parts.push(finger); }
  const thumb = G3.ell(0.027, 0.018, 0.042, 14, 10); thumb.rotateX(-0.25); thumb.translate(0.066, -0.028, -0.055); parts.push(thumb);
  const g = mergeGeos(parts); g.rotateY(Math.PI);
  const k = 0.82; g.scale(k, k, k);
  return g;
}
function knifeGeo() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0); shape.lineTo(0.034, 0); shape.quadraticCurveTo(0.03, 0.17, 0.0, 0.24); shape.lineTo(-0.004, 0.06); shape.lineTo(0, 0);
  const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.008, bevelEnabled: false }); blade.translate(-0.015, 0.0, -0.004);
  return blade;
}
const GUN_G = pistolGeo(), HAND_G = gripHandGeo(), KNIFE_G = knifeGeo();
const VM = { root: new THREE.Group(), arms: [], rifle: null, knife: null, mags: [] };
vmCamera.add(VM.root);
// 손목에서 화면 밖(아래 뒤쪽)으로 빠지는 소매
function forearm(parent, x, y, z, dir, len = 0.55, r = 0.05) {
  const fa = new THREE.Group(); fa.position.set(x, y, z); parent.add(fa);
  fa.quaternion.setFromUnitVectors(_down, dir.clone().normalize());
  const wristG = G3.cap(r * 0.66, 0.03, 10); wristG.translate(0, -0.012, 0); vmPart(wristG, VMM.skin, fa);
  const cuffG = new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.034, 16); cuffG.translate(0, -0.046, 0); vmPart(cuffG, VMM.cuff, fa);
  const sleeveG = G3.cap(r, len, 14); sleeveG.translate(0, -0.06 - len / 2, 0); vmPart(sleeveG, VMM.sleeve, fa);
  return fa;
}
function makeArm(side) {
  // side: 1 오른손, -1 왼손 (거울)
  const g = new THREE.Group();
  const inner = new THREE.Group(); g.add(inner);
  inner.scale.x = side;
  const gun = new THREE.Group(); inner.add(gun);
  const slide = vmPart(GUN_G.top, VMM.gunHi, gun);
  vmPart(GUN_G.low, VMM.gun, gun);
  if (MILD) { const tank = vmPart(G3.ell(0.03, 0.034, 0.046, 14, 10), vmToon('#8fdcff'), gun); tank.position.set(0, 0.082, -0.028); }   // 물통
  const hand = vmPart(HAND_G, VMM.skin, gun);
  forearm(inner, 0.004, -0.112, 0.05, new THREE.Vector3(0.3, -0.62, 0.72));
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flash.position.set(0, 0.043, -0.22); flash.scale.set(0.1, 0.1, 1); flash.visible = false; gun.add(flash);
  // 칼 (붙잡혔을 때 오른손)
  const knife = new THREE.Group(); knife.visible = false; inner.add(knife);
  const kb = vmPart(KNIFE_G, VMM.blade, knife); kb.rotation.x = -Math.PI / 2; kb.position.set(0, 0.0, -0.05); kb.scale.setScalar(0.85);
  const kh = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.03, 0.095), VMM.handle); kh.position.set(0, 0.0, 0.0); knife.add(kh); kh.add(new THREE.Mesh(kh.geometry, VM_OUT));
  const kf = vmPart(G3.ell(0.036, 0.04, 0.05, 12, 10), VMM.skin, knife); kf.position.set(0, -0.012, 0.01);
  VM.root.add(g);
  return { g, inner, gun, slide, hand, flash, knife, side, rec: 0, flashT: 0, slideT: 0 };
}
VM.arms = [makeArm(1), makeArm(-1)];
VM.knife = VM.arms[0].knife;
// 떨어지는 탄창
for (let i = 0; i < 2; i++) {
  const m = vmPart(new THREE.BoxGeometry(0.036, 0.09, 0.05), VMM.mag, VM.root); m.visible = false;
  VM.mags.push({ m, t: 0, vx: 0, vy: 0 });
}
let VM_LAYOUT = { x: 0.19, y: -0.128, z: -0.48, sx: 0.16, sy: -0.2, sz: -0.52 };
function vmLayout() {
  // 좁은 세로 화면에서는 총을 가운데 아래로 모은다
  const a = VW / VH;
  const k = clamp((a - 0.55) / 1.1, 0, 1);
  const wide = clamp((a - 1.8) / 0.5, 0, 1);   // 가로로 아주 긴 휴대폰: 조금 멀리
  VM_LAYOUT = { x: lerp(0.088, 0.19, k) + wide * 0.03, y: lerp(-0.2, -0.128, k) - wide * 0.012, z: lerp(-0.64, -0.48, k) - wide * 0.1, sx: lerp(0.075, 0.16, k) + wide * 0.02, sy: lerp(-0.26, -0.2, k) - wide * 0.01, sz: lerp(-0.7, -0.52, k) - wide * 0.08 };
}

// 저격총: 옥상 탁자에 놓인 그 총 (손에 든 모양)
function makeRifleModel() {
  const g = new THREE.Group(), mk = (c) => vmToon(c);
  const metal = mk(alt(0x2c3945, 0x2f9be6)), hi = mk(alt(0x5a6b74, 0x8fdcff)), wood = mk(alt(0x9a4a2a, 0x74cc2c)), rim = mk(alt(0x12161f, 0xff8b2e)), brass = mk(0xeeb455), glass = mk(0x4fb2dd);
  const part = (geo, mat, x, y, z, outline = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); if (outline) m.add(new THREE.Mesh(geo, VM_OUT)); return m; };
  const tube = (r, l, n = 12, r2 = r) => { const c = new THREE.CylinderGeometry(r2, r, l, n); c.rotateX(Math.PI / 2); return c; };
  part(tube(0.017, 0.62), metal, 0, 0.02, -0.62); part(tube(0.028, 0.1), rim, 0, 0.02, -0.96);
  part(new THREE.BoxGeometry(0.056, 0.062, 0.34), metal, 0, 0.012, -0.08);
  part(new THREE.BoxGeometry(0.06, 0.055, 0.42), wood, 0, -0.032, -0.24);
  const grip = new THREE.BoxGeometry(0.044, 0.11, 0.062); grip.rotateX(-0.4); part(grip, wood, 0, -0.07, 0.1);
  part(new THREE.BoxGeometry(0.044, 0.08, 0.075), metal, 0, -0.075, -0.07);
  const st = new THREE.BoxGeometry(0.052, 0.095, 0.3); st.rotateX(0.1); part(st, wood, 0, -0.04, 0.26);
  part(tube(0.03, 0.26), metal, 0, 0.098, -0.06); part(tube(0.045, 0.09, 14, 0.032), rim, 0, 0.098, -0.21); part(tube(0.041, 0.07, 14), rim, 0, 0.098, 0.085);
  part(tube(0.037, 0.006, 14), glass, 0, 0.098, 0.121, false); part(tube(0.032, 0.012), brass, 0, 0.098, 0.03, false);
  for (const z of [-0.12, 0.0]) part(new THREE.BoxGeometry(0.02, 0.05, 0.03), rim, 0, 0.062, z);
  const bolt = new THREE.Group(); g.add(bolt); bolt.position.set(0.028, 0.03, 0.05);
  const rod = new THREE.CylinderGeometry(0.008, 0.008, 0.075, 8); rod.rotateZ(Math.PI / 2 - 0.5); rod.translate(0.035, -0.015, 0);
  const bm = new THREE.Mesh(rod, hi); bm.add(new THREE.Mesh(rod, VM_OUT)); bolt.add(bm); const kb = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), rim); kb.position.set(0.07, -0.034, 0); bolt.add(kb);
  g.userData.bolt = bolt;
  return g;
}
(() => {
  const g = new THREE.Group(), gun = makeRifleModel(); g.add(gun);
  const hR = vmPart(G3.ell(0.042, 0.05, 0.055, 14, 10), VMM.skin, g); hR.position.set(0.012, -0.082, 0.095);
  forearm(g, 0.02, -0.11, 0.12, new THREE.Vector3(0.32, -0.55, 0.77));
  const hL = vmPart(G3.ell(0.046, 0.04, 0.065, 14, 10), VMM.skin, g); hL.position.set(-0.012, -0.07, -0.33);
  forearm(g, -0.022, -0.092, -0.3, new THREE.Vector3(-0.42, -0.55, 0.72), 0.75);
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.flash, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  flash.position.set(0, 0.02, -1.06); flash.scale.set(0.42, 0.42, 1); flash.visible = false; gun.add(flash);
  g.visible = false; VM.root.add(g);
  VM.rifle = { g, gun, bolt: gun.userData.bolt, flash, rec: 0, flashT: 0, boltT: 0 };
})();

// ── 무기 상태 ──
const BOLT = 0.58;      // 노리쇠를 당기는 동안 (초)
const WEP = {
  cur: 'pistol', hasRifle: false,
  pistol: { mag: [9, 9], size: 9, res: 27, hand: 0, cd: 0, reloadT: 0, dur: 1.55 },
  rifle: { cd: 0 },
  switchT: 0, switchTo: '', stabT: 0, stabCD: 0, bloom: 0, magSpawned: false, magIn: false, slid: false, fireQ: 0,
};
function weaponsReset() {
  Object.assign(WEP, { cur: 'pistol', hasRifle: false, switchT: 0, switchTo: '', stabT: 0, stabCD: 0, bloom: 0, fireQ: 0 });
  Object.assign(WEP.pistol, { mag: [9, 9], res: 27, hand: 0, cd: 0, reloadT: 0 });
  WEP.rifle.cd = 0; SC.z = SC.k = 0; SC.mem = null; SC.last = 1;
  VM.rifle.g.visible = false; for (const a of VM.arms) a.g.visible = true;
  hudAmmo(true); hudZoom();
}
function pistolLoaded() { return WEP.pistol.mag[0] + WEP.pistol.mag[1]; }
function canReload() { return WEP.cur === 'pistol' && WEP.pistol.reloadT <= 0 && WEP.pistol.res > 0 && pistolLoaded() < WEP.pistol.size * 2; }
function startReload() {
  if (WEP.switchT > 0 || !canReload()) return;
  WEP.pistol.reloadT = WEP.pistol.dur; WEP.magSpawned = false; WEP.magIn = false; WEP.slid = false;
}
function switchWeapon(to) {
  if (!to) to = WEP.cur === 'pistol' ? 'rifle' : 'pistol';
  if (to === WEP.cur || (to === 'rifle' && !WEP.hasRifle) || WEP.switchT > 0) return;
  WEP.pistol.reloadT = 0;
  WEP.switchT = 0.42; WEP.switchTo = to;
  sfxSwitch();
}
function weaponTick(dt) {
  const ps = WEP.pistol, rf = WEP.rifle;
  ps.cd -= dt; rf.cd -= dt; WEP.stabCD -= dt;
  WEP.bloom = approach(WEP.bloom, 0, 5, dt);
  if (WEP.switchT > 0) {
    const was = WEP.switchT; WEP.switchT -= dt;
    if (was > 0.21 && WEP.switchT <= 0.21) {
      WEP.cur = WEP.switchTo;
      VM.rifle.g.visible = WEP.cur === 'rifle';
      for (const a of VM.arms) a.g.visible = WEP.cur === 'pistol';
      hudAmmo(true); hudZoom();
    }
  }
  // 권총 재장전: 탄창 빼고, 넣고, 슬라이드
  if (ps.reloadT > 0) {
    ps.reloadT -= dt;
    const k = 1 - ps.reloadT / ps.dur;
    if (!WEP.magSpawned && k > 0.16) { WEP.magSpawned = true; sfxMagOut(); dropMags(); }
    if (!WEP.magIn && k > 0.55) { WEP.magIn = true; sfxMagIn(); }
    if (!WEP.slid && k > 0.78) { WEP.slid = true; sfxSlide(); }
    if (ps.reloadT <= 0) {
      for (let h = 0; h < 2; h++) { const need = ps.size - ps.mag[h], n = Math.min(need, ps.res); ps.mag[h] += n; ps.res -= n; }
      ps.hand = 0; hudAmmo(true);
    }
  }
  if (WEP.stabT > 0) WEP.stabT -= dt;
  // 쏘기 (달리다 누른 한 발은 총을 들자마자 나간다)
  WEP.fireQ -= dt;
  const want = INPUT.trigger || INPUT.fire || INPUT.tapFire || WEP.fireQ > 0;
  if (want && G.state === 'play') tryFire();
  INPUT.trigger = false;
}
function tryFire() {
  if (WEP.switchT > 0) return;
  if (PL.clingers.length) { if (WEP.stabCD <= 0) stab(); return; }
  PL.runBlock = 0.5;
  if (PL.run > 0.35) { if (INPUT.trigger) WEP.fireQ = 0.3; return; }
  const ps = WEP.pistol, rf = WEP.rifle;
  if (WEP.cur === 'pistol') {
    if (ps.reloadT > 0) return;
    if (ps.cd > 0) {
      if (INPUT.trigger && ps.cd <= 0.1) WEP.fireQ = 0.16;
      return;
    }
    let h = TAP.on ? (TAP.x > VW / 2 ? 0 : 1) : ps.hand;   // 톡 누른 자리에서 가까운 쪽 총
    if (ps.mag[h] <= 0) h = 1 - h;
    if (ps.mag[h] <= 0) {
      if (ps.res > 0) { startReload(); return; }
      melee(); return;
    }
    ps.mag[h]--; ps.hand = 1 - h; WEP.fireQ = 0;
    ps.cd = INPUT.trigger ? 0.13 : 0.2;
    shootPistol(h);
    hudAmmo(true);
    if (pistolLoaded() === 0 && ps.res > 0) later(0.26, () => { if (WEP.cur === 'pistol' && pistolLoaded() === 0) startReload(); });
  } else {
    // 노리쇠가 돌아오는 중에 누른 것은 버리지 않고, 준비되는 대로 쏜다
    if (rf.cd > 0) { if (INPUT.trigger && rf.cd <= 0.32) WEP.fireQ = 0.34; return; }
    rf.cd = BOLT; WEP.fireQ = 0;
    shootRifle();
  }
}

// ── 총알 ──
const _ro = new THREE.Vector3(), _rd = new THREE.Vector3(), _fw = new THREE.Vector3(), _rt = new THREE.Vector3(), _upv = new THREE.Vector3();
function raySphere(o, d, c, r) {
  const ox = o.x - c.x, oy = o.y - c.y, oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z, cc = ox * ox + oy * oy + oz * oz - r * r, h = b * b - cc;
  if (h < 0) return -1;
  const t = -b - Math.sqrt(h);
  return t > 0 ? t : -1;
}
function rayCapsule(ro, rd, pa, pb, r) {
  const bax = pb.x - pa.x, bay = pb.y - pa.y, baz = pb.z - pa.z;
  const oax = ro.x - pa.x, oay = ro.y - pa.y, oaz = ro.z - pa.z;
  const baba = bax * bax + bay * bay + baz * baz, bard = bax * rd.x + bay * rd.y + baz * rd.z, baoa = bax * oax + bay * oay + baz * oaz;
  const rdoa = rd.x * oax + rd.y * oay + rd.z * oaz, oaoa = oax * oax + oay * oay + oaz * oaz;
  const a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - r * r * baba;
  const h = b * b - a * c;
  if (h >= 0 && Math.abs(a) > 1e-9) {
    const t = (-b - Math.sqrt(h)) / a, y = baoa + t * bard;
    if (y > 0 && y < baba) return t > 0 ? t : -1;
    const ocx = y <= 0 ? oax : ro.x - pb.x, ocy = y <= 0 ? oay : ro.y - pb.y, ocz = y <= 0 ? oaz : ro.z - pb.z;
    const b2 = rd.x * ocx + rd.y * ocy + rd.z * ocz, c2 = ocx * ocx + ocy * ocy + ocz * ocz - r * r, h2 = b2 * b2 - c2;
    if (h2 > 0) { const t2 = -b2 - Math.sqrt(h2); return t2 > 0 ? t2 : -1; }
  }
  return -1;
}
const TGT = [];          // 지금 쏠 수 있는 사람들 (조준경을 볼 때는 광장, 아니면 가까운 사람까지)
const HIT = { p: null, t: 0, part: '' };
// 휴대폰: 손가락으로 겨누기 어려운 만큼 맞는 자리를 넓힌다 (조준은 그대로 직접 한다)
function aimPad(dist) { return IS_TOUCH ? Math.min(0.24, 0.03 + dist * 0.024) : AREA === 'roof' ? Math.min(0.1, dist * 0.004) : 0; }
function hitAt(p, o, d) {
  const dx = p.x - o.x, dz = p.z - o.z;
  if (dx * d.x + dz * d.z < -1) return 0;
  const pad = aimPad(Math.hypot(dx, dz)) * (p.far && SC.z > 1 ? 0.5 : 1);
  let best = 1e9, t = raySphere(o, d, p.hc, C.HEAD_R * (IS_TOUCH ? 0.98 : 1.08) + pad * 0.6); HIT.part = '';   // 마우스로 겨눌 때는 머리카락까지, 보이는 머리 그대로
  if (t > 0) { best = t; HIT.part = 'head'; }
  t = rayCapsule(o, d, p.ta, p.tb, 0.22 + pad); if (t > 0 && t < best) { best = t; HIT.part = 'body'; }
  t = rayCapsule(o, d, p.la, p.lb, 0.15 + pad); if (t > 0 && t < best) { best = t; HIT.part = 'legs'; }
  return best < 1e9 ? best : 0;
}
function rayPeople(o, d, maxT) {
  let bp = null, bt = maxT, part = '';
  for (const p of TGT) { if (p.state === 'dying') continue; const t = hitAt(p, o, d); if (t > 0 && t < bt) { bt = t; bp = p; part = HIT.part; } }
  HIT.p = bp; HIT.t = bt; HIT.part = part;
  return HIT;
}
function aimRay(spread) {
  TAP.aim(_fw);   // 십자선이 가리키는 곳. 휴대폰에서 사람을 톡 눌렀으면 그 자리
  _rt.set(1, 0, 0).applyQuaternion(camera.quaternion); _upv.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const a = rand(0, TAU), r = Math.sqrt(Math.random()) * spread;
  _rd.copy(_fw).addScaledVector(_rt, Math.cos(a) * r).addScaledVector(_upv, Math.sin(a) * r).normalize();
  _ro.copy(camera.position);
}
const reachT = () => { if (scoped() || SC.lean > 0.6) return 160; rayWalls(_ro.x, _ro.y, _ro.z, _rd.x, _rd.y, _rd.z, 160); return RAY.t; };
function wallMark(v = 1) {
  if (!RAY.hit) return;
  const t = RAY.t, hx = _ro.x + _rd.x * t, hy = _ro.y + _rd.y * t, hz = _ro.z + _rd.z * t, fl = RAY.surf === 'floor';
  NDEC.add(hx, fl ? stepAt(hx, hz, hy) : hy, hz, fl ? 0 : RAY.nx, fl ? 1 : RAY.ny, fl ? 0 : RAY.nz, rand(0.07, 0.1) * v * (MILD ? 2.4 : 1), 4);
  dust(hx, hy, hz, RAY.nx, RAY.ny, RAY.nz, fl ? 0x9c917c : 0xe8ddc4);
  if (Math.random() < 0.6 || v > 1) sfxWallHit(clamp(1.2 - t * 0.05, 0.3, 1) * v, panOf(hx, hz));
}
function shootPistol(h) {
  applyCamera(0); // 직전 렌더 뒤에 들어온 조준 입력도 이번 발에 반영한다.
  const arm = VM.arms[h];
  arm.rec = 1; arm.flashT = 0.055; arm.slideT = 0.09;
  if (TN) TN.kick();
  arm.flash.material.rotation = rand(0, TAU); const fs = rand(0.085, 0.12); arm.flash.scale.set(fs, fs, 1);
  sfxPistol(h ? -0.25 : 0.25);
  PL.kick += 0.026; PL.kickYaw += rand(-0.006, 0.006);
  const moving = Math.hypot(PL.vx, PL.vz) > 0.6;
  aimRay((0.006 + WEP.bloom + (moving ? 0.012 : 0)) * (TAP.on ? 0.4 : 1));
  WEP.bloom = Math.min(0.05, WEP.bloom + 0.014);
  const wt = reachT(); rayPeople(_ro, _rd, wt);
  if (TN && TN.shot(_ro, _rd, HIT.p ? HIT.t : wt, 1.1, IS_TOUCH ? 0.05 : 0)) { /* 조그만 사람이 맞고 튄다 */ } else if (HIT.p) {
    const p = HIT.p, t = HIT.t, hx = _ro.x + _rd.x * t, hy = _ro.y + _rd.y * t, hz = _ro.z + _rd.z * t;
    if (p.far) farHit(p, HIT.part, hx, hy, hz, _rd.x, _rd.z, 0.8, HIT.part === 'head' ? 100 : 50);
    else hurtPerson(p, HIT.part === 'head' ? 100 : HIT.part === 'body' ? 50 : 34, HIT.part, _rd.x, _rd.z, hx, hy, hz, 1.1, 'pistol');
  } else wallMark();
  if (TAP.on) TAP.fired(_rd);
  muzzleLight(1.3);
  ejectShell(h ? -1 : 1);
  noiseAlert(11);
}
// 저격총: 한 줄로 선 사람을 모두 꿰뚫고, 맞은 자리 바로 옆 사람까지 같이 날려 버린다
const BLAST = 0.95;
function shootRifle() {
  applyCamera(0);
  const s = VM.rifle, sc = scoped();
  s.rec = 1; s.flashT = 0.07; s.boltT = BOLT; s.flash.material.rotation = rand(0, TAU);
  if (TN) TN.kick(2);
  sfxRifle(); sfxBolt(0.17);
  if (!sc) { PL.kick += 0.075; PL.shake = Math.max(PL.shake, 0.6); }
  SC.recT = 0; SC.side = Math.random() < 0.5 ? -1 : 1;
  aimRay(sc ? 0 : 0.006);
  if (TAP.on) TAP.fired(_rd);
  muzzleLight(2.4);
  const wt = reachT(), line = [];
  for (const p of TGT) { if (p.state === 'dying') continue; const t = hitAt(p, _ro, _rd); if (t > 0 && t < wt) line.push([t, p, HIT.part]); }
  line.sort((a, b) => a[0] - b[0]); line.length = Math.min(line.length, 5);
  let n = 0;
  for (const [t, p, part] of line) {
    const hx = _ro.x + _rd.x * t, hy = _ro.y + _rd.y * t, hz = _ro.z + _rd.z * t;
    if (p.far) farHit(p, part, hx, hy, hz, _rd.x, _rd.z, 1.7, 999);
    else hurtPerson(p, 999, part, _rd.x, _rd.z, hx, hy, hz, 3.4, 'rifle');
    n++;
  }
  // 땅에 닿은 자리 (광장)
  const gt = AREA === 'roof' && _rd.y < -1e-3 ? -_ro.y / _rd.y : 0;
  const first = line.length ? line[0] : null, gx = _ro.x + _rd.x * gt, gz = _ro.z + _rd.z * gt;
  if (gt > 0 && gt < wt && (!first || first[1].far)) {
    const at = first ? first[0] : gt, bx = _ro.x + _rd.x * at, bz = _ro.z + _rd.z * at;
    // 맞은 사람 둘레, 그리고 땅에 박힌 자리 바로 옆 사람도 같이 날아간다
    if (first) n += farBlast(bx, bz, BLAST, line.map((q) => q[1]));
    n += farBlast(gx, gz, 0.62, []);
    farImpact(gx, gz, !!first);
    if (TNP) TNP.burst(gx, gz, 1.1);
    tracer(at);
  } else if (!first) wallMark(1.8);
  if (n) multiKill(n);
  noiseAlert(15);
}
// 칼: 붙잡혔을 때 보고 있는 쪽에 붙은 사람부터
function stab() {
  WEP.stabT = 0.3; WEP.stabCD = 0.3;
  VM.knife.visible = true; VM.arms[0].gun.visible = false;
  sfxSwing(0.8);
  TAP.aim(_fw);
  let best = null, bd = 9;
  for (const p of PL.clingers) {
    const dx = p.x - PL.x, dz = p.z - PL.z, L = Math.hypot(dx, dz) || 1;
    const dot = (dx * _fw.x + dz * _fw.z) / L;
    const score = 1 - dot;
    if (score < bd) { bd = score; best = p; }
  }
  if (best) later(0.07, () => {
    if (best.state !== 'cling') return;
    sfxStab(panOf(best.x, best.z), 1);
    const dx = best.x - PL.x, dz = best.z - PL.z, L = Math.hypot(dx, dz) || 1;
    killPerson(best, 'stab', dx / L, dz / L, 0.6);
    bloodBurst(best.hc.x, Math.max(PL.y + 0.12, best.hc.y - 0.35), best.hc.z, dx / L, dz / L, 14, 1);
    hitMarker(true);
  });
}
function melee() {
  if (WEP.stabCD > 0) return;
  WEP.stabT = 0.3; WEP.stabCD = 0.45;
  VM.knife.visible = true; VM.arms[0].gun.visible = false;
  sfxSwing(1);
  TAP.aim(_fw);
  let best = null, bd = 1.9;
  for (const p of live) {
    if (p.state === 'dying') continue;
    const dx = p.x - PL.x, dz = p.z - PL.z, L = Math.hypot(dx, dz);
    if (L > bd || Math.abs(p.y - PL.y) > 1.2) continue;
    if ((dx * _fw.x + dz * _fw.z) / (L || 1) < 0.7) continue;
    best = p; bd = L;
  }
  if (best) later(0.09, () => {
    if (best.state === 'dying') return;
    const dx = best.x - PL.x, dz = best.z - PL.z, L = Math.hypot(dx, dz) || 1;
    sfxStab(panOf(best.x, best.z), 1);
    hurtPerson(best, 55, 'body', dx / L, dz / L, best.ta.x, best.ta.y + 0.1, best.ta.z, 0.8, 'knife');
  });
}

// ───────────────────────── 피·자국·불빛 ─────────────────────────
// 가까운 곳(계단실·옥상)과 광장은 따로 그리므로 자국과 방울도 한 벌씩 둔다
const _dn = new THREE.Vector3(), _z1 = new THREE.Vector3(0, 0, 1), _qr = new THREE.Quaternion();
const decalMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({ map: { value: TEX.decal } }, LU), transparent: true, depthWrite: false,
  polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
  vertexShader: `attribute vec2 aCell; varying vec2 vUv; varying vec3 vWP; varying vec3 vN;
    void main(){ vUv = uv * vec2(0.25, 0.5) + aCell; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vWP = wp.xyz; vN = normalize(mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0)); gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: LIGHT_GLSL + `uniform sampler2D map; varying vec2 vUv; varying vec3 vWP; varying vec3 vN;
    void main(){ vec4 c = texture2D(map, vUv); if (c.a < 0.02) discard; float L = lightAt(vWP, vN) + uAmb * (1.0 - uOut) + flashAt(vWP); vec3 col = applyFog(c.rgb * L, vWP, L); gl_FragColor = vec4(col, c.a);
    #include <colorspace_fragment>
    }`,
});
function makeDecals(parent, max, lift) {
  const geo = new THREE.PlaneGeometry(1, 1), cell = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); geo.setAttribute('aCell', cell);
  const m = new THREE.InstancedMesh(geo, decalMat, max); m.frustumCulled = false; m.count = 0; m.renderOrder = 1; parent.add(m);
  let next = 0, used = 0; const grow = [];
  const put = (d) => { _s.set(d.s * d.w, d.s, d.s); m.setMatrixAt(d.i, _m4.compose(_v.set(d.x, d.y, d.z), d.q, _s)); m.instanceMatrix.needsUpdate = true; };
  return {
    m,
    // cell: 0,1 튄 피 2 길게 튄 피 3 웅덩이 4 총알 구멍 5 벽에 번진 피. dir: 길게 튄 피가 뻗는 방향 (바닥에서)
    add(x, y, z, nx, ny, nz, size, c, o = {}) {
      const i = next; next = (next + 1) % max; used = Math.min(max, used + 1); m.count = used;
      cell.setXY(i, DEC_OFF[c][0], DEC_OFF[c][1]); cell.needsUpdate = true;
      const q = new THREE.Quaternion().setFromUnitVectors(_z1, _dn.set(nx, ny, nz).normalize());
      q.multiply(_qr.setFromAxisAngle(_z1, o.dir === undefined ? rand(0, TAU) : o.dir));
      const off = lift + (i % 40) * 0.0002, d = { i, x: x + nx * off, y: y + ny * off, z: z + nz * off, q, size, w: o.wide || 1, s: o.grow ? size * 0.2 : size, t: 0, dur: o.grow || 0 };
      put(d); if (d.dur) grow.push(d);
    },
    tick(dt) { for (let k = grow.length - 1; k >= 0; k--) { const d = grow[k]; d.t += dt; d.s = lerp(d.size * 0.2, d.size, easeOutCubic(d.t / d.dur)); put(d); if (d.t >= d.dur) grow.splice(k, 1); } },
    clear() { next = used = 0; m.count = 0; grow.length = 0; },
    save() { return { next, used, m: m.instanceMatrix.array.slice(0, used * 16), c: cell.array.slice(0, used * 2), grow: grow.slice() }; },
    load(k) { next = k.next; m.count = used = k.used; m.instanceMatrix.array.set(k.m); cell.array.set(k.c); m.instanceMatrix.needsUpdate = cell.needsUpdate = true; grow.length = 0; for (const d of k.grow) { d.s = d.size; put(d); } },
  };
}
// 피 방울·먼지·눈물·탄피
const ptMat = new THREE.ShaderMaterial({
  uniforms: Object.assign({}, LU),
  vertexShader: `varying vec3 vWP; varying vec3 vC; void main(){ vC = instanceColor; vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0); vWP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
  fragmentShader: LIGHT_GLSL + `varying vec3 vWP; varying vec3 vC; void main(){ float L = lightAt(vWP) + uAmb * (1.0 - uOut) + flashAt(vWP); gl_FragColor = vec4(applyFog(vC * L, vWP, L), 1.0);
    #include <colorspace_fragment>
    }`,
});
function makeDrops(parent, max, ground, land) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), ptMat, max); m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const list = []; let next = 0, high = 0;
  for (let i = 0; i < max; i++) { m.setMatrixAt(i, _zeroM); m.setColorAt(i, _white); list.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.03, kind: 0, life: 0, bounced: 0 }); }
  m.count = 0; parent.add(m);
  return {
    m,
    // kind 0 피 1 먼지 2 눈물 3 탄피
    add(kind, x, y, z, vx, vy, vz, r, color, life = 3) {
      const i = next, d = list[i]; next = (next + 1) % max; high = Math.max(high, i + 1); m.count = high;
      Object.assign(d, { on: true, x, y, z, vx, vy, vz, r, kind, life, bounced: 0 });
      m.setColorAt(i, _col.set(color)); m.instanceColor.needsUpdate = true;
    },
    tick(dt) {
      for (let i = 0; i < high; i++) {
        const d = list[i]; if (!d.on) continue;
        d.life -= dt; d.vy -= (d.kind === 1 ? 3 : d.kind === 2 ? 5 : 14) * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
        if (d.kind === 1) { d.vx *= 1 - 3 * dt; d.vz *= 1 - 3 * dt; d.vy *= 1 - 2 * dt; }
        const fy = ground(d.x, d.z, d.y);
        if (d.y < fy + 0.01 || d.life <= 0) {
          if (d.kind === 3 && d.y < fy + 0.01 && d.bounced < 1 && d.life > 0) { d.bounced++; d.y = fy + 0.01; d.vy = Math.abs(d.vy) * 0.35; d.vx *= 0.5; d.vz *= 0.5; sfxTink(0.9, panOf(d.x, d.z)); }
          else { d.on = false; m.setMatrixAt(i, _zeroM); if (d.kind === 0 && d.y < fy + 0.02) land(d, fy); continue; }
        }
        if (d.kind === 3) { _q.setFromEuler(_e.set(d.life * 13, d.life * 9, 0)); _s.set(d.r * 0.6, d.r * 0.6, d.r * 1.6); _m4.compose(_v.set(d.x, d.y, d.z), _q, _s); }
        else { _m4.makeScale(d.r, d.r * 1.25, d.r); _m4.setPosition(d.x, d.y, d.z); }
        m.setMatrixAt(i, _m4);
      }
      if (high) m.instanceMatrix.needsUpdate = true;
    },
    clear() { for (let i = 0; i < max; i++) { list[i].on = false; m.setMatrixAt(i, _zeroM); } m.instanceMatrix.needsUpdate = true; high = 0; m.count = 0; next = 0; },
  };
}
const NDEC = makeDecals(NEAR, 420, 0.004), FDEC = makeDecals(PZA.scene, 300, 0.012);
const NPT = makeDrops(NEAR, 420, stepAt, (d, fy) => { if (Math.random() < 0.5) NDEC.add(d.x, fy, d.z, 0, 1, 0, d.r * rand(4, 8), Math.random() < 0.5 ? 0 : 1); });
const FPT = makeDrops(PZA.scene, 460, () => 0, (d) => { if (Math.random() < 0.22) FDEC.add(d.x, 0, d.z, 0, 1, 0, d.r * rand(3.5, 6), Math.random() < 0.5 ? 0 : 1); });
function bloodBurst(x, y, z, dx, dz, n, power = 1) {
  for (let k = 0; k < n; k++) { const sp = rand(1.0, 4.2) * power; NPT.add(0, x + rand(-0.04, 0.04), y + rand(-0.06, 0.06), z + rand(-0.04, 0.04), dx * sp + rand(-1.2, 1.2), rand(0.4, 3.2) * power, dz * sp + rand(-1.2, 1.2), rand(0.016, 0.045), alt(0xc8001d, 0x62bff5)); }
}
function dust(x, y, z, nx, ny, nz, color) {
  if (MILD) color = 0x9adcfd;
  for (let k = 0; k < 6; k++) NPT.add(1, x, y, z, nx * rand(0.6, 2) + rand(-0.6, 0.6), ny * rand(0.6, 2) + rand(-0.3, 1.2), nz * rand(0.6, 2) + rand(-0.6, 0.6), rand(0.008, 0.02), color, 0.7);
}
function tear(x, y, z) { NPT.add(2, x, y, z, rand(-0.1, 0.1), rand(-0.2, 0.1), rand(-0.1, 0.1), rand(0.016, 0.026), 0x6cc8ff, 1.5); }
function ejectShell(side) {
  _rt.set(1, 0, 0).applyQuaternion(camera.quaternion); camera.getWorldDirection(_fw);
  const x = camera.position.x + _rt.x * 0.32 * side + _fw.x * 0.5, y = camera.position.y - 0.2, z = camera.position.z + _rt.z * 0.32 * side + _fw.z * 0.5;
  NPT.add(3, x, y, z, _rt.x * side * rand(1.2, 2) + rand(-0.3, 0.3), rand(1.2, 2.2), _rt.z * side * rand(1.2, 2) + rand(-0.3, 0.3), 0.012, alt(0xd8a840, 0x9adcfd), 2.2);
}
// 총구 불빛이 주변을 잠깐 밝힘
const FLASH = { I: 0 };
function muzzleLight(I) {
  camera.getWorldDirection(_fw);
  FLASH.I = Math.max(FLASH.I, I);
  LU.uFlash.value.set(camera.position.x + _fw.x * 0.6, camera.position.y - 0.1, camera.position.z + _fw.z * 0.6, FLASH.I);
}
function flashTick(dt) { FLASH.I = approach(FLASH.I, 0, 30, dt); LU.uFlash.value.w = FLASH.I < 0.01 ? 0 : FLASH.I; }
// 소리 좌우: 내 오른쪽 방향 (cos yaw, -sin yaw) 으로 얼마나 치우쳤나
function panOf(x, z) {
  const dx = x - PL.x, dz = z - PL.z, L = Math.hypot(dx, dz) || 1;
  return clamp((dx * Math.cos(PL.yaw) - dz * Math.sin(PL.yaw)) / L, -1, 1) * 0.85;
}


// ── 손 움직임 ──
const VMS = { swayX: 0, swayY: 0, aimX: 0, aimY: 0, t: 0, lower: 0 };
function vmUpdate(dt) {
  VMS.t += dt;
  const dyaw = wrapAngle(PL.yaw - PL.lastYaw), dpitch = PL.pitch - PL.lastPitch;
  PL.lastYaw = PL.yaw; PL.lastPitch = PL.pitch;
  VMS.swayX = approach(VMS.swayX, clamp(dyaw * 2.2, -0.05, 0.05), 10, dt);
  VMS.swayY = approach(VMS.swayY, clamp(-dpitch * 2.2, -0.05, 0.05), 10, dt);
  const bob = PL.bobAmt;
  const bx = Math.sin(PL.bob) * 0.011 * bob, by = -Math.abs(Math.cos(PL.bob)) * 0.012 * bob + Math.sin(VMS.t * 1.7) * 0.0025;
  // 무기 바꿀 때 내렸다 올림
  let lower = 0;
  if (WEP.switchT > 0) lower = Math.sin((1 - WEP.switchT / 0.42) * Math.PI);
  VMS.lower = approach(VMS.lower, lower, 18, dt);
  const L = VM_LAYOUT;
  VM.root.position.set(bx + VMS.swayX, by + VMS.swayY - VMS.lower * 0.32, 0);
  VMS.aimX = approach(VMS.aimX, TAP.gunY, TAP.gunY ? 34 : 9, dt); VMS.aimY = approach(VMS.aimY, TAP.gunP, TAP.gunP ? 34 : 9, dt);   // 톡 누른 쪽으로 총을 돌린다
  VM.root.rotation.set(VMS.swayY * 1.5 + VMS.aimY, VMS.swayX * 2.0 + VMS.aimX, 0);
  if (WEP.cur === 'pistol') {
    const ps = WEP.pistol;
    const rk = ps.reloadT > 0 ? 1 - ps.reloadT / ps.dur : -1;
    for (const arm of VM.arms) {
      arm.rec = approach(arm.rec, 0, 11, dt);
      arm.flashT -= dt; arm.flash.visible = arm.flashT > 0;
      arm.slideT -= dt;
      arm.slide.position.z = arm.slideT > 0 ? 0.035 : approach(arm.slide.position.z, 0, 30, dt);
      const s = arm.side;
      let x = L.x * s, y = L.y, z = L.z, rx = 0.02, ry = 0.07 * s, rz = 0.1 * s;
      x -= Math.sin(PL.bob + (s > 0 ? 0 : 1.2)) * 0.004 * bob;
      z += arm.rec * 0.05; rx += arm.rec * 0.3; y += arm.rec * 0.01;
      // 달리기: 총구를 내리고 몸 쪽으로 모아 팔을 흔든다
      const R = PL.run;
      if (R > 0.001) {
        x -= s * 0.03 * R; y -= 0.07 * R + Math.sin(PL.bob + (s > 0 ? 0 : Math.PI)) * 0.014 * R; z += 0.05 * R;
        rx -= 0.62 * R; ry += s * 0.14 * R; rz += s * 0.3 * R;
      }
      if (rk >= 0) {
        // 재장전: 총구를 들고 안쪽으로 눕혀 빈 탄창을 떨구고, 아래로 탁 쳐서 새 탄창을 끼우고, 슬라이드
        const up = rk < 0.16 ? easeOutCubic(rk / 0.16) : rk < 0.8 ? 1 : 1 - easeInOutSine((rk - 0.8) / 0.2);
        const slam = rk > 0.48 && rk < 0.64 ? Math.sin((rk - 0.48) / 0.16 * Math.PI) : 0;
        x -= s * 0.035 * up; y += 0.012 * up - 0.035 * slam; z += 0.03 * up;
        rx += 0.5 * up - 0.3 * slam; rz += s * 0.6 * up; ry += s * 0.1 * up;
        if (rk > 0.76 && rk < 0.86) z += 0.05 * Math.sin((rk - 0.76) / 0.1 * Math.PI);
      }
      if (s > 0 && WEP.stabT > 0) {
        // 칼: 앞으로 아래로 찌름
        const k = 1 - WEP.stabT / 0.3, th = k < 0.35 ? easeOutCubic(k / 0.35) : 1 - easeInOutSine((k - 0.35) / 0.65);
        z -= 0.25 * th; y -= 0.03 + 0.06 * th; x -= 0.07 * th; rx -= 0.5 * th; ry += 0.25 * th;
      }
      if (s > 0 && WEP.stabT <= 0 && VM.knife.visible) { VM.knife.visible = false; arm.gun.visible = true; }
      arm.g.position.set(x, y, z);
      arm.g.rotation.set(rx, ry, rz);
    }
  }
  if (WEP.cur === 'rifle') {
    const s = VM.rifle;
    s.rec = approach(s.rec, 0, 6, dt);
    s.flashT -= dt; s.flash.visible = s.flashT > 0;
    s.boltT -= dt;
    // 노리쇠: 들어 올려 당겼다가 다시 민다
    let bz = 0, br = 0;
    if (s.boltT > 0) { const k = 1 - s.boltT / BOLT; br = smooth(0.25, 0.36, k) * (1 - smooth(0.8, 0.9, k)); bz = smooth(0.34, 0.5, k) * (1 - smooth(0.62, 0.8, k)); }
    s.bolt.position.z = 0.05 + bz * 0.075; s.bolt.rotation.z = br * 0.9;
    const up = clamp((1.35 - VW / VH) / 0.8, 0, 1);   // 세로 화면에서는 조금 더 멀리 낮게 든다
    let x = L.sx + 0.035 * up, y = L.sy - 0.045 * up, z = L.sz + 0.02 - 0.14 * up, rx = 0.03, ry = 0.055, rz = 0;
    z += s.rec * 0.14; rx += s.rec * 0.2; y += s.rec * 0.02;
    rz -= br * 0.16; rx += br * 0.04; y -= br * 0.012;
    const R = PL.run;
    if (R > 0.001) { x -= 0.06 * R; y -= 0.05 * R + Math.abs(Math.sin(PL.bob)) * 0.012 * R; z += 0.03 * R; rx -= 0.28 * R; ry += 0.5 * R; rz += 0.42 * R; }
    // 조준경에 눈을 대는 동안 총이 얼굴 앞으로 올라온다
    const k = SC.k; if (k > 0) { x = lerp(x, 0, k); y = lerp(y, -0.1, k); z = lerp(z, -0.34, k); ry *= 1 - k; rx *= 1 - k; }
    if (WEP.stabT > 0) { const q = 1 - WEP.stabT / 0.3, th = Math.sin(q * Math.PI); z -= 0.12 * th; rx -= 0.3 * th; x -= 0.06 * th; }
    s.g.position.set(x, y, z); s.g.rotation.set(rx, ry, rz);
  }
  // 떨어지는 탄창
  for (const mg of VM.mags) {
    if (!mg.m.visible) continue;
    mg.t += dt; mg.vy -= 3.2 * dt;
    mg.m.position.x += mg.vx * dt; mg.m.position.y += mg.vy * dt; mg.m.rotation.z += mg.vx * dt * 4;
    if (mg.t > 0.7) mg.m.visible = false;
  }
}
function dropMags() {
  for (let h = 0; h < 2; h++) {
    const mg = VM.mags[h], s = h ? -1 : 1;
    mg.m.visible = true; mg.t = 0; mg.vx = s * 0.05; mg.vy = -0.2;
    mg.m.position.set((VM_LAYOUT.x - 0.02) * s, VM_LAYOUT.y - 0.1, VM_LAYOUT.z + 0.04); mg.m.rotation.set(0.3, 0, 0);
  }
}


// ───────────────────────── 게임 상태 ─────────────────────────
const G = { state: 'title', t: 0, playT: 0, kills: 0, overT: 0, exitT: 0, heartT: 0, ease: 0.4, saved: 0, slow: 1, slowT: 0 };
// 한국판: 물에 젖은 사람은 쪼그라들어 따라다니고 매달린다 (tiny-room.js). 원본에서는 만들지 않는다.
const TN = TNS ? FHTiny.room({
  THREE, PL, G, VM, camera, vmCamera, P, NPOSE, C, CR, CA, applyRig, FACE_OFF, PART_DEFS, live, CROWD_GEO, CROWD_COLORS, G3, headGeo, mergeGeos, noisify, OUTLINE, GRAD, losClear, playVoice, panOf, bank, outChain, inView,
  mat: crowdMat, headMat: crowdHeadMat, out: OUT_LIT, faceTex: TEX.face, parent: NEAR, linkKills: LINK_KILLS, voices: [...F_KEYS_F, ...F_KEYS_M], snd: TNS, ac: () => ac, ok, muted: () => MUTED && !OFFLINE, rockets: [],
  floorAt: stepAt, collide: collideCircle, face: setFace, busy: () => WEP.switchT > 0 || WEP.stabT > 0 || PL.clingers.length > 0 || SC.z > 0,
  drop: (x, y, z, vx, vy, vz, r) => NPT.add(0, x, y, z, vx, vy, vz, r, 0x62bff5), puddle: (x, y, z, s) => { if (!downhill(x, z)) NDEC.add(x, stepAt(x, z, y), z, 0, 1, 0, s, 3, { grow: 0.7 }); },
  lens: () => scoped() ? scopeR() / VH * 2 : 0,
  arm: () => scoped() ? null : WEP.cur === 'pistol' ? { g: VM.arms[1].g, o: [-0.004, -0.112, 0.05], d: [-0.3, -0.62, 0.72], s: [0, 0.112, -0.028] } : { g: VM.rifle.g, o: [-0.022, -0.092, -0.3], d: [-0.42, -0.55, 0.72], s: [0, 0.036, -0.32] },
  seat: (k) => scoped() ? null : WEP.cur === 'pistol' ? (k > 1 ? { g: VM.arms[3 - k].g, x: k === 2 ? 0.024 : -0.024, y: -0.11, z: 0.135, yaw: k === 2 ? 0.5 : -0.5, s: 1.05 } : { g: VM.arms[k].g, x: 0, y: k === 0 && VM.knife.visible ? 0.03 : 0.112, z: k === 0 && VM.knife.visible ? 0.01 : -0.028, yaw: k ? 0.3 : -0.3 })
    : [{ g: VM.rifle.g, x: 0, y: 0.036, z: -0.5, yaw: -0.4, s: 1.1 }, { g: VM.rifle.g, x: 0, y: 0.128, z: -0.06, yaw: -0.4, s: 1.05 }, null][k],
}) : null;
const TNP = TN ? FHTiny.plaza({ C, CR, P, NPOSE, PART_DEFS, applyRig, GX: PZA.guestX, PL, panOf, pip: TN.pip, now: () => G.t, drop: (x, y, z, vx, vy, vz) => FPT.add(0, x, y, z, vx, vy, vz, rand(0.03, 0.07), 0x62bff5), puddle: (x, z, s) => FDEC.add(x, 0, z, 0, 1, 0, s, 3, { grow: 0.8 }) }) : null;
// 게임 시간 기준 예약 (멈춤 동안에는 안 흐름)
const LATER = [];
function later(sec, fn) { LATER.push({ t: G.t + sec, fn }); }
function laterTick() {
  if (!LATER.length) return;
  const due = [];
  for (let i = 0; i < LATER.length; i++) if (G.t >= LATER[i].t) due.push(LATER[i]);
  if (!due.length) return;
  for (const d of due) LATER.splice(LATER.indexOf(d), 1);
  for (const d of due) d.fn();
}
function angleTo(cur, target, k, dt) { return cur + wrapAngle(target - cur) * (1 - Math.exp(-k * dt)); }

// ── 사람 움직임 (계단실·옥상) ──
function notice(p, delay) {
  if (p.state !== 'idle' || p.noticeT >= 0) return;
  p.noticeT = delay;
  p.speakCD = Math.min(p.speakCD, delay + 0.1);
}
function rise(p) { p.state = 'rise'; p.rise = 0; p.riseDur = p.idle === 0 ? 0.25 : 0.5; }
function noiseAlert(radius) {
  for (const p of live) {
    if (p.state !== 'idle') continue;
    if (Math.abs(pathS(p.x, p.z, p.y) - PL.s) * 3.6 < radius) notice(p, rand(0.1, 0.4));
  }
}
// 붙잡힌 정도: 발목은 몸에 매달린 것보다 가볍게 친다
function clingWeight() { let w = 0; for (const q of PL.clingers) w += q.kind === 2 ? 0.6 : 1; return w; }
// 마지막 한 명까지 떼어 내면 둘레 사람들을 밀쳐 내고 잠깐은 다시 안 붙잡힌다 (떼자마자 또 붙잡히기만 되풀이하지 않게)
// 칼질하는 동안에도 새로 붙지 못한다: 부지런히 찌르면 몇이 매달렸든 반드시 풀려난다
const GRACE = 0.8, STAB_GRACE = 0.5;
function breakFree() {
  PL.grace = GRACE;
  for (const q of live) {
    if (q.state !== 'chase') continue;
    const dx = q.x - PL.x, dz = q.z - PL.z, d = Math.hypot(dx, dz) || 0.01;
    if (d > 1.7 || Math.abs(q.y - PL.y) > 1.2) continue;
    q.stagger = Math.max(q.stagger, 0.5);
    if (q.kind === 2) { q.spd = 0; q.flinch = 1; } else { q.kbx += dx / d * 3.4; q.kbz += dz / d * 3.4; }
  }
}
function tryCling(p) {
  if (PL.grace > 0) return false;
  if (p.kind === 2) { let n = 0; for (const q of PL.clingers) if (q.kind === 2) n++; if (n >= 2) return false; }   // 발목은 두 개뿐
  const a = Math.atan2(p.x - PL.x, p.z - PL.z);
  let k0 = Math.round(a / (TAU / 8)); k0 = ((k0 % 8) + 8) % 8;
  const used = new Set(PL.clingers.map((q) => q.slot));
  for (const off of [0, 1, -1, 2, -2, 3, -3, 4]) {
    const k = (((k0 + off) % 8) + 8) % 8;
    if (used.has(k)) continue;
    p.state = 'cling'; p.slot = k; p.clingT = 0;
    p.ca = k * TAU / 8;
    if (p.kind === 2) {
      // 몸이 내 발밑으로 미끄러져 들어와 가슴께가 내 자리에 온다 (머리는 내가 온 쪽)
      p.kindC = 'ankle'; p.ca = p.yaw; p.cr = 0.12;
      PL.clingers.push(p);
      sfxGrab(panOf(p.x, p.z), 1.1); sfxDragStop(p);
      PL.shake = Math.max(PL.shake, 0.6);
      p.speakCD = rand(0.6, 1.6);
      if (p.vo) { p.vo.stop(0.05); p.vo = null; }
      return true;
    }
    // 내가 보는 쪽에 붙은 사람은 무릎 꿇고 올려다보고, 옆은 허리, 뒤는 등을 끌어안는다 (앞 시야를 다 가리지 않게)
    const rel = Math.abs(wrapAngle(Math.atan2(Math.sin(p.ca), Math.cos(p.ca)) - Math.atan2(-Math.sin(PL.yaw), -Math.cos(PL.yaw))));
    const kind = rel < 0.95 ? (Math.random() < 0.7 ? 'kneel' : 'low') : rel < 2.2 ? 'side' : 'stand';
    p.kindC = kind;
    p.cr = kind === 'stand' ? 0.6 : kind === 'kneel' ? 0.72 : kind === 'side' ? 0.58 : 0.7;
    PL.clingers.push(p);
    sfxGrab(panOf(p.x, p.z), 1);
    PL.shake = Math.max(PL.shake, 0.5);
    p.speakCD = rand(0.3, 1.2);
    if (p.vo) { p.vo.stop(0.05); p.vo = null; }
    return true;
  }
  return false;
}
function hurtPerson(p, dmg, part, dx, dz, hx, hy, hz, power, weapon) {
  if (p.state === 'dying') return;
  p.hp -= dmg;
  const head = part === 'head', big = weapon === 'rifle';
  bloodBurst(hx, hy, hz, dx, dz, big ? 30 : head ? 18 : 8, big ? 1.7 : head ? 1.25 : 0.9);
  // 뒤쪽 벽·바닥에 튄 피
  rayWalls(hx, hy, hz, dx, -0.08, dz, 3.2);
  if (RAY.hit && RAY.t < 3.2) {
    const wx = hx + dx * RAY.t, wy = hy - 0.08 * RAY.t, wz = hz + dz * RAY.t, fl = RAY.surf === 'floor';
    NDEC.add(wx, fl ? stepAt(wx, wz, wy) : wy, wz, fl ? 0 : RAY.nx, fl ? 1 : RAY.ny, fl ? 0 : RAY.nz, rand(0.35, 0.6) * (head ? 1.3 : 1) * (big ? 1.5 : 1), fl ? (Math.random() < 0.5 ? 0 : 1) : 5);
  }
  const pan = panOf(p.x, p.z), dist = Math.hypot(p.x - PL.x, p.z - PL.z), v = clamp(1.3 - dist * 0.07, 0.3, 1);
  sfxFlesh(v, pan);
  if (head) sfxHead(pan);
  if (p.state === 'idle' || p.state === 'rise') { p.state = 'chase'; p.rise = 1; p.look = 1; }
  if (p.hp <= 0) {
    killPerson(p, head ? 'head' : weapon, dx, dz, power);
    hitMarker(true);
  } else if (p.kind === 2) {
    if (TN) TN.nudge(p);
    p.stagger = head ? 0.5 : 0.32; p.spd = 0; p.flinch = 1;
    hitMarker(false);
  } else {
    if (TN) TN.nudge(p);
    p.stagger = head ? 0.36 : 0.24;
    p.kbx += dx * power * 0.9; p.kbz += dz * power * 0.9;
    hitMarker(false);
  }
}
function killPerson(p, how, dx, dz, power) {
  if (p.state === 'dying') return;
  if (p.state === 'cling') { const i = PL.clingers.indexOf(p); if (i >= 0) PL.clingers.splice(i, 1); }
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  p.back = fx * dx + fz * dz < 0;
  p.state = 'dying'; p.dieT = 0; p.how = how; p.landed = false; p.pooled = false;
  p.corpse = makeCorpse(p.back); p.fallRoll = rand(-0.4, 0.4);
  p.fallT = how === 'rifle' ? 0.4 : how === 'stab' ? 0.6 : 0.52;
  p.fly = how === 'rifle' ? 0.3 : 0;
  p.kbx = dx * power * 1.5; p.kbz = dz * power * 1.5;
  if (p.kind === 2) { p.fallT = 0.22; p.fly = 0; p.kbx *= 0.15; p.kbz *= 0.15; sfxDragStop(p); }
  else {
    // 계단에서 쓰러지면 아래 층계참까지 굴러 내려간다
    const dh = downhill(p.x, p.z);
    if (dh) { const f = fz * dh; p.tum = { dh, sg: f >= 0 ? 1 : -1, v: clamp(1.1 + Math.max(0, p.spd * f) * 0.7 + dz * dh * power * 0.5, 0.7, 4.2), vx: dx * power * 0.35 + rand(-0.3, 0.3), a: 0, h: 0.62, n: 0, end: 0, a1: 0, up: p.y - floorAt(p.x, p.z, p.y) }; }
  }
  if (p.vo) { p.vo.stop(0.03); p.vo = null; }
  setFace(p, 3);
  if (TN) TN.hit(p, how);
  G.kills++;
  if (how === 'stab' && G.state === 'play') {
    PL.grace = Math.max(PL.grace, STAB_GRACE);
    if (!PL.clingers.length) breakFree();
  }
  if (G.state === 'play') dropAmmo(p);
}
function tumbleTick(p, dt) {
  const T = p.tum, on = !T.end && downhill(p.x, p.z) === T.dh;
  T.v = approach(T.v, on ? 3.7 : 0, on ? 2.4 : 3.4, dt); T.vx = approach(T.vx, 0, 2.5, dt);
  const z0 = p.z;
  p.z += T.dh * T.v * dt; p.x += T.vx * dt; collideCircle(p, 0.26);
  if (Math.abs(p.z - z0) < T.v * dt * 0.3) T.v *= Math.exp(-14 * dt);
  T.up = approach(T.up, 0, 11, dt); p.y = floorAt(p.x, p.z, p.y - T.up) + T.up;
  if (!T.end) {
    T.a += T.sg * (T.v * 0.9 + 0.8) / 0.4 * dt;
    T.h = approach(T.h, 0.3 + 0.13 * Math.abs(Math.sin(T.a)), 9, dt);
    // 단에 부딪힐 때마다 쿵
    const n = Math.floor(Math.abs(T.a) / Math.PI);
    if (n !== T.n) {
      T.n = n; const d = Math.hypot(p.x - PL.x, p.z - PL.z, p.y - PL.y), v = clamp(1.15 - d * 0.09, 0.15, 0.95);
      sfxFall(v, panOf(p.x, p.z), losClear(p.x, p.y + 0.5, p.z, PL.x, PL.eye, PL.z) ? 0 : 700); if (Math.random() < 0.6) NDEC.add(p.x, stepAt(p.x, p.z, p.y), p.z, 0, 1, 0, rand(0.22, 0.42), Math.random() < 0.5 ? 0 : 1);
      // 굴러 내려가며 뒤따라오던 사람들을 넘어뜨릴 듯 밀친다
      for (const q of live) if (q !== p && q.state === 'chase' && Math.abs(q.y - p.y) < 0.7 && Math.hypot(q.x - p.x, q.z - p.z) < 0.75) { q.stagger = Math.max(q.stagger, 0.45); q.kbz += T.dh * 2.2; }
    }
    if ((!on && T.v < 0.75) || p.dieT > 4) { T.end = 1e-3; T.slope = -downhill(p.x, p.z) * SLOPE * Math.cos(p.yaw); T.a1 = T.sg * (Math.PI / 2 + Math.PI * Math.max(0, Math.round((Math.abs(T.a) - Math.PI / 2) / Math.PI))) - Math.atan(T.slope); }
  } else {
    T.end += dt; T.a = approach(T.a, T.a1, 13, dt); pileOff(p, dt); p.pile = pileUp(p); T.h = approach(T.h, 0.15 + p.pile, 13, dt); p.drape = clamp(T.end / 0.3, 0, 1);
    if (!p.pooled && T.end > 0.25) { p.pooled = true; if (!downhill(p.x, p.z)) NDEC.add(p.x, p.y, p.z, 0, 1, 0, rand(0.9, 1.3), 3, { grow: 2.4 }); sfxFall(0.6, panOf(p.x, p.z)); }
  }
  return T.end > 0.6;
}
// 총알이 바닥나 가면 쓰러진 사람이 탄약을 떨어뜨린다
const DROP = { t: 0 };
function dropAmmo(p) {
  if (G.t < DROP.t || pistolLoaded() + WEP.pistol.res > 14) return;
  if (LEVEL.ammo.some((a) => !a.taken && Math.hypot(a.x - PL.x, a.z - PL.z) < 5 && Math.abs(a.y - PL.y) < 1)) return;
  const a = LEVEL.ammo.find((q) => q.drop && q.taken) || LEVEL.ammo.find((q) => q.drop);
  if (!a) return;
  DROP.t = G.t + 6;
  a.x = p.x; a.z = clamp(p.z, AREA === 'roof' ? -1e9 : ZN + 0.3, AREA === 'roof' ? 1e9 : ZS - 0.3); a.y = p.y; a.taken = false; ammoPlace(a);
}
const VIEW = { fx: 0, fz: -1, cosHalf: 0.6 };
function viewUpdate() {
  VIEW.fx = -Math.sin(PL.yaw); VIEW.fz = -Math.cos(PL.yaw);
  const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect);
  VIEW.cosHalf = Math.cos(half * 0.92);
}
function inView(x, z) { const dx = x - PL.x, dz = z - PL.z, L = Math.hypot(dx, dz) || 1; return (dx * VIEW.fx + dz * VIEW.fz) / L > VIEW.cosHalf; }
// 누운 사람: 평지에서는 쳐다보면 느려지지만, 내리막에서는 덜컹덜컹 미끄러져 내려온다
function lieTilt(p) {
  const s = Math.sin(p.yaw) * 0.7, c = Math.cos(p.yaw) * 0.7, f = floorAt(p.x + s, p.z + c, p.y), h = floorAt(p.x - s, p.z - c, p.y);
  p.tilt = clamp(Math.atan2(h - f, 1.4), -0.6, 0.6); p.fy = f;
}
function lieTick(p, dt, d, dx, dz) {
  lieTilt(p);
  if (p.state === 'idle') {
    p.losT -= dt;
    if (p.losT <= 0 && p.noticeT < 0) { p.losT = 0.2; if (d < 9 && losClear(p.hc.x, p.hc.y + 0.1, p.hc.z, PL.x, PL.eye, PL.z)) notice(p, rand(0.3, 0.7)); }
    if (p.noticeT >= 0) { p.look = approach(p.look, 1, 2.5, dt); p.noticeT -= dt; if (p.noticeT < 0) { p.noticeT = 9; p.state = 'chase'; p.spd = 0; } }
    return;
  }
  p.losT -= dt;
  if (p.losT <= 0) { p.losT = rand(0.12, 0.2); p.los = d < 16 && losClear(p.hc.x, p.hc.y + 0.12, p.hc.z, PL.x, PL.eye - 0.2, PL.z); }
  p.seen = p.los && inView(p.hc.x, p.hc.z);
  p.stagger -= dt;
  const nd = navDir(p), dh = downhill(p.x, p.z), slide = dh && nd.z * dh > 0.3;
  const target = slide ? 2.7 : p.stagger > 0 ? 0 : p.seen ? 0.22 : p.speed * (dh ? 0.55 : 1);
  p.spd = approach(p.spd, target, slide ? 2.2 : p.seen || p.stagger > 0 ? 7 : 1.8, dt);
  p.dirx = approach(p.dirx, nd.x, 4, dt); p.dirz = approach(p.dirz, nd.z, 4, dt);
  const L = Math.hypot(p.dirx, p.dirz) || 1;
  p.x += (p.dirx / L) * p.spd * dt; p.z += (p.dirz / L) * p.spd * dt;
  p.yaw = angleTo(p.yaw, Math.atan2(p.dirx, p.dirz) + p.skew * (dh ? 0.15 : 0.7), 3.6, dt);
  collideCircle(p, 0.3);
  p.dragLv = p.spd; p.bump = (p.bump || 0) + p.spd * dt;
  if (dh && p.bump > TREAD) { p.bump = 0; if (d < 9) sfxFall(clamp(0.55 - d * 0.05, 0.08, 0.5), panOf(p.x, p.z)); p.hop = 1; }
  p.hop = approach(p.hop || 0, 0, 14, dt);
  if (p.flinch > 0) p.flinch = Math.max(0, p.flinch - dt * 4);
  if (Math.hypot(PL.x - p.x, PL.z - p.z) < 0.6 && Math.abs(PL.y - p.y) < 0.8 && p.stagger <= 0 && G.state === 'play') tryCling(p);
}
function crowdTick(dt) {
  viewUpdate();
  for (let a = live.length - 1; a >= 0; a--) {
    const p = live[a];
    const dx = PL.x - p.x, dz = PL.z - p.z, dy = PL.y - p.y, d = Math.hypot(dx, dz) || 0.001, near = Math.abs(dy) < 1.1;
    const D = Math.hypot(d, dy);
    if (p.kind === 2 && (p.state === 'idle' || p.state === 'chase')) lieTick(p, dt, D, dx, dz);
    else if (p.state === 'idle') {
      p.losT -= dt;
      if (p.losT <= 0 && p.noticeT < 0) {
        p.losT = 0.12;
        // 나를 보면 바로 알아본다. 난간 틈으로 위아래 층에서 보여도 알아본다 (막 들어와 화면이 열리는 동안만 봐준다)
        if (G.playT < 0.75 && AREA === 'stairs') { /* 아직 */ }
        else if (D < 2.6) notice(p, 0.05);
        else if (D < 15 && losClear(p.hc.x, p.hc.y, p.hc.z, PL.x, PL.eye, PL.z)) notice(p, rand(0.12, 0.4));
      }
      if (p.noticeT >= 0) { p.look = approach(p.look, 1, 7, dt); p.noticeT -= dt; if (p.noticeT < 0) { p.noticeT = 9; rise(p); } }
    } else if (p.state === 'rise') {
      p.rise += dt / p.riseDur;
      p.yaw = angleTo(p.yaw, Math.atan2(dx, dz), 9, dt);
      if (p.rise >= 1) { p.rise = 1; p.state = 'chase'; }
    } else if (p.state === 'chase') {
      p.losT -= dt;
      if (p.losT <= 0) { p.losT = rand(0.16, 0.26); p.los = D < 17 && losClear(p.hc.x, p.hc.y - 0.15, p.hc.z, PL.x, PL.eye - 0.2, PL.z); }
      const nd = navDir(p);
      p.dirx = approach(p.dirx, nd.x, 9, dt); p.dirz = approach(p.dirz, nd.z, 9, dt);
      const L = Math.hypot(p.dirx, p.dirz) || 1;
      p.stagger -= dt;
      // 올라올 때는 조금 느리고, 코앞에서는 부딪히듯 달려들지 않고 팔을 뻗는다
      const dh = downhill(p.x, p.z), hill = dh && p.dirz / L * dh < -0.3 ? 0.86 : 1;
      p.spd = approach(p.spd, p.stagger > 0 ? 0.2 : p.speed * hill, p.stagger > 0 ? 12 : 5, dt);
      const ox = p.x, oz = p.z;
      p.x += (p.dirx / L) * p.spd * dt + p.kbx * dt; p.z += (p.dirz / L) * p.spd * dt + p.kbz * dt;
      p.kbx *= Math.exp(-7 * dt); p.kbz *= Math.exp(-7 * dt);
      p.stepAcc = (p.stepAcc || 0) + p.spd * dt;
      if (p.stepAcc > (p.kind ? 0.85 : 0.66)) { p.stepAcc = 0; if (D < 9 && G.state === 'play') sfxCrowdStep(clamp(0.95 - D * 0.09, 0.14, 0.8), panOf(p.x, p.z), true); }
      collideCircle(p, 0.25);
      const moved = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-4); p.real = approach(p.real || 0, moved, 10, dt);
      const face = d < 3 && nd.direct ? Math.atan2(dx, dz) : Math.atan2(p.dirx, p.dirz);
      p.yaw = angleTo(p.yaw, face, 9, dt);
      p.phase += Math.min(p.spd, p.real + 0.6) * dt * (p.kind ? 3.0 : 3.7);
      p.reach = approach(p.reach, D < 4.2 ? 1 : 0, 4, dt);
      if (d < 0.98 && near && p.stagger <= 0 && G.state === 'play' && !tryCling(p) && PL.grace > 0) { p.spd = 0; if (d < 0.9) { p.x -= dx / d * (0.9 - d); p.z -= dz / d * (0.9 - d); } }
    } else if (p.state === 'cling') {
      p.clingT += dt;
      const tx = PL.x + Math.sin(p.ca) * p.cr, tz = PL.z + Math.cos(p.ca) * p.cr;
      p.x = approach(p.x, tx, 14, dt); p.z = approach(p.z, tz, 14, dt);
      if (p.kind === 2) { p.ca = p.yaw; p.yOff = 0; lieTilt(p); if (Math.hypot(PL.vx, PL.vz) > 0.3) p.yaw = angleTo(p.yaw, Math.atan2(-PL.vx, -PL.vz), 2.2, dt); }
      else p.yaw = angleTo(p.yaw, Math.atan2(PL.x - p.x, PL.z - p.z), 12, dt);
    } else if (TN && p.state === 'dying') {
      if (TN.dying(p, dt)) { freeAlive(p.i); live.splice(a, 1); continue; }
    } else if (p.state === 'dying') {
      p.dieT += dt;
      let done = false;
      // 쓰러지면서 머리가 내 눈앞을 덮지 않게 옆으로 비켜 넘어간다
      { const hx = p.hc.x - PL.x, hz = p.hc.z - PL.z, hd = Math.hypot(hx, hz) || 1e-3; if (hd < 0.55 && Math.abs(p.hc.y - PL.eye) < 0.5) { const k = (0.55 - hd) * Math.min(1, 16 * dt) / hd; p.x += hx * k; p.z += hz * k; } }
      if (p.tum) done = tumbleTick(p, dt);
      else {
        p.x += p.kbx * dt; p.z += p.kbz * dt;
        p.kbx *= Math.exp(-5 * dt); p.kbz *= Math.exp(-5 * dt);
        if (AREA === 'stairs' && p.kind !== 2 && p.dieT > p.fallT * 0.6) { pileOff(p, dt); p.pile = approach(p.pile || 0, pileUp(p), 12, dt); p.drape = clamp((p.dieT - p.fallT * 0.6) / 0.3, 0, 1); }
        collideCircle(p, 0.3);
        if (!p.landed && p.dieT > p.fallT) {
          p.landed = true;
          sfxFall(clamp(1.2 - D * 0.08, 0.2, 1), panOf(p.x, p.z), losClear(p.x, p.y + 0.5, p.z, PL.x, PL.eye, PL.z) ? 0 : 700);
          if (Math.random() < 0.7) sfxSplat(0.6, panOf(p.x, p.z));
        }
        if (!p.pooled && p.dieT > p.fallT + 0.25) { p.pooled = true; if (!downhill(p.x, p.z)) NDEC.add(lerp(p.x, p.ta.x, 0.5), p.y, lerp(p.z, p.ta.z, 0.5), 0, 1, 0, rand(0.9, 1.3), 3, { grow: 2.4 }); }
        done = p.dieT > p.fallT + 0.7;
      }
      if (done) {
        animatePerson(p, dt); addCorpse(p); freeAlive(p.i); live.splice(a, 1);
        continue;
      }
    }
    // 계단에서 붙잡은 사람은 내가 선 높이에 맞춘다 (윗단에 선 채로 붙으면 머리가 내 눈을 덮어 화면이 까매진다)
    if (!p.tum) p.y = approach(p.y, p.state === 'cling' && p.kind !== 2 ? PL.y : floorAt(p.x, p.z, p.y - (p.pile || 0)) + (p.pile || 0), p.state === 'cling' ? 22 : 14, dt);
    speechTick(p, dt, D);
    tearTick(p, dt, D);
    animatePerson(p, dt);
  }
  // 서로 겹치지 않게
  for (let a = 0; a < live.length; a++) {
    const p = live[a];
    if (p.state !== 'chase') continue;
    for (let b = a + 1; b < live.length; b++) {
      const q = live[b];
      if (q.state !== 'chase' && q.state !== 'cling' && q.state !== 'idle') continue;
      if (Math.abs(q.y - p.y) > 1.2) continue;
      const dx = q.x - p.x, dz = q.z - p.z, d2 = dx * dx + dz * dz;
      if (d2 > 0.5 || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = (0.66 - d) * 0.5;
      if (push <= 0) continue;
      const ux = dx / d, uz = dz / d;
      p.x -= ux * push; p.z -= uz * push;
      if (q.state === 'chase') { q.x += ux * push; q.z += uz * push; }
    }
  }
  flushCrowd(); deadSync();
  dragTick(dt);
}
// 누운 사람이 끌려오는 소리
function dragTick(dt) {
  if (!ac || OFFLINE) return;
  const list = [];
  if (G.state === 'play') for (const p of live) {
    if (p.kind !== 2) continue;
    const sp = p.state === 'chase' ? p.spd : p.state === 'cling' ? Math.hypot(PL.vx, PL.vz) * 0.9 : 0;
    if (sp < 0.05) continue;
    const d = Math.hypot(p.x - PL.x, p.z - PL.z, p.y - PL.y); if (d < 15) list.push([d, p, sp]);
  }
  list.sort((a, b) => a[0] - b[0]);
  dragAssign(list.slice(0, 3).map(([d, p, sp]) => ({ p, lv: clamp(0.18 + sp / 2.4, 0, 1) * Math.pow(1 - d / 15, 1.5), pan: panOf(p.x, p.z), occl: p.state === 'chase' && !p.los })), dt);
}
function speechTick(p, dt, d) {
  if (p.state === 'dying') return;
  const talking = p.vo && !p.vo.stopped, mouth = talking && Math.sin(G.t * 19 + p.seed) > -0.2;
  if (p.state === 'cling') setFace(p, talking && Math.sin(G.t * 17 + p.seed) > 0 ? 1 : 2);
  else if (p.state === 'idle' && p.noticeT < 0) setFace(p, 0);
  else setFace(p, mouth || (p.kind === 1 && p.state === 'chase' && d < 6) ? 1 : 0);
  if (p.state === 'idle' && p.noticeT < 0) return;
  p.speakCD -= dt;
  if (p.speakCD > 0) return;
  const cling = p.state === 'cling', lie = p.kind === 2;
  p.speakCD = cling ? rand(2.0, 4.0) : rand(1.8, 4.2) * (d > 9 ? 1.3 : 1);
  if (talking || d > 19 || G.state !== 'play') return;
  const occl = !cling && !p.los;
  const vol = (cling ? 0.62 : clamp(1.25 - d * 0.075, 0.2, 1)) * (occl ? 0.75 : 1);
  const key = cling ? p.voiceKey.replace(/^g_/, 'f_') : p.voiceKey;
  const h = playCrowdVoice(VO[key] ? key : p.voiceKey, { rate: p.vrate * (cling ? 0.96 : 1), gain: vol * (lie ? 0.85 : 1), pan: panOf(p.x, p.z), sob: lie ? 0.018 : cling ? 0.014 : 0.028, lp: occl ? 900 : lie ? 1900 : d > 9 ? 2800 : 0, verb: occl ? 0.55 : lie ? 0.38 : 0.36 });
  if (h) p.vo = h;
}
function tearTick(p, dt, d) {
  if (d > 9 || p.state === 'dying') return;
  p.tearT -= dt;
  if (p.tearT > 0) return;
  p.tearT = rand(0.28, 0.6);
  const e = Math.random() < 0.5 ? p.e1 : p.e2;
  tear(e.x, e.y - 0.06, e.z);
}

// ───────────────────────── 계단실: 누가 언제 어디서 달려오나 ─────────────────────────
const ST = { spawned: 0, acc: 0, smax: 0, cue: new Set(), below: 0 };
const MAX_NEAR = 16;
const _ln = { x: 0, z: 0, y: 0, dx: 0, dz: 0, up: 0 };
// 처음부터 있는 사람들: [x, z, 층, 몸짓(0 서서 훌쩍 1 앉아서 무릎 안고 2 쪼그려 앉아), 보는 쪽]. 나를 보거나 총소리를 들으면 그대로 일어나 달려온다
const LURK = [
  [-1.95, -0.3, 0, 1, 0], [-0.95, -1.0, 0, 0, 3.0], [0.5, -3.75, 0.5, 0, 3.14], [2.1, -3.5, 0.5, 2, -0.7], [1.95, 0.2, 0.75, 1, 3.14],
  [-0.5, 3.95, 1, 0, 0.1], [-1.9, 3.4, 1, 2, 2.0], [-1.2, -0.1, 1.25, 1, 0], [-0.7, -3.75, 1.5, 0, 3.0], [1.3, -2.9, 1.5, 2, -1.2], [1.0, 0.7, 1.75, 1, 3.14],
  [-1.7, 3.85, 2, 0, 0], [-0.9, 0.2, 2.25, 1, 0], [-2.0, -0.9, 2.3, 0, 0.3], [1.9, -3.6, 2.5, 0, 2.6],
];
const chasing = () => { let n = 0; for (const p of live) if (p.state !== 'dying' && p.state !== 'idle') n++; return n; };
function put(x, z, y, opt) { const p = newPerson(x, z, { y, ...opt }); if (p) { if (p.kind === 2) lieTilt(p); computePose(p, 0, p.pose); writeCrowdInstance(p); } return p; }
const runner = () => (Math.random() < 0.72 - 0.3 * G.ease ? { kind: 1 } : { kind: 0, fast: 1.65 });
function stairsReset() {
  Object.assign(ST, { spawned: 0, acc: -0.6, smax: 0, below: 0 }); ST.cue.clear(); doorsReset(); ammoReset();
  for (const [x, z, k, idle, yaw] of LURK) put(x, z, k * SH, { state: 'idle', idle, yaw: yaw + rand(-0.15, 0.15), ...(Math.random() < 0.7 ? { kind: 1 } : { kind: 0, fast: 1.65 }) });
  put(-0.2, -2.7, 2 * SH + SH / 2, { state: 'idle', kind: 2, yaw: -1.5 });   // 3층과 옥상 사이 층계참 바닥에 누워 있는 사람
  put(-1.3, -0.6, SH, { state: 'idle', kind: 2, yaw: 0 });                    // 2층 위 계단에 누워 있는 사람
  flushCrowd();
}
function spawnStair(above) {
  const d0 = laneD(PL.x, PL.z, PL.y);
  for (let t = 0; t < 10; t++) {
    const d = d0 + (above ? rand(9, 16) : -rand(8, 13));
    if (d < 0 || d > GOAL_D - 0.6) continue;
    laneAt(d, _ln);
    const off = rand(-0.6, 0.6), x = _ln.x + _ln.dz * off, z = _ln.z - _ln.dx * off;
    if (losClear(PL.x, PL.eye, PL.z, x, _ln.y + 1.2, z)) continue;   // 눈앞에서 솟아나지 않게
    const s = above ? -1 : 1, p = put(x, z, _ln.y, { state: 'chase', yaw: Math.atan2(_ln.dx * s, _ln.dz * s), ...runner() });
    if (p) { p.spd = p.speed; p.speakCD = rand(0.1, 1.2); }
    return !!p;
  }
  return false;
}
// 문이 벌컥 열리고 한꺼번에 쏟아져 나온다
function burstDoor(k, n) {
  const d = DOORS[k], pan = panOf(DOOR_X, ZS), dist = Math.hypot(DOOR_X - PL.x, ZS - PL.z, d.y - PL.y), seen = Math.abs(d.y - PL.y) < 2;
  doorSet(d, 1, 15); sfxDoorBang(pan, clamp(1.35 - dist * 0.06, 0.35, 1.15), seen ? 0 : 900); if (dist < 9) PL.shake = Math.max(PL.shake, 0.25);
  for (let i = 0; i < n; i++) later(0.02 + i * 0.2, () => {
    if (G.state !== 'play' || AREA !== 'stairs') return;
    const p = put(DOOR_X + (i % 2 ? 0.26 : -0.26), ZS + 0.75, d.y, { state: 'chase', yaw: Math.PI, ...runner() });
    if (p) { p.spd = p.speed; p.dirz = -1; p.los = false; p.speakCD = rand(0, 0.8); ST.spawned++; }
  });
}
function stairTick(dt) {
  if (AREA !== 'stairs' || G.state !== 'play') return;
  if (G.down) { chorusTick(dt, downTick(dt)); return; }
  const s = PL.s; ST.smax = Math.max(ST.smax, s);
  const cue = (name, at, fn) => { if (s >= at && !ST.cue.has(name)) { ST.cue.add(name); fn(); } };
  cue('1F', 1.35, () => burstDoor(0, 3));                    // 막 올라온 1층: 등 뒤에서
  cue('2F', 2.62, () => burstDoor(1, 4));                    // 다 올라가는 참에 바로 앞에서
  cue('3F', 6.62, () => burstDoor(2, 5));
  cue('RF', 9.35, () => burstDoor(3, 6));                    // 옥상 문이 열리며 햇빛과 함께 우르르
  ST.acc += dt;
  const every = 0.75 + 0.95 * G.ease, quota = 4 + ST.smax * 3.6 + G.playT * 0.12, n = chasing();
  if (ST.acc > every && ST.spawned < quota && n < Math.round(lerp(MAX_NEAR, 8, G.ease))) {
    const below = s > 2 && Math.random() < 0.26;
    if (spawnStair(!below) || spawnStair(below)) { ST.spawned++; ST.acc = 0; } else ST.acc = every * 0.6;
  }
  chorusTick(dt, n);
  // 옥상 문으로 나간다
  if (DOORS[FLOORS].a > 0.7 && PL.y > ROOF_Y - 0.3 && PL.z > ZS - 0.32 && Math.abs(PL.x - DOOR_X) < DOOR_HW) toRoof();
}
// 계단실을 울리는 목소리
function chorusTick(dt, n) {
  G.chorusT = (G.chorusT || 0) - dt;
  if (G.chorusT <= 0) { G.chorusT = rand(1.2, 2.6); if (n > 3) playCrowdVoice(pick([...F_KEYS_F, ...F_KEYS_M]), { rate: rand(0.9, 1.08), gain: rand(0.14, 0.28), pan: rand(-0.7, 0.7), sob: 0.03, lp: rand(600, 1000), verb: 0.75 }); }
}

// ───────────────────────── 내려가는 길 ─────────────────────────
// 셋을 다 구하면 옥상 문으로 들어와 올라온 계단을 걸어 내려가고, 1층 현관으로 나간다.
// 고시원·찜질방처럼 시간이 아니라 나아간 만큼 나온다. 올라올 때와 달리 밖에서 몰려 들어온 사람들이 아래에서 줄지어 뛰어 올라온다.
const DN = { t: 0, s0: 0, smin: 0, amb: 0, follow: 0 };
const KEEP = { dead: [], dec: null };   // 올라오면서 쓰러뜨린 사람들과 핏자국. 내려갈 때 그 자리에 그대로 있다
const few = (n) => Math.max(1, Math.round(n * lerp(1, 0.55, G.ease)));   // 자꾸 붙잡히면 덜 나온다
function keepStairs() { KEEP.dead = thinDead(DEAD.list); KEEP.dec = NDEC.save(); }
// 거의 같은 자리에 포개진 사람은 덜어 낸다 (내려갈 때 그릴 것이 올라올 때보다 많아지지 않게). 받치던 사람이 빠지면 그만큼 내려앉힌다
function thinDead(list) {
  const keep = [];
  for (const d of [...list].sort((a, b) => a.h - b.h)) {
    let h = 0, over = false;
    for (const e of keep) { if (Math.abs(e.y - d.y) > 0.7) continue; const q = Math.hypot(e.x - d.x, e.z - d.z); if (q < 0.62) { over = true; break; } if (q < 0.7) h = Math.max(h, e.h + 0.2 * (1 - q / 0.7)); }
    if (over) continue;
    if (h < d.h) { for (let k = 13; k < 256; k += 16) d.m[k] += h - d.h; d.h = h; }
    keep.push(d);
  }
  return keep;
}
function toStairs() {
  if (G.state !== 'play') return;
  G.state = 'shift'; INPUT.fire = false; if (ac) sfxLatch(ac.currentTime, 1);
  DN.follow = 0; for (const p of live) if (p.state === 'chase') DN.follow++;   // 옥상에 남은 사람은 등 뒤로 따라 들어온다
  fadeTo('#ffffff', 0.4, enterStairs);
}
function enterStairs() {
  AREA = 'stairs'; G.down = true; LU.uOut.value = 0; LU.uFogMax.value = 0.42; SC.z = SC.k = SC.lean = 0; SC.mem = null;
  stopAllVoices(); sfxDragAllStop(); windStop(); clearCrowd(); NDEC.clear(); NPT.clear(); LATER.length = 0; threatReset(); GUIDE.reset(); FAR.pop.length = 0; FAR.up = 0;
  scene.add(NEAR); if (KEEP.dec) { DEAD.list.push(...KEEP.dead); NDEC.load(KEEP.dec); KEEP.dead = []; KEEP.dec = null; }
  for (const a of LEVEL.ammo) { a.taken = a.drop = true; a.m.visible = false; } DROP.t = 0;
  const c = WEP.pistol; c.res = Math.max(c.res, 27); hudAmmo(false);
  doorsReset(); entReset(); { const d = DOORS[FLOORS]; d.a = 1; doorSet(d, 0, 5); }
  playerReset(DOOR_X, ZS - 0.62, ROOF_Y, 0); PL.pitch = -0.12; PL.grace = 1.1;
  if (TN) { TN.settle(); TN.arrive(14); }
  ST.cue.clear(); ST.acc = -1.2; Object.assign(DN, { t: 0, s0: PL.s, smin: PL.s, amb: 0 });
  // 문을 열자마자: 바로 아래 계단을 한 줄로 뛰어 올라오는 사람들
  for (const e of [2.4, 3.4, 4.5, 5.9, 7.3].slice(0, few(5))) {
    laneAt(GOAL_D - ARC / 2 - e, _ln); const off = rand(-0.5, 0.5);
    const p = put(_ln.x + _ln.dz * off, _ln.z - _ln.dx * off, _ln.y, { state: 'chase', yaw: Math.atan2(_ln.dx, _ln.dz), ...runner() });
    if (p) { p.spd = p.speed; p.dirx = _ln.dx; p.dirz = _ln.dz; p.speakCD = rand(0.1, 0.9); }
  }
  // 아래층에서 울려 올라오는 목소리
  for (let i = 0; i < 6; i++) later(0.25 + i * 0.24, () => { if (G.state === 'play') playCrowdVoice(pick([...F_KEYS_F, ...F_KEYS_M]), { rate: rand(0.9, 1.08), gain: rand(0.24, 0.42), pan: rand(-0.8, 0.8), sob: 0.03, lp: rand(500, 900), verb: 0.75 }); });
  G.state = 'play'; hudZoom(); applyCamera(0); humStart(); humSet(0.7, true); fadeFrom(0.6);
}
// 뒤쪽 계단 위에서 누운 채로 덜컹덜컹 미끄러져 내려온다
function spawnSlide() {
  const d0 = laneD(PL.x, PL.z, PL.y);
  for (let e = 4; e < 9; e += 0.5) {
    if (d0 + e > GOAL_D - ARC / 2 - 0.4) return false;
    laneAt(d0 + e, _ln); if (!_ln.up || (inView(_ln.x, _ln.z) && losClear(PL.x, PL.eye, PL.z, _ln.x, _ln.y + 0.4, _ln.z))) continue;
    const p = put(_ln.x + rand(-0.3, 0.3), _ln.z, _ln.y, { state: 'chase', kind: 2, yaw: Math.atan2(-_ln.dx, -_ln.dz) }); if (p) { p.spd = 1.6; p.speakCD = rand(0.1, 0.5); } return !!p;
  }
  return false;
}
// 현관이 열리며 밖에서 우르르 들어온다
function burstEnt(n) {
  ENT.hold = G.t + 1.5 + n * 0.22;
  for (let i = 0; i < n; i++) later(0.4 + i * 0.22, () => {
    if (G.state !== 'play' || AREA !== 'stairs') return;
    const p = put(ENT.x + (i % 2 ? 0.3 : -0.3), ZS + 0.8, 0, { state: 'chase', yaw: Math.PI, ...runner() });
    if (p) { p.spd = p.speed; p.dirz = -1; p.los = false; p.speakCD = rand(0, 0.8); }
  });
}
function downTick(dt) {
  const s = PL.s; DN.t += dt; DN.smin = Math.min(DN.smin, s); ST.acc += dt;
  const cue = (name, at, fn) => { if (s <= at && !ST.cue.has(name)) { ST.cue.add(name); fn(); } };
  cue('roof', 9.9, () => burstDoor(FLOORS, Math.max(few(3), Math.min(DN.follow, 5))));   // 등 뒤: 옥상 문으로 쫓아 들어온다
  cue('3F', 8.7, () => burstDoor(2, few(4)));                                            // 내려서는 참에 바로 앞에서
  cue('slide', 6.8, spawnSlide);
  cue('2F', 5.35, () => burstDoor(1, few(5)));                                           // 아래층에서 나와 줄지어 올라온다
  cue('back', 2.95, () => { for (let i = 0; i < few(3); i++) later(i * 0.3, () => { if (G.state === 'play' && AREA === 'stairs') spawnStair(true); }); });
  cue('1F', 1.6, () => burstEnt(few(7)));                                                // 마지막 계단: 현관이 열리고 밖에서 쏟아져 들어온다
  const every = 0.85 + 0.95 * G.ease, quota = (DN.s0 - DN.smin) * 0.95 + DN.t * 0.08, n = chasing();
  if (ST.acc > every && DN.amb < quota && n < Math.round(lerp(13, 7, G.ease))) {
    const back = DN.smin < 9 && Math.random() < 0.3;
    if (spawnStair(back) || spawnStair(!back)) { DN.amb++; ST.acc = 0; } else ST.acc = every * 0.6;
  }
  return n;
}
// 1층 현관 문. 내려왔을 때만 열린다 (올라갈 때 밀면 덜컹거리기만 한다)
function entTick(dt) {
  if (AREA !== 'stairs') return;
  const by = PL.y < 1.2 && Math.hypot(PL.x - ENT.x, PL.z - ZS) < 2.4, at = by && PL.z > ZS - 0.56 && Math.abs(PL.x - ENT.x) < ENT.hw;
  if (G.state === 'play') {
    if (G.down) {
      const on = by || G.t < ENT.hold; if (on && !ENT.on && ac) sfxAutoDoor(ac.currentTime + 0.02); ENT.on = on;
      if (at && ENT.a > 0.55) leaveLab();
    } else if (at && PL.z > ZS - 0.36 && G.t > ENT.rattleT) { ENT.rattleT = G.t + 1.3; ENT.jolt = 1; sfxGlassRattle(); }
  } else if (G.state === 'exit') { PL.x = approach(PL.x, ENT.x, 5, dt); PL.z = approach(PL.z, ZS - PL.r, 5, dt); PL.eye = PL.y + EYE; }   // 빛 속으로 걸어 나간다
  if (Math.abs(ENT.a - (ENT.on ? 1 : 0)) < 0.001 && ENT.jolt < 0.01) return;
  ENT.a = approach(ENT.a, ENT.on ? 1 : 0, 5.5, dt); ENT.jolt = approach(ENT.jolt, 0, 7, dt); entPlace();
}

// ───────────────────────── 광장의 사람들 ─────────────────────────
// 광장을 뛰어다니며 정신건강한 사람을 찾다가, 보이면 우르르 달려들어 매달린다.
const FAR_MAX = 136, FAR_DEAD = 180;
// 사람 모양 세 벌: 조준경으로 볼 때 것(2), 조준경 속 쓰러진 사람(1: 수가 많아 면을 줄인다), 맨눈으로 볼 때 것(0: 손톱만 하니 아주 단순하게, 테두리 없음)
function farGeos(lv) {
  const n = lv > 0 ? 1 : 0, L = (a, b, c) => [c, b, a][lv], cap = (r, len) => new THREE.CapsuleGeometry(r, len, L(2, 1, 1), L(7, 5, 4)), at = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const torso = new THREE.CapsuleGeometry(0.17, 0.11, L(3, 2, 1), L(10, 8, 6)); torso.scale(1.18, 1, 0.8); torso.translate(0, 0.195, 0);
  const r = C.HEAD_R, hair = [new THREE.SphereGeometry(r * 1.06, L(13, 9, 6), L(7, 5, 3), Math.PI / 2 + 1.0, TAU - 2.0, 0, Math.PI * 0.6), new THREE.SphereGeometry(r * 1.07, L(7, 5, 3), L(3, 2, 2), Math.PI / 2 - 1.02, 2.04, 0, Math.PI * 0.27)];
  if (n) {
    noisify(hair[0], 0.04, 31, 27);
    for (const [a, h, tilt] of [[-0.5, 0.55, 0.22], [-0.18, 0.62, 0.0], [0.15, 0.6, -0.15], [0.48, 0.52, 0.3]]) { const g = G3.ell(0.055, 0.12, 0.045, L(6, 4, 4), L(4, 3, 3)); g.rotateZ(tilt); g.rotateX(-0.35); hair.push(at(g, Math.sin(a) * r * 0.82, r * h, Math.cos(a) * r * 0.86)); }
    for (const [x, z, rz] of [[0.04, -0.05, -0.5], [-0.07, 0.02, 0.6]]) { const g = new THREE.ConeGeometry(0.045, 0.14, 4); g.rotateZ(rz); hair.push(at(g, x, r * 1.05, z)); }
  }
  return {
    torso, pelvis: G3.ell(0.182, 0.12, 0.135, L(9, 6, 5), L(5, 4, 3)), head: at(headGeo(r, L(12, 9, 5), L(12, 8, 5)), 0, C.HEAD_UP, 0), hair: at(mergeGeos(hair), 0, C.HEAD_UP, 0),
    uarm: at(cap(0.062, 0.12), 0, -0.1, 0), farm: at(cap(0.056, 0.1), 0, -0.088, 0), hand: at(G3.sphere(0.066, L(7, 5, 4), L(5, 3, 3)), 0, -0.035, 0),
    thigh: at(cap(0.083, 0.08), 0, -0.1, 0), shin: at(cap(0.073, 0.1), 0, -0.1, 0), shoe: at(G3.ell(0.078, 0.052, 0.125, L(8, 6, 4), L(5, 4, 3)), 0, -0.03, 0.04),
  };
}
// 왼쪽·오른쪽 팔다리는 같은 모양이라 한 번에 그린다
function farSet(max, lv) {
  const geos = farGeos(lv), g = new THREE.Group(), S = { g, max, n: 0, parts: [] }; PZA.scene.add(g);
  S.aFace = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); S.aFace.setUsage(THREE.DynamicDrawUsage); geos.head.setAttribute('aFace', S.aFace);
  for (const key of Object.keys(geos)) {
    const ids = PART_DEFS.map((d, i) => d[1] === key ? i : -1).filter((i) => i >= 0), k = ids.length, m = new THREE.InstancedMesh(geos[key], key === 'head' ? crowdHeadMat : crowdMat, max * k);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _white); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; g.add(m);
    let o = null; if (lv) { o = new THREE.InstancedMesh(geos[key], OUT_LIT, max * k); o.instanceMatrix = m.instanceMatrix; o.count = 0; o.frustumCulled = false; g.add(o); }
    S.parts.push({ m, o, k, ids });
  }
  return S;
}
// 한 사람의 마디 16개 행렬과 색을 셋에 넣는다
function farPut(S, mats, cols, face) {
  if (S.n >= S.max) return; const i = S.n++;
  for (const p of S.parts) for (let j = 0; j < p.k; j++) {
    const a = p.ids[j] * 16, b = p.ids[j] * 3, d = (i * p.k + j) * 16, e = (i * p.k + j) * 3, M = p.m.instanceMatrix.array, K = p.m.instanceColor.array;
    for (let q = 0; q < 16; q++) M[d + q] = mats[a + q]; K[e] = cols[b]; K[e + 1] = cols[b + 1]; K[e + 2] = cols[b + 2];
  }
  S.aFace.array[i * 2] = FACE_OFF[face][0]; S.aFace.array[i * 2 + 1] = FACE_OFF[face][1];
}
function farFlush(S, on) {
  S.g.visible = on; if (!on) { S.n = 0; return; }
  for (const p of S.parts) { p.m.count = S.n * p.k; if (p.o) p.o.count = p.m.count; p.m.instanceMatrix.clearUpdateRanges(); p.m.instanceMatrix.addUpdateRange(0, p.m.count * 16); p.m.instanceMatrix.needsUpdate = true; p.m.instanceColor.clearUpdateRanges(); p.m.instanceColor.addUpdateRange(0, p.m.count * 3); p.m.instanceColor.needsUpdate = true; }
  S.aFace.needsUpdate = true; S.n = 0;
}
const FN = farSet(FAR_MAX + FAR_DEAD, 2), FM = farSet(FAR_DEAD, 1), FF = farSet(FAR_MAX + FAR_DEAD, 0);
// 쓰러진 사람: 마디 행렬과 색을 적어 두고, 화면에 들어오는 만큼만 그린다
const CP = { m: new Float32Array(FAR_DEAD * 256), c: new Float32Array(FAR_DEAD * 48), x: new Float32Array(FAR_DEAD), z: new Float32Array(FAR_DEAD) };
const _pm = new Float32Array(256), _pc = new Float32Array(48);
// 구출 장면에서 그 사람을 가리는 자리에 쌓인 몸은 치운다
function clearDead(x0, x1, z0, z1) { for (let i = 0; i < FAR.deadUsed; i++) if (CP.x[i] > x0 && CP.x[i] < x1 && CP.z[i] > z0 && CP.z[i] < z1) CP.z[i] = -999; }
const rigMats = () => { for (let k = 0; k < 16; k++) _pm.set(CR[PART_DEFS[k][3]].matrixWorld.elements, k * 16); return _pm; };
const farCols = (cols, dark = 1) => { const o = new Float32Array(48); PART_DEFS.forEach((d, k) => { const c = cols[d[2]]; o[k * 3] = c.r * dark; o[k * 3 + 1] = c.g * dark; o[k * 3 + 2] = c.b * dark; }); return o; };
const farBlobs = new THREE.InstancedMesh(blobGeo, blobMat, FAR_MAX); farBlobs.frustumCulled = false; farBlobs.count = 0; PZA.scene.add(farBlobs);
// 한 사람에게 매달리려고 몰려드는 사람 수. 이만큼 쏘아 쓰러뜨리면 풀려난다 (머리 위 막대가 줄어든다)
const NEED = [55, 65, 75], CROWD = [17, 21, 25];   // 구한 순서대로: 쏘아 넘길 수, 한꺼번에 달려드는 수
const FAR = { list: [], occ: [], kill: [0, 0, 0], bar: [1, 1, 1], callT: [0, 0, 0], heat: [0, 0, 0], inT: 0, up: 0, upT: 0, want: 112, t: 0, deadN: 0, deadUsed: 0, pop: [], n: 0, lastKill: -9, chain: 0 };
const PAL = {}; for (const k of Object.keys(CROWD_COLORS)) PAL[k] = CROWD_COLORS[k].map((c) => new THREE.Color(c));
const GX = PZA.guestX, FX0 = -38, FX1 = 12, FZ0 = -2.6, FZ1 = 14.2;
const open = (j) => !PZA.rescued[j] && !(G.state === 'watch' && RS.j === j);   // 아직 붙들려 있는 사람
const slotAt = (j, i) => [GX[j] + PZA.slots[i][0], PZA.slots[i][1]];
function farNew(x, z, mode) {
  if (FAR.list.length >= FAR_MAX) return null;
  const p = {
    far: true, kind: 1, x, z, y: 0, yaw: rand(0, TAU), state: 'chase', mode, noticeT: 9, hp: 100, jog: rand(2.0, 3.3), run: rand(4.3, 5.5), spd: 0, phase: rand(0, TAU), seed: rand(0, 100),
    wx: x, wz: z, waitT: rand(0, 0.8), nt: 0, j: -1, slot: -1, ra: 0, rr: 0, leapT: 0, lx: 0, lz: 0, hop: 0, stagger: 0, dieT: 0, vx: 0, vy: 0, vz: 0, rp: 0, wr: 0, bounced: 0, calm: rand(0.5, 7), vis: false, speakCD: rand(0, 4),
    cols: { shirt: pick(PAL.shirt), pants: pick(PAL.pants), shoe: pick(PAL.shoe), hair: pick(PAL.hair), skin: pick(PAL.skin) }, face: 0,
    pose: new Float32Array(NPOSE), tgt: new Float32Array(NPOSE),
    hc: new THREE.Vector3(), ta: new THREE.Vector3(), tb: new THREE.Vector3(), la: new THREE.Vector3(), lb: new THREE.Vector3(),
  };
  p.c48 = farCols(p.cols);
  FAR.list.push(p);
  return p;
}
function farReset() {
  STAGE.on = false;
  FAR.list.length = 0; FAR.pop.length = 0; FAR.up = 0; FAR.occ = [0, 1, 2].map(() => Array(6).fill(null)); FAR.callT = [0.6, 0.9, 1.2]; FAR.heat = [0, 0, 0]; FAR.kill = [0, 0, 0]; FAR.wave = [0, 0, 0]; FAR.bar = [1, 1, 1];
  Object.assign(FAR, { inT: 0, t: 0, deadN: 0, deadUsed: 0, chain: 0, lastKill: -9 }); FN.n = FM.n = FF.n = 0;
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 6; i++) { const [x, z] = slotAt(j, i), p = farNew(x, z, 'cling'); p.j = j; p.slot = i; FAR.occ[j][i] = p; }
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + j, p = farNew(GX[j] + Math.sin(a) * 1.9, Math.cos(a) * 1.7, 'ring'); p.j = j; p.ra = a; p.rr = rand(1.55, 2.2); }
  }
  while (FAR.list.length < 104) farNew(rand(FX0 + 1, FX1 - 1), rand(FZ0, FZ1), 'roam');
  for (const p of FAR.list) { farPose(p, 0); p.pose.set(p.tgt); }
}
// 계속 뛰어나온다: 양옆 상가 통로, 지하철 출입구, 버스 문. [나타나는 자리, 빠져나오는 자리]
const GATES = [];
for (let i = 0; i < 4; i++) { const z = 0.25 + i * 5.3; GATES.push([-45.6, z, -38.6, z], [19.6, z, 12.8, z]); }
GATES.push([-28.6, 19.4, -28.6, 13.6], [0.4, 19.4, 0.4, 13.6], [-28.6, 19.4, -28.6, 13.6], [0.4, 19.4, 0.4, 13.6], [-18.48, -6.3, -18.48, -2.6], [-14.22, -6.3, -14.22, -2.6], [-18.48, -6.3, -18.48, -2.6], [-14.22, -6.3, -14.22, -2.6]);
function farEnter() {
  let g = pick(GATES); if (STAGE.on && g[2] > STAGE.x0 - 1.5 && g[2] < STAGE.x1 + 1.5 && g[3] < STAGE.z1 + 1) g = GATES[0];
  const p = farNew(g[0] + rand(-0.4, 0.4), g[1] + rand(-0.4, 0.4), 'enter');
  if (p) { p.wx = g[2] + rand(-0.9, 0.9); p.wz = g[3] + rand(-0.7, 0.7); p.waitT = 0; p.spd = p.jog = rand(2.6, 3.7); p.calm = rand(0.1, 2); p.yaw = Math.atan2(p.wx - p.x, p.wz - p.z); }
}
const attackers = (j) => { let n = 0; for (const p of FAR.list) if (p.j === j && p.state !== 'dying') n++; return n; };
const clinging = (j) => { let n = 0; for (const p of FAR.occ[j]) if (p && p.mode === 'cling') n++; return n; };
// 가까이 있던 몇 명이 한꺼번에 알아보고 달려든다
function farCall(j, n) {
  const c = FAR.list.filter((p) => p.mode === 'roam' && p.state !== 'dying').map((p) => [Math.hypot(p.x - GX[j], p.z) + rand(0, 7), p]).sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < Math.min(n, c.length); i++) { const p = c[i][1]; p.mode = 'notice'; p.j = j; p.nt = rand(0.25, 0.5) + i * 0.09; p.look = [GX[j], 0]; }
}
function farGo(p, tx, tz, spd, dt) {
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 0.01;
  p.spd = approach(p.spd, p.stagger > 0 ? 0.3 : spd, 6, dt);
  const m = Math.min(d, p.spd * dt); p.x += dx / d * m; p.z += dz / d * m;
  p.yaw = angleTo(p.yaw, Math.atan2(dx, dz), 9, dt); p.phase += p.spd * dt * 2.6;
  return d;
}
// 구출 장면이 벌어지는 자리에는 들어오지 않는다
const STAGE = { on: false, x0: 0, x1: 0, z0: 0, z1: 0 };
function keepOut(p) {
  const l = p.x - STAGE.x0, r = STAGE.x1 - p.x, f = STAGE.z1 - p.z, b = p.z - STAGE.z0, m = Math.min(l, r, f, b);
  if (m === f) p.z = STAGE.z1; else if (m === b) p.z = STAGE.z0; else if (m === l) p.x = STAGE.x0; else p.x = STAGE.x1;
  if (p.mode === 'roam' || p.mode === 'enter') { p.mode = 'roam'; p.wx = clamp(p.x + (p.x < (STAGE.x0 + STAGE.x1) / 2 ? -1 : 1) * rand(3, 9), FX0, FX1); p.wz = rand(Math.min(FZ1 - 1, STAGE.z1), FZ1); p.waitT = 0; }
}
function farTick(dt) {
  FAR.t += dt;
  if (TNP) TNP.tick(dt, G.state === 'watch' ? GX[RS.j] : 0);
  const L = FAR.list, left = [0, 1, 2].filter(open);
  let alive = 0; for (const p of L) if (p.state !== 'dying') alive++;
  FAR.inT -= dt; if (alive < FAR.want && FAR.inT <= 0) { farEnter(); FAR.inT = alive < FAR.want * 0.7 ? 0.1 : 0.22; }
  // 달려들 사람을 부른다. 쏘아서 비면 비는 대로 더 몰려든다
  for (const j of left) {
    FAR.heat[j] = Math.max(0, FAR.heat[j] - dt); FAR.callT[j] -= dt;
    // 3분의 1, 3분의 2를 넘기면 사방에서 한꺼번에 몰려온다
    if (FAR.kill[j] >= NEED[G.saved] * (FAR.wave[j] + 1) / 3 && FAR.wave[j] < 2) { FAR.wave[j]++; farCall(j, 12 + 2 * G.saved); }
    if (FAR.callT[j] <= 0) { const n = attackers(j), hot = FAR.heat[j] > 0; if (n < (hot ? CROWD[G.saved] : 12)) farCall(j, hot ? 4 : 2); FAR.callT[j] = hot ? rand(0.3, 0.5) : rand(0.7, 1.25); }
  }
  for (let a = L.length - 1; a >= 0; a--) {
    const p = L[a];
    if (p.state === 'dying') { if (farFly(p, dt)) L.splice(a, 1); continue; }
    p.stagger -= dt; p.speakCD -= dt;
    if (p.mode === 'enter') { if (farGo(p, p.wx, p.wz, p.jog, dt) < 0.4) { p.mode = 'roam'; p.waitT = 0; p.wx = p.x; p.wz = p.z; } }
    else if (p.mode === 'roam') {
      p.calm -= dt;
      if (p.waitT > 0) { p.waitT -= dt; p.spd = approach(p.spd, 0, 9, dt); p.phase += p.spd * dt * 2.6; }
      else if (farGo(p, p.wx, p.wz, p.jog, dt) < 0.5) { if (p.hurry) { p.hurry = 0; p.jog = rand(2.0, 3.3); } p.waitT = Math.random() < 0.6 ? 0 : rand(0.2, 0.7); const w = rand(0, TAU), r = rand(4, 11); p.wx = clamp(p.x + Math.sin(w) * r, FX0, FX1); p.wz = clamp(p.z + Math.cos(w) * r, FZ0, FZ1); }
      // 바로 옆에서 봤으면 부르지 않아도 달려든다
      if (p.calm <= 0) { p.calm = rand(1.5, 4); for (const j of left) if (Math.hypot(p.x - GX[j], p.z) < 6.5 && attackers(j) < CROWD[G.saved]) { p.mode = 'notice'; p.j = j; p.nt = 0.3; p.look = [GX[j], 0]; break; } }
    } else if (p.mode === 'notice') {
      p.nt -= dt; p.spd = approach(p.spd, 0, 12, dt); p.yaw = angleTo(p.yaw, Math.atan2(p.look[0] - p.x, p.look[1] - p.z), 14, dt);
      if (p.nt <= 0) { p.mode = 'rush'; if (p.speakCD <= 0) farShout(p); }
    } else if (p.mode === 'rush' || p.mode === 'ring') {
      if (!open(p.j)) { p.mode = 'roam'; p.j = -1; p.waitT = 0; p.wx = p.x; p.wz = p.z; continue; }
      const occ = FAR.occ[p.j], dx = GX[p.j] - p.x, d = Math.hypot(dx, p.z);
      if (p.mode === 'rush') {
        farGo(p, GX[p.j], 0, p.run, dt);
        if (d < 2.5) { p.mode = 'ring'; p.ra = Math.atan2(p.x - GX[p.j], p.z); p.rr = rand(1.5, 2.25); p.leapT = rand(0.1, 0.5); }
      } else {
        // 둘레에서 팔을 뻗으며 밀치다가 빈자리가 나면 몸을 던져 매달린다
        p.ra += Math.sin(p.seed + FAR.t * 0.7) * 0.25 * dt; const tx = GX[p.j] + Math.sin(p.ra) * p.rr, tz = Math.cos(p.ra) * p.rr;
        farGo(p, tx, tz, 2.6, dt); p.yaw = angleTo(p.yaw, Math.atan2(GX[p.j] - p.x, -p.z), 12, dt); p.leapT -= dt; p.phase += dt * 9;
        if (p.leapT <= 0 && p.stagger <= 0) { p.leapT = rand(0.25, 0.6); const i = occ.findIndex((q) => !q); if (i >= 0 && Math.random() < 0.9) { occ[i] = p; p.slot = i; p.mode = 'leap'; p.nt = 0; p.lx = p.x; p.lz = p.z; } }
      }
    } else if (p.mode === 'leap') {
      if (!open(p.j)) { p.mode = 'roam'; p.j = -1; p.slot = -1; p.y = 0; continue; }
      p.nt += dt / 0.36; const [sx, sz] = slotAt(p.j, p.slot), k = clamp(p.nt, 0, 1);
      p.x = lerp(p.lx, sx, k); p.z = lerp(p.lz, sz, k); p.y = Math.sin(k * Math.PI) * 0.55; p.yaw = angleTo(p.yaw, Math.atan2(GX[p.j] - p.x, -p.z), 14, dt);
      if (k >= 1) { p.y = 0; p.mode = 'cling'; }
    } else if (p.mode === 'cling') {
      const [sx, sz] = slotAt(p.j, p.slot); p.x = sx; p.z = sz; p.yaw = Math.atan2(GX[p.j] - sx, -sz); p.spd = 0;
    }
    // 큰 화단·천막은 돌아서 간다. 붙들려 있는 사람 둘레도 달려드는 사람만 들어간다
    if (p.mode !== 'cling' && p.mode !== 'leap') {
      for (const [x, z, r] of PZA.obstacles) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < r + 0.3 && d > 1e-3) { const k = (r + 0.3 - d) / d; p.x += dx * k + dz / d * dt * 1.5; p.z += dz * k - dx / d * dt * 1.5; } }
      if (p.mode === 'roam') for (const j of left) { const dx = p.x - GX[j], d = Math.hypot(dx, p.z); if (d < 2.7 && d > 1e-3) { const k = (2.7 - d) / d * Math.min(1, dt * 8); p.x += dx * k; p.z += p.z * k; } }
      if (STAGE.on && !p.hurry && p.x > STAGE.x0 && p.x < STAGE.x1 && p.z > STAGE.z0 && p.z < STAGE.z1) keepOut(p);
    }
    // 화단 뛰어넘기
    if (p.z < -3 && p.z > -5 && p.mode !== 'cling' && p.mode !== 'leap') { p.hop = 1; p.y = Math.sin(clamp((p.z + 5) / 2, 0, 1) * Math.PI) * 1.0; } else if (p.hop) { p.hop = 0; p.y = 0; }
  }
  // 서로 겹치지 않게
  for (let a = 0; a < L.length; a++) {
    const p = L[a]; if (p.state === 'dying' || p.mode === 'cling' || p.mode === 'leap') continue;
    for (let b = a + 1; b < L.length; b++) {
      const q = L[b], dx = q.x - p.x; if (dx > 0.6 || dx < -0.6) continue; const dz = q.z - p.z; if (dz > 0.6 || dz < -0.6 || q.state === 'dying') continue;
      const d = Math.hypot(dx, dz); if (d >= 0.58 || d < 1e-3) continue;
      const k = (0.58 - d) * 0.35 / d, fix = q.mode === 'cling' || q.mode === 'leap'; p.x -= dx * k; p.z -= dz * k; if (!fix) { q.x += dx * k; q.z += dz * k; }
    }
  }
  if (FAR.shoutT === undefined || (FAR.shoutT -= dt) <= 0) { FAR.shoutT = rand(0.5, 1.3); const c = L.filter((p) => p.vis && p.state !== 'dying' && p.mode !== 'roam' && p.mode !== 'enter'); if (c.length) farShout(pick(c)); }
}
function farShout(p) {
  if (G.state !== 'play') return;
  p.speakCD = rand(2, 5);
  playCrowdVoice(pick(G_KEYS), { rate: rand(0.93, 1.08), gain: rand(0.2, 0.4) * (scoped() ? 1.25 : 0.7), pan: panOf(p.x, p.z) * 1.6, sob: 0.02, lp: scoped() ? 3000 : 1500, verb: 0.35 });
}
// ── 맞은 사람 ──
function farHit(p, part, hx, hy, hz, dx, dz, power, dmg) {
  p.hp -= dmg;
  const head = part === 'head';
  farBlood(hx, hy, hz, dx, dz, head ? 26 : 18, power);
  if (p.hp > 0) { p.stagger = 0.5; hitMarker(false); sfxFlesh(0.7, panOf(p.x, p.z)); return; }
  farKill(p, dx, dz, power, head);
  hitMarker(true); sfxFlesh(0.9, panOf(p.x, p.z)); if (head) sfxHead(panOf(p.x, p.z));
  FAR.pop.push({ x: hx, y: hy, z: hz, t: 0, mode: head ? 2 : 0, seed: (Math.random() * 9) | 0 });
}
function farKill(p, dx, dz, power, head) {
  if (p.state === 'dying') return;
  if (p.slot >= 0) { FAR.occ[p.j][p.slot] = null; }
  if (p.j >= 0) { FAR.heat[p.j] = 2.6; if (G.state === 'play') FAR.kill[p.j]++; }
  p.state = 'dying'; p.dieT = 0; p.face = 3; p.bounced = 0;
  p.vx = dx * power * rand(2, 3.2) + rand(-1, 1); p.vz = dz * power * rand(2, 3.2) + rand(-1, 1); p.vy = rand(3, 4.4) + power * rand(0.8, 1.7);
  // 날아가는 쪽을 등지고 뒤로 넘어간다
  const f = Math.sin(p.yaw) * p.vx + Math.cos(p.yaw) * p.vz; p.sg = f > 0 ? 1 : -1; p.rp = 0; p.wr = p.sg * rand(5, 9) * (head ? 1.4 : 1); p.y = Math.max(p.y, 0.05);
  p.corpse = makeCorpse(p.sg < 0); p.kills = 1; G.kills++;
  if (TNP) TNP.hit(p);
}
function farBlast(x, z, r, skip) {
  let n = 0;
  for (const p of FAR.list) {
    if (p.state === 'dying' || skip.includes(p)) continue;
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > r) continue;
    farKill(p, dx / (d || 1) * 0.8 + rand(-0.2, 0.2), dz / (d || 1) * 0.6 - 0.5, 1.25, false); farBlood(p.x, 0.7, p.z, dx, dz, 9, 1); n++;
  }
  return n;
}
function farBlood(x, y, z, dx, dz, n, power) {
  for (let k = 0; k < n; k++) { const sp = rand(1.2, 5) * power; FPT.add(0, x, y, z, dx * sp + rand(-1.6, 1.6), rand(0.8, 4.4), dz * sp + rand(-1.6, 1.6), rand(0.03, 0.085), k % 3 ? alt(0xd00520, 0x62bff5) : alt(0xa80018, 0xa6dcfb)); }
  const a = Math.atan2(-dz, dx); FDEC.add(x + dx * rand(0.6, 1.6), 0, z + dz * rand(0.6, 1.6), 0, 1, 0, rand(0.9, 1.5), 2, { dir: a, wide: 1.5 });
}
// 몸이 떠올랐다가 떨어져 한 번 튕기고 뻗는다. 시체와 피는 그 자리에 남는다
function farFly(p, dt) {
  if (TNP) return TNP.fly(p, dt);
  p.dieT += dt; p.vy -= 12.5 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.rp += p.wr * dt;
  if (p.y <= 0 && p.vy < 0) {
    p.y = 0;
    if (!p.bounced) { p.bounced = 1; p.vy = -p.vy * 0.3; p.vx *= 0.5; p.vz *= 0.5; p.wr *= 0.45; p.end = p.sg * (Math.PI / 2 + Math.PI * Math.max(0, Math.round((Math.abs(p.rp) - Math.PI / 2) / Math.PI))); if (p.vis) sfxFall(0.7, panOf(p.x, p.z)); FDEC.add(p.x, 0, p.z, 0, 1, 0, rand(0.7, 1.1), Math.random() < 0.5 ? 0 : 1); for (let k = 0; k < 5; k++) FPT.add(1, p.x, 0.05, p.z, rand(-1.5, 1.5), rand(0.4, 1.2), rand(-1.5, 1.5), rand(0.04, 0.09), 0xd8d0bd, 0.6); }
    else { p.vy = 0; p.vx *= Math.exp(-9 * dt); p.vz *= Math.exp(-9 * dt); p.wr = 0; }
  }
  if (p.bounced) p.rp = approach(p.rp, p.end, 11, dt);
  if (p.bounced && p.vy === 0) p.rest = (p.rest || 0) + dt;
  if ((p.rest || 0) < 0.45) return false;
  const i = FAR.deadN; FAR.deadN = (FAR.deadN + 1) % FAR_DEAD; FAR.deadUsed = Math.min(FAR_DEAD, FAR.deadUsed + 1);
  farPose(p, FAR.t); p.pose.set(p.tgt); farRig(p); CP.m.set(rigMats(), i * 256); CP.c.set(farCols(p.cols, 0.62), i * 48); CP.x[i] = p.x; CP.z[i] = p.z;
  FDEC.add(p.x, 0, p.z, 0, 1, 0, rand(1.0, 1.5), 3, { grow: 2.2 });
  return true;
}
// ── 몸짓 ──
function farPose(p, t) {
  const o = p.tgt; o.fill(0); o[P.HY] = C.HIP_Y;
  const s = Math.sin(p.phase), c = Math.cos(p.phase);
  if (p.state === 'dying') {
    o.set(p.corpse); const k = Math.max(0, 1 - p.dieT * 1.1); o[P.RP] = p.rp;
    o[P.LSX] += -1.9 * k + 0.5 * Math.sin(p.dieT * 17) * k; o[P.RSX] += -1.6 * k - 0.5 * Math.sin(p.dieT * 15) * k; o[P.LSZ] += 0.6 * k; o[P.RSZ] -= 0.6 * k; o[P.LHX] += 0.7 * k; o[P.RHX] -= 0.5 * k; o[P.LKX] += 0.9 * k; o[P.SX] = -0.35 * p.sg * k; return;
  }
  if (p.mode === 'cling') {
    // 붙들고 매달려 잡아당긴다
    const kind = PZA.slots[p.slot][2], low = kind === 'low', kn = kind === 'kneel' || low, st = Math.sin(8.1 * t + p.slot * 1.431 + p.seed);
    const lean = low ? 0.76 : kn ? 0.45 : kind === 'side' ? 0.224 : 0.167;
    o[P.HY] = (low ? 0.316 : kn ? 0.349 : 0.52) + 0.016 * st; o[P.SX] = lean + 0.05 * st; o[P.SY] = 0.07 * Math.cos(t * 8 + p.slot); o[P.SZ] = 0.056 * st; o[P.HX] = -lean - 0.124; o[P.HW] = -0.126 * st;
    o[P.LHX] = kn ? -1.326 : -0.13; o[P.RHX] = kn ? -1.326 : -0.29; o[P.LHZ] = 0.2; o[P.RHZ] = -0.2; o[P.LKX] = o[P.RKX] = kn ? 1.573 : 0.342;
    o[P.LSX] = -1.64 - lean + 0.17 * st; o[P.RSX] = -1.64 - lean - 0.17 * st; o[P.LSZ] = 0.24; o[P.RSZ] = -0.24; o[P.LEX] = o[P.REX] = -0.178; return;
  }
  if (p.mode === 'leap') { o[P.SX] = 0.7; o[P.HX] = -0.6; o[P.LSX] = o[P.RSX] = -2.5; o[P.LSZ] = 0.25; o[P.RSZ] = -0.25; o[P.LHX] = 0.5; o[P.RHX] = 0.1; o[P.LKX] = 0.9; o[P.RKX] = 0.5; o[P.RP] = 0.35; return; }
  if (p.mode === 'notice') {
    // 멈칫하고 두 팔을 번쩍 든다
    o[P.HY] = C.HIP_Y + 0.02 * Math.abs(Math.sin(t * 16)); o[P.SX] = -0.12; o[P.HX] = -0.2; o[P.LSX] = -2.7 + 0.2 * Math.sin(t * 19); o[P.RSX] = -2.7 - 0.2 * Math.sin(t * 19); o[P.LSZ] = 0.45; o[P.RSZ] = -0.45; o[P.LHZ] = 0.12; o[P.RHZ] = -0.12; return;
  }
  const g = clamp(p.spd / 3, 0, 1.2), amp = 0.95 * g, hot = p.mode === 'rush';
  o[P.HY] = C.HIP_Y - Math.abs(c) * 0.05 * g - 0.03; o[P.RR] = s * 0.05 * g; o[P.SX] = 0.1 + 0.32 * g; o[P.SY] = -s * 0.16 * g;
  o[P.LHX] = -s * amp; o[P.RHX] = s * amp; o[P.LKX] = Math.max(0, c) * amp * 1.3 + 0.06; o[P.RKX] = Math.max(0, -c) * amp * 1.3 + 0.06;
  if (p.mode === 'ring') { const h = Math.sin(t * 11 + p.seed); o[P.HY] = C.HIP_Y + 0.05 * Math.abs(h); o[P.SX] = 0.34 + 0.08 * h; o[P.LSX] = -1.9 + 0.35 * h; o[P.RSX] = -1.9 - 0.35 * h; o[P.LSZ] = 0.16; o[P.RSZ] = -0.16; o[P.HX] = -0.3; return; }
  if (hot) { o[P.LSX] = -1.75 + s * 0.35; o[P.RSX] = -1.75 - s * 0.35; o[P.LSZ] = 0.22; o[P.RSZ] = -0.22; o[P.LEX] = o[P.REX] = -0.35; o[P.HX] = -0.35; }
  else { o[P.LSX] = s * 0.95 * g - 0.2; o[P.RSX] = -s * 0.95 * g - 0.2; o[P.LEX] = o[P.REX] = -0.3 - 1.0 * g; o[P.LSZ] = 0.1; o[P.RSZ] = -0.1; o[P.HW] = Math.sin(t * 3.1 + p.seed) * 0.8; o[P.HX] = -0.15; }   // 두리번거리며 뛴다
}
function farRig(p) {
  if (TNP) TNP.scale(p);
  if (p.state === 'dying') { const q = TNP ? TNP.size(p) : 1, rp = p.pose[P.RP], h = 0.62 * q, cy = p.y + (p.bounced ? lerp(0.5, 0.15, clamp((p.rest || 0) * 4 + p.bounced * 0.4, 0, 1)) : 0.62) * q; applyRig(CR, p.pose, p.x - h * Math.sin(rp) * Math.sin(p.yaw), cy - h * Math.cos(rp), p.z - h * Math.sin(rp) * Math.cos(p.yaw), p.yaw); }
  else applyRig(CR, p.pose, p.x, p.y, p.z, p.yaw);
}
// 화면에 들어오는 사람만 자세를 잡고 그린다
function farDraw(dt) {
  const e = camera.matrixWorldInverse.elements, ty = Math.tan(camera.fov * Math.PI / 360), tx = ty * camera.aspect;
  const S = SC.k > 0.3 || G.state === 'watch' ? FN : FF, big = C.HEAD_R * VH / 2 / ty / 24; let n = 0;   // 머리 반지름이 24px보다 작게 보이는 거리부터는 쓰러진 사람을 면이 적은 것으로
  for (let i = 0; i < FAR.deadUsed; i++) {
    const x = CP.x[i], z = CP.z[i], vx = e[0] * x + e[4] * 0.2 + e[8] * z + e[12], vy = e[1] * x + e[5] * 0.2 + e[9] * z + e[13], vz = -(e[2] * x + e[6] * 0.2 + e[10] * z + e[14]);
    if (vz > 0.5 && Math.abs(vx) < vz * tx + 1.3 && Math.abs(vy) < vz * ty + 1.3) farPut(S === FN && vz > big ? FM : S, CP.m.subarray(i * 256, i * 256 + 256), CP.c.subarray(i * 48, i * 48 + 48), 3);
  }
  for (const p of FAR.list) {
    const y = p.y + 0.7, vx = e[0] * p.x + e[4] * y + e[8] * p.z + e[12], vy = e[1] * p.x + e[5] * y + e[9] * p.z + e[13], vz = -(e[2] * p.x + e[6] * y + e[10] * p.z + e[14]);
    p.vis = vz > 0.5 && Math.abs(vx) < vz * tx + 1.2 && Math.abs(vy) < vz * ty + 1.3;
    if (!p.vis) continue;
    farPose(p, FAR.t);
    const k = 1 - Math.exp(-15 * dt); for (let i = 0; i < NPOSE; i++) p.pose[i] += (p.tgt[i] - p.pose[i]) * k;
    p.pose[P.RP] = p.tgt[P.RP]; p.pose[P.RR] = p.tgt[P.RR];
    farRig(p);
    p.hc.set(0, C.HEAD_UP, 0).applyMatrix4(CR.neck.matrixWorld); p.ta.set(0, 0.06, 0).applyMatrix4(CR.torso.matrixWorld); p.tb.set(0, C.TORSO_H - 0.02, 0).applyMatrix4(CR.torso.matrixWorld);
    p.la.set(0, 0, 0).applyMatrix4(CR.hips.matrixWorld); _v.set(0, 0, 0).applyMatrix4(CR.anL.matrixWorld); _v2.set(0, 0, 0).applyMatrix4(CR.anR.matrixWorld); p.lb.copy(_v).add(_v2).multiplyScalar(0.5);
    const face = p.state === 'dying' ? (TNP ? 1 : 3) : p.mode === 'cling' ? 1 : p.mode === 'roam' || p.mode === 'enter' ? 0 : Math.sin(FAR.t * 9 + p.seed) > -0.4 ? 1 : 0;
    farPut(S, rigMats(), p.c48, face);
    farBlobs.setMatrixAt(n, _m4.makeTranslation(p.x, 0.014, p.z));
    n++;
  }
  if (TNP) TNP.each((t, m, f) => { const vx = e[0] * t.x + e[4] * 0.2 + e[8] * t.z + e[12], vy = e[1] * t.x + e[5] * 0.2 + e[9] * t.z + e[13], vz = -(e[2] * t.x + e[6] * 0.2 + e[10] * t.z + e[14]); if (vz > 0.5 && Math.abs(vx) < vz * tx + 0.6 && Math.abs(vy) < vz * ty + 0.6) farPut(S === FN ? FM : S, m, t.cols, f); });
  FAR.n = n; farFlush(FN, S === FN); farFlush(FM, FM.n > 0); farFlush(FF, S === FF); farBlobs.count = n; farBlobs.instanceMatrix.needsUpdate = true;
}
// ── 쏜 자리 ──
function farImpact(x, z, hit) {
  FDEC.add(x, 0, z, 0, 1, 0, rand(0.3, 0.42), 4);
  for (let k = 0; k < 14; k++) FPT.add(1, x, 0.05, z, rand(-2.2, 2.2), rand(1.2, 4), rand(-2.4, 1.4), rand(0.04, 0.12), MILD ? 0x9adcfd : k % 2 ? 0xe9e0cb : 0xb9ad96, 0.8);
  if (!hit) sfxWallHit(0.8, panOf(x, z));
}
const tracerM = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.012, 1, 6), new THREE.MeshBasicMaterial({ color: 0xfff6cf, transparent: true, opacity: 0, depthWrite: false })); tracerM.frustumCulled = false; tracerM.visible = false; PZA.scene.add(tracerM);
let tracerT = 0;
function tracer(t) {
  camera.getWorldDirection(_fw); _upv.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const a = _v3.copy(_ro).addScaledVector(_upv, -0.5).addScaledVector(_fw, 3), b = _v2.copy(_ro).addScaledVector(_rd, t), d = _v.copy(b).sub(a), L = d.length();
  tracerM.position.copy(a).addScaledVector(d, 0.5); tracerM.scale.set(1, L, 1); tracerM.quaternion.setFromUnitVectors(_up, d.normalize()); tracerM.visible = true; tracerT = 0.09;
}
function multiKill(n) {
  FAR.chain = G.t - FAR.lastKill < 1.5 ? FAR.chain + n : n; FAR.lastKill = G.t;
  if (n > 1) FAR.pop.push({ n, t: 0, sx: (TAP.spot() || [VW / 2])[0], sy: (TAP.spot() || [0, VH / 2])[1] });
  // 맞는 순간 아주 잠깐 멎는다. 여럿이 한꺼번에 날아가면 조금 더
  G.slow = 0.12; G.slowT = n > 4 ? 0.13 : n > 2 ? 0.08 : 0.045;
}
function farFx(dt) {
  if (tracerT > 0) { tracerT -= dt; tracerM.material.opacity = clamp(tracerT / 0.09, 0, 1) * 0.85; if (tracerT <= 0) tracerM.visible = false; }
  for (let i = FAR.pop.length - 1; i >= 0; i--) { const q = FAR.pop[i]; q.t += dt; if (q.t > (q.n ? 0.9 : 0.42)) FAR.pop.splice(i, 1); }
}

// ───────────────────────── 옥상으로 ─────────────────────────
function toRoof() {
  if (G.state !== 'play') return;
  G.state = 'shift'; INPUT.fire = false; sfxOut();
  fadeTo('#ffffff', 0.55, enterRoof);
}
function enterRoof() {
  AREA = 'roof'; LU.uOut.value = 1; LU.uFogMax.value = 0;
  keepStairs(); stopAllVoices(); sfxDragAllStop(); humStop(); clearCrowd(); NDEC.clear(); NPT.clear(); LATER.length = 0; threatReset(); GUIDE.reset();
  PZA.roof.add(NEAR); for (const a of LEVEL.ammo) { a.taken = true; a.drop = true; a.m.visible = false; }
  const c = WEP.pistol; c.res = Math.max(c.res, 27); hudAmmo(false);   // 옥상에서 빈 총으로 시작하지 않게
  { const a = LEVEL.ammo[0]; a.x = DK.x - 2.4; a.z = DK.z - 0.45; a.y = PZA.ROOF.y; a.taken = false; ammoPlace(a); }
  playerReset(DK.x, DK.z - 0.5, PZA.ROOF.y, 0.14); PL.grace = 1; DK.a = 1; DK.target = 0; DK.speed = 5; DK.next = 0;
  if (TN) { TN.settle(); TN.arrive(12); TNP.clear(); }
  farReset(); G.state = 'play'; G.roofT = 0; $('hudS').hidden = false; hudSaved();
  applyCamera(0); windStart(); fadeFrom(0.7);
}
// 탁자 위 라이플: 가까이 가면 집어 든다
function rifleTick() {
  const r = PZA.rifle; if (WEP.hasRifle) return;
  const x = PZA.ROOF.x, z = PZA.ROOF.z + 0.68;
  if (Math.hypot(PL.x - x, PL.z - z) < 2.5) {   // 의자 뒤에 서 있어도 손이 닿는 거리
    WEP.hasRifle = true; r.visible = false; sfxGetGun(); showNotice(FHLocale.t('저격총')); switchWeapon('rifle'); setSwapIcon(); $('swap').hidden = false;
    // 집어 들면 가운데 사람을 겨눈 채로 눈을 댄다
    later(0.42, () => { if (WEP.cur === 'rifle' && AREA === 'roof' && !PL.clingers.length && !SC.z) swing(Math.atan2(PL.x - GX[1], PZA.ROOF.z), aimPitch(GX[1]), 0.3, 1); });
  }
}
// 저격하는 동안 옥상에는 아무도 안 올라온다. 셋을 다 구하고 돌아서면 그때 옥상 문이 벌컥 열리며 쏟아져 나온다
function roofTick(dt) {
  if (AREA !== 'roof' || G.state !== 'play') return;
  G.roofT += dt; rifleTick(); deckDoorTick(dt);
  let n = 0; for (const p of live) if (p.state !== 'dying') n++;
  if (FAR.up && G.t >= FAR.upT && G.t >= DK.next && n < 3) {
    const k = Math.min(FAR.up, 5 - n); FAR.up -= k; FAR.upT = G.t + 2; DK.next = G.t + 2; DK.target = 1; DK.speed = 14; DK.shut = G.t + 1.2 + k * 0.3;
    sfxDoorBang(panOf(DK.x, DK.z), 1.15, 0); PL.shake = Math.max(PL.shake, 0.18);
    for (let i = 0; i < k; i++) later(0.03 + i * 0.28, () => {
      if (G.state !== 'play' || AREA !== 'roof') return;
      const p = put(DK.x + (i % 2 ? 0.2 : -0.2), DK.z + 0.35, PZA.ROOF.y, { state: 'chase', kind: 1, yaw: Math.PI }); if (p) { p.spd = p.speed; p.speakCD = rand(0.05, 0.5); p.dirz = -1; }
    });
  }
  if (DK.target && DK.shut && G.t > DK.shut) { DK.target = 0; DK.speed = 3; DK.shut = 0; }
  // 다 구했으면 올라온 문으로 들어가 계단을 내려간다
  if (G.saved === 3 && Math.hypot(PL.x - DK.x, PL.z - DK.z) < 0.95 && !PL.clingers.length) { toStairs(); return; }
  // 몰려드는 사람을 그만큼 쓰러뜨렸으면 풀려난다 (맞고 날아가는 게 보이게 한 박자 뒤에)
  for (let j = 0; j < 3; j++) if (open(j) && FAR.kill[j] >= NEED[G.saved]) { FAR.kill[j] = NEED[G.saved]; if ((RS.wait += dt) > 0.22) { RS.wait = 0; rescue(j); } break; }
}
// ── 풀려난 사람 ──
const RS = { j: -1, t: 0, back: 0, wait: 0 };
const _f0 = { p: new THREE.Vector3(), t: new THREE.Vector3(), f: 40 }, _f1 = { p: new THREE.Vector3(), t: new THREE.Vector3(), f: 40, r: 0 };
function rescue(j) {
  const keep = [];
  if (j === 2) {
    // 방망이를 든 사람은 끝까지 매달려 있던 셋을 제 손으로 처리한다. 셋이 안 남았으면 둘레에서 달려들던 사람이 그 자리를 채운다
    for (let i = 0; i < 6 && keep.length < 3; i++) { const p = FAR.occ[2][i]; if (p && p.mode === 'cling') keep.push(i); }
    const near = FAR.list.filter((p) => p.state !== 'dying' && p.mode !== 'cling').sort((a, b) => Math.hypot(a.x - GX[2], a.z) - Math.hypot(b.x - GX[2], b.z));
    for (let i = 0; i < 6 && keep.length < 3; i++) if (!keep.includes(i)) { const o = FAR.occ[2][i]; if (o) { o.slot = -1; } const p = near.shift(); if (p.slot >= 0 && p.j >= 0) FAR.occ[p.j][p.slot] = null; FAR.occ[2][i] = p; p.j = 2; p.slot = i; keep.push(i); }
    keep.sort((a, b) => a - b);
  }
  // 매달려 있던 셋은 장면에 나오는 사람으로 그대로 바뀐다 (옷 색까지)
  for (const i of keep) { const p = FAR.occ[2][i], a = PZA.surround[2][i]; for (const k of ['shirt', 'pants', 'shoe', 'hair', 'skin']) a.mats[k].color.copy(p.cols[k]); FAR.list.splice(FAR.list.indexOf(p), 1); FAR.occ[2][i] = null; }
  // 둘레에 있던 사람들은 풀려나는 힘에 한꺼번에 나가떨어진다. 조금 떨어져 있던 사람들은 물러난다
  const wide = j === 2; Object.assign(STAGE, wide ? { on: true, x0: GX[2] - 4.5, x1: GX[2] + 17, z0: -4.4, z1: 8 } : { on: true, x0: GX[j] - 3.4, x1: GX[j] + 3.4, z0: -3, z1: 4 });
  for (const p of FAR.list) {
    const dx = p.x - GX[j], dz = p.z, d = Math.hypot(dx, dz);
    if (p.state === 'dying') {
      // 막 쓰러지던 사람이 풀려난 사람 앞을 덮지 않게 옆으로 튕겨 나간다
      if (wide ? dx > -2.2 && dx < 9.5 && dz > -1.2 && dz < 3.8 : Math.abs(dx) < 2.1 && dz > -0.8 && dz < 4.2) {
        if (wide) p.vz = (dz > 1.2 ? 1 : -1) * rand(4, 5.5); else p.vx = (dx < 0 ? -1 : 1) * rand(4, 5.5);
        p.vy = Math.max(p.vy, rand(2.6, 3.6)); p.bounced = 0; p.rest = 0;
      }
      continue;
    }
    if (d < (wide ? 7 : 5.2)) farKill(p, dx / (d || 1), dz / (d || 1), 1.7, false);
    else if (p.j === j || (p.x > STAGE.x0 && p.x < STAGE.x1 && p.z > STAGE.z0 && p.z < STAGE.z1)) { p.mode = 'roam'; p.j = -1; p.waitT = 0; p.hurry = 1; p.jog = 7; p.wx = clamp(p.x + rand(-3, 3), FX0, FX1); p.wz = rand(9.5, FZ1); }
  }
  if (j === 2) clearDead(GX[2] - 1.6, GX[2] + 9, -0.9, 3.4); else clearDead(GX[j] - 1.5, GX[j] + 1.5, -0.7, 4);
  G.state = 'watch'; RS.j = j; RS.t = 0; RS.back = 0; INPUT.fire = INPUT.trigger = false; TAP.cancel(); releaseTouch(); G.slowT = 0;
  _f0.p.copy(camera.position); camera.getWorldDirection(_fw); _f0.t.copy(camera.position).addScaledVector(_fw, AIM_D); _f0.f = camera.fov; RS.zoom = SC.z;
  PZA.start(j, keep); $('touchUI').hidden = true; els.xhair.hidden = true; hudTick(0);
}
function focusCam(out, t) {
  const v = PZA.focusView(t); out.p.set(v.x + v.ox, v.h, v.z + v.d); out.t.set(v.x, v.y, v.z); out.r = v.r;
  out.f = 2 * Math.atan(v.w * VH / (2 * Math.min(VW, VH) * Math.hypot(v.d, v.h - v.y, v.ox))) * 180 / Math.PI;
}
// 장면이 끝나면 아직 못 구한 사람 가운데 가까운 쪽을 겨눈 채로 돌아온다 (다음 사람을 찾느라 총구를 한참 끌지 않게)
function aimNext(j) {
  let b = -1; for (let i = 0; i < 3; i++) if (open(i) && (b < 0 || Math.abs(GX[i] - GX[j]) < Math.abs(GX[b] - GX[j]))) b = i;
  if (b < 0) return;
  PL.yaw = Math.atan2(PL.x - GX[b], PZA.ROOF.z - 0.4); PL.pitch = aimPitch(GX[b]);
  const c = Math.cos(PL.pitch) * AIM_D; _f0.t.set(_f0.p.x - Math.sin(PL.yaw) * c, _f0.p.y + Math.sin(PL.pitch) * AIM_D, _f0.p.z - Math.cos(PL.yaw) * c);
}
function watchTick(dt) {
  RS.t += dt;
  if (!RS.back) {
    focusCam(_f1, undefined);
    if (PZA.step(dt)) { RS.back = 1e-6; G.saved++; hudSaved(); showNotice(FHLocale.t('옥상 저격 지원') + ' ' + FHLocale.t('{0}명', G.saved)); PZA.sfx('friends'); aimNext(RS.j); }
  } else RS.back += dt / 0.72;
  const k = RS.back ? 1 - easeInOutSine(RS.back) : easeInOutSine(RS.t / 0.59);
  camera.position.lerpVectors(_f0.p, _f1.p, k); _v.lerpVectors(_f0.t, _f1.t, k); camera.lookAt(_v); camera.rotateZ(_f1.r * k);
  camera.fov = Math.atan(lerp(_tan(_f0.f), _tan(_f1.f), k)) * 360 / Math.PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  if (RS.back >= 1) {
    G.state = 'play'; RS.j = -1; STAGE.on = false; if (IS_TOUCH) $('touchUI').hidden = false; els.xhair.hidden = false; PL.grace = 1.2;
    FAR.callT = [0.8, 1.2, 1.6];
    // 셋 다 구했으면 조준경에서 눈을 떼고 나갈 문 쪽을 돌아본다
    if (G.saved === 3) { GUIDE.reset(); FAR.up = Math.round(lerp(7, 4, G.ease)); FAR.upT = G.t + 0.45; DK.next = 0; zoomSet(0); swing(Math.atan2(PL.x - DK.x, PL.z - DK.z), 0, 0.5, 0); }
  }
}

// ── 붙잡힘 ──
// 몰려오는 정도를 하는 만큼 맞춘다: 잘 버티면 처음 만든 그대로 몰려오고, 자꾸 붙잡혀 있으면 덜 몰려온다 (0 그대로 ~ 1 가장 느슨하게)
const EASE0 = 0.4;
function easeTick(dt) { G.ease = clamp(G.ease + dt * (PL.pressure > 0.1 ? PL.pressure * 0.5 : -0.02), 0, 1); }
function pressureTick(dt) {
  const n = PL.clingers.length;
  PL.grace = Math.max(0, PL.grace - dt);
  if (n) PL.pressure += dt * (0.08 + 0.11 * Math.max(0, clingWeight() - 1)) * lerp(1, 0.65, G.ease);
  else PL.pressure = Math.max(0, PL.pressure - dt * 0.35);
  easeTick(dt);
  if (PL.pressure > 0.25) {
    G.heartT -= dt;
    if (G.heartT <= 0) { G.heartT = 0.8 - PL.pressure * 0.38; sfxHeart(0.5 + PL.pressure * 0.6); }
  }
  if (PL.pressure >= 1 && G.state === 'play') gameOver();
}
// 다 쓸어버리고 "싫어."
function gameOver() {
  G.state = 'over'; G.overT = 0; zoomSet(0, true); $('touchUI').hidden = true;
  INPUT.fire = false;
  // 주변(보이는 곳, 바로 옆)만
  const near = (p) => { const d = Math.hypot(p.x - PL.x, p.z - PL.z, p.y - PL.y); return d < 3.2 || (d < 9 && losClear(PL.x, PL.eye, PL.z, p.hc.x, p.hc.y, p.hc.z)); };
  const targets = live.filter((p) => p.state !== 'dying' && near(p)).sort((a, b) => Math.hypot(a.x - PL.x, a.z - PL.z) - Math.hypot(b.x - PL.x, b.z - PL.z)).slice(0, 24);
  G.sweep = targets.map((p, i) => ({ p, t: 0.15 + i * 0.075 }));
  G.sweepEnd = 0.15 + targets.length * 0.075 + 0.55;
  G.said = false;
}
function overTick(dt) {
  G.overT += dt;
  for (const s of G.sweep) {
    if (s.done || G.overT < s.t) continue;
    s.done = true;
    const p = s.p; if (p.state === 'dying') continue;
    const h = WEP.cur === 'pistol' ? (s.t * 13 | 0) % 2 : 0;
    if (WEP.cur === 'pistol') { const arm = VM.arms[h]; arm.rec = 1; arm.flashT = 0.05; arm.slideT = 0.08; sfxPistol(h ? -0.25 : 0.25); }
    else { VM.rifle.rec = 1; VM.rifle.flashT = 0.06; sfxPistol(0); }
    muzzleLight(1.4);
    const dx = p.x - PL.x, dz = p.z - PL.z, L = Math.hypot(dx, dz) || 1;
    bloodBurst(p.hc.x, p.hc.y, p.hc.z, dx / L, dz / L, 14, 1.2);
    killPerson(p, 'head', dx / L, dz / L, 1.2);
    sfxHead(panOf(p.x, p.z));
  }
  PL.clingers.length = 0;
  PL.pressure = Math.max(0, PL.pressure - dt * 1.5);
  if (!G.said && G.overT > G.sweepEnd) {
    G.said = true;
    const say = $('say'); say.hidden = false; say.classList.remove('go'); void say.offsetWidth; say.classList.add('go');
    playVoice('p_no', { gain: 1.0, verb: 0.2 });
    if (TN) TN.refuse();
  }
  if (G.overT > G.sweepEnd + (TN ? 2.9 : 1.7) && !G.ending) { G.ending = true; fadeTo('#ffffff', 0.8, showResult); }
}
function pickupTick() {
  for (const a of LEVEL.ammo) {
    if (a.taken || Math.abs(a.y - PL.y) > 1) continue;
    if (Math.hypot(a.x - PL.x, a.z - PL.z) < 0.85) {
      a.taken = true; a.m.visible = false;
      WEP.pistol.res += a.n;
      sfxAmmo(); showNotice(FHLocale.t('권총 탄약 +{0}', a.n)); hudAmmo(true);
    }
  }
}
// ── 거리로 ──
function leaveLab() {
  if (G.state === 'exit' || G.state === 'leaving') return;
  G.state = 'exit'; INPUT.fire = false; sfxOut();
  fadeTo('#ffffff', 0.8, () => {
    G.state = 'leaving';
    FHStage.send({ dir: 'out', from: 'esteem', kills: LINK_KILLS + G.kills, saved: G.saved, main: LINK.main || {} });
    stopAllVoices(); humStop(); windStop(); sfxDragAllStop();
    if (document.pointerLockElement) document.exitPointerLock();
    if (!window.__noleave) location.replace('./' + location.search);
  });
}

// ── 길 안내 (고시원·찜질방과 같은 노란 화살표와 표시) ──
// 계단실은 층이 겹쳐 있어서 바닥 지도 대신 가운데 길을 따라 깐다. 옥상에서는 라이플과 나가는 문까지 곧장.
const GUIDE = (() => {
  const F = [[0, 0.2], [-0.25, -0.06], [-0.25, -0.2], [0, 0.06], [0.25, -0.2], [0.25, -0.06]], B = 0.034, n = F.length, O = [];
  for (let i = 0; i < n; i++) {
    const p = F[(i + n - 1) % n], q = F[i], r = F[(i + 1) % n], a = Math.hypot(q[0] - p[0], q[1] - p[1]), b = Math.hypot(r[0] - q[0], r[1] - q[1]);
    const n1 = [(q[1] - p[1]) / a, -(q[0] - p[0]) / a], n2 = [(r[1] - q[1]) / b, -(r[0] - q[0]) / b], k = Math.max(0.3, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    let ox = (n1[0] + n2[0]) / k * B, oy = (n1[1] + n2[1]) / k * B; const l = Math.hypot(ox, oy), cap = B * 1.8; if (l > cap) { ox *= cap / l; oy *= cap / l; } O.push([q[0] + ox, q[1] + oy]);
  }
  const pos = [], col = [], fill = new THREE.Color('#ffdc3f'), ink = new THREE.Color('#1f1a24');
  const tri = (a, b, c, k) => { for (const p of [a, b, c]) { pos.push(p[0], 0, -p[1]); col.push(k.r, k.g, k.b); } };
  tri(F[0], F[1], F[2], fill); tri(F[0], F[2], F[3], fill); tri(F[0], F[3], F[4], fill); tri(F[0], F[4], F[5], fill);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(O[i], O[j], F[j], ink); tri(O[i], F[j], F[i], ink); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeBoundingSphere();
  const m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), 18); m.frustumCulled = false; m.count = 0; NEAR.add(m);
  const SP = 0.9, box = $('obj'), num = box.querySelector('b'), S = { flow: 0, shown: false, cls: '', m: -1, x: 0, y: 0, z: 0, has: false, key: '', side: false, dim: false };
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), o = { x: 0, z: 0, y: 0, dx: 0, dz: 0, up: 0 };
  function hide() { m.count = 0; if (S.shown) { S.shown = false; box.hidden = true; } S.has = false; S.key = ''; }
  function pin(dt, x, y, z, key, final, meters) {
    if (!S.has || key !== S.key) { S.x = x; S.y = y; S.z = z; S.has = true; S.key = key; } else { const k = 1 - Math.exp(-9 * dt); S.x += (x - S.x) * k; S.y += (y - S.y) * k; S.z += (z - S.z) * k; }
    _v.set(S.x, S.y, S.z).applyMatrix4(camera.matrixWorldInverse); const behind = _v.z > -0.25; _v.applyMatrix4(camera.projectionMatrix);
    const rel = wrapAngle(Math.atan2(-(S.x - PL.x), -(S.z - PL.z)) - PL.yaw), side = behind || Math.abs(_v.x) > (S.side ? 0.74 : 0.88); S.side = side;
    let px, py, cls;
    if (side) { cls = rel > 0 ? 'side left' : 'side right'; px = 0; py = Math.round(VH * (VW > VH ? 0.3 : 0.43)); }
    else { cls = final ? 'goal' : ''; px = Math.round(clamp((_v.x * 0.5 + 0.5) * VW, 30, VW - 30)); py = Math.round(clamp((0.5 - _v.y * 0.5) * VH, VH * 0.2, VH * 0.7)); }
    if (cls !== S.cls) { S.cls = cls; box.className = cls; }
    box.style.transform = `translate3d(${px}px, ${py}px, 0)`;
    const dim = !side && Math.abs(px - VW / 2) < 46 && py > VH / 2 - 22 && py < VH / 2 + 86; if (dim !== S.dim) { S.dim = dim; box.style.opacity = dim ? 0.5 : 1; }
    if (meters !== S.m) { S.m = meters; num.textContent = meters + 'm'; }
    if (!S.shown) { S.shown = true; box.hidden = false; }
  }
  function lay(i, x, y, z, yaw, tilt, s) { q.setFromEuler(e.set(tilt, yaw, 0)); m.setMatrixAt(i, _m4.compose(_v.set(x, y, z), q, _s.set(s, 1, s))); }
  function update(dt) {
    if (G.state !== 'play' || scoped()) { hide(); return; }
    S.flow = (S.flow + dt * 0.95) % SP;
    let c = 0;
    if (AREA === 'stairs') {
      // 맨 위에서는 가운데 길에서 벗어나 옥상 문으로 꺾는다. 다 구하고 내려갈 때는 거꾸로 1층 현관까지
      const down = G.down, d0 = laneD(PL.x, PL.z, PL.y), end = down ? ARC / 2 : FLOORS * LAP - ARC * 0.42, lobby = down && PL.y < 1 && PL.z > RUN;
      const way = down ? (lobby ? 0 : Math.max(0, d0 - end)) : end - d0, tail = !down ? 1.9 : lobby ? Math.hypot(ENT.x - PL.x, ZS - PL.z) : ZS - RUN, total = way + tail;
      const at = (s) => {
        const r = s - way; if (lobby) { o.x = PL.x; o.y = 0; o.z = PL.z; o.up = 0; } else laneAt(down ? d0 - Math.min(s, way) : Math.min(d0 + s, end), o);
        if (down) { o.dx = -o.dx; o.dz = -o.dz; }
        if (r > 0) { const k = clamp(r / tail, 0, 1), dx = (down ? ENT.x : DOOR_X) - o.x, dz = ZS - 0.1 - o.z, l = Math.hypot(dx, dz) || 1; o.x += dx * k; o.z += dz * k; o.dx = dx / l; o.dz = dz / l; if (down) o.up = 0; }
        return o;
      };
      if (total < 0.8) { hide(); return; }
      const far = Math.min(total, 11), k0 = Math.ceil((1.3 - S.flow - total) / SP);
      for (let k = k0; c < 17; k++) {
        const s = k * SP + S.flow + total; if (s > far - 0.1) break;
        at(s); const y = floorAt(o.x, o.z, o.y) + 0.035, sc = smooth(1.3, 2, s) * (1 - smooth(far - 2.2, far, s) * (far < total ? 1 : 0.6)); if (sc < 0.03) continue;
        lay(c++, o.x, y, o.z, Math.atan2(-o.dx, -o.dz), o.up ? (down ? -SLOPE_A : SLOPE_A) : 0, sc);
      }
      // 표시: 여기서 보이는 가장 먼 자리 (다음 모퉁이)
      let s = 3; for (let v = 7.5; v > 2.4; v -= 0.7) { if (v > total) continue; at(v); if (losClear(PL.x, PL.eye, PL.z, o.x, o.y + 1.5, o.z) && !crossRail(PL.x, PL.z, o.x, o.z)) { s = v; break; } }
      const fin = s >= total - 0.75; at(fin ? total : s); pin(dt, fin ? (down ? ENT.x : DOOR_X) : o.x, o.y + 1.95, fin ? ZS : o.z, down ? 'down' : 'up', fin, Math.max(1, Math.round(total)));
    } else {
      let gx, gz, gy, key;
      if (!WEP.hasRifle) { gx = PZA.ROOF.x; gz = PZA.ROOF.z + 0.68; gy = 1.6; key = 'gun'; } else if (G.saved === 3) { gx = DK.x; gz = DK.z; gy = 2.1; key = 'exit'; } else { hide(); return; }
      const dx = gx - PL.x, dz = gz - PL.z, L = Math.hypot(dx, dz); if (L < 1.2) { hide(); return; }
      const ux = dx / L, uz = dz / L, end = L - (key === 'gun' ? 1.2 : 0.6);
      for (let k = 0; c < 17; k++) { const s = 1.3 + k * SP + S.flow; if (s > end) break; lay(c++, PL.x + ux * s, PZA.ROOF.y + 0.035, PL.z + uz * s, Math.atan2(-ux, -uz), 0, smooth(1.3, 2, s)); }
      pin(dt, gx, PZA.ROOF.y + gy, gz, key, true, Math.max(1, Math.round(L)));
    }
    m.count = c; m.instanceMatrix.needsUpdate = true;
  }
  return { update, reset: hide, S, m };
})();

// ── 화면 위 글자 ──
const els = { hudN: $('hudN'), hudS: $('hudS'), xhair: $('xhair'), hitm: $('hitm'), obj: $('obj'), ammo: $('ammo'), ammoName: $('ammoName'), ammoMag: $('ammoMag'), ammoRes: $('ammoRes'), prompt: $('prompt'), notice: $('notice'), vig: $('vig'), fire: $('fire'), fade: $('fade') };
let lastAmmo = '';
function hudAmmo(pop) {
  const pistol = WEP.cur === 'pistol', mag = pistol ? pistolLoaded() : '∞', res = pistol ? WEP.pistol.res : '';
  const s = `${WEP.cur}|${mag}|${res}`;
  if (s === lastAmmo) return;
  lastAmmo = s;
  els.ammoName.textContent = pistol ? FHLocale.t('권총') : FHLocale.t('저격총');
  els.ammoMag.textContent = mag; els.ammoRes.textContent = pistol ? '/ ' + res : '';
  els.ammo.classList.toggle('low', pistol && mag <= 3);
  if (pop) { els.ammoMag.classList.remove('pop'); void els.ammoMag.offsetWidth; els.ammoMag.classList.add('pop'); }
  setSwapIcon();
}
// 저격총을 들면 재장전 자리에 조준경 버튼이 온다: 맨눈 → 1단 → 2단 → 맨눈
const ZOOM_N = ['1×', '5×', '10×'];
function hudZoom() {
  const on = WEP.cur === 'rifle';
  $('reload').hidden = on; $('zoom').hidden = !on || AREA !== 'roof';   // 조준경은 옥상에서만
  $('zoomN').textContent = ZOOM_N[SC.z]; $('zoom').classList.toggle('on', SC.z > 0);
}
function hudSaved() { els.hudS.hidden = AREA !== 'roof'; els.hudS.textContent = FHLocale.t('옥상 저격 지원') + ' ' + FHLocale.t('{0}명', G.saved); }
let hitT = 0;
function hitMarker(kill) {
  els.hitm.classList.toggle('kill', kill);
  const at = TAP.spot(); els.hitm.style.left = at ? at[0] + 'px' : ''; els.hitm.style.top = at ? at[1] + 'px' : '';
  els.hitm.classList.remove('go'); void els.hitm.offsetWidth; els.hitm.classList.add('go');
  sfxHitTick(kill);
}
let noticeTok = 0;
function showNotice(txt, sec = 1.85) {
  els.notice.textContent = txt; els.notice.hidden = false; els.notice.style.animationDuration = sec + 's';
  els.notice.classList.remove('go'); void els.notice.offsetWidth; els.notice.classList.add('go');
  const tok = ++noticeTok;
  later(sec, () => { if (tok === noticeTok) els.notice.hidden = true; });
}
const SWAP_SVG = {
  pistol: '<path d="M9 22h40l3-3h5v9h-4v4H32l-2 3h-6l-3 13a3 3 0 0 1-3 2.4h-6a2 2 0 0 1-2-2.5l4-14.4L9 30z" fill="#1f1a24"/>',
  rifle: '<g fill="#1f1a24"><path d="M2 29 13 26.5h23v7H15l-6 6.5H3z"/><path d="M35 27.6h20v-1.8h6v6h-6V30H35z"/><path d="M22 33h6l-2 9.5h-5.8z"/><rect x="29.5" y="33" width="5" height="7.5" rx="1"/><rect x="14.5" y="17" width="20" height="6.4" rx="3.2"/><rect x="32" y="15.6" width="7.4" height="9.2" rx="2.3"/><rect x="18.6" y="22" width="2.8" height="5.4"/><rect x="29" y="22" width="2.8" height="5.4"/></g>',
};
const FIRE_PISTOL = els.fire.querySelector('.gun').innerHTML;
function setSwapIcon() { const p = WEP.cur === 'pistol'; $('swapIcon').innerHTML = SWAP_SVG[p ? 'rifle' : 'pistol']; els.fire.querySelector('.gun').innerHTML = p ? FIRE_PISTOL : SWAP_SVG.rifle; }
// ── 화면 밖에서 다가오는 사람 방향 표시 (FPS의 위협 방향 표시) ──
const THR = { box: $('threat'), els: [], tw: 0 };
for (let i = 0; i < 6; i++) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '-100 -100 200 200');
  s.innerHTML = '<path d="M-36 -84.6A92 92 0 0 1 36 -84.6" fill="none" stroke="#1f1a24" stroke-opacity=".55" stroke-width="15" stroke-linecap="round"/><path d="M-36 -84.6A92 92 0 0 1 36 -84.6" fill="none" stroke="#ff2b40" stroke-width="8.5" stroke-linecap="round"/>';
  THR.box.appendChild(s);
  THR.els.push({ el: s, p: null, tgt: null, a: 0, o: 0, wa: 999, wo: -1 });
}
function threatReset() { for (const T of THR.els) { T.p = null; T.tgt = null; T.o = 0; T.wo = 0; T.el.style.opacity = 0; } }
// 나한테 오기까지 걸어야 하는 거리 (계단실은 돌아서, 옥상은 곧장)
const walkTo = (p) => AREA === 'roof' ? Math.hypot(p.x - PL.x, p.z - PL.z) : Math.min(Math.abs(laneD(p.x, p.z, p.y) - laneD(PL.x, PL.z, PL.y)), Math.abs(p.y - PL.y) < 1 && !crossRail(p.x, p.z, PL.x, PL.z) ? Math.hypot(p.x - PL.x, p.z - PL.z) : 99);
function threatTick(dt) {
  const tw = Math.round(Math.min(VW, VH) * 0.8);
  if (tw !== THR.tw) { THR.tw = tw; THR.box.style.setProperty('--tw', tw + 'px'); }
  const want = [];
  if (G.state === 'play') {
    const cy = Math.cos(PL.yaw), sy = Math.sin(PL.yaw);
    const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * 0.85;
    for (const p of live) {
      const cl = p.state === 'cling';
      if (!cl && p.state !== 'chase') continue;
      const dx = p.x - PL.x, dz = p.z - PL.z, d = cl ? Math.hypot(dx, dz) : walkTo(p);
      if (d > 10) continue;
      const a = Math.atan2(dx * cy - dz * sy, -dx * sy - dz * cy);   // 0 앞, + 오른쪽, ±π 뒤
      if (Math.abs(a) < half && (cl || p.los)) continue;             // 화면에 보이는 사람은 표시 안 함
      want.push({ p, a, d, cl, taken: false });
    }
    want.sort((u, v) => u.d - v.d);
    if (want.length > THR.els.length) want.length = THR.els.length;
  }
  // 이미 맡은 사람은 계속 따라가고, 빈 표시에 새 사람을 붙인다
  for (const T of THR.els) {
    const w = T.p ? want.find((x) => x.p === T.p) : null;
    if (w) { w.taken = true; T.tgt = w; } else T.tgt = null;
  }
  for (const w of want) {
    if (w.taken) continue;
    const T = THR.els.find((t) => !t.tgt && t.o < 0.05);
    if (!T) continue;
    T.p = w.p; T.tgt = w; T.a = w.a; w.taken = true;
  }
  for (const T of THR.els) {
    const w = T.tgt;
    if (w) {
      T.a += wrapAngle(w.a - T.a) * (1 - Math.exp(-16 * dt));
      const base = w.cl ? 1 : clamp(1.2 - w.d / 9, 0.3, 1);
      const pulse = w.d < 3.5 ? 0.72 + 0.28 * Math.sin(G.t * 12) : 1;
      T.o = approach(T.o, base * pulse, 12, dt);
    } else {
      T.o = approach(T.o, 0, 6, dt);
      if (T.o < 0.02) T.p = null;
    }
    const deg = Math.round(T.a * 360 / Math.PI) / 2, op = Math.round(T.o * 50) / 50;
    if (deg !== T.wa) { T.wa = deg; T.el.style.transform = `rotate(${deg}deg)`; }
    if (op !== T.wo) { T.wo = op; T.el.style.opacity = op; }
  }
}
let lastSpread = -1, lastPrompt = '', lastVig = -1, lastKnife = null, lastRun = false, lastStickRun = false, lastKills = -1;
const stickBox = $('stick');
let lastLockHint = false, lastOver = false, tapHint = 5, lastLens = false;
function hudTick(dt = 1 / 60) {
  if (!crowdCaption.hidden && (G.state !== 'play' || G.t >= crowdCaptionEnd)) crowdCaption.hidden = true;
  threatTick(dt);
  // 친구 요청 거절: 밖에서 센 것까지 합쳐서
  const kn = LINK_KILLS + G.kills;
  if (kn !== lastKills) {
    const pop = lastKills >= 0 && kn > lastKills; lastKills = kn; els.hudN.textContent = kn;
    if (pop) { els.hudN.classList.remove('pop'); void els.hudN.offsetWidth; els.hudN.classList.add('pop'); }
  }
  // PC: 마우스가 아직 안 잡혔으면 클릭하라고 알려 준다 (안 그러면 마우스를 움직여도 시점이 안 돌아서 헷갈림)
  const lh = G.state === 'play' && !IS_TOUCH && !LOCKED && !FALLBACK && !PAUSED;
  if (lh !== lastLockHint) { lastLockHint = lh; $('lockHint').hidden = !lh; }
  const sp = Math.round(7 + WEP.bloom * 260 + Math.min(1, Math.hypot(PL.vx, PL.vz) / 3.5) * 5);
  if (sp !== lastSpread) { els.xhair.style.setProperty('--s', sp + 'px'); lastSpread = sp; }
  const lens = scoped(); if (lens !== lastLens) { lastLens = lens; els.xhair.classList.toggle('lens', lens); }
  const knife = PL.clingers.length > 0;
  if (knife !== lastKnife) { lastKnife = knife; els.xhair.classList.toggle('knife', knife); els.fire.classList.toggle('knife', knife); els.fire.classList.toggle('pulse', knife); }
  // 십자선이 다가오는 사람 위에 있으면 빨갛게
  const overV = TAP.over;
  if (overV !== lastOver) { lastOver = overV; els.xhair.classList.toggle('on', overV); }
  const runV = PL.run > 0.5 && !knife;
  if (runV !== lastRun) { lastRun = runV; els.xhair.classList.toggle('run', runV); }
  // 스틱 손잡이는 실제로 달리고 있을 때만 노랗게 (붙잡혀서 못 달릴 땐 흰색)
  const sr = PL.running && INPUT.stickRun;
  if (sr !== lastStickRun) { lastStickRun = sr; stickBox.classList.toggle('run', sr); }
  // 안내 문구
  let pr = '';
  const ps = WEP.pistol;
  if (G.state === 'play' && WEP.cur === 'pistol' && ps.reloadT <= 0 && pistolLoaded() === 0) pr = ps.res > 0 ? (IS_TOUCH ? FHLocale.t('재장전') : FHLocale.t('R 재장전')) : (WEP.hasRifle ? '' : FHLocale.t('탄약 없음'));
  // 휴대폰: 처음 다가오는 사람이 보이면 쏘는 법을 알려 준다 (두 번 쏴 봤거나 5초 보여 줬으면 그만)
  if (!pr && IS_TOUCH && G.state === 'play' && TAP.count < 2 && tapHint > 0 && !PL.clingers.length && live.some((p) => p.state === 'chase' && p.los && Math.hypot(p.x - PL.x, p.z - PL.z) < 9 && inView(p.x, p.z))) { pr = FHLocale.t('다가오는 사람을 톡!'); tapHint -= dt; }
  if (pr !== lastPrompt) { lastPrompt = pr; els.prompt.textContent = pr; els.prompt.hidden = !pr; }
  const v = Math.round(clamp(PL.pressure, 0, 1) * (0.75 + 0.25 * Math.sin(G.t * 9)) * 100) / 100;
  if (v !== lastVig) { lastVig = v; els.vig.style.opacity = v; els.vig.style.visibility = v > 0 ? 'visible' : 'hidden'; }
  GUIDE.update(dt);
}

// ── 조준경과 광장 위에 겹쳐 그리는 것 (2D) ──
const OV = { el: $('over2d'), g: OVG, w: 0, h: 0, d: 1, dirty: false };
function overResize() { OV.d = Math.min(PR, 2); OV.w = VW; OV.h = VH; OV.el.width = Math.round(VW * OV.d); OV.el.height = Math.round(VH * OV.d); PZA.resize(VW, VH); }
const scopeR = () => Math.min(VW * 0.86, VH * 0.6);
const _pj = new THREE.Vector3();
function proj(x, y, z) { _pj.set(x, y, z).applyMatrix4(camera.matrixWorldInverse); const b = _pj.z > -0.2; const dep = -_pj.z; _pj.applyMatrix4(camera.projectionMatrix); return { x: (0.5 + _pj.x * 0.5) * VW, y: (0.5 - _pj.y * 0.5) * VH, behind: b, dep }; }
function ink(g, s, x, y, f, c, a = 'center', w = 4) { g.font = `900 ${f}px "Noto Sans KR", "Malgun Gothic", system-ui, sans-serif`; g.textAlign = a; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = '#1f1a24'; g.lineWidth = w; g.strokeText(s, x, y); g.fillStyle = c; g.fillText(s, x, y); }
const pill = (g, x, y, w, h, r) => (g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h));   // 오래된 휴대폰에는 둥근 네모가 없다
function overTickDraw() {
  const g = OV.g, roof = AREA === 'roof', on = (roof || FAR.pop.length > 0) && (G.state === 'play' || G.state === 'watch' || G.state === 'exit');
  if (!on && !OV.dirty) return;
  // 휴대폰이 그래픽을 다시 띄우면 2D 캔버스의 배율이 풀린다. 매번 다시 건다
  g.setTransform(OV.d, 0, 0, OV.d, 0, 0); g.clearRect(0, 0, VW, VH); OV.dirty = on;
  if (!on) return;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const q = clamp(Math.min(VW, VH) / 420, 0.85, 1.5), free = TAP.cur && scoped(), cx = free ? TAP.cx : VW / 2, cy = free ? TAP.cy : VH / 2;   // 마우스를 못 잡는 곳에서는 조준경이 통째로 마우스를 따라다닌다
  if (roof) PZA.draw();
  for (const b of FAR.pop) if (!b.n) { const p = proj(b.x, b.y, b.z); if (!p.behind) burst(g, p.x, p.y, b.t, VH / (2 * _tan(camera.fov)) / p.dep * (b.mode ? 0.78 : 0.6), b.mode, b.seed); }
  if (G.state === 'play' && roof) {
    const r = scopeR() * 0.93, inside = (x, y) => scoped() ? Math.hypot(x - cx, y - cy) < r - 14 * q && x > 20 && x < VW - 20 && y > 66 && y < VH - 30 : x > 26 && x < VW - 26 && y > 70 && y < VH - 40;
    // 아직 못 구한 세 사람: 머리 위 느낌표, 화면 밖이면 가장자리 화살표
    for (let j = 0; j < 3; j++) {
      if (!open(j)) continue;
      const p = proj(GX[j], 2.05, 0), y = p.y - (12 + 2 * Math.sin(G.t * 6)) * q;
      if (!scoped() && SC.lean < 0.6 && !losClear(camera.position.x, camera.position.y, camera.position.z, GX[j], 1.6, 0)) continue;   // 옥상 바닥에 가려 안 보이는 동안
      if (!p.behind && inside(p.x, y)) {
        // 막대: 앞으로 떼어 내야 하는 만큼. 쏘면 줄어든다
        const left = Math.max(0, 1 - FAR.kill[j] / NEED[Math.min(2, G.saved)]), s = scoped() ? 1 : 0.62, w = 62 * q * s, h = 9 * q * s, x = p.x - w / 2, yb = p.y - h - 3 * q;
        FAR.bar[j] = approach(FAR.bar[j], left, 9, 1 / 60);
        g.fillStyle = '#1f1a24'; g.beginPath(); pill(g, x - 3 * s, yb - 3 * s, w + 6 * s, h + 6 * s, h); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); pill(g, x, yb, Math.max(h * 0.6, w * FAR.bar[j]), h, h / 2); g.fill(); g.fillStyle = '#ff3d4a'; g.beginPath(); pill(g, x, yb, Math.max(h * 0.6, w * left), h, h / 2); g.fill();
        ink(g, '!', p.x, yb - 15 * q * s - 2 * Math.sin(G.t * 6), (scoped() ? 22 : 17) * q, '#ffdb51', 'center', 4 * q); continue;
      }
      if (!scoped() && (p.behind || Math.abs(wrapAngle(PL.yaw)) > 1.2)) continue;
      let dx = p.x - cx, dy = p.y - cy; if (p.behind) { dx = -dx; dy = -dy; } const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const k = Math.min(scoped() ? r - 18 * q : 1e9, (cx - 26 * q) / Math.max(1e-3, Math.abs(dx)), (cy - 74) / Math.max(1e-3, Math.abs(dy)));
      g.save(); g.translate(cx + dx * k, cy + dy * k); g.rotate(Math.atan2(dy, dx)); g.beginPath(); g.moveTo(10 * q, 0); g.lineTo(-7 * q, -8 * q); g.lineTo(-7 * q, 8 * q); g.closePath(); g.strokeStyle = '#1f1a24'; g.lineWidth = 4 * q; g.stroke(); g.fillStyle = '#ffdb51'; g.fill(); g.restore();
    }
  }
  if (SC.k > 0) lens(g, cx, cy, q);
  for (const b of FAR.pop) if (b.n) { const k = clamp(b.t / 0.9, 0, 1), s = b.t < 0.12 ? lerp(1.9, 1, b.t / 0.12) : 1; g.globalAlpha = 1 - smooth(0.6, 1, k); ink(g, '×' + b.n, b.sx + 66 * q, b.sy - (44 + 30 * k) * q, (b.n > 3 ? 40 : 32) * q * s, b.n > 3 ? '#ff5b3a' : '#ffdb51', 'center', 7 * q); g.globalAlpha = 1; }
}
// 맞은 자리에 터지는 만화 별
function burst(g, x, y, t, rad, mode, seed) {
  const u = clamp(t / 0.36, 0, 1), sc = 1 - smooth(0.05, 0.18, t), pep = mode ? alt('#ffca3e', '#7fd0ff') : alt('#ff9c69', '#a6dcfb');
  g.save(); g.translate(x, y); g.rotate(0.72 * seed);
  if (sc > 0.01) for (const [w, h, col] of [[1.12, 0.38, pep], [0.77, 0.28, '#fffffb']]) { g.beginPath(); for (let j = 0; j < 20; j++) { const z = j * Math.PI / 10, r = (j % 2 ? h : w * (0.72 + 0.28 * Math.sin(j * 7 + seed))) * rad * sc; g[j ? 'lineTo' : 'moveTo'](r * Math.cos(z), r * Math.sin(z)); } g.closePath(); g.fillStyle = col; g.fill(); }
  for (let j = 0; j < 12; j++) {
    const m = (0.58 + 0.59 * Math.sin(j * 2 + seed) ** 2) * rad, lead = (0.46 + 1.26 * Math.sqrt(u)) * m, tail = lead - 0.54 * m * (1 - u) ** 0.8, w = (1 - u) * 0.066 * rad;
    g.save(); g.rotate(TAU * j / 12 + Math.cos(j * 3 + seed) * 0.1); g.globalAlpha = 1 - smooth(0.4, 1, u); g.fillStyle = j % 2 ? '#fffef0' : pep; g.beginPath(); g.moveTo(tail, 0); g.lineTo(lead - w * 1.7, w); g.lineTo(lead, 0); g.lineTo(lead - w * 1.7, -w); g.fill(); g.restore();
  }
  g.restore();
}
function lens(g, cx, cy, q) {
  const k = easeInOutSine(SC.k), r = scopeR() * lerp(1.5, 1, k);
  g.save(); g.globalAlpha = k; g.translate(cx, cy);
  g.beginPath(); g.rect(-cx, -cy, VW, VH); g.arc(0, 0, r, 0, TAU, true); g.fillStyle = '#0b0d11'; g.fill('evenodd');
  const sh = g.createRadialGradient(0, 0, r * 0.6, 0, 0, r); sh.addColorStop(0, 'rgba(30,42,52,0)'); sh.addColorStop(0.75, 'rgba(24,34,44,0.12)'); sh.addColorStop(0.95, 'rgba(12,18,26,0.55)'); sh.addColorStop(1, 'rgba(7,10,15,0.95)');
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = sh; g.fill();
  g.lineWidth = 3 * q; g.strokeStyle = '#39434b'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
  if (G.state === 'watch') { g.restore(); return; }
  const line = (x, y, a, b, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); };
  g.lineCap = 'butt';
  for (let j = 0; j < 4; j++) {
    g.rotate(Math.PI / 2); g.globalAlpha = k * 0.8; line(r * 0.5, 0, r, 0, '#14181d', 5 * q); line(r * 0.05, 0, r * 0.5, 0, '#14181d', 1.5 * q);
    for (let i = 1; i < 6; i++) { const x = r * i * 0.08, d = (i % 2 ? 3.5 : 6) * q; line(x, -d, x, d, '#14181d', 1.5 * q); }
  }
  const hot = TAP.over || overCenter();
  g.globalAlpha = k; g.beginPath(); g.arc(0, 0, 2.6 * q, 0, TAU); g.fillStyle = '#eb3038'; g.fill();
  if (hot) { g.lineWidth = 2 * q; g.strokeStyle = '#ff2a2f'; g.beginPath(); g.arc(0, 0, 9 * q, 0, TAU); g.stroke(); }
  g.restore();
}
// PC: 가운데 점이 사람 위에 있는지 (빨간 고리)
function overCenter() { if (IS_TOUCH || !scoped()) return false; TAP.aim(_fw); return !!rayPeople(camera.position, _fw, 160).p; }

// ── 화면 전환 ──
let fadeAnim = null;
function fadeTo(color, dur, done) {
  const el = els.fade;
  el.style.background = color;
  const from = parseFloat(el.style.opacity || '0');
  const t0 = performance.now();
  if (fadeAnim) cancelAnimationFrame(fadeAnim);
  const step = () => {
    const k = clamp((performance.now() - t0) / (dur * 1000), 0, 1);
    el.style.opacity = lerp(from, 1, k); el.style.visibility = 'visible';
    if (k < 1) fadeAnim = requestAnimationFrame(step); else { fadeAnim = null; if (done) done(); }
  };
  step();
}
function fadeFrom(dur) {
  const el = els.fade, t0 = performance.now(), from = parseFloat(el.style.opacity || '1');
  if (fadeAnim) cancelAnimationFrame(fadeAnim);
  const step = () => { const k = clamp((performance.now() - t0) / (dur * 1000), 0, 1); el.style.opacity = lerp(from, 0, k); el.style.visibility = k < 1 ? 'visible' : 'hidden'; if (k < 1) fadeAnim = requestAnimationFrame(step); else fadeAnim = null; };
  step();
}
function showResult() {
  G.state = 'result';
  if (document.pointerLockElement) document.exitPointerLock();
  stopAllVoices(); humStop(); windStop();
  $('say').hidden = true;
  for (const id of ['xhair', 'obj', 'ammo', 'prompt', 'touchUI', 'pauseBtn', 'hudK']) $(id).hidden = true;
  $('endN').textContent = LINK_KILLS + G.kills;
  $('result').hidden = false;
  els.fade.style.opacity = 0; els.fade.style.visibility = 'hidden';
  const again = $('again'); again.classList.remove('show');
  setTimeout(() => again.classList.add('show'), 800);
}

// ───────────────────────── 들어가는 장면: 연구소 유리문 ─────────────────────────
const DS = { t: 0, skip: false, fading: false, l: null, r: null, built: false };
function buildDoorScene() {
  const S = doorScene; S.background = new THREE.Color(0x9fd6ea);
  S.add(new THREE.HemisphereLight(0xffffff, 0xc4cbb0, 2.0)); const sun = new THREE.DirectionalLight(0xffeccd, 2.0); sun.position.set(-4, 6, 7); S.add(sun);
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o }), bas = (c, o = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
  const add = (geo, m, x, y, z, line = false, parent = S) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); parent.add(o); if (line) o.add(new THREE.Mesh(geo, VM_OUT)); return o; };
  const box = (w, h, d, c, x, y, z, line, parent) => add(new THREE.BoxGeometry(w, h, d), c.isMaterial ? c : lam(c), x, y, z, line, parent);
  // 크림색 타일 벽
  const tile = paintTex(256, 256, (g, w, h) => { g.fillStyle = '#efe4cc'; g.fillRect(0, 0, w, h); const R = rng(9); for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) { g.fillStyle = ['#f6eddb', '#f1e5cd', '#eadcc0'][(R() * 3) | 0]; g.fillRect(i * 128 + (j % 2 ? 64 : 0) + 3 - (j % 2 && i ? 256 : 0), j * 64 + 3, 122, 58); if (j % 2 && i) g.fillRect(i * 128 + 67, j * 64 + 3, 122, 58); } }, { repeat: true });
  const wallMat = (rx, ry) => { const t = tile.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return lam(0xffffff, { map: t }); };
  const W2 = 1.12, H = 2.36;
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(6, 8), wallMat(5, 13), s * (W2 + 3), 4 - 0.02, 0);
  add(new THREE.PlaneGeometry(W2 * 2, 8 - H), wallMat(1.87, 9.2), 0, H + (8 - H) / 2, 0);
  const walk = paintTex(256, 256, (g, w, h) => { g.fillStyle = '#c9c2b4'; g.fillRect(0, 0, w, h); g.strokeStyle = '#a89f8f'; g.lineWidth = 5; for (let i = 0; i <= 2; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, h); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); } }, { repeat: true }); walk.repeat.set(9, 7);
  const fl = add(new THREE.PlaneGeometry(14, 11), lam(0xffffff, { map: walk }), 0, 0, 5.5); fl.rotation.x = -Math.PI / 2;
  box(14, 0.5, 0.05, 0x1f8a90, 0, 0.25, 0.026).visible = false;
  for (const s of [-1, 1]) box(6, 0.46, 0.06, 0x1f8a90, s * (W2 + 3), 0.23, 0.03);
  // 간판
  const sign = paintTex(1024, 224, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#26a3aa'); gr.addColorStop(1, '#17757c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = '#e8fffb'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); drawAgencyMark(g, 128, h / 2, 74); fitText(g, FHLocale.t('자존감 연구소'), 575, h / 2 + 6, 112, '#ffffff', 720); });
  box(3.1, 0.74, 0.16, 0x0f4f55, 0, 3.16, 0.1, true); add(new THREE.PlaneGeometry(3.02, 0.66), bas(0xffffff, { map: sign }), 0, 3.16, 0.185);
  // 문틀과 차양
  for (const s of [-1, 1]) box(0.12, H + 0.1, 0.2, 0x4d6a72, s * (W2 + 0.04), H / 2, 0.05, true); box(W2 * 2 + 0.3, 0.14, 0.24, 0x4d6a72, 0, H + 0.05, 0.05, true);
  box(3.5, 0.09, 0.8, 0xf7f3e6, 0, H + 0.2, 0.42, true);
  // 안: 환한 로비와 계단
  add(new THREE.PlaneGeometry(5, 3.4), bas(0xf4fbf6), 0, 1.7, -3.4); const inF = add(new THREE.PlaneGeometry(5, 3.6), bas(0xdcd6c6), 0, 0.004, -1.75); inF.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) { const w = add(new THREE.PlaneGeometry(3.3, 3.4), bas(s < 0 ? 0xe4f2ec : 0xd8ebe6), s * 1.9, 1.7, -1.78); w.rotation.y = -s * Math.PI / 2; const b = add(new THREE.PlaneGeometry(3.3, 1.1), bas(0x2a9aa0), s * 1.895, 0.55, -1.78); b.rotation.y = -s * Math.PI / 2; }
  for (let i = 0; i < 9; i++) box(1.5, 0.17, 0.3, bas(i % 2 ? 0xc9bfa9 : 0xbdb29b), -0.85, 0.085 + i * 0.17, -1.6 - i * 0.24);
  const no = add(new THREE.PlaneGeometry(0.9, 0.225), bas(0xffffff, { map: TEX.exit }), 0.95, 2.1, -3.36); no.scale.setScalar(1.2);
  // 유리문 두 짝 (가운데에서 양옆으로 열린다)
  const film = paintTex(256, 512, (g, w, h) => { g.fillStyle = 'rgba(196, 236, 240, 0.34)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255, 255, 255, 0.62)'; g.fillRect(0, h * 0.43, w, h * 0.17); g.fillStyle = 'rgba(255, 255, 255, 0.30)'; g.beginPath(); g.moveTo(w * 0.12, 0); g.lineTo(w * 0.5, 0); g.lineTo(w * 0.1, h * 0.42); g.lineTo(0, h * 0.42); g.lineTo(0, h * 0.13); g.fill(); });
  for (const s of [-1, 1]) {
    const d = new THREE.Group(); S.add(d); const w = W2; const glass = add(new THREE.PlaneGeometry(w - 0.08, H - 0.1), bas(0xffffff, { map: film, transparent: true, depthWrite: false }), s * w / 2, H / 2, 0.02, false, d); glass.renderOrder = 2;
    for (const x of [0.035, w - 0.035]) box(0.07, H - 0.02, 0.07, 0x5c7a82, s * x, H / 2, 0.02, true, d); for (const y of [0.05, H - 0.05]) box(w, 0.1, 0.07, 0x5c7a82, s * w / 2, y, 0.02, true, d); box(0.035, 0.5, 0.06, 0xf0f2ee, s * 0.13, 1.08, 0.08, true, d);
    if (s < 0) DS.l = d; else DS.r = d;
  }
  // 발판, 화분, 포스터
  box(2.0, 0.03, 0.95, 0x35505a, 0, 0.016, 0.75);
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.27, 0.2, 0.5, 18), lam(0xd9703f), s * 1.72, 0.25, 0.5, true);
    const leaf = []; for (let i = 0; i < 16; i++) { const g = new THREE.SphereGeometry(1, 8, 6); g.scale(0.11, 0.42 + 0.05 * (i % 3), 0.05); g.translate(0, 0.38, 0); g.rotateX(0.25 + 0.2 * (i % 4)); g.rotateY(i * 2.4 + s); leaf.push(g); } add(mergeGeos(leaf), lam(0x4aa650), s * 1.72, 0.48, 0.5, true);
    add(new THREE.PlaneGeometry(0.84, 1.2), bas(0xffffff, { map: s < 0 ? TEX.poster : TEX.poster2 }), s * 2.42, 1.55, 0.02);
  }
  DS.built = true;
}
function sfxAutoDoor(t) {
  if (!ac) return;
  const out = outChain(0.5, 0, 0.25);
  for (const [f, d] of [[880, 0], [1174.7, 0.13]]) { const o = oscN('sine', f), g = gainN(0); envAD(g.gain, t + d, 0.004, 0.5, 0.5); o.connect(g).connect(out); o.start(t + d); o.stop(t + d + 0.6); }
  const n = noiseN(0.8), b = filt('bandpass', 420, 0.8), g = gainN(0.0001); g.gain.setValueAtTime(0.0001, t + 0.16); g.gain.exponentialRampToValueAtTime(0.5, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.86); n.connect(b).connect(g).connect(out); n.start(t + 0.16); n.stop(t + 0.9);
}
function gateCam(k) { doorCamera.position.set(lerp(0.35, -0.2, k) + Math.sin(G.t * 0.5) * 0.02 * (1 - k), 1.5, lerp(5.6, 0.4, k)); doorCamera.lookAt(lerp(0, -0.5, k), lerp(1.55, 1.3, k), lerp(0, -3, k)); }
function doorStart() {
  G.state = 'door'; DS.t = 0; DS.fading = false;
  if (ac) sfxAutoDoor(ac.currentTime + 0.02);
}
function gateShow() {
  $('title').hidden = true;
  if (!DS.built) buildDoorScene();
  resetWorld();
  G.state = 'gate'; DS.t = 0; DS.fading = false; DS.l.position.x = DS.r.position.x = 0; gateCam(0);
  $('gate').hidden = false; $('gate').classList.add('ready');
  $('gateTap').textContent = IS_TOUCH ? FHLocale.t('화면을 누르면 문을 엽니다') : FHLocale.t('클릭하면 문을 엽니다');
  els.fade.style.background = '#fff'; els.fade.style.opacity = 1; els.fade.style.visibility = 'visible';
  fadeFrom(0.6);
}
function gateTick() { gateCam(0); }
function gateOpen() {
  if (G.state !== 'gate') return;
  audioInit(); requestLock();
  $('gate').hidden = true;
  doorStart();
}
function doorSceneTick(dt) {
  DS.t += dt;
  const o = easeInOutCubic((DS.t - 0.15) / 0.65) * 1.02;
  DS.l.position.x = -o; DS.r.position.x = o;
  gateCam(easeInOutSine((DS.t - 0.35) / 1.5));
  if (DS.t > 1.2 && !DS.fading) { DS.fading = true; fadeTo('#ffffff', 0.4, () => { DS.fading = false; enterHouse(); }); }
}
function skipDoor() { if (G.state === 'door' && DS.t < 1.2) DS.t = 1.2; }
function enterHouse() {
  G.state = 'play'; G.playT = 0;
  fadeFrom(0.45);
  for (const id of ['xhair', 'ammo', 'pauseBtn', 'hudK']) $(id).hidden = false;
  if (IS_TOUCH) $('touchUI').hidden = false;
  hudAmmo(false); hudZoom();
  humStart(); humSet(0.7, true);
}

// ── 시작 / 다시 ──
function resetWorld() {
  nextCrowdCaption = crowdCaptionEnd = 0; crowdCaption.hidden = true;
  stopAllVoices(); threatReset(); windStop();
  LATER.length = 0; noticeTok++; els.notice.hidden = true;
  clearCrowd(); NDEC.clear(); FDEC.clear(); NPT.clear(); FPT.clear(); sfxDragAllStop();
  AREA = 'stairs'; G.down = false; KEEP.dead = []; KEEP.dec = null; LU.uOut.value = 0; LU.uFogMax.value = 0.42; scene.add(NEAR); DROP.t = 0;
  FAR.list.length = 0; FAR.pop.length = 0; PZA.rescued.fill(false); PZA.rifle.visible = true; DK.a = DK.target = 0;
  Object.assign(G, { t: 0, playT: 0, kills: 0, overT: 0, exitT: 0, heartT: 0, chorusT: 0, ease: EASE0, ending: false, sweep: [], said: false, saved: 0, slow: 1, slowT: 0, roofT: 0 }); RS.wait = 0;
  playerReset(-1.3, 3.55, 0, 0); weaponsReset(); SC.lean = 0;
  if (TN) { TN.arrive(3 + LINK_KILLS * 0.2); TNP.clear(); }
  GUIDE.reset();
  lastKills = -1;
  for (const id of ['swap', 'say', 'result', 'hudS']) $(id).hidden = true;
  stairsReset(); entReset();
  applyCamera(0);
}
function startGame() { audioInit(); $('title').hidden = true; resetWorld(); doorStart(); }

// ───────────────────────── 입력 ─────────────────────────
const MOUSE_SENS = 0.0022;
let SENS = clamp(+store.get('fh_room_sens', 1) || 1, 0.4, 2.2);
// 마우스 잠금이 아예 안 되는 곳(일부 앱 안 브라우저 등)에서만 잠금 없이 둘러보기
let LOCKED = false, FALLBACK = typeof canvas.requestPointerLock !== 'function', PAUSED = false;
let lockFails = 0, lastFailT = -1e9, wantResume = false, everLocked = false;
function setTouch(on) {
  if (IS_TOUCH === on) return;
  IS_TOUCH = on;
  document.body.classList.toggle('touch', on);
  if (G.state === 'play') $('touchUI').hidden = !on;
  if (PAUSED) pauseHint();
}
function look(dx, dy, k) {
  k *= SENS * SC.sens;   // 조준경을 보는 동안은 확대한 만큼 천천히
  PL.yaw -= dx * k;
  PL.pitch = clamp(PL.pitch - dy * k, -1.32, 1.32);
}
function lockFailed() {
  const now = performance.now();
  if (now - lastFailT < 80) return;   // 같은 실패가 두 번 알려지는 경우
  lastFailT = now; wantResume = false;
  // Esc 직후 바로 다시 잠그면 브라우저가 거절한다 → 멈춤 화면에서 한 번 더 누르게. 계속 안 되면 잠금 없이
  // 한 번도 잠긴 적이 없으면 마우스를 잡아 둘 수 없는 곳이다. 묻지 않고 바로 십자선이 마우스를 따라다니게 한다
  if (!everLocked || ++lockFails >= 4) { FALLBACK = true; if (PAUSED) setPaused(false); return; }
  if (G.state === 'play' && !IS_TOUCH) { if (!PAUSED) setPaused(true); $('pauseHint').textContent = FHLocale.t('잠시 뒤에 한 번 더 눌러 주세요'); }
}
function requestLock() {
  if (IS_TOUCH || FALLBACK || document.pointerLockElement === canvas) return;
  try {
    const p = canvas.requestPointerLock();
    if (p && p.catch) p.catch(lockFailed);
  } catch (e) { lockFailed(); }
}
function pauseHint() { $('pauseHint').textContent = IS_TOUCH || FALLBACK ? '' : FHLocale.t('Esc를 누르면 이 화면이 나옵니다'); }
function releaseInputs() {
  INPUT.fire = false; INPUT.keys.x = INPUT.keys.z = 0; KEYS.clear(); INPUT.run = false; INPUT.stickRun = false;
  WEP.fireQ = 0; releaseTouch();
}
function setPaused(on) {
  PAUSED = on;
  $('pause').hidden = !on;
  releaseInputs();
  pauseHint();
  if (on && document.pointerLockElement) document.exitPointerLock();
  if (!on) wantResume = false;
  if (ac) { if (on) ac.suspend(); else ac.resume(); }
}
// 계속하기: PC는 마우스가 잠긴 뒤에 풀어 준다 (잠기기 전에 풀리면 시점이 안 돌아서 헷갈림)
function resumePlay() {
  if (IS_TOUCH || FALLBACK || document.pointerLockElement === canvas) { setPaused(false); return; }
  wantResume = true;
  requestLock();
}
document.addEventListener('pointerlockchange', () => {
  LOCKED = document.pointerLockElement === canvas;
  if (LOCKED) { everLocked = true; FALLBACK = false; TAP.point(null); lockFails = 0; if (PAUSED && wantResume) setPaused(false); wantResume = false; }
  else if (canPause() && !IS_TOUCH && !FALLBACK && !PAUSED) setPaused(true);
});
document.addEventListener('pointerlockerror', lockFailed);
// 창을 내리거나 다른 앱으로 가면: 하던 중이면 멈춤 화면, 아니어도 소리는 끈다. 돌아오면 화면을 다시 그린다
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (canPause() && !PAUSED) setPaused(true);
    else if (ac && ac.state === 'running') ac.suspend();
  } else {
    if (ac && !PAUSED && !['title', 'gate', 'result', 'leaving'].includes(G.state)) ac.resume();
    lastT = performance.now();
    if (PAUSED) render();
  }
});
// 멈춤 화면에서 휴대폰이 그래픽을 돌려받으면 뒤에 깔린 그림도 다시 그린다
canvas.addEventListener('webglcontextrestored', () => { if (PAUSED) setTimeout(render, 80); });
$('resume').addEventListener('click', resumePlay);
$('pauseBtn').addEventListener('click', () => { if (canPause()) setPaused(true); });
// 걸으면서도 (다른 손가락이 화면에 닿아 있어도) 눌리게
tapButton($('pauseBtn'), () => { if (canPause()) setPaused(true); });
tapButton($('resume'), resumePlay);
const sensEl = $('sens'), sensVal = $('sensVal');
sensEl.value = SENS; sensVal.textContent = SENS.toFixed(2);
sensEl.addEventListener('input', () => { SENS = +sensEl.value; sensVal.textContent = SENS.toFixed(2); store.set('fh_room_sens', SENS); });
$('pause').addEventListener('pointerdown', (e) => { if (e.target === $('pause')) resumePlay(); });

document.addEventListener('mousemove', (e) => {
  if (IS_TOUCH || PAUSED || G.state !== 'play') return;
  if (LOCKED) look(e.movementX || 0, e.movementY || 0, MOUSE_SENS);
  else if (FALLBACK) TAP.point(e);
});
let lastTouchT = -1e9;
window.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') lastTouchT = performance.now(); }, true);
canvas.addEventListener('mousedown', (e) => {
  // 손가락으로 누른 뒤 따라오는 가짜 마우스 이벤트는 무시
  if (performance.now() - lastTouchT < 900) return;
  if (G.state !== 'play' || PAUSED) return;
  setTouch(false);
  if (!LOCKED && !FALLBACK) { requestLock(); return; }
  if (!LOCKED) {
    TAP.point(e);
    // 처음 한 번만 어쩌다 거절당한 것일 수도 있으니 몇 번 더 조용히 잡아 본다
    if (!everLocked && lockFails < 3 && canvas.requestPointerLock) { lockFails++; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* 무시 */ } }
  }
  if (e.button === 0) { INPUT.fire = true; INPUT.trigger = true; }
  else if (e.button === 2 && WEP.cur === 'rifle') zoomCycle();
});
window.addEventListener('mouseup', (e) => { if (e.button === 0) INPUT.fire = false; });
// 바퀴: 저격총을 들었으면 조준경을 당기고 밀고, 아니면 무기 바꾸기
let wheelT = -1e9;
window.addEventListener('wheel', (e) => {
  if (G.state !== 'play' || PAUSED || Math.abs(e.deltaY) <= 4) return;
  if (WEP.cur !== 'rifle' || AREA !== 'roof') { switchWeapon(); return; }
  const now = performance.now(); if (now - wheelT < 150) return; wheelT = now;
  zoomSet(clamp(SC.z + (e.deltaY < 0 ? 1 : -1), 0, 2));
}, { passive: true });
window.addEventListener('contextmenu', (e) => e.preventDefault());

const KEYS = new Set();
const MOVE_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
const TURN_KEYS = { ArrowLeft: 1, ArrowRight: -1 };
let keyTurnT = 0;
function keysToVec() {
  let x = 0, z = 0;
  for (const k of KEYS) { const v = MOVE_KEYS[k]; if (v) { x += v[0]; z += v[1]; } }
  const l = Math.hypot(x, z); INPUT.keys.x = l ? x / l : 0; INPUT.keys.z = l ? z / l : 0;
}
window.addEventListener('keydown', (e) => {
  if (e.target?.closest?.('.fh-language')) return;
  if (G.state === 'gate') {
    if (!e.repeat && !/^(KeyM|Tab|Shift|Control|Alt|Meta|Escape|F\d)/.test(e.code)) { e.preventDefault(); gateOpen(); }
    else if (e.code === 'KeyM' && !e.repeat) setMuted(!MUTED);
    return;
  }
  if (PAUSED) return;
  if (MOVE_KEYS[e.code]) { if (e.repeat) return; KEYS.add(e.code); keysToVec(); e.preventDefault(); if (IS_TOUCH && !e.repeat) setTouch(false); return; }
  if (TURN_KEYS[e.code]) { if (e.repeat) return; KEYS.add(e.code); e.preventDefault(); if (IS_TOUCH && !e.repeat) setTouch(false); return; }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') { INPUT.run = true; return; }
  if (e.repeat) return;
  if (e.code === 'KeyM') { setMuted(!MUTED); return; }
  if (G.state === 'play' && !PAUSED) {
    if (e.code === 'KeyR') startReload();
    else if (e.code === 'KeyQ') switchWeapon();
    else if (e.code === 'Digit1') switchWeapon('pistol');
    else if (e.code === 'Digit2') switchWeapon('rifle');
    else if (e.code === 'KeyZ' && WEP.cur === 'rifle') zoomCycle();
  }
  if ((e.code === 'Enter' || e.code === 'Space') && G.state === 'door') { e.preventDefault(); skipDoor(); }
});
window.addEventListener('keyup', (e) => {
  if (MOVE_KEYS[e.code]) { KEYS.delete(e.code); keysToVec(); }
  if (TURN_KEYS[e.code]) KEYS.delete(e.code);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') INPUT.run = false;
});
window.addEventListener('blur', releaseInputs);

// 터치: 왼쪽은 손가락 닿은 자리에 생기는 스틱, 오른쪽은 끌면 둘러보기 · 사람을 톡 누르면 그 자리로 쏘기
const TAP = makeTapAim({
  THREE, camera, live: TGT, player: PL, input: INPUT, headR: C.HEAD_R * 0.98, now: () => G.t,
  // 조준경으로 볼 때는 난간 위에서 내려다보는 것이라 광장이 다 보인다
  losClear: (ax, ay, az, bx, by, bz) => ((scoped() || SC.lean > 0.6) && by < PZA.ROOF.y - 1) || losClear(ax, ay, az, bx, by, bz),
  shoot: () => tryFire(),
  // 조준경을 돌리다가는 구할 사람에게 몰려든 사람들에게서만 선다 (지나다니는 사람마다 서면 광장을 훑을 수 없다)
  stopAt: (p) => !p.far || p.j >= 0,
  dropShot: () => { WEP.fireQ = 0; }, heavy: () => WEP.cur !== 'pistol', fine: () => !IS_TOUCH,
});
const releaseTouch = bindRoomTouch({
  canvas, stickEl: $('stick'), fireEl: $('fire'), input: INPUT, player: PL,
  getSensitivity: () => SENS * SC.sens, onTouch: () => setTouch(true), xhairEl: $('xhair'), aiming: () => SC.z > 0,
  skipIntro: () => { if (G.state !== 'door') return false; skipDoor(); return true; },
  canPlay: () => G.state === 'play' && !PAUSED, fireNow: tryFire, tap: TAP,
});
// 뒤돌기 (바이오하자드 퀵턴): 0.24초 동안 180도
// 화면 밖에서 다가오는 사람이 있으면 그중 가장 가까운 사람 쪽으로, 없으면 정반대로 돈다.
// 조준경을 보다가 누르면 눈을 떼고 뒤를 보고, 한 번 더 누르면 겨누던 자리와 배율로 돌아온다
const QT = { t: 0, from: 0, turn: Math.PI, dur: 0.24, p0: 0, p1: null, z: 0 };
function quickTurn() {
  if (G.state !== 'play' || QT.t > 0) return;
  const half = SC.z ? 0.5 : Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * 0.9, roof = AREA === 'roof';
  let turn = Math.PI, bd = roof ? 14 : 7.5, who = null;
  for (const p of live) {
    if (p.state !== 'chase') continue;
    const d = walkTo(p);
    if (d >= bd) continue;
    const a = wrapAngle(Math.atan2(PL.x - p.x, PL.z - p.z) - PL.yaw);
    if (Math.abs(a) < half) continue;
    bd = d; turn = a; who = p;
  }
  QT.p1 = null; QT.z = 0;
  if (roof) {
    if (SC.z) { SC.mem = { yaw: PL.yaw, pitch: PL.pitch, z: SC.z }; zoomSet(0, true); QT.p1 = -0.05; if (!who) turn = wrapAngle(Math.atan2(PL.x - DK.x, PL.z - DK.z) - PL.yaw); }
    else if (!who && SC.mem && WEP.cur === 'rifle') { turn = wrapAngle(SC.mem.yaw - PL.yaw); QT.p1 = SC.mem.pitch; QT.z = SC.mem.z; SC.mem = null; }
    else if (!who) turn = Math.abs(wrapAngle(PL.yaw)) > 1.57 ? wrapAngle(-PL.yaw) : wrapAngle(Math.atan2(PL.x - DK.x, PL.z - DK.z) - PL.yaw);
  }
  QT.from = PL.yaw; QT.p0 = PL.pitch; QT.turn = turn; QT.t = QT.dur = 0.12 + 0.12 * Math.abs(turn) / Math.PI;
}
// 그쪽을 보게 돌린다
function swing(yaw, pitch, dur, z) { QT.from = PL.yaw; QT.p0 = PL.pitch; QT.turn = wrapAngle(yaw - PL.yaw); QT.p1 = pitch; QT.z = z; QT.t = QT.dur = dur; }
function turnTick(dt) {
  if (QT.t <= 0) return;
  QT.t = Math.max(0, QT.t - dt); const k = easeInOutSine(1 - QT.t / QT.dur);
  PL.yaw = QT.from + QT.turn * k; if (QT.p1 !== null) PL.pitch = lerp(QT.p0, QT.p1, k);
  if (QT.t === 0 && QT.z) zoomSet(QT.z);
}
// 앞으로 걷기만 해도 화면이 계단을 따라 같이 돈다 (고시원·찜질방의 모퉁이와 같은 코드, room-touch.js).
// 바닥 화살표와 같은 길이고, 되돌아 걸으면 되돌아가는 길을 따라간다
let wayDir = 0, wayT = 0, wayC = -1;
const laneOff = (d) => { laneAt(d, _ln); return Math.abs(wrapAngle(Math.atan2(PL.x - _ln.x, PL.z - _ln.z) - PL.yaw)); };
// 손으로 탄약 쪽을 보고 걸어가는 중이면 주울 때까지 화면을 돌리지 않는다
function toAmmo() {
  for (const a of LEVEL.ammo) {
    if (a.taken || Math.abs(a.y - PL.y) > 1.6) continue;
    const dx = PL.x - a.x, dz = PL.z - a.z, d = Math.hypot(dx, dz);
    if (d < 5 && Math.abs(wrapAngle(Math.atan2(dx, dz) - PL.yaw)) < Math.max(0.2, Math.atan2(0.6, d))) return true;
  }
  return false;
}
function wayAhead(s, o, fresh) {
  if (AREA !== 'stairs') return false;
  if (G.t - wayC > 0.1 || Math.hypot(PL.vx, PL.vz) > 0.9) wayT = G.t;
  wayC = G.t;
  if (fresh && G.t - wayT < 0.35 && toAmmo()) return false;   // 난간 너머에 있어 막혀 있으면 기다리지 않는다
  const d0 = laneD(PL.x, PL.z, PL.y), goal = G.down ? -1 : 1;
  // 어느 쪽으로 걷는지: 층계참 구석에서 벽을 보고 있으면 가던 쪽(올라갈 때는 위)으로 치고, 되돌아가는 쪽을 보고 있을 때만 반대로
  if (fresh || !wayDir) wayDir = laneOff(d0 + goal * 1.3) <= laneOff(d0 - goal * 1.3) + 0.5 ? goal : -goal;
  if (wayDir !== goal) { if (goal > 0 ? d0 < 0.8 : d0 > GOAL_D - ARC / 2) return false; laneAt(clamp(d0 + wayDir * s, 0, GOAL_D - ARC / 2), _ln); }
  else {
    // 위에서는 옥상 문, 내려와서는 1층 현관으로 꺾는다
    const down = G.down, end = down ? ARC / 2 : FLOORS * LAP - ARC * 0.42, lobby = down && PL.y < 1 && PL.z > RUN, way = lobby ? 0 : Math.max(0, down ? d0 - end : end - d0);
    const tail = !down ? 1.9 : lobby ? Math.hypot(ENT.x - PL.x, ZS - PL.z) : ZS - RUN, r = s - way;
    if (lobby) { _ln.x = PL.x; _ln.z = PL.z; } else laneAt(down ? d0 - Math.min(s, way) : Math.min(d0 + s, end), _ln);
    if (r > 0) { const k = clamp(r / Math.max(tail, 0.01), 0, 1); _ln.x += ((down ? ENT.x : DOOR_X) - _ln.x) * k; _ln.z += (ZS - 0.1 - _ln.z) * k; }
  }
  o.x = _ln.x; o.z = _ln.z; return true;
}
const followWay = makeFollow({ player: PL, input: INPUT, tap: TAP, ahead: wayAhead, ok: () => IS_TOUCH && QT.t <= 0, lane: true });
for (const [id, fn] of [['reload', () => startReload()], ['swap', () => switchWeapon()], ['turn', () => quickTurn()], ['zoom', () => zoomCycle()]]) {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); el.classList.add('down'); if (G.state === 'play' && !PAUSED) fn(); });
  const up = () => el.classList.remove('down');
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
}
$('mute').addEventListener('click', () => setMuted(!MUTED));
$('mute').classList.toggle('muted', MUTED);
$('again').addEventListener('click', goMainTitle);
// 현관 앞: 아무 데나 누르면 (손가락은 뗄 때 눌린 걸로 쳐야 휴대폰 소리가 켜진다)
$('gate').addEventListener('click', (e) => { e.preventDefault(); gateOpen(); });
// 화면을 돌리면 잡고 있던 손가락은 놓은 걸로 (스틱이 엉뚱한 자리에 남지 않게)
let lastPortrait = window.innerHeight > window.innerWidth;
window.addEventListener('resize', () => { const p = VH > VW; if (p !== lastPortrait) { lastPortrait = p; releaseInputs(); } });
canvas.addEventListener('click', () => { if (G.state === 'door' && performance.now() - lastTouchT > 900) skipDoor(); });

// ───────────────────────── 매 프레임 ─────────────────────────
// 광장은 멀리 있는 것끼리 따로 그린다 (가까운 난간 때문에 먼 데 겹친 면이 깜빡이지 않게)
const farCam = new THREE.PerspectiveCamera(60, 1, 0.3, 320);
const canPause = () => G.state === 'play' || G.state === 'watch';
function tgtTick() {
  TGT.length = 0;
  for (const p of live) TGT.push(p);
  if (AREA === 'roof') for (const p of FAR.list) if (p.vis) TGT.push(p);
}
function tick(dt) {
  G.t += dt;
  if (G.state === 'gate') { gateTick(); return; }
  if (G.state === 'door') { doorSceneTick(dt); return; }
  if (!['play', 'over', 'exit', 'shift', 'watch'].includes(G.state)) return;
  G.playT += dt;
  laterTick();
  // 맞는 순간의 짧은 멎음은 광장에만 (내 조작은 느려지지 않는다)
  let fdt = dt; if (G.slowT > 0) { G.slowT -= dt; fdt *= G.slow; }
  if (AREA === 'roof') { PZA.tick(fdt); farTick(fdt); FPT.tick(fdt); FDEC.tick(fdt); farFx(dt); }
  if (G.state === 'watch') { watchTick(dt); PZA.frame(); farDraw(fdt); hudTick(dt); return; }
  if (G.state === 'play') {
    const turn = (KEYS.has('ArrowLeft') ? 1 : 0) - (KEYS.has('ArrowRight') ? 1 : 0);
    keyTurnT = turn ? keyTurnT + dt : 0;
    if (turn) PL.yaw += turn * 2.6 * SENS * SC.sens * Math.min(1, 0.35 + keyTurnT * 2.6) * dt;
    turnTick(dt);
    TAP.tick(dt);
    followWay(dt);
    scopeLimit(dt);
    // 휴대폰: 걸어가는 동안 시선이 바닥이나 천장에 남아 있으면 천천히 앞을 본다 (계단에서는 오르내리는 쪽)
    INPUT.lookIdle += dt;
    if (IS_TOUCH && !SC.z && INPUT.lookIdle > 0.9 && !TAP.on && Math.hypot(INPUT.stick.x, INPUT.stick.z) > 0.3) PL.pitch = approach(PL.pitch, restPitch(), 1.5, dt);
  } else { QT.t = 0; TAP.cancel(); }
  playerMove(dt, G.state === 'play');
  scopeTick(dt);
  weaponTick(dt);
  if (AREA === 'stairs') { doorTick(dt); stairTick(dt); entTick(dt); if (G.down) farFx(dt); } else roofTick(dt);
  if (G.state === 'watch') return;   // 방금 한 사람이 풀려났다
  crowdTick(dt);
  if (TN) TN.tick(dt);
  if (G.state === 'play') { pickupTick(); pressureTick(dt); }
  if (G.state === 'over') overTick(dt);
  NPT.tick(dt); NDEC.tick(dt); flashTick(dt);
  applyCamera(dt);
  if (AREA === 'roof') { PZA.frame(); farDraw(fdt); }
  tgtTick();
  vmUpdate(dt);
  if (TN) TN.draw(dt);
  const Lp = AREA === 'roof' ? 1.05 : clamp(lightCPU(PL.x, PL.y + 1, PL.z) * 0.8 + 0.25 + FLASH.I * 0.35, 0.35, 1.3);
  vmHemi.intensity = 1.5 * Lp; vmKey.intensity = 1.65 * Lp;
  hudTick(dt);
}
// 총을 비추는 밝기: 가까운 형광등까지의 거리로
function lightCPU(x, y, z) {
  const up = (c) => { const d = c - y; return d - SH * Math.floor(d / SH); }, lamp = (dy, lz) => 1.75 / (1 + (x * x + dy * dy + (lz - z) ** 2) * 0.17) * 0.8;
  return lamp(up(SH - 0.42), 3.1) + lamp(up(SH / 2 - 0.42), -3);
}
function render() {
  renderer.clear();
  if (G.state === 'door' || G.state === 'gate') { renderer.render(doorScene, doorCamera); overTickDraw(); return; }
  if (G.state === 'title' || G.state === 'result' || G.state === 'leaving') { overTickDraw(); return; }
  if (AREA === 'stairs') renderer.render(scene, camera);
  else {
    farCam.position.copy(camera.position); farCam.quaternion.copy(camera.quaternion); farCam.fov = camera.fov; farCam.aspect = camera.aspect; farCam.updateProjectionMatrix(); farCam.updateMatrixWorld();
    // 맨눈으로 볼 때 멀리 있는 작은 사람이 테두리에 묻혀 까맣게 보이지 않게
    const px = OUTLINE.px.value; OUTLINE.px.value = px * lerp(0.42, 1, SC.k); renderer.render(PZA.scene, farCam); OUTLINE.px.value = px;
    if (G.state !== 'watch' && SC.k < 0.98 && SC.lean < 0.985) { renderer.clearDepth(); renderer.render(PZA.roof, camera); }
  }
  if (G.state !== 'watch' && !scoped()) { renderer.clearDepth(); renderer.render(vmScene, vmCamera); }
  else if (TN && G.state !== 'watch') { renderer.clearDepth(); VM.root.visible = false; renderer.render(vmScene, vmCamera); VM.root.visible = true; }   // 조준경 앞에 걸터앉은 사람의 다리와 얼굴
  overTickDraw();
}
let lastT = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(0.1, Math.max(0, (now - lastT) / 1000)); lastT = now;
  if (PAUSED || window.__fhManual) return;
  if (G.state === 'play') perfTick(raw);
  lagWatch(ac, canPause() && !document.hidden);
  tick(Math.min(0.05, raw));
  render();
}

// ───────────────────────── 시작 준비 ─────────────────────────
buildLevel(); buildDeck();
onResize();
buildDoorScene();
resetWorld();
// 셰이더를 미리 만들어 둔다 (처음 쏠 때, 옥상에 올라갔을 때 멈칫하지 않게)
try {
  renderer.compile(scene, camera); renderer.compile(vmScene, vmCamera); renderer.compile(doorScene, doorCamera);
  PZA.roof.add(NEAR); renderer.compile(PZA.scene, farCam); renderer.compile(PZA.roof, camera); scene.add(NEAR);
  VM.rifle.g.visible = true; renderer.compile(vmScene, vmCamera); VM.rifle.g.visible = false;
} catch (e) { /* 무시 */ }
gateShow();
requestAnimationFrame(frame);
// 옥상에서 보일 것을 시작 화면 뒤에서 몇 번 작게 그려 둔다 (올라간 순간 그림을 한꺼번에 올리느라 멈칫하거나 먼 데가 깜빡이지 않게)
let warmN = 0;
function warmRoof() {
  if ((G.state !== 'gate' && G.state !== 'door') || renderer.getContext().isContextLost()) return;
  const Q = PZA.ROOF;
  farCam.position.set(Q.x, Q.y + 1.55, Q.z + 2.3); farCam.rotation.set(-0.35, 0, 0, 'YXZ'); farCam.fov = 75; farCam.aspect = VW / VH; farCam.updateProjectionMatrix(); farCam.updateMatrixWorld();
  renderer.clear(); renderer.setViewport(0, 0, 2, 2);
  try { renderer.render(PZA.scene, farCam); renderer.render(PZA.roof, farCam); } catch (e) { /* 무시 */ }
  renderer.setViewport(0, 0, VW, VH); render();
  if (++warmN < 4) requestAnimationFrame(warmRoof);
}
setTimeout(() => requestAnimationFrame(warmRoof), 500);

// 시험용 손잡이
window.__fh = {
  tn: TN, tnp: TNP, G, PL, WEP, SC, ST, RS, FAR, TAP, TGT, live, LEVEL, DOORS, DK, PZA, renderer, camera, farCam, scene, vmScene, vmCamera, INPUT, LINK, LINK_KILLS, guide: GUIDE, NEAR, NDEC, FDEC, SLABS, DECK_BOXES, OV, LU,
  losClear, floorAt, stepAt, pathS, laneAt, laneD, startReload, switchWeapon, zoomSet, zoomCycle, quickTurn, burstDoor, spawnStair, panOf, proj, open, clinging, attackers, farKill, rescue, leaveLab, toRoof, enterRoof, toStairs, enterStairs, burstEnt, ENT, DN, DEAD, CA, CD, put,
  get area() { return AREA; }, get paused() { return PAUSED; },
  start: startGame, gate: gateShow, gateOpen, skip: () => { if (G.state === 'door' || G.state === 'gate') { $('gate').hidden = true; DS.t = 9; DS.fading = true; enterHouse(); } },
  roofNow() { if (G.state !== 'play') window.__fh.skip(); enterRoof(); },
  tp(x, z, y, yaw, pitch) { PL.x = x; PL.z = z; PL.y = y; if (yaw !== undefined) PL.yaw = yaw; if (pitch !== undefined) PL.pitch = pitch; PL.eye = PL.y + EYE; PL.s = pathS(x, z, y); applyCamera(0); },
  look(yaw, pitch) { PL.yaw = yaw; PL.pitch = pitch || 0; },
  move(x, z) { INPUT.keys.x = x; INPUT.keys.z = z; },
  fire(on) { INPUT.fire = !!on; if (on) INPUT.trigger = true; },
  sim(sec, step = 1 / 60) { const n = Math.round(sec / step); for (let i = 0; i < n; i++) tick(step); render(); },
  render, tick,
  info() { return { state: G.state, area: AREA, live: live.length, far: FAR.list.length, vis: FAR.n, dead: FAR.deadUsed, kills: G.kills, saved: G.saved, pressure: +PL.pressure.toFixed(3), clingers: PL.clingers.length, x: PL.x, z: PL.z, y: PL.y, s: PL.s, ease: +G.ease.toFixed(2), ammo: [WEP.pistol.mag.join('+'), WEP.pistol.res], cur: WEP.cur, zoom: SC.z, up: FAR.up, t: G.playT, calls: renderer.info.render.calls, tris: renderer.info.render.triangles }; },
  clear() { clearCrowd(); PL.clingers.length = 0; PL.pressure = 0; },
  spawn(x, z, y, kind = 0, state = 'chase') { return put(x, z, y, { kind, state, yaw: Math.atan2(PL.x - x, PL.z - z) }); },
  // 효과음을 소리 없이 렌더해서 파형을 돌려줌 (시험용)
  async renderSfx(name, dur = 1.5) {
    const saveAc = ac, saveA = Object.assign({}, A), saveHum = Object.assign({}, HUM);
    const off = new OfflineAudioContext(2, Math.ceil(44100 * dur), 44100);
    ac = off; OFFLINE = true; sfxEnds.length = 0; sfxWinT = -1; sfxWinN = 0; tinkBudget = 0;
    A.master = off.createGain(); A.master.gain.value = 0.95;
    A.comp = off.createDynamicsCompressor(); A.comp.threshold.value = -12; A.comp.knee.value = 8; A.comp.ratio.value = 4.5; A.comp.attack.value = 0.002; A.comp.release.value = 0.16;
    A.comp.connect(A.master); A.master.connect(off.destination);
    A.sfx = off.createGain(); A.sfx.gain.value = 0.95; A.sfx.connect(A.comp);
    A.voice = off.createGain(); A.voice.connect(A.comp);
    A.verb = off.createConvolver(); A.verb.buffer = makeIR(1.5, 3.1, 1.0); A.verbOut = off.createGain(); A.verbOut.gain.value = 0.5; A.verb.connect(A.verbOut); A.verbOut.connect(A.comp);
    A.noise = makeNoise(2.5); A.shaper = makeCurve(2.4); A.shaperHard = makeCurve(4.5);
    const fns = { pistol: () => sfxPistol(0.2), rifle: () => sfxRifle(), bolt: () => sfxBolt(), zoom: () => sfxZoom(1), auto: () => sfxAutoDoor(0.05), bang: () => sfxDoorBang(0, 1), step: () => sfxStep('tile'), fall: () => sfxFall(1), getgun: () => sfxGetGun(), wind: () => { WIND.on = false; windStart(); }, hum: () => { HUM.on = false; humStart(); humSet(1, true); } };
    try { fns[name](); } catch (e) { ac = saveAc; OFFLINE = false; Object.assign(A, saveA); return { err: e.message }; }
    const buf = await off.startRendering();
    ac = saveAc; OFFLINE = false; Object.assign(A, saveA); Object.assign(HUM, saveHum);
    const d = buf.getChannelData(0), d2 = buf.getChannelData(1);
    let peak = 0, sum = 0, nan = 0, last = 0;
    for (let i = 0; i < d.length; i++) { const v = Math.max(Math.abs(d[i]), Math.abs(d2[i])); if (!Number.isFinite(v)) nan++; else { peak = Math.max(peak, v); sum += v * v; if (v > 0.01) last = i; } }
    const step = 32, env = [];
    for (let i = 0; i < d.length; i += step) env.push(Math.round(Math.abs(d[i]) * 1000) / 1000);
    return { peak, rms: Math.sqrt(sum / d.length), nan, tail: last / 44100, env: Array.from(d.filter((_, i) => i % 4 === 0)) };
  },
};
