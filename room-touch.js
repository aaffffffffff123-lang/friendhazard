// 고시원·찜질방·연구소가 같은 이동 스틱·둘러보기·사격 제스처를 사용한다.
// 왼쪽: 손가락 닿은 자리에 생기는 스틱. 오른쪽: 끌면 둘러보고, 끈 채로 두면 문지르지 않아도 그쪽으로 계속 돈다. 사람을 톡 누르면 그 자리로 쏜다.
// 돌다가 조준점 앞에 사람이 오면 거기서 선다 (겨눈 사람을 지나치지 않게). 그쪽으로 살짝 더 밀면 지나가서 다시 계속 돈다.
// 누르고 있으면 그 사람이 쓰러질 때까지 쏘고, 누른 채로 끌면 쏘면서 둘러본다.
// 조준경을 보는 동안은 걷지 않으니 왼손도 오른손과 똑같이 조준을 움직인다.
// 사람 위에 닿아도 아주 잠깐(0.06초) 지켜보고 쏜다. 그사이 끌면 둘러보기만 하고 총은 안 나간다. 왼쪽에서 끌면 언제나 걷기다.
// 발사 버튼은 화면 가운데 조준점으로 쏜다 (가로로 들면 엄지가 가운데까지 안 닿는다).
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const smooth = (value) => { const k = clamp(value, 0, 1); return k * k * (3 - 2 * k); };
const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

