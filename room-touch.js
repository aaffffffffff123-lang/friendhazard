// 두 실내가 같은 이동 스틱·둘러보기·사격 제스처를 사용한다.
// 왼쪽: 손가락 닿은 자리에 생기는 스틱. 오른쪽: 끌면 둘러보기, 사람을 톡 누르면 그 자리로 쏘기.
// 누르고 있으면 그 사람이 쓰러질 때까지 쏘고, 누른 채로 끌면 쏘면서 둘러본다. 연구소 옥상 저격과 같은 손동작이다.
// 사람 위에 닿아도 아주 잠깐(0.06초) 지켜보고 쏜다. 그사이 끌면 둘러보기만 하고 총은 안 나간다. 왼쪽에서 끌면 언제나 걷기다.
// 발사 버튼은 화면 가운데 조준점으로 쏜다 (가로로 들면 엄지가 가운데까지 안 닿는다).
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function bindRoomTouch({ canvas, stickEl, fireEl, input, player, getSensitivity, onTouch, skipIntro, canPlay, fireNow, tap }) {
  const TT = { stick: null, sx: 0, sy: 0, stickTap: null, aim: '', look: null, lx: 0, ly: 0, x0: 0, y0: 0, t0: 0, far: 0, yaw: 0, pitch: 0, mode: '', drag: false, fire: null, fx: 0, fy: 0 };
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
  // 왼쪽이라도 엄지가 걷느라 놓이는 높이보다 위에서 사람을 누르고 있으면 쏜다 (왼쪽에서 오는 사람도 계속 쏘게). 끌면 걷기다
  const AIM_Y = 0.6;
  const aimLeft = (x, y) => TT.look === null && y < window.innerHeight * AIM_Y && tap.at(x, y);
  // 화면에 다른 손가락이 없는데 누르고 있다는 기록이 남아 있으면 (브라우저가 뗐다는 신호를 빠뜨린 것) 비우고 시작한다
  const clean = (e) => { if (e.isPrimary && (TT.stick !== null || TT.look !== null || TT.fire !== null)) release(); };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    onTouch();
    if (skipIntro()) return;
    if (!canPlay()) return;
    clean(e);
    const x = e.clientX, y = e.clientY;
    if (TT.stick === null && inStickZone(x, y)) {
      TT.stick = e.pointerId; TT.sx = x; TT.sy = y;
      TT.stickTap = { x, y, t: e.timeStamp };   // 왼손으로 톡 눌러도 쏜다
      stickEl.hidden = tap.at(x, y);          // 사람 위라면 톡 누른 것일 수 있으니 끌기 시작할 때 스틱을 보여 준다
      stickEl.style.transform = `translate3d(${TT.sx}px, ${TT.sy}px, 0)`; knobEl.style.transform = 'translate(0px, 0px)';
      TT.aim = aimLeft(x, y) ? tap.press(x, y, () => { TT.aim = 'shoot'; }) : '';
    } else if (TT.look === null || (TT.mode === 'wait' && !inStickZone(x, y))) {   // 가만히 얹혀 있기만 한 손가락(손바닥)은 오른쪽에 새로 닿은 손가락에 자리를 내준다
      if (TT.aim) { tap.abort(); TT.aim = ''; }            // 오른손이 오면 왼손은 걷기로 돌아간다
      TT.look = e.pointerId; TT.lx = TT.x0 = x; TT.ly = TT.y0 = y; TT.t0 = e.timeStamp; TT.far = TT.yaw = TT.pitch = 0; TT.drag = false;
      // 다가오는 사람 위면 'press'(아주 잠깐 지켜보고 쏜다), 빈 데면 'wait'(둘러보기를 기다린다). 빈 데를 누르고 있는데 사람이 손가락 밑으로 들어오면 그때부터 쏜다
      TT.mode = tap.press(x, y, () => { TT.mode = 'shoot'; });
      lookV = 0; lookT = e.timeStamp;
    } else return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === TT.stick) {
      let dx = e.clientX - TT.sx, dy = e.clientY - TT.sy;
      const l = Math.hypot(dx, dy);
      if (TT.aim) {   // 왼쪽에서 사람을 누르던 손가락: 끌면 쏘기를 그만두고 걷는다
        if (l <= SWIPE_PX) { if (l > 3) tap.moving(l >= TAP_PX); return; }
        tap.abort(); TT.aim = '';
      }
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
      TT.far = Math.max(TT.far, far);
      if (TT.mode === 'shoot') {
        if (e.timeStamp - TT.t0 < SWIPE_MS && far > SWIPE_PX) { tap.abort(); TT.mode = 'look'; }
        else {
          if (!TT.drag && far <= TAP_PX) { TT.lx = x; TT.ly = y; return; }
          TT.drag = true; tap.move(x, y);   // 누른 채로 끌면 쏘면서 둘러본다
        }
      }
      if (TT.mode === 'wait') { if (far < 4) return; TT.mode = 'look'; tap.drop(); }
      if (TT.mode === 'press') {
        if (far <= TAP_PX) { TT.lx = x; TT.ly = y; if (far > 3) tap.moving(); return; }
        // 9px부터 화면은 돈다. 아직 휙은 아니니 사람을 누른 것은 0.2초까지 남겨 둔다 (살짝 미끄러진 톡도 쏘게)
        TT.mode = 'look'; tap.moving(true);
      }
      if (far > SWIPE_PX) tap.drop();
      const yaw = player.yaw, pitch = player.pitch;
      touchLook(x - TT.lx, y - TT.ly, e.timeStamp); TT.lx = x; TT.ly = y;
      TT.yaw += player.yaw - yaw; TT.pitch += player.pitch - pitch;
    }
  });
  function touchEnd(e) {
    const lifted = e.type === 'pointerup';
    if (e.pointerId === TT.stick) {
      const q = TT.stickTap, aim = TT.aim;
      TT.stick = TT.stickTap = null; TT.aim = ''; input.stick.x = input.stick.z = 0; input.stickRun = false; stickEl.hidden = true;
      if (aim) tap.up(lifted && canPlay());
      // 걷는 엄지 자리에서는 다가오는 사람만 (잠깐 댔다 뗀 엄지가 자는 사람을 쏘지 않게). 오른손이 쏘는 중이면 끊지 않는다
      else if (lifted && q && e.timeStamp - q.t < TAP_MS && canPlay() && TT.mode !== 'shoot') tap.tap(q.x, q.y, true, q.y > window.innerHeight * AIM_Y);
    }
    if (e.pointerId === TT.look) {
      const quick = lifted && e.timeStamp - TT.t0 < TAP_MS && TT.far < TAP_PX;
      if (TT.mode === 'press' || TT.mode === 'shoot' || tap.pending()) tap.up(lifted && canPlay());
      else if (quick && canPlay()) { player.yaw -= TT.yaw; player.pitch -= TT.pitch; tap.tap(TT.x0, TT.y0); }   // 톡 누르다 흔들려 살짝 돈 만큼은 되돌리고 쏜다
      TT.look = null; TT.mode = ''; tap.drop();
    }
  }
  canvas.addEventListener('pointerup', touchEnd);
  canvas.addEventListener('pointercancel', touchEnd);
  canvas.addEventListener('lostpointercapture', touchEnd);
  fireEl.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!canPlay()) return;
    clean(e);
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
  function release() {
    for (const [el, id] of [[canvas, TT.look], [canvas, TT.stick], [fireEl, TT.fire]]) {
      if (id !== null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
    }
    TT.stick = TT.look = TT.fire = TT.stickTap = null; TT.mode = TT.aim = '';
    tap.cancel();
    input.stick.x = input.stick.z = 0;
    input.stickRun = input.fire = input.trigger = false;
    stickEl.hidden = true;
    fireEl.classList.remove('down');
  }
  return release;
}

