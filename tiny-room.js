// 한국판 실내(고시원·찜질방·연구소) 공용.
// 물에 젖은 사람은 빨래 잘못 돌린 니트처럼 세 번에 나눠 쪼그라들고(몸이 먼저, 머리가 나중), 조그매진 채로 계속 따라다닌다.
// 거절할수록 더 달라붙는다: 물총과 손목에 올라앉고, 한 명은 팔을 타고 걸어와 내 머리 위에 걸터앉아 다리를 달랑거리다 고개 숙여 내 얼굴을 본다.
// 원본에서는 이 파일을 부르지 않는다.
window.FHTiny = (() => {
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const approach = (v, to, k, dt) => to + (v - to) * Math.exp(-k * dt), ease = (k) => 0.5 - 0.5 * Math.cos(clamp(k) * PI);
const wrap = (a) => a - TAU * Math.round(a / TAU), turn = (a, to, k, dt) => a + wrap(to - a) * (1 - Math.exp(-k * dt));
const rand = (a, b) => a + Math.random() * (b - a), pick = (l) => l[(Math.random() * l.length) | 0];
const STEP = [[0.07, 0.72, 1.0], [0.20, 0.47, 0.84], [0.33, 0.27, 0.6], [0.47, 0.27, 0.335]];   // 때 · 몸 크기 · 머리 크기

// ── 소리: 물에 맞는 소리와 뾱·뾱·뾱·뿅 ──
function sounds({ ac, outChain, noiseN, filt, gainN, oscN, envAD }) {
  function wet(kind, out) {
    const t = ac().currentTime + 0.002;
    const hiss = (type, f0, f1, q, at, d, a) => { const n = noiseN(rand(0.9, 1.15)), b = filt(type, f0, q), g = gainN(0); b.frequency.setValueAtTime(f0, t + at); b.frequency.exponentialRampToValueAtTime(f1, t + at + d); envAD(g.gain, t + at, 0.003, a, d); n.connect(b).connect(g).connect(out); n.start(t + at, rand(0, 2)); n.stop(t + at + d + 0.05); };
    const blip = (f0, f1, at, d, a, type = 'sine') => { const o = oscN(type, f0), g = gainN(0); o.frequency.setValueAtTime(f0, t + at); o.frequency.exponentialRampToValueAtTime(f1, t + at + d); envAD(g.gain, t + at, 0.003, a, d); o.connect(g).connect(out); o.start(t + at); o.stop(t + at + d + 0.04); };
    const drip = (at, a) => { const f = rand(900, 2000); blip(f, f * rand(1.4, 1.8), at, rand(0.018, 0.035), a); };
    if (kind === 'hit') { hiss('bandpass', rand(3600, 4600), 1700, 0.7, 0, 0.12, 0.95); hiss('lowpass', 1500, 500, 0.8, 0, 0.07, 0.6); for (let i = 0; i < 4; i++) drip(0.04 + i * rand(0.022, 0.04), 0.2); }   // 촤악
    else if (kind === 'wall') { hiss('bandpass', rand(2600, 3400), 1200, 0.8, 0, 0.1, 0.7); drip(0.05, 0.16); drip(0.09, 0.1); }   // 벽에 튀는 물
    else if (kind === 'drop') { drip(0, 0.5); if (Math.random() < 0.5) drip(rand(0.03, 0.06), 0.3); }   // 또로록
    else { const f = rand(820, 1000); blip(f, f * 1.7, 0, 0.05, 0.55, 'triangle'); blip(f * 1.7, f * 1.15, 0.05, 0.06, 0.45, 'triangle'); hiss('bandpass', 3000, 1600, 1, 0, 0.05, 0.3); }   // 장난감 칼: 삑
  }
  function pip(k, out) {
    const t = ac().currentTime + 0.002, f = [430, 620, 880, 1250, 1700][k] * rand(0.94, 1.07), o = oscN(k === 3 ? 'triangle' : 'sine', f), g = gainN(0);
    if (k === 3) { o.frequency.setValueAtTime(f * 0.6, t); o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.09); }
    else { o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.035); }
    envAD(g.gain, t, 0.004, k === 4 ? 0.4 : 0.8, k === 3 ? 0.12 : 0.07);
    o.connect(g).connect(out); o.start(t); o.stop(t + 0.18);
  }
  const bank = {}; for (let k = 0; k < 5; k++) bank['pip' + k] = [0.12, 3, () => pip(k, outChain(1, 0, 0))];
  return { wet, pip, bank };
}