export function bindRoomTouch({ canvas, stickEl, fireEl, input, player, getSensitivity, onTouch, skipIntro, canPlay, fireNow, tap, xhairEl, aiming = () => false }) {
  const TT = { stick: null, sx: 0, sy: 0, px: 0, py: 0, stickTap: null, aim: '', scope: false, look: null, fire: null };
  const knobEl = stickEl.querySelector('.knob');
  const STICK_R = 56;
  const TAP_MS = 260, TAP_PX = 9;        // 이보다 짧고 덜 움직였으면 톡 누른 것
  const SWIPE_MS = 200, SWIPE_PX = 15;   // 사람 위에서 시작했어도 휙 끌면 둘러보기
  // 오른손 고리: 왼쪽 스틱과 같은 모양을 옅게 그린다. 버튼보다 아래에 깔린다
  const ringEl = document.createElement('div');
  ringEl.hidden = true; ringEl.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;opacity:.62';
  ringEl.innerHTML = '<div style="position:absolute;box-sizing:border-box;left:-58px;top:-58px;width:116px;height:116px;border-radius:50%;border:2.5px solid rgba(255,255,255,.8);background:rgba(31,26,36,.16)"></div>'
    + '<div style="position:absolute;left:-24px;top:-24px;width:48px;height:48px;border-radius:50%;background:rgba(255,255,255,.88);box-shadow:0 3px 0 rgba(31,26,36,.35)"></div>';
  stickEl.after(ringEl);
  const place = (el, knob, x, y, dx, dy) => { el.style.transform = `translate3d(${x}px, ${y}px, 0)`; knob.style.transform = `translate(${dx}px, ${dy}px)`; };

  // ── 둘러보는 손가락 ──
  // 움직이는 동안은 손가락이 간 만큼만 돈다. 끈 채로 멈춰 있으면 그쪽으로 계속 돈다. 멀리 밀수록 빨리 돌고, 떼면 바로 멈춘다 (이동 스틱과 같은 손동작).
  // 조준점 앞에 사람이 있으면 멈춰 있는 손가락은 돌리지 않는다. 사람 쪽으로 돌던 중이면 그 사람에게서 선다.
  // dead: 이만큼 밀 때까지는 멈춰 있어도 저절로 안 돈다. 쏘는 손가락은 힘이 들어가 밀리기 쉬우니 더 넉넉히
  const DEAD = 18, DEAD_FIRE = 26, FULL = 50;   // FULL: 이만큼 밀면 가장 빨리 돈다
  const SWEEP = 66;    // 조준경에서 이만큼 쭉 밀면 앞에 사람이 있어도 훑으며 간다 (광장에는 사람이 빽빽해서). 그보다 짧으면 겨누는 중으로 본다
  const PASS = 8;      // 사람 앞에 선 뒤 그쪽으로 이만큼 더 밀면 바로 지나간다
  // p 지금 자리, o 가운데, f 가장 멀리 밀었던 자리, e 가운데에서 민 만큼 [가로, 세로]
  // sp 손가락 빠르기(px/ms), stop 사람 앞에 선 자리, skip 그냥 지나가기로 한 사람들, grip 사람에게 걸리는 힘이 남은 만큼(px), more 고리 끝을 넘겨 더 민 만큼(px)
  const thumb = () => ({ on: false, dead: DEAD, p: [0, 0], o: [0, 0], f: [0, 0], e: [0, 0], v: 0, vt: 0, t: 0, full: 0, yaw: 0, pitch: 0, mode: '', x0: 0, y0: 0, t0: 0, far: 0, drag: false, mx: 0, my: 0, sx: 0, sy: 0, sp: 0, w: 0, more: 0, way: 0, stop: null, skip: null, grip: 0 });
  const RIGHT = thumb(), LEFT = thumb(), FIRE = thumb(), THUMBS = [RIGHT, LEFT, FIRE];
  let presser = null;   // 지금 사람을 누르고 있는 손가락 (다른 손가락이 끌어도 그 총은 그대로 나가게)
  function hold(h, x, y, now, dead) {
    h.on = true; h.dead = dead; h.p = [x, y]; h.o = [x, y]; h.f = [x, y]; h.e = [0, 0];
    h.v = h.t = h.full = h.yaw = h.pitch = h.mx = h.my = h.sx = h.sy = h.sp = h.w = h.more = h.way = 0; h.vt = now; h.stop = h.skip = null; h.grip = GRIP; dim(h, false);
  }
  // 사람 앞에 서 있는 동안은 고리를 흐리게 (지금은 안 돈다는 표시)
  const dim = (h, on) => { (h === LEFT ? stickEl : ringEl).style.opacity = on ? '.26' : h === LEFT ? '' : '.62'; };
  function letGo(h) { h.on = false; h.mode = ''; h.t = h.full = 0; h.e = [0, 0]; h.stop = h.skip = null; dim(h, false); if (presser === h) presser = null; if (h !== LEFT) ringEl.hidden = true; }
  // 가운데에서 얼마나 밀었는지. 되돌릴 때는 두 배 넘게 빨리 가운데로 온 것으로 쳐서, 조금만 당겨도 멈추고 바로 반대로 돌 수 있다 (4px까지는 손떨림)
  function push(h, x, y) {
    const P = [x, y];
    for (let i = 0; i < 2; i++) {
      const d = P[i] - h.o[i], far = h.f[i] - h.o[i];
      if (d * far <= 0 || Math.abs(d) > Math.abs(far)) h.f[i] = P[i];
      const back = Math.max(0, Math.abs(h.f[i] - P[i]) - 4) * 1.3;
      if (Math.abs(d) > back) h.e[i] = d - Math.sign(d) * back;
      else { h.e[i] = 0; h.o[i] = h.f[i] = P[i]; }
    }
    h.p = P;
    // 고리 끝을 넘으면 고리가 따라온다
    const l = Math.hypot(h.e[0], h.e[1]);
    if (l > STICK_R) { h.more += l - STICK_R; for (let i = 0; i < 2; i++) { const over = h.e[i] * (1 - STICK_R / l); h.o[i] += over; h.e[i] -= over; } }
    else if (l < STICK_R * 0.8) h.more = 0;
    if (h === LEFT) { stickEl.hidden = false; place(stickEl, knobEl, x - h.e[0], y - h.e[1], h.e[0], h.e[1]); }
    else { ringEl.hidden = l < (h === FIRE ? DEAD_FIRE : 8); place(ringEl, ringEl.lastChild, x - h.e[0], y - h.e[1], h.e[0], h.e[1]); }
  }
  // 손가락을 따라 도는 몫 (1px에 몇 배로 도는지). 천천히 끌면 세밀하게, 휙 끌면 크게 돈다. 조준경에서는 천천히 끌 때 더 세밀하다
  const ratio = (v, scope) => (scope ? 0.3 + 0.54 * smooth((v - 0.08) / 0.7) : 0.46 + 0.58 * smooth((v - 0.12) / 0.8)) + 0.45 * smooth((v - 0.85) / 0.9);
  // 사람을 가로질러 지나가려면 손가락을 적어도 이만큼(px)은 움직여야 한다. 멀어서 작게 보이는 사람도 엄지로 맞출 수 있게.
  // 빨리 끌면 덜 걸리고, 한 번에 이어서 끄는 동안 걸리는 양은 GRIP까지다 (사람이 많은 데를 지날 때 문지르게 되지 않게)
  const GRIP = 20, cross = (v, scope) => (scope ? 0 : 17 - 11 * smooth((v - 0.6) / 0.7));
  function drag(h, x, y, now) {
    const dx = x - h.p[0], dy = y - h.p[1], len = Math.hypot(dx, dy), scope = aiming();
    const wide = clamp(640 / window.innerWidth, 1, 1.6);
    const dt = clamp(now - h.vt, 4, 60); h.vt = now;
    h.v += (len / dt - h.v) * (1 - Math.exp(-dt / 40));   // 손가락 빠르기 (px/ms)
    h.mx += dx; h.my += dy;
    const gain = 0.0066 * getSensitivity() * ratio(h.v, scope) * wide;   // 1px에 도는 각도. 위아래는 조금 둔하게
    const yaw = player.yaw, pitch = player.pitch, cost = cross(h.v, scope), near = dx && cost > 1 && h.grip > 0 ? tap.beside() : null;
    let turned = 0;
    for (let i = 0, n = near && near.length ? Math.ceil(Math.abs(dx) / 2) : 1; i < n; i++) {
      let k = 1;
      if (near && h.grip > 0) for (const q of near) {
        const f = clamp(2 * q.r / (cost * gain), 0.25, 1);
        k = Math.min(k, f + (1 - f) * clamp((Math.abs(q.x - turned) - q.r) / q.m, 0, 1));
      }
      turned += dx / n * gain * k; h.grip -= Math.abs(dx / n) * (1 - k);
    }
    player.yaw -= turned;
    player.pitch = clamp(player.pitch - dy * gain / wide * 0.75 * (1 + (wide - 1) * 0.4), -1.32, 1.32);
    h.yaw += player.yaw - yaw; h.pitch += player.pitch - pitch;
    input.lookIdle = 0;
    tap.turnY = tap.turnP = 0;
    push(h, x, y);
  }
  // 멈춰 있는 손가락이 이어서 돌리는 몫 (매 프레임). 화면 끝에 가까워 더 밀 데가 없으면 그만큼만 밀어도 끝까지 민 것으로 친다
  const room = (h, i) => { const size = i ? window.innerHeight : window.innerWidth; return clamp(h.e[i] > 0 ? size - 10 - (h.p[i] - h.e[i]) : h.p[i] - h.e[i] - 10, 30, FULL); };
  const atEdge = (h) => { const [ex, ey] = h.e, [x, y] = h.p; return (Math.abs(ex) > 26 && (ex > 0 ? window.innerWidth - x : x) < 14) || (Math.abs(ey) > 26 && (ey > 0 ? window.innerHeight - y : y) < 14); };   // 화면 끝까지 밀었는지
  const curve = (d, dead, full) => { const from = Math.min(dead, full * 0.42); return Math.pow(clamp((d - from) / (full - from), 0, 1), 1.5); };
  // 사람 앞에 선 손가락. 아직 서 있을 때면 true
  function standing(h, dt, scope) {
    const s = h.stop, dx = h.p[0] - s.x, dy = h.p[1] - s.y, on = dx * s.ux + dy * s.uy, front = tap.facing(s.p), moved = Math.hypot(dx, dy) >= PASS;
    // 그 사람이 쓰러지거나 비켜났으면 다시 돈다. 조준경에서는 손가락을 움직일 때까지 그대로 있는다
    s.gone = front || scope ? 0 : s.gone + dt;
    if (!moved && s.gone < 0.2) return true;
    h.stop = null; h.t = h.full = h.w = 0; dim(h, false);
    if (!moved) return false;
    // 그쪽으로 더 밀었으면 지나간다. 그 사람을 두고 가는 것이면 지금 화면에 보이는 사람들은 다 지나치고, 새로 나타나는 사람에게서 선다.
    // 다른 쪽으로 움직였으면 겨누는 중이다. 선 자리가 새 가운데가 된다
    if (on > Math.abs(dx * s.uy - dy * s.ux)) h.skip = front ? tap.shown(scope) : null;
    else { h.o = [s.x, s.y]; h.f = [h.p[0], h.p[1]]; h.e = [dx, dy]; h.skip = null; }
    return false;
  }
  tap.look = (dt) => {
    const scope = aiming(), sens = getSensitivity();
    if (TT.stick !== null && TT.scope !== scope) leftTo(scope);
    if (tap.cur && !tap.out) {
      const edge = (v, half, dead) => { const n = v / half - 1; return Math.sign(n) * Math.pow(clamp((Math.abs(n) - dead) / (0.95 - dead), 0, 1), 1.5); };
      const kx = edge(tap.cx, window.innerWidth / 2, scope ? 0.4 : 0.35), ky = edge(tap.cy, window.innerHeight / 2, scope ? 0.45 : 0.55) * (scope ? 1 : 0.45);
      const over = tap.over ? (scope ? 0.4 : 0.55) + 0.3 * Math.min(1, Math.hypot(kx, ky)) ** 2 : 1;
      turn(kx * (scope ? 1.4 : 2.4) * sens * over * dt, ky * (scope ? 1.4 : 2.4) * sens * over * dt);
    }
    tap.held = false;
    tap.rest = THUMBS.some((h) => h.on && (h.mode === 'look' || (h === FIRE && Math.hypot(h.e[0], h.e[1]) > 12))) ? 0 : tap.rest + dt;
    for (const h of THUMBS) {
      if (!h.on) continue;
      // 손가락 빠르기. 방향까지 넣어 고르게 해서 가만히 댄 손의 떨림은 지워진다
      const q = 1 - Math.exp(-dt / 0.035); h.sx += (h.mx / (dt * 1000) - h.sx) * q; h.sy += (h.my / (dt * 1000) - h.sy) * q; h.mx = h.my = 0; h.sp = Math.hypot(h.sx, h.sy);
      if (h.sp < 0.1) h.grip = GRIP;
      if (h.stop && standing(h, dt, scope)) { tap.held = true; continue; }
      const [ex, ey] = h.e, ax = Math.abs(ex), ay = Math.abs(ey);
      let x, y;
      if (scope) {   // 조준경: 위아래도 똑같이 돈다. 거의 옆으로만 밀었으면 위아래로는 안 흐른다
        const ux = Math.max(0, ax - ay * 0.2), uy = Math.max(0, ay - ax * 0.2), l = Math.hypot(ux, uy), k = l ? curve(Math.hypot(ax, ay), h.dead, room(h, ax > ay ? 0 : 1)) / l : 0;
        x = ux * k; y = uy * k;
      } else { x = curve(ax, h.dead, room(h, 0)); y = curve(ay - ax * 0.5, h.dead + 8, room(h, 1) + 6) * 0.45; }   // 걸을 때 위아래는 똑바로 밀 때만, 천천히
      if (!x && !y) { h.t = h.full = 0; if (h.sp < 0.25 && (h.mode === 'look' || h === FIRE)) tap.held = true; continue; }
      const still = 1 - smooth((h.sp - 0.03) / 0.12);   // 움직이는 동안은 손가락만 따라간다
      // 끌다가 멈춘 손가락이 겨누던 중일 수 있으면 잠깐 기다렸다가 돌기 시작한다 (다시 끌 틈)
      const sweep = scope && (Math.hypot(ax, ay) + h.more >= SWEEP || atEdge(h));
      h.w += dt * still - (1 - still) * h.w; if (h.w < (scope ? sweep && tap.over ? 0.3 : 0.15 : tap.close() ? 0.09 : 0)) continue;
      if (sweep && !h.skip) h.skip = tap.shown(true);   // 쭉 밀었다: 지금 보이는 사람들은 지나치고 새로 나타나는 무리에서 선다
      h.t += dt * still; h.full = x > 0.93 || y > (scope ? 0.93 : 0.42) ? h.full + dt * still : 0;
      const g = still * Math.min(1, 0.4 + h.t * 3) * (1 + 0.3 * clamp((h.full - 0.2) / 0.3, 0, 1)) * (scope ? 2.2 : 3.6) * sens;
      let vx = Math.sign(ex) * x * g, vy = Math.sign(ey) * y * g; const v = Math.hypot(vx, vy);
      if (v < 1e-5) continue;
      if (vx * h.way < 0) h.skip = null; h.way = vx;   // 반대로 돌면 지나치기로 한 사람들은 잊는다
      // 조준점이 가는 쪽에 사람이 있으면 그 사람에게서 선다. 손가락 밑의 사람을 쏘면서 둘러보는 중이면 서지 않는다
      if (still > 0.5 && h.mode !== 'shoot') {
        const c = tap.ahead(vx / v, vy / v, h.t < 0.1 && !sweep, h.skip, scope ? 0 : (h.t < 0.1 ? 0.1 : 0.28) * Math.abs(vx / v));
        // 가운데까지 가서 선다. 끌어서 이미 몸 위에 올려 두었으면 그 자리에 그대로 선다
        if (c && (c.a < c.r * 0.12 || (c.on && h.t < 0.1))) { h.stop = { p: c.p, x: h.p[0], y: h.p[1], ux: vx / v, uy: vy / v, gone: 0 }; h.t = h.full = 0; dim(h, true); tap.held = true; continue; }
        if (c) {
          const k = Math.min(1, Math.max(c.min, Math.sqrt(2 * c.brake * c.a)) / v, c.a / (v * dt)); vx *= k; vy *= k;   // 화면이 끊기는 폰에서도 한 프레임에 건너뛰지 않게
          // 계단에서처럼 조준점보다 높거나 낮은 데 있는 사람이면 다 돌았을 때 높이도 맞게
          if (c.lift && !scope && h.t >= 0.1 && c.a < 0.6) vy -= c.lift * Math.min(1, v * k * dt / c.a) / dt;
        }
        else if (tap.over) { vx *= 0.65; vy *= 0.65; }
      }
      turn(vx * dt, vy * dt);
    }
  };
  function turn(x, y) {
    if (!x && !y) return;
    player.yaw -= x; player.pitch = clamp(player.pitch - y, -1.32, 1.32);
    if (y) input.lookIdle = 0;
    tap.turnY = tap.turnP = 0;
  }

  // 마우스를 화면 가운데에 잡아 둘 수 없는 곳(일부 앱 안 브라우저 등): 십자선이 마우스를 따라다니고 총알도 그 자리로 나간다. 가운데에서 멀리 두면 그쪽으로 계속 돈다
  tap.point = (e) => {
    tap.cur = !!e; tap.out = false;
    if (e) { tap.cx = clamp(e.clientX, 0, window.innerWidth); tap.cy = clamp(e.clientY, 0, window.innerHeight); }
    xhairEl.style.left = e ? tap.cx + 'px' : ''; xhairEl.style.top = e ? tap.cy + 'px' : '';
    canvas.style.cursor = e ? 'none' : '';
  };
  document.documentElement.addEventListener('mouseleave', () => { tap.out = true; });

  // 오른손, 그리고 조준경을 보는 동안의 왼손이 똑같이 쓴다. person: 사람을 누르고 있으면 쏠지
  function lookDown(h, x, y, now, person) {
    hold(h, x, y, now, DEAD);
    h.x0 = x; h.y0 = y; h.t0 = now; h.far = 0; h.drag = false;
    // 다가오는 사람 위면 'press'(아주 잠깐 지켜보고 쏜다), 빈 데면 'wait'(둘러보기를 기다린다). 빈 데를 누르고 있는데 사람이 손가락 밑으로 들어오면 그때부터 쏜다
    if (!person) { h.mode = 'wait'; return; }
    presser = h;
    h.mode = tap.press(x, y, () => { h.mode = 'shoot'; h.dead = DEAD_FIRE; });
  }
  function lookMove(h, x, y, now) {
    const far = Math.hypot(x - h.x0, y - h.y0), mine = presser === h;
    h.far = Math.max(h.far, far);
    if (h.mode === 'shoot') {
      if (now - h.t0 < SWIPE_MS && far > SWIPE_PX) { if (mine) tap.abort(); h.mode = 'look'; h.dead = DEAD; }
      else {
        if (!h.drag && far <= TAP_PX) { h.p = [x, y]; return; }
        h.drag = true; if (mine) tap.move(x, y);   // 누른 채로 끌면 쏘면서 둘러본다
      }
    }
    if (h.mode === 'wait') { if (far < 4) return; h.mode = 'look'; if (mine) tap.drop(); }
    if (h.mode === 'press') {
      if (far <= TAP_PX) { h.p = [x, y]; if (far > 3 && mine) tap.moving(); return; }
      // 9px부터 화면은 돈다. 아직 휙은 아니니 사람을 누른 것은 0.2초까지 남겨 둔다 (살짝 미끄러진 톡도 쏘게)
      h.mode = 'look'; if (mine) tap.moving(true);
    }
    if (far > SWIPE_PX && mine && h.mode !== 'shoot') { tap.drop(); presser = null; }
    drag(h, x, y, now);
  }
  // 뗐다. 톡 누른 것이면 true (톡 누르다 흔들려 살짝 돈 만큼은 되돌린다)
  function lookUp(h, lifted, now) {
    const mine = presser === h, go = lifted && canPlay();
    let quick = false;
    if (mine && (h.mode === 'press' || h.mode === 'shoot' || tap.pending())) tap.up(go);
    else if (go && now - h.t0 < TAP_MS && h.far < TAP_PX) { player.yaw -= h.yaw; player.pitch -= h.pitch; quick = true; }
    if (mine) tap.drop();
    letGo(h);
    return quick;
  }

  // 조준경을 대거나 떼면 왼손이 하던 일(걷기·조준)을 바꾼다. 손가락이 지금 있는 자리가 새 가운데다
  function leftTo(scope) {
    if (TT.aim) { tap.abort(); TT.aim = ''; }
    if (!scope && presser === LEFT) tap.abort();
    TT.scope = scope; TT.stickTap = null; TT.sx = TT.px; TT.sy = TT.py;
    input.stick.x = input.stick.z = 0; input.stickRun = false;
    if (scope) { lookDown(LEFT, TT.px, TT.py, performance.now(), false); LEFT.far = TAP_PX; } else letGo(LEFT);
    stickEl.hidden = false; place(stickEl, knobEl, TT.px, TT.py, 0, 0);
  }

  const inStickZone = (x, y) => { const VW = window.innerWidth, VH = window.innerHeight; return x < VW * 0.45 && (VW >= VH || y > VH * 0.42); };
  // 왼쪽이라도 엄지가 걷느라 놓이는 높이보다 위에서 사람을 누르고 있으면 쏜다 (왼쪽에서 오는 사람도 계속 쏘게). 끌면 걷기다
  const AIM_Y = 0.6;
  const aimLeft = (x, y) => TT.look === null && y < window.innerHeight * AIM_Y && tap.at(x, y);
  // 화면에 다른 손가락이 없는데 누르고 있다는 기록이 남아 있으면 (브라우저가 뗐다는 신호를 빠뜨린 것) 비우고 시작한다
  const held = () => TT.stick !== null || TT.look !== null || TT.fire !== null;
  const clean = (e) => { if (e.isPrimary && held()) release(); };
  // 맡은 일이 없는 손가락: 양손이 다 차 있을 때 하나 더 댄 손가락. 톡 누르면 그 자리의 사람을 쏜다
  const SPARE = new Map();
  // 화면에 댄 채로 있던 손가락(구출 장면이나 멈춤 화면을 지나온 손가락)이 다시 움직이면 뗐다 대지 않아도 이어서 쓴다
  function adopt(e, x, y) {
    if (e.pointerType === 'mouse' || !e.buttons || !canPlay()) return;
    const left = inStickZone(x, y);
    if (left ? TT.stick !== null : TT.look !== null) return;
    if (left) {
      TT.stick = e.pointerId; TT.sx = TT.px = x; TT.sy = TT.py = y; TT.stickTap = null; TT.aim = ''; TT.scope = aiming();
      stickEl.hidden = false; place(stickEl, knobEl, x, y, 0, 0);
      if (TT.scope) { lookDown(LEFT, x, y, e.timeStamp, false); LEFT.far = TAP_PX; }
    } else { TT.look = e.pointerId; lookDown(RIGHT, x, y, e.timeStamp, false); RIGHT.far = TAP_PX; }
    SPARE.delete(e.pointerId);
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    onTouch();
    if (tap.cur) tap.point(null);
    if (skipIntro()) return;
    if (!canPlay()) return;
    clean(e);
    const x = e.clientX, y = e.clientY;
    if (TT.stick === null && inStickZone(x, y)) {
      TT.stick = e.pointerId; TT.sx = TT.px = x; TT.sy = TT.py = y; TT.scope = aiming(); TT.aim = '';
      TT.stickTap = { x, y, t: e.timeStamp };   // 왼손으로 톡 눌러도 쏜다
      stickEl.hidden = tap.at(x, y);          // 사람 위라면 톡 누른 것일 수 있으니 끌기 시작할 때 스틱을 보여 준다
      place(stickEl, knobEl, x, y, 0, 0);
      if (TT.scope) lookDown(LEFT, x, y, e.timeStamp, aimLeft(x, y));
      else if (aimLeft(x, y)) TT.aim = tap.press(x, y, () => { TT.aim = 'shoot'; });
    } else if (TT.look === null || (RIGHT.mode === 'wait' && !inStickZone(x, y))) {   // 가만히 얹혀 있기만 한 손가락(손바닥)은 오른쪽에 새로 닿은 손가락에 자리를 내준다
      if (TT.aim) { tap.abort(); TT.aim = ''; }            // 오른손이 오면 왼손은 걷기(조준경에서는 조준)로 돌아간다
      if (presser === LEFT) { tap.abort(); presser = null; LEFT.mode = 'look'; LEFT.dead = DEAD; }
      TT.look = e.pointerId;
      lookDown(RIGHT, x, y, e.timeStamp, true);
    } else { SPARE.set(e.pointerId, { x, y, t: e.timeStamp }); return; }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    e.preventDefault();
  });
  canvas.addEventListener('pointermove', (e) => {
    const x = e.clientX, y = e.clientY;
    if (e.pointerId === TT.look) { lookMove(RIGHT, x, y, e.timeStamp); return; }
    if (e.pointerId !== TT.stick) { const q = SPARE.get(e.pointerId); if (!q || Math.hypot(x - q.x, y - q.y) > TAP_PX) adopt(e, x, y); return; }
    TT.px = x; TT.py = y;
    if (TT.scope) { lookMove(LEFT, x, y, e.timeStamp); return; }
    let dx = x - TT.sx, dy = y - TT.sy;
    const l = Math.hypot(dx, dy);
    if (TT.aim) {   // 왼쪽에서 사람을 누르던 손가락: 끌면 쏘기를 그만두고 걷는다
      if (l <= SWIPE_PX) { if (l > 3) tap.moving(l >= TAP_PX); return; }
      tap.abort(); TT.aim = '';
    }
    if (l > TAP_PX) { TT.stickTap = null; stickEl.hidden = false; }
    if (l > STICK_R) { const over = l - STICK_R; TT.sx += dx / l * over; TT.sy += dy / l * over; dx = x - TT.sx; dy = y - TT.sy; }
    place(stickEl, knobEl, TT.sx, TT.sy, dx, dy);
    // 가운데 근처는 무시하고 부드럽게
    const len = Math.hypot(dx, dy), m = len / STICK_R, dead = 0.12;
    const k = m < dead ? 0 : clamp((m - dead) / (1 - dead), 0, 1);
    input.stick.x = len ? dx / len * k : 0;
    input.stick.z = len ? dy / len * k : 0;
    // 앞으로 끝까지 밀면 달리기
    input.stickRun = k > 0.96 && dy < 0 && Math.abs(dx) < -dy * 0.6;
  });
  function touchEnd(e) {
    const lifted = e.type === 'pointerup';
    if (e.pointerId === TT.stick) {
      const q = TT.stickTap, aim = TT.aim;
      const quick = TT.scope ? lookUp(LEFT, lifted, e.timeStamp) && q : lifted && !aim && q && e.timeStamp - q.t < TAP_MS && canPlay();
      TT.stick = TT.stickTap = null; TT.aim = ''; input.stick.x = input.stick.z = 0; input.stickRun = false; stickEl.hidden = true;
      if (aim) tap.up(lifted && canPlay());
      // 걷는 엄지 자리에서는 다가오는 사람만 (잠깐 댔다 뗀 엄지가 자는 사람을 쏘지 않게). 오른손이 쏘는 중이면 끊지 않는다
      else if (quick && RIGHT.mode !== 'shoot') tap.tap(q.x, q.y, true, q.y > window.innerHeight * AIM_Y);
    }
    if (e.pointerId === TT.look) {
      TT.look = null;
      if (lookUp(RIGHT, lifted, e.timeStamp)) tap.tap(RIGHT.x0, RIGHT.y0);
    }
    const q = SPARE.get(e.pointerId);
    if (q) {
      SPARE.delete(e.pointerId);
      if (lifted && canPlay() && e.timeStamp - q.t < TAP_MS && Math.hypot(e.clientX - q.x, e.clientY - q.y) < TAP_PX && RIGHT.mode !== 'shoot' && !tap.pending()) tap.tap(q.x, q.y, true);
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
    TT.fire = e.pointerId; hold(FIRE, e.clientX, e.clientY, e.timeStamp, DEAD_FIRE);
    try { fireEl.setPointerCapture(e.pointerId); } catch (err) { /* 무시 */ }
    fireEl.classList.add('down');
    tap.cancel();
    input.fire = true; input.trigger = true;
    fireNow();
    input.trigger = false;
  });
  // 쏘면서 끌면 조준도 따라간다. 끈 채로 두면 쏘면서 계속 돈다
  fireEl.addEventListener('pointermove', (e) => { if (e.pointerId === TT.fire) drag(FIRE, e.clientX, e.clientY, e.timeStamp); });
  function fireUp(e) { if (e.pointerId !== TT.fire) return; TT.fire = null; letGo(FIRE); fireEl.classList.remove('down'); input.fire = false; }
  fireEl.addEventListener('pointerup', fireUp); fireEl.addEventListener('pointercancel', fireUp); fireEl.addEventListener('lostpointercapture', fireUp);
  function release() {
    for (const [el, id] of [[canvas, TT.look], [canvas, TT.stick], [fireEl, TT.fire]]) {
      if (id !== null && el.hasPointerCapture(id)) el.releasePointerCapture(id);
    }
    TT.stick = TT.look = TT.fire = TT.stickTap = null; TT.aim = '';
    THUMBS.forEach(letGo); SPARE.clear();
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
export function makeTapAim({ THREE, camera, live, player, input, headR, losClear, now, shoot, dropShot = () => {}, heavy = () => false, fine = () => false, stopAt = () => true }) {
  const PARTS = [['hc', 'hc', headR], ['ta', 'tb', 0.22], ['la', 'lb', 0.16]];
  const PAD = 24, PAD_NEXT = 46;         // 손가락 굵기 (화면 px)
  // 사람 위에 닿은 손가락을 지켜보는 시간(초). 이미 움직이기 시작했으면 조금 더, 9px 넘게 미끄러졌으면 휙인지 갈릴 때까지, 몇 발 없는 센 무기도 조금 더. 빈 데는 0.26초
  const PRESS_T = 0.06, MOVING_T = 0.1, SLID_T = 0.2, HEAVY_T = 0.12, WAIT_T = 0.26;
  const A = {
    on: false,      // 이번 총알이 손가락 쪽으로 나가는지
    hold: false, x: 0, y: 0, p: null, part: 0, side: 0, fresh: false, till: 0, again: 0, lostT: 0, count: 0,
    turnY: 0, turnP: 0, gunY: 0, gunP: 0, over: false,
    look: null,     // 끈 채로 둔 손가락이 이어서 돌리는 몫 (bindRoomTouch가 넣는다)
    cur: false, out: false, cx: 0, cy: 0, point: () => {},   // 십자선이 마우스를 따라다니는지, 그 자리 (bindRoomTouch가 넣는다)
    held: false,    // 둘러보는 손가락이 화면에 가만히 있는지 (bindRoomTouch가 넣는다)
    rest: 9,        // 손으로 둘러본 지 몇 초 지났는지 (bindRoomTouch가 넣는다)
    mark: null,     // 손으로 겨눠 둔 사람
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
  // ── 조준점 둘레의 사람 ──
  // 다가오는 사람마다 내 눈에서 본 방향을 적어 둔다 (한 프레임에 한 번). 몸은 발에서 머리까지 일곱 점, r은 그 자리 너비의 절반 (라디안)
  const AROUND = [], POOL = [], BESIDE = [], SPOTS = 7;
  let aroundOld = true;
  const HITS = { p: null, a: 0, r: 0, on: false, lift: 0, brake: 0, min: 0 };
  function around() {
    if (!aroundOld) return AROUND;
    aroundOld = false; AROUND.length = 0;
    const c = camera.position, wide = Math.min(1.2, Math.atan(window.innerWidth / 2 / focal()) + 0.4);
    for (const p of live) {
      if (p.state === 'dying' || p.state === 'cling' || !alert(p)) continue;
      const bx = (p.ta.x + p.tb.x) / 2 - c.x, bz = (p.ta.z + p.tb.z) / 2 - c.z, d = Math.hypot(bx, bz), yaw = Math.atan2(-bx, -bz);
      if (d < 0.3 || Math.abs(wrap(player.yaw - yaw)) > wide) continue;
      const n = AROUND.length, q = POOL[n] || (POOL[n] = { p: null, yaw: 0, pitch: 0, seen: null, at: new Float64Array(SPOTS * 3) });
      q.p = p; q.yaw = yaw; q.pitch = Math.atan2((p.ta.y + p.tb.y) / 2 - c.y, d); q.seen = null;
      for (let i = 0; i < SPOTS; i++) {
        const s = i < 2 ? p.lb : i < 4 ? p.ta : p.tb, e = i < 2 ? p.ta : i < 4 ? p.tb : p.hc, k = (i < 2 ? i : i < 4 ? i - 2 : i - 4) / 2;
        const x = s.x + (e.x - s.x) * k - c.x, y = s.y + (e.y - s.y) * k - c.y, z = s.z + (e.z - s.z) * k - c.z, l = Math.hypot(x, z);
        q.at[i * 3] = Math.atan2(-x, -z); q.at[i * 3 + 1] = Math.atan2(y, l); q.at[i * 3 + 2] = (i < 2 ? 0.16 : i < 5 ? 0.2 : headR * (i === 6 ? 0.92 : 0.8)) / l;
      }
      AROUND.push(q);
    }
    return AROUND;
  }
  // 조준점에서 그 사람 몸까지 (라디안. 몸 위면 0보다 작다)
  function gap(q) { let m = 1e9; for (let i = 0; i < SPOTS; i++) m = Math.min(m, Math.hypot(wrap(player.yaw - q.at[i * 3]), player.pitch - q.at[i * 3 + 1]) - q.at[i * 3 + 2]); return m; }
  const visible = (q) => { if (q.seen === null) q.seen = losClear(player.x, player.eye, player.z, q.p.hc.x, q.p.hc.y, q.p.hc.z) || losClear(player.x, player.eye, player.z, q.p.ta.x, q.p.ta.y + 0.1, q.p.ta.z); return q.seen; };
  // 조준점이 (ux 오른쪽, uy 아래)로 갈 때 가장 먼저 닿을 사람. a: 그 사람 가운데까지 남은 각도 (막 지나쳤으면 0보다 작다). on: 조준점이 이미 몸 위에 있는지. fresh: 손가락이 방금 멈췄다.
  // 걸을 때는 계단 위아래에 있어 조준점보다 조금 높거나 낮은 사람에게서도 선다 (slack: 그 폭)
  A.ahead = (ux, uy, fresh, skip, slack) => {
    const f = focal(), pad = 12 / f; let best = null;
    for (const q of around()) {
      if ((!fresh && !stopAt(q.p)) || (skip && skip.has(q.p))) continue;
      // 가는 길에서 가장 가까운 몸 자리
      let m = 1e9, a = 0, r = 0, lift = 1e9;
      for (let i = 0; i < SPOTS; i++) {
        const yaw = q.at[i * 3], pitch = q.at[i * 3 + 1], w = q.at[i * 3 + 2];
        const x = wrap(player.yaw - yaw), y = player.pitch - pitch, off = Math.abs(x * uy - y * ux);
        if (off - w > pad * 0.5 + slack) continue;
        if (off - w < m) { m = off - w; a = x * ux + y * uy; r = w; }
        if (i > 1 && Math.abs(y) < Math.abs(lift)) lift = -y;   // 몸통이나 머리까지 위아래로 벌어진 각도 (위가 +)
      }
      if (m > 1e8 || a < -(r + pad) || (best && a > best.a)) continue;
      if (a < 0 && !fresh && a < -r * 0.5) continue;   // 돌던 중에 이미 지나간 사람
      if (!visible(q)) continue;
      best = HITS; HITS.p = q.p; HITS.a = a; HITS.r = r; HITS.on = m <= 0 && Math.abs(a) < r; HITS.lift = m > 0 && lift < 1e8 ? lift : 0;
    }
    if (best) { best.brake = 9000 / f; best.min = 30 / f; }   // 화면에서 1초에 9000px씩 느려진다
    return best;
  };
  // 조준점 가까이에 있는 사람들: x 옆으로 벌어진 각도, r 너비의 절반, m 그 바깥으로 걸리기 시작하는 폭
  A.beside = () => {
    const m = 9 / focal(); BESIDE.length = 0;
    for (const q of around()) {
      let b = 1e9, x = 0, r = 0;
      for (let i = 0; i < SPOTS; i++) { const y = Math.abs(player.pitch - q.at[i * 3 + 1]), w = q.at[i * 3 + 2]; if (y < w + m && y < b) { b = y; x = wrap(player.yaw - q.at[i * 3]); r = w; } }
      if (b < 1e8 && Math.abs(x) < 0.6 && visible(q)) BESIDE.push({ x, r, m });
    }
    return BESIDE;
  };
  A.close = () => { const f = focal(); for (const q of around()) if (gap(q) < 60 / f && visible(q)) return true; return false; };   // 조준점 60px 안에 사람이 있는지
  // 지금 화면에 보이는 사람들. 조준경은 동그란 데만 보인다
  A.shown = (scope) => { const half = (scope ? Math.min(window.innerWidth, window.innerHeight) : window.innerWidth) / 2 / focal(), set = new Set(); for (const q of around()) if (Math.abs(Math.tan(clamp(wrap(player.yaw - q.yaw), -1.5, 1.5))) < half + q.at[SPOTS * 3 - 1] && visible(q)) set.add(q.p); return set; };
  A.facing = (p) => { const f = focal(); for (const q of around()) if (q.p === p) return gap(q) < 16 / f; return false; };   // 그 사람이 아직 조준점 앞에 있는지
  // 손으로 겨눠 둔 사람이 아직 앞에 있는지. 계단에서는 걸음에 따라 위아래로 어긋나므로 좌우만 본다
  A.kept = () => { if (A.mark && gone(A.mark)) A.mark = null; if (A.mark) for (const q of around()) if (q.p === A.mark) return Math.abs(wrap(player.yaw - q.yaw)) < 0.2 && visible(q); return false; };
  // 조준점 앞의 사람이 움직이면 화면도 절반쯤 따라간다. 손가락을 가만히 대고 있을 때, 그리고 뗀 뒤 발사 버튼으로 옮겨 가는 잠깐 동안만
  const TRAIL = { p: null, yaw: 0, pitch: 0, t: 0 };
  function trail(dt) {
    TRAIL.t = A.held ? 0.35 : Math.max(0, TRAIL.t - dt);
    if (TRAIL.t <= 0 || A.cur) { TRAIL.p = null; return; }
    const f = focal(), pad = 12 / f; let best = null, m = 1e9;
    for (const q of around()) { const o = gap(q) - (q.p === TRAIL.p ? pad / 2 : 0); if (o < pad && o < m) { m = o; best = q; } }
    if (!best || !visible(best)) { TRAIL.p = null; return; }
    if (best.p === TRAIL.p) {
      const top = 200 / f * dt, dy = wrap(best.yaw - TRAIL.yaw), dp = best.pitch - TRAIL.pitch;
      player.yaw += clamp(dy * 0.55, -top, top);
      player.pitch = clamp(player.pitch + clamp(dp * 0.55, -top, top), -1.32, 1.32);
    }
    TRAIL.p = best.p; TRAIL.yaw = best.yaw; TRAIL.pitch = best.pitch;
  }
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
  // 지금 쏘면 총알이 갈 곳: 톡 누른 자리, 아니면 십자선이 있는 자리 (화면 가운데, 마우스를 못 잡는 곳이면 마우스 자리)
  A.aim = (out) => (A.on ? A.dir(out) : A.cur ? ray(A.cx, A.cy, out) : camera.getWorldDirection(out));
  A.spot = () => (A.on ? [A.x, A.y] : A.cur ? [A.cx, A.cy] : null);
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
  A.cancel = () => { if (A.cur) A.point(null); A.on = A.hold = A.over = A.held = false; A.p = A.mark = TRAIL.p = null; TRAIL.t = 0; waiting = null; A.turnY = A.turnP = A.gunY = A.gunP = 0; input.tapFire = false; };
  A.tick = (dt) => {
    aroundOld = true;
    if (A.look) A.look(dt);
    trail(dt);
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
    A.over = find(A.cur ? A.cx : window.innerWidth / 2, A.cur ? A.cy : window.innerHeight / 2, fine() ? 0 : 6, alert);   // 십자선이 다가오는 사람 위에 있는지
    if (A.over && A.rest < 0.35) A.mark = FOUND.p;
    const k = 1 - Math.exp(-9 * dt), y = A.turnY * k, p = A.turnP * k;
    player.yaw += y; player.pitch = clamp(player.pitch + p, -1.32, 1.32); A.turnY -= y; A.turnP -= p;
    if (A.cur) { const f = focal(); A.gunY = clamp(-Math.atan((A.cx - window.innerWidth / 2) / f) * 0.62, -0.5, 0.5); A.gunP = clamp(Math.atan((window.innerHeight / 2 - A.cy) / f) * 0.5, -0.3, 0.3); }
    else if (now() > (A.gunT || 0)) { A.gunY = 0; A.gunP = 0; }
  };
  A.ray = ray;
  return A;
}

// ── 걷는 길을 따라 보기 ──
// 왼손으로 앞으로 걷기만 해도 모퉁이와 층계참에서 화면이 바닥 화살표 길을 따라 같이 돈다 (꺾을 때마다 손으로 돌리지 않아도 되게).
// 화살표 쪽으로 걷고 있을 때만 거든다. 손으로 둘러보는 동안과 그 뒤 0.5초, 조준점에 걸린 사람을 쏘는 동안, 붙잡혔을 때는 끼어들지 않는다.
// ahead(s, o, fresh): 지금 자리에서 길을 따라 s(m) 앞선 자리를 o에 적고 true, 길이 없으면 false. fresh: 이제 막 거들기 시작한다
// lane: 외길(계단). 어디를 보고 걷든 길 쪽으로 맞춘다. 외길이 아니면 비스듬히 걷던 만큼은 그대로 두고, 길이 꺾이는 만큼만 같이 돈다 (옆에 있는 탄약을 주우러 갈 수 있게)
export function makeFollow({ player, input, tap, ahead, ok = () => true, lane = false }) {
  const P = { x: 0, z: 0 }; let on = false, w = 0, off = 0, slow = 0, busy = 0, seek = true;
  return (dt) => {
    const z = input.stick.z, vel = Math.hypot(player.vx, player.vz);
    if (!ok() || tap.rest < 0.5) seek = true;   // 손으로 돌려 봤으면 어느 쪽으로 가는지 새로 정한다. 쏘거나 붙잡힌 뒤에는 가던 쪽을 이어 간다
    busy = (seek && tap.kept()) || (input.fire && tap.over) ? 0.35 : busy - dt;   // 손으로 겨눠 둔 사람이나 쏘고 있는 사람이 있으면 화면을 돌리지 않는다
    if (!ok() || player.clingers.length || z > -0.35 || Math.abs(input.stick.x) > -z * 0.75 || tap.rest < 0.5 || busy > 0 || !ahead((lane ? 2.1 : 1.25) + 0.14 * vel - 0.8 * clamp((slow - 0.15) / 0.3, 0, 1), P, !on && seek)) { on = false; w = slow = 0; return; }
    const a = wrap(Math.atan2(player.x - P.x, player.z - P.z) - player.yaw);
    if (Math.abs(a) > (lane ? 4 : on ? 1.75 : 0.6)) { on = false; w = 0; return; }
    if (!on) { on = true; seek = false; off = lane ? 0 : a; }
    // 문틀이나 모서리에 걸려 못 나아가면 바로 앞의 트인 자리부터 본다. 벽에 비비며 걷고 있으면 비스듬히 보던 것도 길 쪽으로 편다
    slow = vel < 0.9 ? Math.min(1, slow + dt) : Math.max(0, slow - 3 * dt);
    if (off && (slow > 0.1 || Math.abs(Math.sin(player.yaw) * player.vz - Math.cos(player.yaw) * player.vx) > 0.14 * vel)) off -= clamp(off, -2 * dt, 2 * dt);
    const e = a - off, top = clamp(0.65 * vel, 1.5, 3.1), to = clamp(Math.sign(e) * Math.max(0, Math.abs(e) - 0.12) * 5, -top, top);
    w += clamp(to - w, -9 * dt, 9 * dt); player.yaw += w * dt;   // 갑자기 빨라지거나 멎지 않게
  };
}
