// 한국판 실내 공용. 거절이 끝난 자리에서 몸집이 줄어들고, 다리를 앞으로 내밀며 주저앉는다.
// 원본에서는 이 파일을 부르지 않는다.
window.FHTiny = (() => {
const PI = Math.PI, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const approach = (v, to, k, dt) => to + (v - to) * Math.exp(-k * dt), ease = (k) => 0.5 - 0.5 * Math.cos(clamp(k) * PI);
const wrap = (a) => a - TAU * Math.round(a / TAU), turn = (a, to, k, dt) => a + wrap(to - a) * (1 - Math.exp(-k * dt));
const rand = (a, b) => a + Math.random() * (b - a);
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


// 무릎을 잠깐 접고 엉덩이를 내리면서 양발을 앞으로 뻗는다. 마지막에는 두 손을 바닥에 짚는다.
function sitPose(o, P, C, k, lean) {
  const down = ease(k), knee = Math.sin(down * PI);
  o.fill(0);
  o[P.HY] = lerp(C.HIP_Y, 0.119, down);
  o[P.LHX] = -1.86 * down - 0.62 * knee; o[P.RHX] = o[P.LHX] - 0.06 * down;
  o[P.LKX] = 0.72 * down + 1.36 * knee; o[P.RKX] = o[P.LKX] + 0.12 * down;
  o[P.LHZ] = 0.22 * down; o[P.RHZ] = -0.22 * down;
  o[P.SX] = 0.23 * knee - 0.14 * down; o[P.HX] = 0.22 * down + 0.16 * knee;
  o[P.HZ] = lean * down;
  o[P.LSX] = o[P.RSX] = lerp(-1.65, 0.22, down);
  o[P.LSZ] = lerp(0.54, 0.18, down); o[P.RSZ] = -o[P.LSZ];
  o[P.LEX] = o[P.REX] = -0.12;
}

function room(c) {
  const { THREE, PL, P, NPOSE, C, CR, CA, applyRig, FACE_OFF, PART_DEFS, live } = c;
  const S = 0.27, HS = 1.24, MAX = 40;
  const _zero = new THREE.Matrix4().makeScale(0, 0, 0), _col = new THREE.Color(), _white = new THREE.Color(1, 1, 1);
  function makeSet(max, geos, mat, headMat, out, parent) {
    const set = { parts: [], max, high: 0 }, hg = geos.head.clone();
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
  const paint = (to, j, colorOf) => { to.parts.forEach((q, k) => { colorOf(q, k); q.m.setColorAt(j, _col); q.m.instanceColor.needsUpdate = true; }); };
  const like = (from, i) => (q, k) => from.parts[k].m.getColorAt(i, _col);   // 줄어들기 전 옷 그대로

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

  const list = [], moving = [];
  let pipT = 0, voT = 0;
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

  // 거절 전에는 잠깐 움찔하고 정상 크기로 돌아온다.
  function nudge(p) {
    const h = shr(p);
    h.t = 0; h.v = -2.6; h.hv = -1; h.ts = h.th = 1;
    pip(0, c.panOf(p.x, p.z), near(p));
  }
  function hit(p, how) {
    p.shr = null; const h = shr(p); if (how === 'blast') h.t += 0.06; p.kbx *= 0.42; p.kbz *= 0.42; h.fly = p.fly; h.end = 0.62 + p.fly * 0.25; h.die = true; p.tum = null; c.face(p, 1);
    squeal(p.voiceKey, p.vrate * 1.1, c.panOf(p.x, p.z), clamp(1.2 - Math.hypot(p.x - PL.x, p.z - PL.z) * 0.07, 0.3, 1), p.vrate * 2.2);
  }
  function dying(p, dt) {   // 다 줄어들었으면 true
    const h = p.shr; h.t += dt; p.dieT += dt; while (h.k < 4 && h.t >= STEP[h.k][0]) advance(p);
    spring(h, dt); p.x += p.kbx * dt; p.z += p.kbz * dt; const k = Math.exp(-5.5 * dt); p.kbx *= k; p.kbz *= k;
    { const x = p.x - PL.x, z = p.z - PL.z, d = Math.hypot(x, z) || 1e-3, r = 0.3 + 0.55 * Math.max(h.s, h.h); if (d < r && Math.abs(p.y - PL.y) < 1.4) { const q = (r - d) * Math.min(1, 18 * dt) / d; p.x += x * q; p.z += z * q; } }   // 줄어드는 동안 내 눈앞을 덮지 않게 비켜난다
    c.collide(p, 0.08 + 0.2 * h.s);
    p.y = approach(p.y, c.floorAt(p.x, p.z, p.y), 14, dt); p.yaw = turn(p.yaw, Math.atan2(PL.x - p.x, PL.z - p.z), 8, dt);
    if (h.t < h.end) return false;

    make(p.x, c.floorAt(p.x,p.z,p.y), p.z, p.yaw, like(CA,p.i), !!p.lamb, p.pose, p.kind === 2);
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


  // 각 사람은 앉은 자리에 남는다. 빈자리가 없으면 가장 먼 사람의 인스턴스를 재사용한다.
  function make(x, y, z, yaw, colorOf, lamb = false, from = null, prone = false) {
    let i = list.length;
    if (i >= MAX) {
      let best = -1;
      for (const q of list) {
        const d = (q.x-PL.x)**2 + (q.z-PL.z)**2 + 9*(q.y-PL.y)**2;
        if (d > best) { best = d; i = q.i; }
      }
      const j = moving.indexOf(list[i]); if (j >= 0) moving.splice(j, 1);
    } else setCount(W, i+1);
    paint(W, i, colorOf);
    const t = { i, x, y, z, yaw, s:S, lamb, st:'sit', t:0, lean:rand(-0.11,0.11),
      pose:new Float32Array(NPOSE), from:from ? from.slice() : null, prone };
    if (t.from) { t.from[P.RP] = wrap(t.from[P.RP]); t.from[P.LIFT] = 0; }
    W.aFace.setXY(i,FACE_OFF[0][0],FACE_OFF[0][1]); W.aFace.needsUpdate = true;
    list[i]=t; moving.push(t); return t;
  }
  function clear() {
    moving.length = list.length = 0; setCount(W,0);
  }
  function tick(dt) {
    for (const p of live) if (p.shr && p.state !== 'dying') {
      const h=p.shr; h.t+=dt; spring(h,dt);
      if (h.t > 0.28) p.shr=null;
    }
  }
  // 정착한 뒤에는 이동·충돌·행렬 재계산이 없다.
  function draw(dt) {
    if (!moving.length) return;
    for (let j=moving.length-1; j>=0; j--) {
      const t=moving[j], k=clamp((t.t+=dt)/0.28);
      sitPose(t.pose,P,C,k,t.lean);
      const blend=ease(k*1.35);
      if (t.from && blend < 1) {
        for (let n=0; n<NPOSE; n++) t.pose[n]=lerp(t.from[n],t.pose[n],blend);
      }
      const offset=t.prone ? 0.7*S*(1-blend) : 0;
      CR.root.scale.setScalar(S); CR.neck.scale.setScalar(HS);
      applyRig(CR,t.pose,t.x+Math.sin(t.yaw)*offset,t.y,t.z+Math.cos(t.yaw)*offset,t.yaw);
      for (const q of W.parts) q.m.setMatrixAt(t.i, q.name==='lamb' && !t.lamb ? _zero : CR[q.node].matrixWorld);
      if (k===1) { t.from=null; t.st='seated'; moving.splice(j,1); }
    }
    CR.root.scale.setScalar(1); CR.neck.scale.setScalar(1);
    for (const q of W.parts) q.m.instanceMatrix.needsUpdate=true;
  }
  return {list,W,hit,nudge,dying,scale,pose:shrinkPose,tick,draw,clear,pip,make};
}

// 광장에서는 착지한 곳에 주저앉는다. 자세는 정착한 순간 한 번만 마디별로 저장한다.
function plaza(c) {
  const { C, CR, P, NPOSE, PART_DEFS, applyRig }=c, S=0.36, HS=1.24;
  const list=[], moving=[], pose=new Float32Array(NPOSE);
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

  function poseAt(t,k) {
    sitPose(pose,P,C,k,t.lean);
    CR.root.scale.setScalar(S); CR.neck.scale.setScalar(HS);
    applyRig(CR,pose,t.x,0,t.z,t.yaw);
    PART_DEFS.forEach((d,i)=>t.m.set(CR[d[3]].matrixWorld.elements,i*16));
    CR.root.scale.setScalar(1); CR.neck.scale.setScalar(1);
  }
  function add(x,z,cols,yaw) {
    if (list.length>=180) {
      const old=list.shift(), j=moving.indexOf(old);
      if (j>=0) moving.splice(j,1);
    }
    const t={x,y:0,z,yaw,cols:cols.slice(),age:0,lean:rand(-0.11,0.11),m:new Float32Array(PART_DEFS.length*16)};
    poseAt(t,0); list.push(t); moving.push(t);
  }
  function tick(dt) {
    for (let j=moving.length-1;j>=0;j--) {
      const t=moving[j],k=clamp((t.age+=dt)/0.26);
      poseAt(t,k); if (k===1) moving.splice(j,1);
    }
  }
  function each(put) { for (const t of list) put(t,t.m,0); }
  function clear() { list.length=moving.length=0; }
  return {list,hit,fly,size,scale,tick,each,clear};
}
return {sounds,room,plaza};
})();
