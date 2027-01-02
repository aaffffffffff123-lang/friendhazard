// 고시원·찜질방 길 안내 (두 방이 같이 쓴다)
// 1) 바닥 화살표: 지금 선 자리에서 목표까지 실제로 걸어갈 길을 따라 바닥에 깔리고, 목표 쪽으로 흘러간다.
// 2) 길잡이 표시: 그 길에서 지금 곧장 걸어갈 수 있는 가장 먼 자리(다음 모퉁이나 목표)에 떠 있다. 거기까지 가면 다음 자리로 옮겨 간다.
//    그 자리가 화면 밖이면 화면 왼쪽·오른쪽 가장자리에서 돌아볼 방향을 가리킨다.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const SPACING = 0.9;      // 바닥 화살표 사이 (m)
const FLOW = 0.95;        // 흘러가는 빠르기 (m/s)
const NEAR = 1.3;         // 발밑은 비운다
const FAR = 11;           // 이보다 먼 길은 그리지 않는다
const LIFT = 0.03;        // 바닥에서 띄우는 높이 (겹쳐 보이며 깜빡이지 않게)
const MAX = 16;
const PIN_Y = 1.9;        // 길잡이 표시 높이: 사람 머리 위 (다가오는 사람 얼굴을 가리지 않게)

// 화살촉 모양 (위에서 봤을 때 -Z 쪽을 가리킨다): 노란 속 + 같은 평면에 맞닿은 검은 테두리 (겹치는 면이 없어야 깜빡이지 않는다)
function chevronGeometry(THREE) {
  const F = [[0, 0.2], [-0.25, -0.06], [-0.25, -0.2], [0, 0.06], [0.25, -0.2], [0.25, -0.06]];
  const B = 0.034, n = F.length, O = [];
  for (let i = 0; i < n; i++) {
    const p = F[(i + n - 1) % n], q = F[i], r = F[(i + 1) % n];
    const a = Math.hypot(q[0] - p[0], q[1] - p[1]), b = Math.hypot(r[0] - q[0], r[1] - q[1]);
    const n1 = [(q[1] - p[1]) / a, -(q[0] - p[0]) / a], n2 = [(r[1] - q[1]) / b, -(r[0] - q[0]) / b];
    const k = Math.max(0.3, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    let ox = (n1[0] + n2[0]) / k * B, oy = (n1[1] + n2[1]) / k * B;
    const l = Math.hypot(ox, oy), cap = B * 1.8;
    if (l > cap) { ox *= cap / l; oy *= cap / l; }
    O.push([q[0] + ox, q[1] + oy]);
  }
  const pos = [], col = [];
  const fill = new THREE.Color('#ffdc3f'), ink = new THREE.Color('#1f1a24');
  const tri = (a, b, c, color) => { for (const p of [a, b, c]) { pos.push(p[0], 0, -p[1]); col.push(color.r, color.g, color.b); } };
  tri(F[0], F[1], F[2], fill); tri(F[0], F[2], F[3], fill); tri(F[0], F[3], F[4], fill); tri(F[0], F[4], F[5], fill);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(O[i], O[j], F[j], ink); tri(O[i], F[j], F[i], ink); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

export function makeGuide({ THREE, scene, camera, nav, navFree, floorAt, fog, player, box }) {
  const nx = nav.nx, nz = nav.nz, cs = nav.cs, N = nx * nz;
  const dist = new Int16Array(N), queue = new Int32Array(N);
  const cellOf = (x, z) => { const i = Math.floor((x - nav.x0) / cs), j = Math.floor((z - nav.z0) / cs); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  const cellX = (k) => nav.x0 + (k % nx + 0.5) * cs, cellZ = (k) => nav.z0 + (((k / nx) | 0) + 0.5) * cs;
  const free = (x, z) => navFree(cellOf(x, z));
  // 막힌 칸(벽에 바짝 붙은 자리)이면 가장 가까운 걸을 수 있는 칸
  function nearestFree(x, z) {
    const k = cellOf(x, z);
    if (k < 0) return -1;
    if (navFree(k)) return k;
    const i0 = k % nx, j0 = (k / nx) | 0;
    let best = -1, bd = 1e9;
    for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) {
      const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const kk = j * nx + i; if (!navFree(kk)) continue;
      const d = Math.hypot(cellX(kk) - x, cellZ(kk) - z);
      if (d < bd) { bd = d; best = kk; }
    }
    return best;
  }
  // 목표에서 퍼져 나가는 거리 지도 (문이 열리고 닫히면 길이 바뀌므로 잠깐씩만 믿는다).
  // 목표 둘레의 걸을 수 있는 칸을 모두 도착 칸으로 친다: 목표가 벽 속 사물함·침대 위 물건·닫힌 문이어도
  // 내가 걸어서 닿을 수 있는 쪽 칸(문이라면 문 이쪽)으로 길이 난다.
  const seed = new Uint8Array(N), SC = [];
  let fieldCell = -2, fieldUntil = -1;
  function field(tx, tz, now) {
    const i0 = clamp(Math.floor((tx - nav.x0) / cs), 0, nx - 1), j0 = clamp(Math.floor((tz - nav.z0) / cs), 0, nz - 1), c = j0 * nx + i0;
    if (c === fieldCell && now < fieldUntil) return;
    fieldCell = c; fieldUntil = now + 0.4;
    dist.fill(-1); seed.fill(0);
    for (const R of [1.3, 2.4]) {
      SC.length = 0;
      const r = Math.ceil(R / cs);
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
        const k = j * nx + i; if (!navFree(k)) continue;
        const d = Math.hypot(cellX(k) - tx, cellZ(k) - tz);
        if (d <= R) SC.push([Math.round(d / cs * 2), k]);
      }
      if (SC.length) break;
    }
    SC.sort((a, b) => a[0] - b[0]);
    let h = 0, t = 0;
    for (const [d, k] of SC) { dist[k] = d; seed[k] = 1; queue[t++] = k; }
    while (h < t) {
      const k = queue[h++], i = k % nx, j = (k / nx) | 0, dk = dist[k] + 2, dd = dist[k] + 3;
      const fl = i > 0 && navFree(k - 1), fr = i < nx - 1 && navFree(k + 1), fu = j > 0 && navFree(k - nx), fd = j < nz - 1 && navFree(k + nx);
      if (fl && dist[k - 1] < 0) { dist[k - 1] = dk; queue[t++] = k - 1; }
      if (fr && dist[k + 1] < 0) { dist[k + 1] = dk; queue[t++] = k + 1; }
      if (fu && dist[k - nx] < 0) { dist[k - nx] = dk; queue[t++] = k - nx; }
      if (fd && dist[k + nx] < 0) { dist[k + nx] = dk; queue[t++] = k + nx; }
      if (fl && fu && navFree(k - nx - 1) && dist[k - nx - 1] < 0) { dist[k - nx - 1] = dd; queue[t++] = k - nx - 1; }
      if (fr && fu && navFree(k - nx + 1) && dist[k - nx + 1] < 0) { dist[k - nx + 1] = dd; queue[t++] = k - nx + 1; }
      if (fl && fd && navFree(k + nx - 1) && dist[k + nx - 1] < 0) { dist[k + nx - 1] = dd; queue[t++] = k + nx - 1; }
      if (fr && fd && navFree(k + nx + 1) && dist[k + nx + 1] < 0) { dist[k + nx + 1] = dd; queue[t++] = k + nx + 1; }
    }
  }
  // 두 점 사이를 곧장 걸어갈 수 있는지 (걸을 수 있는 칸만 밟는지)
  function walkable(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 0.2));
    for (let i = 1; i < n; i++) { const t = i / n; if (!free(ax + (bx - ax) * t, az + (bz - az) * t)) return false; }
    return true;
  }
  // 길: 내 자리 → (모퉁이들) → 목표 앞. 칸을 따라가는 지그재그는 곧장 걸을 수 있는 구간끼리 이어 편다
  const PX = new Float32Array(64), PZ = new Float32Array(64), PS = new Float32Array(64);
  const RX = new Float32Array(640), RZ = new Float32Array(640);
  let pn = 0, total = 0, reach = false;
  function route(tx, tz, now) {
    pn = 0; total = 0; reach = false;
    const start = nearestFree(player.x, player.z);
    if (start < 0) return;
    field(tx, tz, now);
    if (dist[start] < 0) return;
    let rn = 0, k = start;
    RX[rn] = player.x; RZ[rn] = player.z; rn++;
    if (seed[k]) { RX[rn] = cellX(k); RZ[rn] = cellZ(k); rn++; }
    for (let guard = 0; guard < 600 && dist[k] > 0 && rn < 638; guard++) {
      const i = k % nx, j = (k / nx) | 0;
      let best = dist[k], bk = -1;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
        const kk = jj * nx + ii, dv = dist[kk];
        if (dv < 0 || dv >= best) continue;
        if (di && dj && (!navFree(j * nx + ii) || !navFree(jj * nx + i))) continue;
        best = dv; bk = kk;
      }
      if (bk < 0) break;
      k = bk; RX[rn] = cellX(k); RZ[rn] = cellZ(k); rn++;
    }
    if (!seed[k]) return;
    reach = true;
    // 내 자리가 벽에 바짝 붙어 막힌 칸이면 첫 칸까지는 그냥 잇는다
    const blockedStart = !free(player.x, player.z);
    let i = 0; PX[0] = RX[0]; PZ[0] = RZ[0]; PS[0] = 0; pn = 1;
    while (i < rn - 1 && pn < 63) {
      let j = Math.min(rn - 1, i + 48);
      while (j > i + 1 && !(walkable(RX[i], RZ[i], RX[j], RZ[j]))) j--;
      if (i === 0 && blockedStart) j = Math.min(j, 1);
      PX[pn] = RX[j]; PZ[pn] = RZ[j]; PS[pn] = PS[pn - 1] + Math.hypot(RX[j] - PX[pn - 1], RZ[j] - PZ[pn - 1]); pn++;
      i = j;
    }
    total = PS[pn - 1];
  }
  // 길 위에서 내 자리로부터 s 만큼 간 곳
  const AT = { x: 0, z: 0 };
  function at(s) {
    s = clamp(s, 0, total);
    let i = 1; while (i < pn - 1 && PS[i] < s) i++;
    const a = PS[i - 1], b = PS[i], t = b > a ? (s - a) / (b - a) : 0;
    AT.x = PX[i - 1] + (PX[i] - PX[i - 1]) * t; AT.z = PZ[i - 1] + (PZ[i] - PZ[i - 1]) * t;
    return AT;
  }

  // ── 바닥 화살표 ──
  const mat = new THREE.ShaderMaterial({
    uniforms: { uFogColor: fog.uFogColor, uFogNear: fog.uFogNear, uFogFar: fog.uFogFar, uFogMax: fog.uFogMax, uGlow: { value: 1 }, uLight: { value: 1 } },
    vertexShader: `
      attribute vec3 aCol; varying vec3 vCol; varying vec3 vWP;
      void main() {
        vCol = aCol;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `
      uniform vec3 uFogColor; uniform float uFogNear; uniform float uFogFar; uniform float uFogMax; uniform float uGlow; uniform float uLight;
      varying vec3 vCol; varying vec3 vWP;
      void main() {
        float ff = smoothstep(uFogNear, uFogFar, distance(vWP, cameraPosition)) * uFogMax;
        vec3 col = mix(vCol * uGlow, uFogColor * uLight, ff * 0.7);
        gl_FragColor = vec4(col, 0.55);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  let floorEnabled = true;
  const arrows = new THREE.InstancedMesh(chevronGeometry(THREE), mat, MAX);
  arrows.frustumCulled = false; arrows.count = 0; arrows.visible = false;
  arrows.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(arrows);
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3();

  // ── 길잡이 표시 (화면 위) ──
  const pinDist = box.querySelector('b');
  const S = { t: 0, flow: 0, next: 0, key: '', ax: 0, ay: 0, az: 0, has: false, lastT: '', lastD: -1, mode: '', shown: false, x: 0, y: 0, final: false, rel: 0, dim: false };
  function hide() {
    if (arrows.visible) { arrows.visible = false; arrows.count = 0; }
    if (S.shown) { S.shown = false; box.hidden = true; }
    S.has = false; S.key = '';
  }
  function reset() { hide(); fieldCell = -2; S.next = 0; S.flow = 0; pn = 0; }

  // goal: { x, z(걸어가 설 자리), key, y(표시 높이), px, pz(표시가 가리킬 물건 자리, 없으면 x, z) } 또는 null. light: 지금 내 자리 밝기(0~1)
  function update(dt, goal, light = 1) {
    S.t += dt;
    if (!goal) { hide(); return; }
    S.flow = (S.flow + dt * FLOW) % SPACING;
    // 길은 1초에 15번쯤 다시 잡는다. 그 사이에는 내 자리만 옮겨 준다
    if (S.t >= S.next || goal.key !== S.key) {
      S.next = S.t + 0.066;
      route(goal.x, goal.z, S.t);
    } else if (pn > 1) {
      PX[0] = player.x; PZ[0] = player.z;
      const seg = Math.hypot(PX[1] - PX[0], PZ[1] - PZ[0]), d = seg - PS[1];
      for (let i = 1; i < pn; i++) PS[i] += d;
      total = PS[pn - 1];
    }
    const L = clamp(light, 0, 1);
    mat.uniforms.uGlow.value = 0.62 + 0.38 * L; mat.uniforms.uLight.value = L;

    // 바닥 화살표: 목표에서부터 같은 간격으로 놓여 있다가 목표 쪽으로 흘러간다
    let n = 0;
    if (floorEnabled && reach && pn > 1 && total > NEAR + 0.3) {
      const far = Math.min(total - 0.15, FAR), cut = total - 0.15 > FAR;
      // 목표에서 dT 만큼 떨어진 화살표 → 내 자리에서 total - dT
      const k0 = Math.ceil((total - far + S.flow) / SPACING);
      for (let k = k0; n < MAX; k++) {
        const s = total - (k * SPACING - S.flow);
        if (s < NEAR) break;
        const a = at(s - 0.3), ax = a.x, az = a.z, b = at(s + 0.3), dx = b.x - ax, dz = b.z - az;
        if (Math.hypot(dx, dz) < 1e-4) continue;
        const c = at(s);
        let sc = smooth(NEAR, NEAR + 0.7, s);
        sc *= cut ? 1 - smooth(far - 2.2, far, s) : smooth(0.15, 0.7, total - s);
        if (sc < 0.02) continue;
        _q.setFromAxisAngle(_up, Math.atan2(-dx, -dz));
        _m.compose(_p.set(c.x, floorAt(c.x, c.z) + LIFT, c.z), _q, _s.set(sc, 1, sc));
        arrows.setMatrixAt(n++, _m);
      }
    }
    arrows.count = n; arrows.visible = n > 0;
    if (n) arrows.instanceMatrix.needsUpdate = true;

    // 길잡이 표시가 설 자리: 첫 모퉁이. 모퉁이가 코앞이면 그 너머로 조금 더 간 자리. 길이 목표까지 곧으면 목표 그 자리
    let wx = goal.px === undefined ? goal.x : goal.px, wy = goal.y === undefined ? PIN_Y : goal.y, wz = goal.pz === undefined ? goal.z : goal.pz, final = true;
    if (reach && pn > 2) {
      const s = Math.max(PS[1], 2.2);
      if (s < total - 0.2) { const p = at(s); wx = p.x; wz = p.z; wy = floorAt(p.x, p.z) + PIN_Y; final = false; }
    }
    if (!S.has || goal.key !== S.key) { S.ax = wx; S.ay = wy; S.az = wz; S.has = true; }
    else { const k = 1 - Math.exp(-13 * dt); S.ax += (wx - S.ax) * k; S.ay += (wy - S.ay) * k; S.az += (wz - S.az) * k; }
    S.key = goal.key; S.final = final;

    const VW = window.innerWidth, VH = window.innerHeight;
    _v.set(S.ax, S.ay, S.az).applyMatrix4(camera.matrixWorldInverse);
    const behind = _v.z > -0.25;
    _v.applyMatrix4(camera.projectionMatrix);
    const rel = wrap(Math.atan2(-(S.ax - player.x), -(S.az - player.z)) - player.yaw);
    S.rel = rel;
    // 화면 가장자리를 벗어나면 옆 화살표로 (한번 옆 화살표가 되면 조금 더 안쪽으로 들어와야 되돌아간다)
    const edge = S.mode === 'side' ? 0.74 : 0.88;
    const side = behind || Math.abs(_v.x) > edge;
    let mode, x, y, cls;
    if (side) {
      mode = 'side'; cls = rel > 0 ? 'side left' : 'side right';
      x = 0; y = Math.round(VH * (VW > VH ? 0.3 : 0.43));   // 가로 화면에서는 오른쪽 버튼들 위로
    } else {
      mode = 'pin'; cls = final ? 'goal' : '';
      x = Math.round(clamp((_v.x * 0.5 + 0.5) * VW, 30, VW - 30));
      y = Math.round(clamp((0.5 - _v.y * 0.5) * VH, VH * 0.2, VH * 0.7));
    }
    S.mode = mode;
    if (cls !== S.lastT) { S.lastT = cls; box.className = cls; }
    if (x !== S.x || y !== S.y) { S.x = x; S.y = y; box.style.transform = `translate3d(${x}px, ${y}px, 0)`; }
    // 조준점 바로 위에 겹치면 비쳐 보이게 (쏘려는 사람을 가리지 않게)
    const dim = mode === 'pin' && Math.abs(x - VW / 2) < 46 && y > VH / 2 - 22 && y < VH / 2 + 86;
    if (dim !== S.dim) { S.dim = dim; box.style.opacity = dim ? 0.5 : 1; }
    const meters = Math.max(1, Math.round(reach ? total : Math.hypot(goal.x - player.x, goal.z - player.z)));
    if (meters !== S.lastD) { S.lastD = meters; pinDist.textContent = meters + 'm'; }
    if (!S.shown) { S.shown = true; box.hidden = false; }
  }

  return {
    update, reset, arrows,
    setFloor(on) {
      floorEnabled = on;
      if (!on) { arrows.visible = false; arrows.count = 0; }
    },
    // 지금 자리에서 길을 따라 s(m) 앞선 자리를 o에 적는다. 길이 없거나 거의 다 왔으면 false
    ahead(s, o) { if (!S.has || !reach || pn < 2 || total < 1) return false; const p = at(s); o.x = p.x; o.z = p.z; return true; },
    // 시험용: 지금 잡은 길과 표시 상태
    debug: () => ({ reach, total, pts: Array.from({ length: pn }, (_, i) => [PX[i], PZ[i]]), arrows: arrows.count, mode: S.mode, x: S.x, y: S.y, final: S.final, rel: S.rel, pin: [S.ax, S.ay, S.az] }),
  };
}
