// 두 실내가 같은 이동 스틱·둘러보기·사격 제스처를 사용한다.
// 왼쪽: 손가락 닿은 자리에 생기는 스틱. 오른쪽: 끌면 둘러보기, 사람을 톡 누르면 그 자리로 쏘기.
// 누르고 있으면 그 사람이 쓰러질 때까지 쏘고, 누른 채로 끌면 쏘면서 둘러본다. 연구소 옥상 저격과 같은 손동작이다.
// 발사 버튼은 화면 가운데 조준점으로 쏜다 (가로로 들면 엄지가 가운데까지 안 닿는다).
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function bindRoomTouch({ canvas, stickEl, fireEl, input, player, getSensitivity, onTouch, skipIntro, canPlay, fireNow, tap }) {
  const TT = { stick: null, sx: 0, sy: 0, stickTap: null, look: null, lx: 0, ly: 0, x0: 0, y0: 0, t0: 0, mode: '', drag: false, fire: null, fx: 0, fy: 0 };
  const knobEl = stickEl.querySelector('.knob');
  const STICK_R = 56;
  const TAP_MS = 260, TAP_PX = 9;        // 이보다 짧고 덜 움직였으면 톡 누른 것
  const SWIPE_MS = 200, SWIPE_PX = 15;   // 사람 위에서 시작했어도 휙 끌면 둘러보기
  // 천천히 끌면 세밀하게, 휙 끌면 크게 돈다 (작은 움직임까지 크게 돌면 겨눈 자리를 자꾸 지나친다). 위아래는 조금 둔하게.
  let lookV = 0, lookT = 0;
  function touchLook(dx, dy, now) {
    const wide = clamp(640 / window.innerWidth, 1, 1.6);
    const dt = clamp(now - lookT, 4, 60); lookT = now;
    lookV += (Math.hypot(dx, dy) / dt - lookV) * (1 - Math.exp(-dt / 40));   // 손가락 빠르기 (px/ms)
    const k = clamp((lookV - 0.12) / 0.9, 0, 1);
    // 조준점이 사람 위를 지나는 동안은 휙 끌어도 덜 돈다 (겨눈 사람을 지나치지 않게)
    const sensitivity = 0.0066 * getSensitivity() * (0.55 + (tap.over ? 0.22 : 0.55) * k * k * (3 - 2 * k));
    player.yaw -= dx * sensitivity * wide;
    player.pitch = clamp(player.pitch - dy * sensitivity * 0.75 * (1 + (wide - 1) * 0.4), -1.32, 1.32);
    input.lookIdle = 0;
    tap.turnY = tap.turnP = 0;
  }
  const inStickZone = (x, y) => { const VW = window.innerWidth, VH = window.innerHeight; return x < VW * 0.45 && (VW >= VH || y > VH * 0.42); };
  // 왼쪽이라도 엄지가 걷느라 놓이는 높이보다 위에서 사람을 누르면 스틱이 아니라 쏘기다 (왼쪽에서 오는 사람도 누르고 있으면 계속 쏘게)
  const aimLeft = (x, y) => TT.look === null && y < window.innerHeight * 0.6 && tap.at(x, y);
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    onTouch();
    if (skipIntro()) return;
    if (!canPlay()) return;
    const x = e.clientX, y = e.clientY;
    if (TT.stick === null && inStickZone(x, y) && !aimLeft(x, y)) {
      TT.stick = e.pointerId; TT.sx = x; TT.sy = y;
      TT.stickTap = { x, y, t: e.timeStamp };   // 왼손으로 톡 눌러도 쏜다
      stickEl.hidden = tap.at(x, y);          // 사람 위라면 톡 누른 것일 수 있으니 끌기 시작할 때 스틱을 보여 준다
      stickEl.style.transform = `translate3d(${TT.sx}px, ${TT.sy}px, 0)`; knobEl.style.transform = 'translate(0px, 0px)';
    } else if (TT.look === null) {
      TT.look = e.pointerId; TT.lx = TT.x0 = x; TT.ly = TT.y0 = y; TT.t0 = e.timeStamp; TT.drag = false;
      // 다가오는 사람 위를 누르면 바로 쏘고, 빈 데를 누르면 둘러보기를 기다린다
      TT.mode = tap.press(x, y) ? 'shoot' : 'wait';
      // 빈 데를 누르고 있는데 사람이 손가락 밑으로 들어오면 그때부터 쏜다
      if (TT.mode === 'wait') tap.wait(x, y, () => { TT.mode = 'shoot'; });
      lookV = 0; lookT = e.timeStamp;
    } else return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === TT.stick) {
      let dx = e.clientX - TT.sx, dy = e.clientY - TT.sy;
      const l = Math.hypot(dx, dy);
      if (l > TAP_PX) { TT.stickTap = null; stickEl.hidden = false; }
      if (l > STICK_R) { const over = l - STICK_R; TT.sx += dx / l * over; TT.sy += dy / l * over; dx = e.clientX - TT.sx; dy = e.clientY - TT.sy; stickEl.style.transform = `translate3d(${TT.sx}px, ${TT.sy}px, 0)`; }
      knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
      // 가운데 근처는 무시하고 부드럽게
      const len = Math.hypot(dx, dy), m = len / STICK_R, dead = 0.12;
      const k = m < dead ? 0 : clamp((m - dead) / (1 - dead), 0, 1);
      input.stick.x = len ? dx / len * k : 0;
      input.stick.z = len ? dy / len * k : 0;
      // 앞으로 끝까지 밀면 달리기
      input.stickRun = k > 0.96 && dy < 0 && Math.abs(dx) < -dy * 0.6;
    } else if (e.pointerId === TT.look) {
      const x = e.clientX, y = e.clientY, far = Math.hypot(x - TT.x0, y - TT.y0);
      if (TT.mode === 'shoot') {
        if (e.timeStamp - TT.t0 < SWIPE_MS && far > SWIPE_PX) { tap.release(); TT.mode = 'look'; }
        else {
          if (!TT.drag && far <= TAP_PX) { TT.lx = x; TT.ly = y; return; }
          TT.drag = true; tap.move(x, y);   // 누른 채로 끌면 쏘면서 둘러본다
        }
      }
      if (TT.mode === 'wait') { if (far < 4) return; TT.mode = 'look'; tap.wait(null); }
      touchLook(x - TT.lx, y - TT.ly, e.timeStamp); TT.lx = x; TT.ly = y;
    }
  });
  function touchEnd(e) {
    const lifted = e.type === 'pointerup';
    if (e.pointerId === TT.stick) {
      const q = TT.stickTap;
      TT.stick = TT.stickTap = null; input.stick.x = input.stick.z = 0; input.stickRun = false; stickEl.hidden = true;
      if (lifted && q && e.timeStamp - q.t < TAP_MS && canPlay()) tap.tap(q.x, q.y, true);
    }
    if (e.pointerId === TT.look) {
      const quick = lifted && e.timeStamp - TT.t0 < TAP_MS && Math.hypot(e.clientX - TT.x0, e.clientY - TT.y0) < TAP_PX;
      if (TT.mode === 'shoot') tap.release();
      else if (quick && TT.mode === 'wait' && canPlay()) tap.tap(TT.x0, TT.y0);
      TT.look = null; TT.mode = ''; tap.wait(null);
    }
  }
  canvas.addEventListener('pointerup', touchEnd);
  canvas.addEventListener('pointercancel', touchEnd);
  canvas.addEventListener('lostpointercapture', touchEnd);
  fireEl.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!canPlay()) return;
    if (TT.fire !== null) return;
    TT.fire = e.pointerId; TT.fx = e.clientX; TT.fy = e.clientY; lookV = 0; lookT = e.timeStamp;
    try { fireEl.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    fireEl.classList.add('down');
    tap.cancel();
    input.fire = true; input.trigger = true;
    fireNow();
    input.trigger = false;
  });
  fireEl.addEventListener('pointermove', (e) => {
    if (e.pointerId !== TT.fire) return;
    // 쏘면서 끌면 조준도 따라간다
    touchLook(e.clientX - TT.fx, e.clientY - TT.fy, e.timeStamp); TT.fx = e.clientX; TT.fy = e.clientY;
  });
  function fireUp(e) { if (e.pointerId !== TT.fire) return; TT.fire = null; fireEl.classList.remove('down'); input.fire = false; }
  fireEl.addEventListener('pointerup', fireUp); fireEl.addEventListener('pointercancel', fireUp); fireEl.addEventListener('lostpointercapture', fireUp);
  return function release() {
    for (const [el, id] of [[canvas, TT.look], [canvas, TT.stick], [fireEl, TT.fire]]) {
      if (id !== null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
    }
    TT.stick = TT.look = TT.fire = TT.stickTap = null; TT.mode = '';
    tap.cancel();
    input.stick.x = input.stick.z = 0;
    input.stickRun = input.fire = input.trigger = false;
    stickEl.hidden = true;
    fireEl.classList.remove('down');
  };
}

