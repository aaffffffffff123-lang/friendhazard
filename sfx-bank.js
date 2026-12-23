// 효과음 은행 (거리·고시원·찜질방·연구소 공용)
//
// 효과음 하나는 발진기·필터·게인 10~20개로 합성한다. 울릴 때마다 새로 만들면 사람이 몰릴 때 휴대폰 소리 엔진이
// 제시간에 못 그려서 지직거리고, 끝난 부품을 뽑지 않으면 판이 길어질수록 계속 쌓인다.
// 그래서 들어올 때 한 번씩만 녹음해 두고, 게임 중에는 녹음을 튼다. 끝난 소리는 그 자리에서 전부 뽑는다.

const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
const unplug = (nodes) => { for (const n of nodes) { try { n.disconnect(); } catch (e) { /* 이미 뽑힘 */ } } };

function render(off) {
  return new Promise((done, fail) => {
    off.oncomplete = (e) => done(e.renderedBuffer);
    const p = off.startRendering();
    if (p && p.then) p.then(done, fail);
  });
}

// list: { 이름: [길이(초), 몇 가지로 녹음할지, 합성 함수] }
// swap(off, make): 합성 함수가 쓰는 소리 엔진과 버스를 녹음용으로 바꿔 끼우고 make()를 부른 뒤 되돌린다
export function makeSfxBank(list, swap) {
  const takes = new Map();
  let recording = null;

  async function record(sampleRate) {
    // 한 번에 6초 안팎씩 나눠 녹음한다 (한꺼번에 다 만들면 녹음이 오래 걸리고 화면이 멈칫한다)
    const groups = [[]];
    let len = 0;
    for (const [name, [dur, n, make]] of Object.entries(list)) for (let k = 0; k < n; k++) {
      if (len > 6) { groups.push([]); len = 0; }
      groups[groups.length - 1].push({ name, make, dur, at: len + 0.02 });
      len += dur + 0.06;
    }
    for (const slots of groups) {
      const last = slots[slots.length - 1];
      try {
        const off = new OAC(1, Math.ceil((last.at + last.dur + 0.05) * sampleRate), sampleRate);
        for (const s of slots) {
          // 합성 함수는 "지금"(currentTime)부터 울린다: 녹음 자리마다 지금을 옮겨 준다
          Object.defineProperty(off, 'currentTime', { configurable: true, get: () => s.at });
          swap(off, s.make);
        }
        delete off.currentTime;
        const buf = await render(off), d = buf.getChannelData(0), sr = buf.sampleRate;
        for (const s of slots) {
          const a = Math.floor(s.at * sr);
          let b = Math.min(d.length, Math.ceil((s.at + s.dur) * sr)) - 1;
          while (b > a && Math.abs(d[b]) < 0.0006) b--;
          const fade = Math.min(b - a, Math.floor(sr * 0.006));
          for (let i = 0; i < fade; i++) d[b - i] *= i / fade;   // 끝을 둥글게 (뚝 끊기는 '틱' 방지)
          if (b - a < 32) continue;
          if (!takes.has(s.name)) takes.set(s.name, []);
          takes.get(s.name).push({ buf, at: a / sr, len: (b - a + 1) / sr });
        }
      } catch (e) { /* 이 묶음은 그때그때 합성으로 */ }
    }
  }

  return {
    record: (sampleRate) => recording || (recording = OAC ? record(sampleRate) : Promise.resolve()),
    has: (name) => takes.has(name),
    // 녹음을 튼다. 아직 녹음이 없으면 false (부른 쪽에서 합성으로)
    play(ac, bus, name, vol = 1, pan = 0, wet = 0, lp = 0, delay = 0) {
      const list = takes.get(name);
      if (!list) return false;
      const t = list[(Math.random() * list.length) | 0];
      const src = ac.createBufferSource(), g = ac.createGain(), nodes = [src, g];
      src.buffer = t.buf;   // 빠르기를 바꾸면 고음이 뭉개진다: 변화는 여러 번 녹음한 것 중 고르기로
      g.gain.value = vol;
      if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.7; src.connect(f); f.connect(g); nodes.push(f); } else src.connect(g);
      let tail = g;
      if (Math.abs(pan) > 0.04 && ac.createStereoPanner) { tail = ac.createStereoPanner(); tail.pan.value = pan < -1 ? -1 : pan > 1 ? 1 : pan; g.connect(tail); nodes.push(tail); }
      tail.connect(bus.sfx);
      if (wet > 0.05) { const s = ac.createGain(); s.gain.value = wet; g.connect(s); s.connect(bus.verb); nodes.push(s); }
      src.start(ac.currentTime + delay, t.at, t.len);
      src.onended = () => unplug(nodes);
      return true;
    },
  };
}

// 늘 깔리는 소리 한 토막을 녹음한다: 앞 1초(필터가 자리 잡는 동안)는 버리고 그 뒤 sec초를 반복해 튼다
export async function recordLoop(sampleRate, sec, swap, make) {
  const skip = Math.round(sampleRate), n = Math.round(sec * sampleRate), off = new OAC(1, skip + n, sampleRate);
  swap(off, make);
  const buf = await render(off), out = off.createBuffer(1, n, sampleRate);
  out.getChannelData(0).set(buf.getChannelData(0).subarray(skip, skip + n));
  return out;
}

// 드물게 나서 녹음해 두지 않은 소리도 끝나면 뽑는다 (가장 긴 소리보다 넉넉히 뒤에)
export function makeSweeper(life = 6.5) {
  const q = [];
  return {
    add(now, nodes) { q.push({ t: now + life, nodes }); },
    sweep(now) { while (q.length && q[0].t <= now) unplug(q.shift().nodes); },
  };
}

// 매 프레임 바뀌는 값: 달라졌을 때만, 초당 20번까지만 예약한다
const glides = new WeakMap();
export function glide(param, value, now, tau) {
  const s = glides.get(param);
  if (s) {
    if (now - s.t < 0.05 || Math.abs(value - s.v) <= Math.max(1e-4, Math.abs(s.v) * 0.01)) return;
    s.v = value; s.t = now;
  } else glides.set(param, { v: value, t: now });
  param.setTargetAtTime(value, now, tau);
}

// 한꺼번에 크게 겹쳐도 디지털로 잘려 찢어지지 않게 마지막에 둥글게 누른다 (0.7까지는 그대로 통과)
export function softCeiling(ac) {
  const input = ac.createGain(), output = ac.createWaveShaper();
  const n = 4097, curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1) * 2 - 1) * 2.5, a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
  }
  input.gain.value = 1 / 2.5; output.curve = curve; input.connect(output);
  return { input, output };
}

// 소리 시계가 실제 시간보다 뒤처지면 그만큼 끊겨 들린 것이다 (휴대폰이 못 따라옴).
// 20초 안에 0.12초 넘게 밀리면 onLag를 부른다 → 부른 쪽에서 울림·동시 발음을 줄인다.
export function makeLagWatch(onLag) {
  let t0 = 0, base = 0, last = 0, step = 0;
  return (ac, running) => {
    if (!running || !ac || ac.state !== 'running') { t0 = 0; return; }
    const now = performance.now() / 1000, at = ac.currentTime, late = now - at;
    if (!t0 || now - t0 > 20) { t0 = now; base = late; last = at; step = 0; return; }
    if (at !== last) { step = Math.max(step, at - last); last = at; }
    base = Math.min(base, late);
    if (late - base > Math.max(0.12, step * 2.5)) { t0 = 0; onLag(); }
  };
}