// 다른 손가락이 화면에 닿아 있으면 브라우저가 click을 만들지 않는다. 걸으면서도 버튼이 눌리게 손가락을 직접 받는다.
// 버튼 위에서 눌러 버튼 위에서 뗀 손가락만 친다 (화면을 누르고 있다가 버튼 자리에서 뗀 손가락은 아니다)
export function tapButton(el, run) {
  let id = null;
  el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') id = e.pointerId; });
  el.addEventListener('pointerup', (e) => {
    if (e.pointerId !== id) return;
    id = null;
    const r = el.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) run();
  });
}

// ── 톡 누른 자리로 쏘기 ──
// 손가락이 닿은 화면 자리에서 사람을 찾고, 총알이 갈 방향을 준다. 손가락이 몸에 닿아 있으면 손가락 그대로,
// 살짝 벗어났으면(손가락 굵기만큼) 그 사람 몸 쪽으로 보낸다. 누르고 있으면 그 사람이 쓰러질 때까지, 그다음은 손가락 옆 사람.
export function makeTapAim({ THREE, camera, live, player, input, headR, losClear, now, shoot, dropShot = () => {}, heavy = () => false }) {
  const PARTS = [['hc', 'hc', headR], ['ta', 'tb', 0.22], ['la', 'lb', 0.16]];
  const PAD = 24, PAD_NEXT = 46;         // 손가락 굵기 (화면 px)
  // 사람 위에 닿은 손가락을 지켜보는 시간(초). 이미 움직이기 시작했으면 조금 더, 9px 넘게 미끄러졌으면 휙인지 갈릴 때까지, 몇 발 없는 센 무기도 조금 더. 빈 데는 0.26초
  const PRESS_T = 0.06, MOVING_T = 0.1, SLID_T = 0.2, HEAVY_T = 0.12, WAIT_T = 0.26;
  const A = {
    on: false,      // 이번 총알이 손가락 쪽으로 나가는지
    hold: false, x: 0, y: 0, p: null, part: 0, side: 0, fresh: false, till: 0, again: 0, lostT: 0, count: 0,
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
    A.p = FOUND.p; A.part = FOUND.part; A.fresh = true; A.side = 0;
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
    return spot(A.side, out).sub(_o).normalize();
  };
  // 쏜 뒤: 총이 그쪽을 가리키고, 시점도 그쪽으로 아주 조금 따라 돈다
  A.fired = (d) => {
    const yaw = Math.atan2(-d.x, -d.z), dy = Math.atan2(Math.sin(yaw - player.yaw), Math.cos(yaw - player.yaw)), dp = Math.asin(clamp(d.y, -1, 1)) - player.pitch;
    A.turnY = clamp(dy * 0.3, -0.3, 0.3); A.turnP = clamp(dp * 0.12, -0.08, 0.08);
    A.gunY = clamp(dy * 0.62, -0.5, 0.5); A.gunP = clamp(dp * 0.5, -0.3, 0.3); A.gunT = now() + 0.28;
    A.fresh = false; A.count++;
  };
  const fire = () => { input.trigger = true; shoot(!A.p); input.trigger = false; };
  // 이어서 쏠 자리: 누른 부위의 가운데. 가운데가 문틀 같은 데 가렸으면 보이는 쪽 가장자리 (side: 0 가운데, 1·-1 양옆)
  function spot(side, out) {
    const [k0, k1, r] = PARTS[A.part];
    out.copy(A.p[k0]).lerp(A.p[k1], 0.35);
    const dx = out.x - player.x, dz = out.z - player.z, k = side * r * 0.75 / (Math.hypot(dx, dz) || 1);
    out.x -= dz * k; out.z += dx * k;
    return out;
  }
  // 지금 화면에 보이는 사람인지 (화면 옆이나 뒤로 나갔거나 벽에 다 가렸으면 아니다)
  function seen(p) {
    const f = focal(), W = window.innerWidth / 2 + PAD;
    const inView = ['hc', 'ta', 'la'].some((k) => { _a.copy(p[k]).applyMatrix4(camera.matrixWorldInverse); return _a.z < -0.05 && Math.abs(_a.x / _a.z * f) < W; });
    if (inView) for (const side of [0, 1, -1]) {
      spot(side, _s);
      if (losClear(player.x, player.eye, player.z, _s.x, _s.y, _s.z)) { A.side = side; return true; }
    }
    return false;
  }
  // 손가락이 닿았다. 붙잡혔으면 바로 찌른다. 아니면 누구 위인지 기억해 두고 지켜본다:
  // 그사이 끌면 없던 일(drop), 떼면 그 사람에게 한 발(up), 가만히 있으면 쏘기 시작(begin)
  let waiting = null;
  A.press = (x, y, begin) => {
    if (player.clingers.length) {
      A.on = A.hold = true; A.x = x; A.y = y; A.p = null; A.till = A.again = 0; waiting = null;
      fire();
      return 'shoot';
    }
    const on = find(x, y, PAD, alert), t = now();
    waiting = { x, y, begin, p: on ? FOUND.p : null, part: FOUND.part, t0: t, t: t + (!on ? WAIT_T : heavy() ? HEAVY_T : PRESS_T) };
    return on ? 'press' : 'wait';
  };
  A.moving = (slid) => { if (waiting && waiting.p) waiting.t = Math.max(waiting.t, waiting.t0 + (slid ? SLID_T : MOVING_T)); };
  A.pending = () => !!(waiting && waiting.p);   // 사람을 누른 채 아직 안 쏜 상태
  A.drop = () => { waiting = null; };
  // 쏘려던 것을 그만둔다 (끌기로 바뀌었거나 터치가 취소됨). 달리다 눌러서 예약된 한 발도 없앤다
  A.abort = () => { waiting = null; A.release(); dropShot(); };
  const take = (w) => { A.on = true; A.x = w.x; A.y = w.y; A.p = w.p; A.part = w.part; A.fresh = true; A.side = 0; waiting = null; };
  A.up = (ok) => {
    if (!ok) { A.abort(); return; }
    if (waiting) { take(waiting); fire(); }
    A.release();
  };
  A.move = (x, y) => { A.x = x; A.y = y; };   // 다음 사람은 옮긴 손가락 옆에서 고른다
  A.release = () => { A.hold = false; A.till = now() + 0.35; };
  // 톡 눌렀다 뗀 자리: 사람이 있으면 (자고 있어도) 그 사람, 없으면 그 자리. 스틱 자리에서는 사람이 있을 때만.
  A.tap = (x, y, needPerson, onlyAlert) => {
    const on = !player.clingers.length && pick(x, y, PAD, onlyAlert ? alert : null);
    if (needPerson && !on && !player.clingers.length) return;
    if (!on) A.p = null;
    A.on = true; A.hold = false; A.x = x; A.y = y; A.till = now() + 0.35;
    fire();
  };
  A.cancel = () => { A.on = A.hold = A.over = false; A.p = null; waiting = null; A.turnY = A.turnP = A.gunY = A.gunP = 0; input.tapFire = false; };
  A.tick = (dt) => {
    if (waiting && now() >= waiting.t) {
      const w = waiting, grabbed = player.clingers.length > 0;
      if (w.p && !gone(w.p) && !grabbed) {
        // 가만히 누르고 있다: 첫 발. 다음 발부터는 톡으로 칠 시간이 지난 뒤에 이어진다 (톡 한 번에 두 발 나가지 않게)
        take(w); A.hold = true; A.again = w.t0 + WAIT_T; w.begin(); fire();
      } else if (grabbed || pick(w.x, w.y, PAD * 0.5, alert)) {
        waiting = null; A.on = A.hold = true; A.x = w.x; A.y = w.y; A.again = 0; w.begin();
      }
    }
    if (A.hold) {
      const grabbed = player.clingers.length > 0, lost = !gone(A.p) && !seen(A.p);
      A.lostT = lost ? A.lostT + dt : 0;
      // 쓰러졌거나 화면에서 안 보이게 됐으면 손가락 옆에 있는 다음 사람
      if (!grabbed && (gone(A.p) || A.lostT > 0.25)) { A.p = null; A.lostT = 0; pick(A.x, A.y, PAD_NEXT, alert); }
      input.tapFire = grabbed || (!!A.p && !lost && now() >= A.again);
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