// ── 톡 누른 자리로 쏘기 ──
// 손가락이 닿은 화면 자리에서 사람을 찾고, 총알이 갈 방향을 준다. 손가락이 몸에 닿아 있으면 손가락 그대로,
// 살짝 벗어났으면(손가락 굵기만큼) 그 사람 몸 쪽으로 보낸다. 누르고 있으면 그 사람이 쓰러질 때까지, 그다음은 손가락 옆 사람.
export function makeTapAim({ THREE, camera, live, player, input, headR, losClear, now, shoot }) {
  const PARTS = [['hc', 'hc', headR], ['ta', 'tb', 0.22], ['la', 'lb', 0.16]];
  const PAD = 24, PAD_NEXT = 46;         // 손가락 굵기 (화면 px)
  const A = {
    on: false,      // 이번 총알이 손가락 쪽으로 나가는지
    hold: false, x: 0, y: 0, p: null, part: 0, fresh: false, till: 0, count: 0,
    turnY: 0, turnP: 0, gunY: 0, gunP: 0, over: false,
  };
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _o = new THREE.Vector3(), _r = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector3();
  const focal = () => window.innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360);
  // 화면 자리 → 세계 방향
  function ray(x, y, out) {
    const f = focal();
    return out.set(x - window.innerWidth / 2, window.innerHeight / 2 - y, -f).normalize().transformDirection(camera.matrixWorld);
  }
  const alert = (p) => p.state === 'chase' || p.state === 'rise' || (p.state === 'idle' && p.noticeT >= 0 && !p.sleeper);
  const gone = (p) => !p || p.state === 'dying' || !live.includes(p);
  const FOUND = { p: null, part: 0 };
  function find(x, y, pad, ok) {
    const f = focal(), W = window.innerWidth / 2, H = window.innerHeight / 2;
    let best = null, bs = 1e9, part = 0;
    for (const p of live) {
      if (p.state === 'dying' || p.state === 'cling' || (ok && !ok(p))) continue;
      for (let k = 0; k < PARTS.length; k++) {
        const [k0, k1, r] = PARTS[k];
        _a.copy(p[k0]).applyMatrix4(camera.matrixWorldInverse); _b.copy(p[k1]).applyMatrix4(camera.matrixWorldInverse);
        if (_a.z > -0.25 || _b.z > -0.25) continue;
        const ax = W - _a.x / _a.z * f, ay = H + _a.y / _a.z * f, bx = W - _b.x / _b.z * f, by = H + _b.y / _b.z * f;
        const ux = bx - ax, uy = by - ay, L = ux * ux + uy * uy;
        const t = L > 1e-6 ? clamp(((x - ax) * ux + (y - ay) * uy) / L, 0, 1) : 0;
        const dep = -(_a.z + (_b.z - _a.z) * t);
        const miss = Math.hypot(x - ax - ux * t, y - ay - uy * t) - r / dep * f;
        if (miss > pad) continue;
        // 머리 가까이면 머리로, 다리는 몸통이 멀 때만
        const s = Math.max(0, miss) + dep * 2.4 + (k === 0 ? -8 : k === 2 ? 14 : 0);
        if (s < bs && losClear(player.x, player.eye, player.z, p[k0].x, p[k0].y, p[k0].z)) { bs = s; best = p; part = k; }
      }
    }
    FOUND.p = best; FOUND.part = part;
    return !!best;
  }
  function pick(x, y, pad, ok) {
    if (!find(x, y, pad, ok)) return false;
    A.p = FOUND.p; A.part = FOUND.part; A.fresh = true;
    return true;
  }
  A.at = (x, y) => find(x, y, PAD * 0.6, alert);   // 다가오는 사람이 손가락 밑에 있는지
  // 이번 총알의 방향
  A.dir = (out) => {
    if (gone(A.p)) return ray(A.x, A.y, out);
    const [k0, k1, r] = PARTS[A.part], P0 = A.p[k0], P1 = A.p[k1];
    _o.copy(camera.position);
    if (A.fresh) {
      // 손가락 광선이 몸을 지나면 그대로
      ray(A.x, A.y, _r);
      let bd = 1e9;
      for (let i = 0; i <= 6; i++) {
        _s.copy(P0).lerp(P1, i / 6);
        const t = Math.max(0, _c.copy(_s).sub(_o).dot(_r)), d = _c.copy(_o).addScaledVector(_r, t).distanceTo(_s);
        if (d < bd) { bd = d; _b.copy(_s); _a.copy(_c); }
      }
      if (bd <= r * 0.85) return out.copy(_r);
      // 살짝 벗어났으면 몸 가장자리 안쪽으로
      _a.sub(_b).setLength(r * 0.5).add(_b);
      return out.copy(_a).sub(_o).normalize();
    }
    return out.copy(P0).lerp(P1, 0.35).sub(_o).normalize();
  };
  // 쏜 뒤: 총이 그쪽을 가리키고, 시점도 그쪽으로 아주 조금 따라 돈다
  A.fired = (d) => {
    const yaw = Math.atan2(-d.x, -d.z), dy = Math.atan2(Math.sin(yaw - player.yaw), Math.cos(yaw - player.yaw)), dp = Math.asin(clamp(d.y, -1, 1)) - player.pitch;
    A.turnY = clamp(dy * 0.3, -0.3, 0.3); A.turnP = clamp(dp * 0.12, -0.08, 0.08);
    A.gunY = clamp(dy * 0.62, -0.5, 0.5); A.gunP = clamp(dp * 0.5, -0.3, 0.3); A.gunT = now() + 0.28;
    A.fresh = false; A.count++;
  };
  A.press = (x, y) => {
    if (!player.clingers.length && !pick(x, y, PAD, alert)) return false;
    A.on = A.hold = true; A.x = x; A.y = y; A.till = 0;
    if (player.clingers.length) A.p = null;
    input.trigger = true; shoot(); input.trigger = false;
    return true;
  };
  A.move = (x, y) => { A.x = x; A.y = y; };   // 다음 사람은 옮긴 손가락 옆에서 고른다
  A.release = () => { A.hold = false; A.till = now() + 0.35; };
  // 톡 눌렀다 뗀 자리: 사람이 있으면 (자고 있어도) 그 사람, 없으면 그 자리. 스틱 자리에서는 사람이 있을 때만.
  A.tap = (x, y, needPerson) => {
    const on = !player.clingers.length && pick(x, y, PAD, null);
    if (needPerson && !on && !player.clingers.length) return;
    if (!on) A.p = null;
    A.on = true; A.hold = false; A.x = x; A.y = y; A.till = now() + 0.35;
    input.trigger = true; shoot(!on); input.trigger = false;
  };
  let waiting = null;
  A.wait = (x, y, begin) => { waiting = x === null ? null : { x, y, begin, t: now() + 0.26 }; };
  A.cancel = () => { A.on = A.hold = A.over = false; A.p = null; waiting = null; input.tapFire = false; };
  A.tick = (dt) => {
    if (waiting && now() > waiting.t && (player.clingers.length || pick(waiting.x, waiting.y, PAD * 0.5, alert))) {
      const w = waiting; waiting = null;
      A.on = A.hold = true; A.x = w.x; A.y = w.y; w.begin();
    }
    if (A.hold) {
      // 쓰러졌으면 손가락 옆에 있는 다음 사람
      if (!player.clingers.length && gone(A.p)) { A.p = null; pick(A.x, A.y, PAD_NEXT, alert); }
      input.tapFire = player.clingers.length > 0 || !!A.p;
    } else {
      input.tapFire = false;
      if (A.on && now() > A.till) { A.on = false; A.p = null; }
    }
    A.over = find(window.innerWidth / 2, window.innerHeight / 2, 6, alert);   // 화면 가운데 조준점이 다가오는 사람 위에 있는지
    const k = 1 - Math.exp(-9 * dt), y = A.turnY * k, p = A.turnP * k;
    player.yaw += y; player.pitch = clamp(player.pitch + p, -1.32, 1.32); A.turnY -= y; A.turnP -= p;
    if (now() > (A.gunT || 0)) { A.gunY = 0; A.gunP = 0; }
  };
  A.ray = ray;
  return A;
}