// ── 사람 ──
function room(c) {
  const { THREE, PL, G, VM, camera, vmCamera, P, NPOSE, C, CR, CA, applyRig, FACE_OFF, PART_DEFS, live } = c;
  const S = 0.27, HS = 1.24, MAX = 40, RIDE = 6;
  const V3 = () => new THREE.Vector3(), _v = V3(), _w = V3(), _one = new THREE.Vector3(1, 1, 1), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _zero = new THREE.Matrix4().makeScale(0, 0, 0), _col = new THREE.Color(), _white = new THREE.Color(1, 1, 1);
  const kx = FACE_OFF.length > 5 ? 0.25 : 1 / 3;   // 얼굴 그림판에서 한 칸의 너비

  function makeSet(max, geos, mat, headMat, out, parent) {
    const set = { parts: [], max, high: 0, free: [] }, hg = geos.head.clone();
    set.aFace = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2); set.aFace.setUsage(THREE.DynamicDrawUsage); hg.setAttribute('aFace', set.aFace);
    for (const [name, key, kind, node] of PART_DEFS) {
      const geo = name === 'head' ? hg : geos[key], m = new THREE.InstancedMesh(geo, name === 'head' ? headMat : mat, max);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < max; i++) { m.setMatrixAt(i, _zero); m.setColorAt(i, _white); } m.count = 0; m.frustumCulled = false;
      const o = new THREE.InstancedMesh(geo, out, max); o.instanceMatrix = m.instanceMatrix; o.count = 0; o.frustumCulled = false;
      parent.add(m, o); set.parts.push({ name, m, o, node, kind });
    }
    return set;
  }
  const setCount = (set, n) => { set.high = n; for (const q of set.parts) q.m.count = q.o.count = n; };
  const take = (set) => { if (set.free.length) return set.free.pop(); if (set.high < set.max) { setCount(set, set.high + 1); return set.high - 1; } return -1; };
  const give = (set, i) => { for (const q of set.parts) { q.m.setMatrixAt(i, _zero); q.m.instanceMatrix.needsUpdate = true; } set.free.push(i); };
  const paint = (to, j, colorOf) => { to.parts.forEach((q, k) => { colorOf(q, k); q.m.setColorAt(j, _col); q.m.instanceColor.needsUpdate = true; }); };
  const like = (from, i) => (q, k) => from.parts[k].m.getColorAt(i, _col);   // 줄어들기 전 옷 그대로

  // 바닥에서 따라다니는 사람은 작게 보이니 면이 적은 모양으로
  const lite = (() => {
    const { G3, headGeo, mergeGeos, noisify } = c, cap = (r, len) => new THREE.CapsuleGeometry(r, len, 2, 6), at = (g, x, y, z) => { g.translate(x, y, z); return g; }, r = C.HEAD_R;
    const torso = new THREE.CapsuleGeometry(0.17, 0.11, 2, 8); torso.scale(1.18, 1, 0.8);
    const hair = [new THREE.SphereGeometry(r * 1.06, 10, 6, PI / 2 + 1.0, TAU - 2.0, 0, PI * 0.6), new THREE.SphereGeometry(r * 1.07, 6, 3, PI / 2 - 1.02, 2.04, 0, PI * 0.27)]; noisify(hair[0], 0.04, 31, 27); noisify(hair[1], 0.035, 29, 23);
    for (const [a, h, tilt] of [[-0.5, 0.55, 0.22], [0.48, 0.52, 0.3]]) { const g = G3.ell(0.055, 0.12, 0.045, 5, 3); g.rotateZ(tilt); g.rotateX(-0.35); hair.push(at(g, Math.sin(a) * r * 0.82, r * h, Math.cos(a) * r * 0.86)); }
    for (const sx of [-1, 1]) hair.push(at(G3.ell(0.06, 0.1, 0.09, 5, 3), sx * r * 0.93, r * 0.05, -0.02));
    return Object.assign({}, c.CROWD_GEO, {
      torso: at(torso, 0, 0.195, 0), pelvis: G3.ell(0.182, 0.12, 0.135, 8, 5), head: at(headGeo(r, 12, 9), 0, C.HEAD_UP, 0), hair: at(mergeGeos(hair), 0, C.HEAD_UP, 0),
      uarm: at(cap(0.062, 0.12), 0, -0.1, 0), farm: at(cap(0.056, 0.1), 0, -0.088, 0), hand: at(G3.sphere(0.066, 6, 4), 0, -0.035, 0), thigh: at(cap(0.083, 0.08), 0, -0.1, 0), shin: at(cap(0.073, 0.1), 0, -0.1, 0), shoe: at(G3.ell(0.078, 0.052, 0.125, 6, 4), 0, -0.03, 0.04),
    });
  })();
  const W = makeSet(MAX, lite, c.mat, c.headMat, c.out, c.parent);
  // 물총·손목·머리 위에 올라앉은 사람은 손과 같은 화면에 그린다
  const toon = (extra) => new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: c.GRAD, ...extra }), vHead = toon({ map: c.faceTex });
  vHead.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFace;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\n  vMapUv = vMapUv * vec2(${kx.toFixed(6)}, 0.5) + aFace;\n#endif`); };
  vHead.customProgramCacheKey = () => 'tiny-vm-head' + kx;
  const vOut = new THREE.MeshBasicMaterial({ color: 0x1f1a24, side: THREE.BackSide });
  vOut.onBeforeCompile = (sh) => {
    sh.uniforms.uPx = c.OUTLINE.px; sh.uniforms.uRes = c.OUTLINE.res;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uPx;\nuniform vec2 uRes;').replace('#include <project_vertex>', `#include <project_vertex>
      vec3 oN = normal;
      #ifdef USE_INSTANCING
        oN = mat3(instanceMatrix) * oN;
      #endif
      vec3 oV = normalize(normalMatrix * oN); vec2 oD = oV.xy; float oL = length(oD); oD = oL > 0.0001 ? oD / oL : vec2(0.0);
      gl_Position.xy += oD * uPx * 1.6 / uRes * gl_Position.w;`);
  };
  vOut.customProgramCacheKey = () => 'tiny-vm-out';
  const V = makeSet(RIDE, c.CROWD_GEO, toon(), vHead, vOut, vmCamera);

  const list = [], trail = []; let trailN = 0, arriveN = 0, arriveT = 0, sulk = 0, sayT = 1, pipT = 0, voT = 0, climbT = 0, lastYaw = 0, slipT = 20;
  // 달라붙는 자리: top = 내 머리 위(목말), gun = 물총과 손목. need = 이만큼 거절하면 한 자리가 더 열린다. a·b 는 흔들림(좌우·앞뒤), h 는 튀어 오름
  const slot = (need, kind, k) => ({ need, kind, k, by: null, drop: 0, a: 0, av: 0, b: 0, bv: 0, h: 0, hv: 0, seat: null, p: V3() });
  const slots = [slot(3, 'top', 0), slot(6, 'gun', 1), slot(10, 'gun', 0), slot(16, 'gun', 2), slot(24, 'gun', 3)];
  const count = () => G.kills + Math.min(10, c.linkKills * 0.25);

  // ── 소리 ──
  function pip(k, pan = 0, v = 1) {
    if (!c.ok() || c.muted()) return; const t = c.ac().currentTime; if (t < pipT) return; pipT = t + 0.022;
    if (!c.bank('pip' + k, 0.55 * v, pan * 0.5, 0.12)) c.snd.pip(k, c.outChain(0.55 * v, pan * 0.5, 0.12));
  }
  const near = (o, k = 0.07) => clamp(1.15 - Math.hypot(o.x - PL.x, o.z - PL.z) * k, 0.25, 1);
  function squeal(key, rate, pan, v, to) {   // 말하다가 목소리가 쪼그라든다
    if (!c.ok() || c.ac().currentTime < voT) return null; const h = c.playVoice(key, { rate, gain: 0.8 * v, pan, sob: 0.02 });
    if (h) { voT = c.ac().currentTime + 0.3; const r = h.src.playbackRate, t = c.ac().currentTime; r.setValueAtTime(rate, t); r.linearRampToValueAtTime(to, t + 0.5); }
    return h;
  }

  // ── 줄어들기 ──
  const spring = (h, dt) => { for (let n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n; n > 0; n--) { h.v += ((h.ts - h.s) * 780 - h.v * 25) * d; h.s += h.v * d; h.hv += ((h.th - h.h) * 780 - h.hv * 25) * d; h.h += h.hv * d; } h.s = Math.max(0.12, h.s); h.h = Math.max(0.16, h.h); };
  const shr = (p) => p.shr || (p.shr = { t: 0, k: 0, s: 1, h: 1, v: 0, hv: 0, ts: 1, th: 1, end: 0 });
  function advance(p) {
    const h = p.shr, st = STEP[h.k]; h.ts = st[1]; h.th = st[2]; h.v -= [3.2, 3.4, 3.6, 0][h.k]; if (h.k === 3) h.hv -= 5;
    pip(h.k, c.panOf(p.x, p.z), near(p));
    for (let a = rand(0, 1), n = 0; n < 4; n++, a += 1.57) for (let j = 0; j < 2; j++) c.drop(p.x + Math.sin(a) * 0.1, p.y + 0.75 * h.s + 0.1, p.z + Math.cos(a) * 0.1, Math.sin(a) * rand(1, 2.4), rand(0.4, 1.8), Math.cos(a) * rand(1, 2.4), rand(0.014, 0.034));   // 물이 짜여 나온다
    if (h.k === 2) c.puddle(p.x, p.y, p.z, rand(0.5, 0.75));
    h.k++;
  }
  // 한 발에 안 넘어간 사람도 맞은 만큼 줄어든다
  function nudge(p) { const h = shr(p); if (h.k < 2) { advance(p); h.t = STEP[h.k - 1][0]; p.vrate *= 1.14; } }
  function hit(p, how) {
    const h = shr(p); if (how === 'blast') h.t += 0.06; p.kbx *= 0.42; p.kbz *= 0.42; h.fly = p.fly; h.end = 0.62 + p.fly * 0.25; h.die = true; p.tum = null; c.face(p, 1);
    squeal(p.voiceKey, p.vrate * 1.1, c.panOf(p.x, p.z), clamp(1.2 - Math.hypot(p.x - PL.x, p.z - PL.z) * 0.07, 0.3, 1), p.vrate * 2.2);
  }
  function dying(p, dt) {   // 다 줄어들었으면 true
    const h = p.shr; h.t += dt; p.dieT += dt; while (h.k < 4 && h.t >= STEP[h.k][0]) advance(p);
    spring(h, dt); p.x += p.kbx * dt; p.z += p.kbz * dt; const k = Math.exp(-5.5 * dt); p.kbx *= k; p.kbz *= k;
    { const x = p.x - PL.x, z = p.z - PL.z, d = Math.hypot(x, z) || 1e-3, r = 0.3 + 0.55 * Math.max(h.s, h.h); if (d < r && Math.abs(p.y - PL.y) < 1.4) { const q = (r - d) * Math.min(1, 18 * dt) / d; p.x += x * q; p.z += z * q; } }   // 줄어드는 동안 내 눈앞을 덮지 않게 비켜난다
    c.collide(p, 0.08 + 0.2 * h.s);
    p.y = approach(p.y, c.floorAt(p.x, p.z, p.y), 14, dt); p.yaw = turn(p.yaw, Math.atan2(PL.x - p.x, PL.z - p.z), 8, dt);
    if (h.t < h.end) return false;
    const t = make(p.x, p.y, p.z, p.yaw, like(CA, p.i), p.voiceKey); if (t) { t.pose.set(p.pose); t.pose[P.RP] = t.pose[P.RR] = t.pose[P.LIFT] = 0; t.lamb = !!p.lamb; t.lie = p.kind === 2; }
    return true;
  }
  function scale(p) {   // 군중 뼈대 크기: 줄어드는 중인 사람만 작게
    const h = p.shr; if (!h) { CR.root.scale.setScalar(1); CR.neck.scale.setScalar(1); return 1; }
    const q = clamp(h.v * 0.035, -0.35, 0.35), sy = h.s * (1 + q), sx = h.s * (1 - q * 0.6); CR.root.scale.set(sx, sy, sx); CR.neck.scale.set(h.h / sx, h.h / sy, h.h / sx); return h.s;
  }
  function shrinkPose(p, t, o) {
    const h = p.shr, w = clamp(1.3 - h.t * 1.7, 0.15, 1);
    if (p.kind === 2) { o[P.LSX] = -1.5 + Math.sin(t * 37 + p.seed) * 0.6 * w; o[P.RSX] = -1.5 + Math.cos(t * 41 + p.seed) * 0.6 * w; o[P.LHX] = -0.4 * w * Math.abs(Math.sin(t * 29)); o[P.RHX] = -0.4 * w * Math.abs(Math.cos(t * 29)); o[P.HX] = 0.3; return; }
    o.fill(0); o[P.HY] = C.HIP_Y - 0.03; o[P.LKX] = o[P.RKX] = 0.35; o[P.LHX] = o[P.RHX] = -0.2; o[P.LHZ] = 0.12; o[P.RHZ] = -0.12;
    o[P.LSX] = -2.2 + Math.sin(t * 37 + p.seed) * 0.5 * w; o[P.RSX] = -2.2 + Math.cos(t * 41 + p.seed) * 0.5 * w; o[P.LSZ] = 0.45; o[P.RSZ] = -0.45; o[P.LEX] = o[P.REX] = -0.4;
    o[P.SX] = -0.12 + Math.sin(t * 33) * 0.1 * w; o[P.HX] = -0.2; o[P.RR] = Math.sin(t * 46 + p.seed) * 0.09 * w;
    const u = clamp(h.t / h.end); o[P.LIFT] = h.fly * Math.sin(u * PI) + 0.1 * Math.abs(Math.sin(h.t * 24)) * w * h.s; if (h.fly > 0.2) o[P.RP] = (p.back ? -1 : 1) * TAU * ease(u);
  }

  // ── 조그매진 사람 ──
  function drop(t) { give(W, t.i); if (t.v >= 0) give(V, t.v); if (t.slot) t.slot.by = null; const k = list.indexOf(t); if (k >= 0) list.splice(k, 1); }
  function make(x, y, z, yaw, colorOf, key) {
    let i = take(W);
    if (i < 0) { let far = null, fd = 0; for (const t of list) if (!t.slot && t.st !== 'bomb') { const d = Math.hypot(t.x - PL.x, t.z - PL.z) + Math.abs(t.y - PL.y) * 3; if (d > fd) { fd = d; far = t; } } if (!far) return null; drop(far); i = take(W); }   // 자리가 없으면 가장 멀리 떨어진 사람이 내준다
    paint(W, i, colorOf);
    const t = { i, v: -1, x, y, z, vx: 0, vz: 0, vy: 0, yaw, st: 'daze', t: 0, phase: rand(0, TAU), seed: rand(0, 100), jx: rand(-0.09, 0.09), jz: rand(-0.09, 0.09), spd: 0, hop: 0, tum: 0, s: S, ls: 1, ld: 0, slot: null, cl: 1, pk: 0, pkOn: false, pkT: 0, said: false, cd: 0, los: true, losT: rand(0, 0.3), ti: trailN, lost: 0, pose: new Float32Array(NPOSE), tgt: new Float32Array(NPOSE), f: -1, voiceKey: key || pick(c.voices), vrate: rand(1.8, 2.15), vo: null, lamb: false, lie: false, r: null };
    face(t, 0); list.push(t); return t;
  }
  function face(t, f) {
    if (t.f === f) return; t.f = f; W.aFace.setXY(t.i, FACE_OFF[f][0], FACE_OFF[f][1]); W.aFace.needsUpdate = true;
    if (t.v >= 0) { V.aFace.setXY(t.v, FACE_OFF[f][0], FACE_OFF[f][1]); V.aFace.needsUpdate = true; }
  }
  function clear() {
    for (const t of list) if (t.vo) t.vo.stop(0.05);
    for (const set of [W, V]) { for (const q of set.parts) { for (let i = 0; i < set.max; i++) q.m.setMatrixAt(i, _zero); q.m.instanceMatrix.needsUpdate = true; } set.free.length = 0; setCount(set, 0); }
    for (const s of slots) Object.assign(s, { by: null, drop: 0, a: 0, av: 0, b: 0, bv: 0, h: 0, hv: 0 });
    list.length = trail.length = 0; trailN = arriveN = 0; sulk = 0; climbT = 1.2; lastYaw = PL.yaw;
  }
  // 바깥에서 따라 들어온 사람들
  function arrive(n) { arriveN = Math.min(14, n | 0); arriveT = 0.5; }
  function newcomer() {
    const cols = {}; for (const k in c.CROWD_COLORS) cols[k] = pick(c.CROWD_COLORS[k]);
    const a = PL.yaw + rand(-0.7, 0.7), o = { x: PL.x + Math.sin(a) * 0.45, y: PL.y, z: PL.z + Math.cos(a) * 0.45 }; c.collide(o, 0.12);
    const t = make(o.x, PL.y, o.z, PL.yaw + PI, (q) => _col.set(cols[q.kind] || '#ffffff')); if (t) t.st = 'run';
  }
  function settle() {
    for (const s of slots) { if (s.by || s.need > count() || (s.kind === 'gun' && !c.seat(s.k))) continue; newcomer(); const t = list[list.length - 1]; if (!t || t.slot) return; s.by = t; t.slot = s; mount(t, s); t.t = 1; t.cl = 1; s.a = s.av = s.hv = 0; }
  }
  function fling(t, vx, vy, vz) { t.st = 'air'; t.t = 0; t.vx = vx; t.vy = vy; t.vz = vz; t.cd = 1.1; face(t, 1); }

  // ── 물총 위·화면 위 ──
  function toWorld(v, depth, out) {   // 손 화면의 점 → 같은 곳에 보이는 바깥 화면의 점
    const a = Math.tan(vmCamera.fov * PI / 360) * -v.z, b = Math.tan(camera.fov * PI / 360) * depth;
    return out.set(v.x / a / vmCamera.aspect * camera.aspect * b, v.y / a * b, -depth).applyMatrix4(camera.matrixWorld);
  }
  const tallOf = () => clamp((vmCamera.aspect - 0.55) / 0.9), seatScale = () => lerp(0.047, 0.056, tallOf());
  function seatView(k, out) { const q = c.seat(k); if (!q) return null; q.g.updateWorldMatrix(true, false); return out.set(q.x, q.y, q.z).applyMatrix4(q.g.matrixWorld); }
  // 물총 위에서 손목으로 폴짝 내려와 소매 위를 걸어 내 몸 쪽으로 오는 길 (k 0..1)
  const _dir = V3(), _nor = V3(), _pos = V3(), CLIMB = 1.5, JUMP = 0.2;
  function armView(k, out) {
    const a = c.arm(); if (!a) return null; a.g.updateWorldMatrix(true, false);
    _dir.set(a.d[0], a.d[1], a.d[2]).normalize(); _nor.set(0, 1, 0).addScaledVector(_dir, -_dir.y).normalize();
    out.set(a.o[0], a.o[1], a.o[2]).addScaledVector(_dir, lerp(0.004, 0.235, clamp((k - JUMP) / (1 - JUMP)))).addScaledVector(_nor, 0.05);
    if (k < JUMP) { const q = k / JUMP; out.set(lerp(a.s[0], out.x, q), lerp(a.s[1], out.y, q * q) + 0.045 * Math.sin(q * PI), lerp(a.s[2], out.z, q)); }
    return out.applyMatrix4(a.g.matrixWorld);
  }
  function unleap(t) { if (t.slot) t.slot.by = null; t.slot = null; t.ls = 1; if (t.st === 'leap') t.st = 'run'; }   // 올라타려다 그만둔다
  function mount(t, s) {   // 다 올라왔다: 바깥 화면에서 손 화면으로 옮긴다
    const i = take(V); if (i < 0) { s.by = null; t.slot = null; t.st = 'run'; return; }
    paint(V, i, like(W, t.i)); t.v = i; t.st = 'ride'; t.t = 0; t.ls = 1; t.cl = s.kind === 'top' && c.arm() ? 0 : 1; t.pk = 0; t.pkOn = false; t.pkT = 0.9; t.f = -1; face(t, s.kind === 'top' ? 0 : 2); for (const q of W.parts) q.m.setMatrixAt(t.i, _zero);
    s.a = rand(-0.3, 0.3); s.av = s.b = s.bv = 0; s.h = 0; s.hv = 0.6; pip(4, s.kind === 'top' ? 0 : s.k ? -0.5 : 0.5, 0.8);
  }
  const s2 = (s) => { s.a = rand(-0.2, 0.2); s.av = s.b = s.bv = 0; };
  function letGo(t, vx, vy, vz) {
    const s = t.slot; toWorld(s.p, 0.8, _v); if (t.v >= 0) give(V, t.v); t.v = -1; s.by = null; t.slot = null;
    t.x = _v.x; t.z = _v.z; t.y = Math.max(PL.y + 0.05, _v.y - 0.3); c.collide(t, 0.12); t.pose[P.LIFT] = 0; fling(t, vx, vy, vz); t.cd = 1.6; pip(4, c.panOf(t.x, t.z), 0.7);
    if (!t.vo || t.vo.stopped) t.vo = squeal(t.voiceKey, t.vrate, c.panOf(t.x, t.z), 0.55, t.vrate * 1.5);
  }
  const lateral = () => { const q = rand(-1, 1), a = PL.yaw, k = rand(0.8, 1.6); return [Math.cos(a) * q - Math.sin(a) * k, -Math.sin(a) * q - Math.cos(a) * k]; };
  function refuse() { sulk = 3; for (const s of slots) if (s.by) { if (s.by.st === 'leap') unleap(s.by); else s.drop = rand(0.25, 0.75); } }   // 「싫어.」 우수수 떨어지고 시무룩
  function kick(k = 1) { for (const s of slots) if (s.by) { if (s.kind === 'gun') { s.hv += 0.9 * k; s.bv -= 5 * k; } else s.bv += 1.6 * k; } }   // 쏠 때마다 들썩

  // ── 물줄기·물풍선에 맞은 조그만 사람: 한 번 더 줄고 통통 튄다 ──
  function shot(o, d, maxT, power, pad = 0) {
    let best = null, bt = maxT;
    for (const t of list) { if (t.st === 'ride' || t.st === 'leap' || t.st === 'bomb') continue; const h = 0.85 * t.s, r = 0.75 * t.s + pad, x = o.x - t.x, y = o.y - (t.y + t.hop + h), z = o.z - t.z, b = x * d.x + y * d.y + z * d.z, q = b * b - (x * x + y * y + z * z - r * r); if (q < 0) continue; const k = -b - Math.sqrt(q); if (k > 0.2 && k < bt) { bt = k; best = t; } }
    if (!best) return false; const t = best;
    if (t.s > 0.14) { t.s = Math.max(0.13, t.s * 0.74); t.vrate = Math.min(2.9, t.vrate * 1.14); }
    for (let n = 0; n < 7; n++) c.drop(t.x, t.y + 0.25, t.z, d.x * 1.5 + rand(-1.2, 1.2), rand(0.6, 2.4), d.z * 1.5 + rand(-1.2, 1.2), rand(0.014, 0.034));
    fling(t, d.x * 2.6 * power + rand(-0.6, 0.6), rand(2.6, 3.8), d.z * 2.6 * power + rand(-0.6, 0.6)); pip(3, c.panOf(t.x, t.z), near(t)); return true;
  }
  function blast(x, y, z) { for (const t of list) { if (t.st === 'ride') continue; const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz, t.y - y); if (d > 4.6) continue; const k = 1 - d / 6, L = Math.hypot(dx, dz) || 1; if (t.st === 'leap') unleap(t); t.r = null; fling(t, dx / L * 6 * k + rand(-1, 1), rand(4.5, 7) * k + 1, dz / L * 6 * k + rand(-1, 1)); } }
  function board(r) { const on = slots.filter((q) => q.kind === 'gun' && q.by && q.by.st === 'ride'), s = on.find((q) => !q.k) || on[0], t = s && s.by; if (!t) return; give(V, t.v); t.v = -1; s.by = null; t.slot = null; t.st = 'bomb'; t.r = r; t.t = 0; face(t, 1); climbT = 0.6; }   // 물풍선을 타고 간다

  // ── 매 프레임: 움직임 ──
  function tick(dt) {
    for (const p of live) if (p.shr && p.state !== 'dying') spring(p.shr, dt);
    const w = wrap(PL.yaw - lastYaw) / Math.max(dt, 0.001); lastYaw = PL.yaw; const mv = Math.hypot(PL.vx, PL.vz);
    const last = trail[(trailN - 1) & 63]; if (!last || Math.hypot(PL.x - last.x, PL.z - last.z) > 0.35 || Math.abs(PL.y - last.y) > 0.4) trail[trailN++ & 63] = { x: PL.x, y: PL.y, z: PL.z };
    if (arriveN > 0 && G.state === 'play' && (arriveT -= dt) <= 0) { arriveT = 0.14; arriveN--; newcomer(); }
    if (sulk > 0) sulk -= dt; climbT -= dt;
    // 올라앉은 사람의 흔들림
    for (const s of slots) {
      if (s.drop > 0 && (s.drop -= dt) <= 0) { s.drop = 0; if (s.by && s.by.st === 'ride') { const [x, z] = lateral(); letGo(s.by, x, rand(0.2, 1.4), z); } }
      const top = s.kind === 'top', to = clamp(-w * (top ? (lensOn ? 0.03 : 0.1) : 0.05), -0.9, 0.9);   // 조준경으로 볼 때는 조금만 흔들린다
      s.av += ((to - s.a) * (top ? 46 : 90) - s.av * (top ? 3.2 : 8)) * dt; s.a = clamp(s.a + s.av * dt, -1.1, 1.1);
      s.bv += (-s.b * (top ? 60 : 130) - s.bv * (top ? 4 : 10)) * dt; s.b = clamp(s.b + s.bv * dt, -0.7, 0.7);
      s.hv -= 9 * dt; s.h += s.hv * dt; if (s.h < 0) { s.h = 0; s.hv = s.hv < -0.5 ? -s.hv * 0.35 : 0; }
      if (top && s.by && s.by.st === 'ride' && s.by.cl >= 1 && s.by.t > 0.6 && Math.abs(s.a) > 0.72 && G.state === 'play') { const k = Math.sign(s.a) * 2.2; letGo(s.by, Math.cos(PL.yaw) * k, 0.6, -Math.sin(PL.yaw) * k); climbT = Math.max(climbT, 1.2); }   // 휙 돌면 떨어져 나간다
    }
    // 가끔은 힘이 빠져서 미끄러진다
    if (G.state === 'play' && (slipT -= dt) <= 0) { slipT = rand(16, 28); const r = slots.filter((s) => s.kind === 'top' && s.by && s.by.st === 'ride' && s.by.cl >= 1 && s.by.t > 5); if (r.length) { const [x, z] = lateral(); letGo(pick(r).by, x * 0.6, 0, z * 0.6); climbT = 1.6; } }
    const fx = -Math.sin(PL.yaw), fz = -Math.cos(PL.yaw);
    // 빈자리 채우기: 앞에 있는 사람 중 가까운 사람부터 뛰어오른다
    if (climbT <= 0 && !(sulk > 0) && G.state === 'play' && !c.busy()) for (const s of slots) {
      if (s.by || s.need > count() || (s.kind === 'gun' ? !c.seat(s.k) : !c.arm())) continue;
      let best = null, bd = 2.9; for (const t of list) if (!t.slot && t.st === 'run' && t.cd <= 0 && !t.lie && Math.abs(t.y - PL.y) < 0.9 && (t.x - PL.x) * fx + (t.z - PL.z) * fz > 0.6) { const d = Math.hypot(t.x - PL.x, t.z - PL.z); if (d < bd) { bd = d; best = t; } }
      if (best) { s.by = best; best.slot = s; best.st = 'leap'; best.t = 0; best.fx = best.x; best.fy = best.y; best.fz = best.z; best.ld = 0; climbT = 0.55; pip(4, c.panOf(best.x, best.z), 0.6); } break;
    }
    // 화면 아래에 막 들어오는 자리부터 부채꼴로 모인다
    const lead = 0.42, front = clamp((PL.eye - PL.y - 0.05) / Math.tan(clamp(camera.fov * PI / 360 - PL.pitch, 0.25, 1.4)), 0.95, 2.5) + 0.1;
    const n = list.length; let g = 0;
    for (let a = 0; a < n; a++) {
      const t = list[a]; t.t += dt; if (t.cd > 0) t.cd -= dt;
      if (t.st === 'ride') {
        if (t.slot.kind !== 'top') continue;
        if (t.cl < 1) {
          const k0 = t.cl; t.cl = c.arm() ? Math.min(1, t.cl + (t.t < 0.22 ? 0.0001 : dt / CLIMB)) : 1; if (((k0 * 36 / PI) | 0) !== ((t.cl * 36 / PI) | 0)) pip(4, -0.4, 0.26);
          if (t.cl >= 1) { t.t = -0.22; s2(t.slot); }
        } else if (G.state === 'play' && (t.pkT -= dt) <= 0) { t.pkOn = !t.pkOn; t.said = false; t.pkT = t.pkOn ? rand(1.6, 2.3) : rand(4, 7.5); if (t.pkOn) { pip(4, 0, 0.5); sayT = Math.min(sayT, 0.25); } }
        t.pk = approach(t.pk, t.pkOn ? 1 : 0, 9, dt); continue;
      }
      if (t.st === 'leap') {
        const v = t.slot.kind === 'top' ? armView(0, _v) : seatView(t.slot.k, _v); if (!v) { unleap(t); continue; }   // 물총 위에 보이는 바로 그 자리로 폴짝
        if (!t.ld) { toWorld(v, 1.5, _w); t.ld = c.losClear(PL.x, PL.eye, PL.z, _w.x, _w.y, _w.z) ? 1.5 : 0.7; }
        const k = clamp(t.t / 0.36), q = ease(k), m = seatScale() * Math.tan(camera.fov * PI / 360) * t.ld / (Math.tan(vmCamera.fov * PI / 360) * -v.z); toWorld(v, t.ld, _w);
        t.ls = lerp(1, m / t.s, q); t.x = lerp(t.fx, _w.x, q); t.z = lerp(t.fz, _w.z, q); t.y = lerp(t.fy, _w.y - (C.HIP_Y - 0.1) * m, q) + Math.sin(k * PI) * 0.22;
        t.yaw = turn(t.yaw, Math.atan2(PL.x - t.x, PL.z - t.z), 14, dt); if (k >= 1) mount(t, t.slot); continue;
      }
      if (t.st === 'bomb') { const r = t.r; if (!r || !c.rockets.includes(r)) { t.r = null; const [x, z] = lateral(); fling(t, -x * 1.4, rand(4, 6), -z * 1.4); continue; } t.x = r.x; t.y = r.y - 0.05; t.z = r.z; t.yaw = Math.atan2(-r.vx, -r.vz); continue; }
      const floor = c.floorAt(t.x, t.z, t.y);
      if (t.st === 'air') {
        t.vy -= 13 * dt; t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt; t.tum += dt * 13; c.collide(t, 0.12);
        const f = c.floorAt(t.x, t.z, t.y); if (t.y <= f) { t.y = f; if (t.vy < -1.6) { t.vy *= -0.45; t.vx *= 0.6; t.vz *= 0.6; pip(4, c.panOf(t.x, t.z), 0.45 * near(t)); } else { t.st = 'run'; t.vy = t.tum = 0; t.cd = Math.max(t.cd, 0.7); face(t, 0); } }
        continue;
      }
      const dx = PL.x - t.x, dz = PL.z - t.z, d = Math.hypot(dx, dz) || 0.001, dy = PL.y - t.y;
      if (t.st === 'daze') { if (t.t > 0.45 + (t.seed % 1) * 0.25) t.st = 'run'; t.y = approach(t.y, floor, 16, dt); continue; }
      if (mv > 1.7 && d < 0.42 && Math.abs(dy) < 0.5 && t.cd <= 0) { const s = Math.random() < 0.5 ? 1 : -1; fling(t, PL.vx * 1.25 + s * PL.vz * 0.35, rand(2.6, 4.2), PL.vz * 1.25 - s * PL.vx * 0.35); pip(4, c.panOf(t.x, t.z), 0.6); continue; }   // 내가 걸어가다 건드리면 공처럼 튕긴다
      if ((t.losT -= dt) <= 0) { t.losT = rand(0.18, 0.32); t.los = d < 7 && Math.abs(dy) < 1 && c.losClear(t.x, t.y + 0.35, t.z, PL.x, PL.eye - 0.5, PL.z); }
      let tx, tz, top;
      if (t.los) {
        let r = 0, m = 4, k = g++; while (k >= m) { k -= m; m++; r++; }
        const u = front + r * 0.3 + t.jz, v = (k - (m - 1) / 2) * 0.32 + t.jx; tx = PL.x + fx * u - fz * v + PL.vx * lead; tz = PL.z + fz * u + fx * v + PL.vz * lead; t.ti = trailN; t.lost = 0; top = 2.7 + clamp(d - 1.5, 0, 3) * 1.1 + mv * 0.6;
      } else {
        // 안 보이면 내가 지나온 길을 되짚어 온다. 너무 뒤처지면 바로 뒤에서 다시 나타난다
        if (t.ti >= trailN || trailN - t.ti > 60) { let b = 1e9; t.ti = trailN; for (let i = Math.max(0, trailN - 60); i < trailN; i++) { const q = trail[i & 63], e = Math.hypot(q.x - t.x, q.z - t.z) + Math.abs(q.y - t.y) * 3; if (e < b) { b = e; t.ti = i; } } }
        const q = t.ti < trailN ? trail[t.ti & 63] : PL; tx = q.x; tz = q.z; if (Math.hypot(tx - t.x, tz - t.z) < 0.45 && t.ti < trailN) t.ti++; t.lost += dt; top = 4.6;
        if (t.lost > 3.2 || trailN - t.ti > 24) { const b = trail[Math.max(0, trailN - 5) & 63]; if (b && !c.inView(b.x, b.z)) { t.x = b.x + t.jx; t.z = b.z + t.jz; t.y = c.floorAt(t.x, t.z, b.y); t.ti = trailN; t.lost = 0; t.losT = 0; t.vx = t.vz = 0; continue; } t.lost = 2.4; }
      }
      const wx = tx - t.x, wz = tz - t.z, wd = Math.hypot(wx, wz) || 0.001, sp = sulk > 0 ? 0 : Math.min(top, wd * 5);
      let sx = 0, sz = 0;
      for (let b = 0; b < n; b++) { const q = list[b]; if (b === a || q.slot || Math.abs(q.y - t.y) > 0.25) continue; const ex = t.x - q.x, ez = t.z - q.z, e2 = ex * ex + ez * ez; if (e2 < 0.044 && e2 > 1e-7) { const e = Math.sqrt(e2), f = (0.21 - e) / 0.21; sx += ex / e * f; sz += ez / e * f; } }
      if (d < 0.45) { sx -= dx / d * 1.4; sz -= dz / d * 1.4; }
      t.vx = approach(t.vx, wx / wd * sp + sx * 1.9, 9, dt); t.vz = approach(t.vz, wz / wd * sp + sz * 1.9, 9, dt); t.x += t.vx * dt; t.z += t.vz * dt; c.collide(t, 0.11);
      t.y = approach(t.y, c.floorAt(t.x, t.z, t.y), 18, dt); t.spd = Math.hypot(t.vx, t.vz); t.phase += t.spd * dt * (t.lie ? 4 : 17);
      t.yaw = turn(t.yaw, t.spd > 0.9 && wd > 0.5 ? Math.atan2(t.vx, t.vz) : Math.atan2(dx, dz), 12, dt);
    }
    // 조그만 목소리
    if ((sayT -= dt) <= 0 && G.state === 'play') {
      sayT = rand(0.5, 1.1); const l = list.filter((t) => t.st === 'ride' || (t.st === 'run' && t.los && Math.hypot(t.x - PL.x, t.z - PL.z) < 4.5));
      if (l.length) { const e = slots[0].by, t = e && e.st === 'ride' && e.pkOn && !e.said ? (e.said = true, e) : pick(l); let on = 0; for (const q of list) if (q.vo && !q.vo.stopped) on++; if (on < 2) t.vo = c.playVoice(t.voiceKey, { rate: t.vrate, gain: t.st === 'ride' ? 0.46 : 0.36, pan: t.st === 'ride' ? (t.slot.kind === 'top' ? 0 : t.slot.k ? -0.5 : 0.5) : c.panOf(t.x, t.z), sob: 0.02 }); }
    }
  }

  // ── 몸짓 ──
  function poseOf(t, o) {
    o.fill(0); const T = G.t, sd = t.seed, s = Math.sin(t.phase), k = Math.cos(t.phase); o[P.HY] = C.HIP_Y;
    if (t.st === 'ride') {
      const q = t.slot, wave = Math.sin(T * 9 + sd);
      if (q.kind === 'top' && t.cl < 1) {   // 두 팔 벌리고 뒤뚱뒤뚱, 나를 쳐다보면서 온다
        if (t.cl < JUMP) { const j = clamp(t.cl * 40); o[P.LSX] = o[P.RSX] = lerp(-2.7, -1.2, j); o[P.LSZ] = lerp(0.3, 1.3, j); o[P.RSZ] = -o[P.LSZ]; o[P.LHX] = o[P.RHX] = -0.7 * j; o[P.LKX] = o[P.RKX] = 1.1 * j; o[P.HX] = -0.35; return; }
        const g = Math.sin(t.cl * 36), h = Math.cos(t.cl * 36); o[P.HY] = C.HIP_Y - 0.03 * Math.abs(h); o[P.LHX] = -0.55 * g; o[P.RHX] = 0.55 * g; o[P.LKX] = 0.15 + 0.7 * Math.max(0, h); o[P.RKX] = 0.15 + 0.7 * Math.max(0, -h);
        o[P.LSX] = o[P.RSX] = -0.35; o[P.LSZ] = 1.45 + 0.35 * g; o[P.RSZ] = -1.45 + 0.35 * g; o[P.HX] = -0.5; o[P.HZ] = -0.14 * g; return;
      }
      if (q.kind === 'top') {   // 내 머리 위에 걸터앉아 다리를 달랑거리다가, 고개를 숙여 두 다리 사이로 내 얼굴을 본다
        const k = t.pk, sw = Math.sin(T * 5.4 + sd) * lerp(0.36, 0.24, k), b = q.b * 1.5; o[P.LHX] = o[P.RHX] = -1.28; o[P.LHZ] = lerp(0.36, 1.22, k); o[P.RHZ] = -o[P.LHZ]; o[P.LKX] = clamp(1.25 + sw + b, 0, 2.2); o[P.RKX] = clamp(1.25 - sw + b, 0, 2.2);
        o[P.SX] = lerp(0.15, 2.86, k); o[P.SZ] = 0.07 * Math.sin(T * 1.8 + sd) * k; o[P.HX] = lerp(0, -0.12, k); o[P.HZ] = 0.17 * Math.sin(T * 2.3 + sd) * k;
        o[P.LSX] = lerp(-0.4, -2.9 + 0.22 * wave, k); o[P.RSX] = lerp(-0.4, -2.9 - 0.22 * wave, k); o[P.LSZ] = lerp(0.2, 0.3, k); o[P.RSZ] = -o[P.LSZ]; return;
      }
      const up = clamp(Math.sin(T * 0.8 + sd * 2) * 3 + 1.2);   // 물통 위에 걸터앉아 손을 흔들다가, 쏠 때는 꽉 붙든다
      o[P.LHX] = o[P.RHX] = -1.0; o[P.LHZ] = 0.75; o[P.RHZ] = -0.75; o[P.LKX] = 1.1 + 0.25 * Math.sin(T * 7 + sd); o[P.RKX] = 1.1 - 0.25 * Math.sin(T * 7 + sd); o[P.SX] = 0.1 + q.b * 0.8; o[P.HX] = -0.12 + 0.08 * Math.sin(T * 3 + sd); o[P.HZ] = 0.16 * Math.sin(T * 2.3 + sd);
      const h = clamp(Math.abs(q.b) * 4 + q.h * 12), a = lerp(lerp(-0.7, -2.65, up), -2.9, h); o[P.LSX] = a + 0.3 * Math.sin(T * 11 + sd) * up; o[P.RSX] = a - 0.3 * Math.sin(T * 11 + sd) * up; o[P.LSZ] = lerp(0.35, 0.5, up); o[P.RSZ] = -o[P.LSZ]; return;
    }
    if (t.st === 'daze') { o[P.HW] = Math.sin(t.t * 14) * 0.6; o[P.LSX] = o[P.RSX] = -0.9; o[P.LEX] = o[P.REX] = -0.9; o[P.HX] = 0.25; return; }
    if (t.st === 'air' || t.st === 'leap') { const a = t.st === 'leap' ? -2.7 : -1.6; o[P.LSX] = o[P.RSX] = a; o[P.LSZ] = t.st === 'leap' ? 0.3 : 1.2; o[P.RSZ] = -o[P.LSZ]; o[P.LHX] = o[P.RHX] = -0.9; o[P.LKX] = o[P.RKX] = 1.2; return; }
    if (t.st === 'bomb') { o[P.LHX] = o[P.RHX] = -1.2; o[P.LHZ] = 0.8; o[P.RHZ] = -0.8; o[P.LKX] = o[P.RKX] = 1.3; o[P.LSX] = -2.8 + 0.3 * Math.sin(T * 24); o[P.RSX] = -2.8 - 0.3 * Math.sin(T * 24); o[P.LSZ] = 0.4; o[P.RSZ] = -0.4; o[P.HX] = -0.2; return; }
    if (sulk > 0) { o[P.HX] = 0.6; o[P.SX] = 0.22; o[P.LSX] = o[P.RSX] = -0.12; o[P.LSZ] = 0.06; o[P.RSZ] = -0.06; t.hop = 0; return; }   // 시무룩
    const g = clamp(t.spd / 1.6), beg = 1 - clamp(t.spd / 1.1), up = clamp((Math.atan2(PL.eye - t.y - 0.4, Math.hypot(PL.x - t.x, PL.z - t.z)) - 0.1), 0, 0.85);
    o[P.HY] = C.HIP_Y - Math.abs(k) * 0.05 * g; o[P.SX] = 0.3 * g - 0.12 * beg; o[P.LHX] = -s * g; o[P.RHX] = s * g; o[P.LKX] = Math.max(0, k) * 1.3 * g + 0.05; o[P.RKX] = Math.max(0, -k) * 1.3 * g + 0.05;
    o[P.LSX] = lerp(-1.7 + s * 0.3, -2.75 + Math.sin(T * 13 + sd) * 0.25, beg); o[P.RSX] = lerp(-1.7 - s * 0.3, -2.75 - Math.sin(T * 13 + sd) * 0.25, beg); o[P.LSZ] = lerp(0.12, 0.3, beg); o[P.RSZ] = -o[P.LSZ];
    o[P.HX] = -0.35 * g - up * beg; o[P.RR] = s * 0.16 * g; t.hop = Math.max(0, Math.sin(T * 9 + sd)) * 0.09 * beg;
  }
  function liePose(t, o) {   // 누워서 오던 사람은 조그매져도 누워서 온다
    o.fill(0); o[P.HY] = C.HIP_Y; o[P.RP] = -PI / 2 + 0.24; o[P.LSX] = o[P.RSX] = 0.34; o[P.LSZ] = 0.2; o[P.RSZ] = -0.2; o[P.HX] = 0.62; o[P.HW] = 0.2 * Math.sin(G.t * 1.3 + t.seed); o[P.LHZ] = 0.07; o[P.RHZ] = -0.07; o[P.LKX] = 0.1 * Math.abs(Math.sin(t.phase)); t.hop = 0;
  }

  // ── 매 프레임: 그리기 (손 움직임이 정해진 다음) ──
  let lensOn = 0;
  function rideMatrix(t, s, out) {
    const hh = Math.tan(vmCamera.fov * PI / 360), as = vmCamera.aspect, tall = clamp((as - 0.55) / 0.9), e = clamp(t.t / 0.42), pop = 1 + Math.sin(e * PI) * 0.12;
    if (s.kind === 'top' && t.cl < 1) {   // 물총에서 손목으로 내려와 소매 위를 걸어온다
      if (!armView(t.cl, _pos)) { out.copy(_zero); return; }
      const w = clamp((t.cl - JUMP) / 0.12); _q.setFromEuler(_e.set(0, lerp(0, -0.42, w), 0.1 * Math.sin(t.cl * 36) * w, 'YXZ')); out.compose(_pos, _q, _w.setScalar(seatScale() * 1.15)); return;
    }
    if (s.kind === 'top') {   // 화면 위쪽 모서리가 내 이마: 엉덩이는 화면 밖, 두 다리만 내려온다
      const H = hh * 0.5, f = clamp(t.t / 0.36), back = 1 + 2.2 * Math.pow(f - 1, 3) + 1.2 * Math.pow(f - 1, 2); let sc = H * lerp(0.42, 0.6, tall), x = lerp(0, -0.34, tall) * H * as, y = H;   // 넓은 화면에서는 가운데 글상자와 길 안내 화살표를 비켜 앉는다
      if (lensOn) { const R = H * lensOn; sc = Math.min(R, H) * 0.5; x = lerp(0.08, -0.6, tall) * Math.min(R, H * as); y = Math.min(H, Math.sqrt(R * R - x * x)); } else y += Math.sin(PL.bob * 2) * 0.012 * PL.bobAmt * H;
      if (t.t < 0) { out.copy(_zero); return; }
      _q.setFromEuler(_e.set(0, 0, s.a * 0.9 + Math.sin(PL.bob) * 0.05 * PL.bobAmt, 'XYZ')); _q2.setFromEuler(_e.set(0, PI, 0));   // 나와 같은 쪽을 보고 앉는다
      out.compose(_v.set(x, y + ((1 - back) * 0.6 + s.h * 0.5 + 0.06) * sc, -0.5), _q.multiply(_q2), _w.setScalar(sc)).multiply(_m2.makeTranslation(0, -C.HIP_Y, 0)); return;
    }
    const q = c.seat(s.k); if (!q) { out.copy(_zero); return; }
    const sc = seatScale() * (q.s || 1) * pop; if (!s.seat) s.seat = V3().set(q.x, q.y, q.z); s.seat.y = approach(s.seat.y, q.y, 22, dtNow); s.seat.x = q.x; s.seat.z = q.z;
    q.g.updateWorldMatrix(true, false); _q.setFromEuler(_e.set(s.b * 0.9, q.yaw || 0, s.a * 0.6, 'YXZ'));
    out.compose(_v.copy(s.seat).add(_w.set(0, s.h * 0.35, 0)), _q, _w.setScalar(sc)).premultiply(q.g.matrixWorld).multiply(_m2.makeTranslation(0, -(C.HIP_Y - 0.1), 0));
  }
  let dtNow = 0.016;
  function draw(dt) {
    if (!list.length) return; dtNow = dt; let ride = false;
    const lens = c.lens ? c.lens() : 0; if (!!lens !== !!lensOn) for (const q of slots) if (q.kind === 'top' && q.by && q.by.st === 'ride') { q.by.cl = 1; q.by.t = Math.min(q.by.t, 0); q.by.pkOn = false; q.by.pk = 0; q.by.pkT = Math.max(q.by.pkT, 1.2); } lensOn = lens;
    for (const t of list) {
      if (t.lie && (t.st === 'run' || t.st === 'daze')) liePose(t, t.tgt); else poseOf(t, t.tgt);
      for (let i = 0; i < NPOSE; i++) t.pose[i] = approach(t.pose[i], t.tgt[i], 22, dt);
      CR.neck.scale.setScalar(HS);
      if (t.st === 'ride') {
        ride = true; CR.root.scale.setScalar(1); t.pose[P.LIFT] = t.pose[P.RP] = t.pose[P.RR] = 0; applyRig(CR, t.pose, 0, 0, 0, 0); rideMatrix(t, t.slot, _m);
        for (const q of V.parts) q.m.setMatrixAt(t.v, q.name === 'lamb' && !t.lamb ? _zero : _m2.multiplyMatrices(_m, CR[q.node].matrixWorld));
        t.slot.p.set(0, C.HEAD_UP, 0).applyMatrix4(CR.neck.matrixWorld).applyMatrix4(_m); face(t, t.vo && !t.vo.stopped && Math.sin(G.t * 24 + t.seed) > -0.2 ? 1 : t.cl < 1 ? 0 : 2); continue;
      }
      CR.root.scale.setScalar(t.s * t.ls); t.pose[P.LIFT] = t.hop; if (t.st === 'air') t.pose[P.RP] = t.tum; else if (!t.lie) t.pose[P.RP] = 0; if (t.st !== 'run') t.hop = 0;
      const l = t.lie && t.st !== 'air' ? 0.7 * t.s : 0; applyRig(CR, t.pose, t.x + Math.sin(t.yaw) * l, t.y, t.z + Math.cos(t.yaw) * l, t.yaw);
      for (const q of W.parts) q.m.setMatrixAt(t.i, q.name === 'lamb' && !t.lamb ? _zero : CR[q.node].matrixWorld);
      if (t.st !== 'air' && t.st !== 'bomb') face(t, t.vo && !t.vo.stopped && Math.sin(G.t * 24 + t.seed) > -0.2 ? 1 : 0);
    }
    CR.root.scale.setScalar(1); CR.neck.scale.setScalar(1);
    for (const q of W.parts) q.m.instanceMatrix.needsUpdate = true; if (ride) for (const q of V.parts) q.m.instanceMatrix.needsUpdate = true;
  }
  return { list, slots, W, V, hit, nudge, dying, scale, pose: shrinkPose, tick, draw, clear, arrive, settle, refuse, kick, shot, blast, board, pip, make, count };
}

// ── 옥상에서 쏜 광장 사람: 떠올라 줄어들고 통통 튄 다음, 앞으로 뛰어나와 나를 올려다보며 폴짝거린다 ──
function plaza(c) {
  const { C, CR, P, NPOSE, PART_DEFS, applyRig, GX, PL } = c, S = 0.36, HS = 1.24, FR = 12, COLS = 36, ROWS = 5;   // 멀리서 보는 자리라 조금 크게
  const bake = (fn) => Array.from({ length: FR }, (_, i) => { const o = new Float32Array(NPOSE), m = new Float32Array(256); o[P.HY] = C.HIP_Y; fn(i / FR * TAU, o); CR.root.scale.setScalar(S); CR.neck.scale.setScalar(HS); applyRig(CR, o, 0, 0, 0, 0); PART_DEFS.forEach((d, k) => m.set(CR[d[3]].matrixWorld.elements, k * 16)); CR.root.scale.setScalar(1); CR.neck.scale.setScalar(1); return m; });
  // 몸짓은 미리 몇 장 만들어 두고 돌려 쓴다 (수가 많아도 가볍게)
  const RUN = bake((a, o) => { const s = Math.sin(a), k = Math.cos(a); o[P.HY] -= Math.abs(k) * 0.05; o[P.SX] = 0.3; o[P.LHX] = -s; o[P.RHX] = s; o[P.LKX] = Math.max(0, k) * 1.3; o[P.RKX] = Math.max(0, -k) * 1.3; o[P.LSX] = -2.2 + s * 0.4; o[P.RSX] = -2.2 - s * 0.4; o[P.LSZ] = 0.3; o[P.RSZ] = -0.3; o[P.HX] = -0.35; o[P.RR] = s * 0.16; });
  const HOP = bake((a, o) => { o[P.LIFT] = Math.max(0, Math.sin(a)) * 0.1; o[P.SX] = -0.12; o[P.HX] = -0.62; o[P.LSX] = -2.75 + Math.sin(a) * 0.28; o[P.RSX] = -2.75 - Math.sin(a) * 0.28; o[P.LSZ] = 0.32; o[P.RSZ] = -0.32; o[P.LHX] = o[P.RHX] = -0.25 * Math.max(0, Math.sin(a)); o[P.LKX] = o[P.RKX] = 0.5 * Math.max(0, Math.sin(a)); });
  const AIR = bake((a, o) => { o[P.RP] = a; o[P.LIFT] = 0.2 - 0.2 * Math.cos(a); o[P.LSX] = o[P.RSX] = -1.6; o[P.LSZ] = 1.2; o[P.RSZ] = -1.2; o[P.LHX] = o[P.RHX] = -0.9; o[P.LKX] = o[P.RKX] = 1.2; });
  const list = [], used = new Array(COLS * ROWS).fill(null), _pm = new Float32Array(256);
  const spot = (k) => [GX[1] + (k % COLS - (COLS - 1) / 2 + (Math.floor(k / COLS) & 1) * 0.5) * 0.56 + Math.sin(k * 12.9) * 0.16, 3.7 + Math.floor(k / COLS) * 0.6 + Math.sin(k * 7.7) * 0.2];
  function hit(p) { p.shr = { t: 0, k: 0, s: 1, h: 1, v: 0, hv: 0, ts: 1, th: 1 }; p.face = 1; }
  function fly(p, dt) {   // 다 튀고 나면 true
    const h = p.shr; h.t += dt; p.dieT += dt;
    while (h.k < 4 && h.t >= STEP[h.k][0]) { const q = STEP[h.k]; h.ts = q[1]; h.th = q[2]; h.v -= [3.2, 3.4, 3.6, 0][h.k]; if (p.vis) { c.pip(h.k, c.panOf(p.x, p.z), 0.6); for (let n = 0; n < 5; n++) c.drop(p.x, p.y + 0.6 * h.s, p.z, rand(-1.6, 1.6), rand(0.4, 2.4), rand(-1.6, 1.6)); } h.k++; }
    for (let n = Math.max(1, Math.ceil(dt / 0.012)), d = dt / n; n > 0; n--) { h.v += ((h.ts - h.s) * 780 - h.v * 25) * d; h.s += h.v * d; h.hv += ((h.th - h.h) * 780 - h.hv * 25) * d; h.h += h.hv * d; } h.s = Math.max(0.12, h.s); h.h = Math.max(0.16, h.h);
    p.vy -= 12.5 * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.y += p.vy * dt; p.rp += p.wr * dt;
    if (p.y > 0 || p.vy > 0) return false; p.y = 0;
    if (p.vy < -1.3 && p.bounced < 4) { if (!p.bounced) c.puddle(p.x, p.z, rand(0.7, 1.1)); p.bounced++; p.vy *= -0.5; p.vx *= 0.62; p.vz *= 0.62; p.wr *= 0.7; if (p.vis) c.pip(4, c.panOf(p.x, p.z), 0.35); return false; }
    if (h.k < 4) return false; add(p.x, p.z, p.c48, p.yaw); return true;
  }
  const size = (p) => p.shr ? p.shr.s : 1;
  function scale(p) { const h = p.shr; if (!h) { CR.root.scale.setScalar(1); CR.neck.scale.setScalar(1); return; } const q = clamp(h.v * 0.035, -0.35, 0.35), sy = h.s * (1 + q), sx = h.s * (1 - q * 0.6); CR.root.scale.set(sx, sy, sx); CR.neck.scale.set(h.h / sx, h.h / sy, h.h / sx); }
  function add(x, z, cols, yaw) {
    let k = -1, bd = 1e9; for (let i = 0; i < used.length; i++) if (!used[i]) { const [a, b] = spot(i), d = Math.hypot(a - x, b - z); if (d < bd) { bd = d; k = i; } }
    if (k < 0) { const o = list.shift(); k = o.k; }   // 자리가 꽉 찼으면 제일 먼저 온 사람이 내준다
    const t = { x, z, y: 0, k, cols, yaw, vx: 0, vz: 0, vy: 0, air: false, ph: rand(0, TAU), fq: rand(8, 12), spd: 0, wait: rand(0.3, 0.7), seed: rand(0, 9) }; used[k] = t; list.push(t);
  }
  function tick(dt, look) {
    for (const t of list) {
      if (t.air) { t.vy -= 12.5 * dt; t.x += t.vx * dt; t.z += t.vz * dt; t.y += t.vy * dt; t.ph += dt * 13; if (t.y <= 0 && t.vy < 0) { t.y = 0; if (t.vy < -1.3) { t.vy *= -0.5; t.vx *= 0.6; t.vz *= 0.6; } else { t.air = false; t.wait = 0.3; } } continue; }
      if (t.wait > 0) { t.wait -= dt; t.spd = 0; t.ph += dt * t.fq; continue; }
      const [a, b] = spot(t.k), dx = a - t.x, dz = b - t.z, d = Math.hypot(dx, dz); t.spd = Math.min(5.2, d * 6); if (t.spd < 0.4) t.spd = 0;
      if (t.spd) { const m = Math.min(d, t.spd * dt); t.x += dx / d * m; t.z += dz / d * m; t.yaw = turn(t.yaw, Math.atan2(dx, dz), 12, dt); t.ph += t.spd * dt * 7; } else { t.yaw = turn(t.yaw, look ? Math.atan2(look - t.x, -t.z) : Math.atan2(PL.x - t.x, PL.z - t.z), 7, dt); t.ph += dt * t.fq; }
    }
  }
  function burst(x, z, r) { let n = 0; for (const t of list) { const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz); if (d > r || t.air) continue; t.air = true; const q = 1 - d / r * 0.6, L = d || 1; t.vx = dx / L * 2.6 * q + rand(-0.6, 0.6); t.vz = dz / L * 2.6 * q + rand(-0.6, 0.6); t.vy = rand(3.4, 5.4) * q; n++; } if (n) c.pip(3, c.panOf(x, z), 0.8); return n; }
  function each(put) {   // 지금 몸짓의 마디 행렬을 그 자리로 옮겨 넘긴다
    for (const t of list) {
      const F = t.air ? AIR : t.spd ? RUN : HOP, m = F[((Math.floor(t.ph / TAU * FR) % FR) + FR) % FR], s = Math.sin(t.yaw), k = Math.cos(t.yaw);
      for (let i = 0; i < 256; i += 16) { for (let j = 0; j < 12; j += 4) { const x = m[i + j], z = m[i + j + 2]; _pm[i + j] = k * x + s * z; _pm[i + j + 1] = m[i + j + 1]; _pm[i + j + 2] = -s * x + k * z; _pm[i + j + 3] = 0; } const x = m[i + 12], z = m[i + 14]; _pm[i + 12] = k * x + s * z + t.x; _pm[i + 13] = m[i + 13] + t.y; _pm[i + 14] = -s * x + k * z + t.z; _pm[i + 15] = 1; }
      put(t, _pm, t.air || Math.sin(c.now() * 9 + t.seed * 3) > 0.35 ? 1 : 0);
    }
  }
  function clear() { list.length = 0; used.fill(null); }
  return { list, hit, fly, size, scale, tick, burst, each, clear };
}
return { sounds, room, plaza };
})();
