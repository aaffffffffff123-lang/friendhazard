// 자존감 연구소 옥상에서 내려다보는 광장: 풍경, 붙들려 있는 세 사람과 고양이들, 구해 냈을 때의 장면.
// 뛰어다니는 사람들과 사격은 esteem.js 가 맡는다. 여기서는 세 사람과 그 장면에 나오는 사람들만 움직인다.
import * as THREE from './three.module.min.js';

export function makePlaza({ renderer, OUTLINE, camera, ctx: g, crowdAtlas, FACE_OFF, drawAgencyMark, playCue }) {
const T=THREE,tr=FHLocale.t,TAU=Math.PI*2,PI=Math.PI, sin=Math.sin,cos=Math.cos,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,k)=>a+(b-a)*k, ease=k=>(k=clamp(k))*k*(3-2*k),seg=(v,a,b)=>ease((v-a)/(b-a)),V=(...a)=>new T.Vector3(...a);
let seed=404;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),rr=(a,b)=>mix(a,b,random());
let W=1,H=1,S=1,worldTime=0,winkClock=0,watching=false;
const scene=new T.Scene(),roof=new T.Scene();

function group(parent=scene,x=0,y=0,z=0){const m=new T.Group;parent.add(m);m.position.set(x,y,z);return m}
function basic(c,p={}){return new T.MeshBasicMaterial({color:c,...p})}
const cache=new Map();
function mat(c){if(c.isMaterial)return c; if(!cache.has(c))cache.set(c,new T.MeshLambertMaterial({color:c}));return cache.get(c)}
function mesh(p,geo,c,x=0,y=0,z=0,line=false){
 const o=new T.Mesh(geo,mat(c));o.position.set(x,y,z);p.add(o);if(line)o.add(new T.Mesh(geo,OUT_MAT));return o
}
function box(p,x,y,z,w,h,d,c,line=false){return mesh(p,new T.BoxGeometry(w,h,d),c,x,y,z,line)}
function cyl(p,x,y,z,r,h,c,n=18,rt=r,line=false){return mesh(p,new T.CylinderGeometry(rt,r,h,n),c,x,y,z,line)}
function orb(p,x,y,z,rx,ry,rz,c,line=false){return mesh(p,G3.ell(rx,ry,rz,14,9),c,x,y,z,line)}
const upward=V(0,1,0);
function rod(p,x,y,z,a,b,d,r,c,line=false,n=10){const v=V(a-x,b-y,d-z),o=cyl(p,(x+a)/2,(y+b)/2,(z+d)/2,r,v.length(),c,n,r,line);o.quaternion.setFromUnitVectors(upward,v.normalize());return o}
function plane(p,x,y,z,w,h,c,rx=0,ry=0){const m=mesh(p,new T.PlaneGeometry(w,h),c,x,y,z);m.rotation.set(rx,ry,0);return m}
function paintTex(w,h,fn,repeat=false){const cv=cnv(w,h);fn(cv.getContext('2d'),w,h);return texOf(cv,{repeat})}
function art(w,h,fn){return basic(0xffffff,{map:paintTex(w,h,fn),transparent:true,alphaTest:.05})}
function txt(c,s,x,y,size,col,align='center',max){c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.font='700 '+size+'px system-ui,sans-serif';c.fillText(s,x,y,max||9999)}
function project(v){const u=v.clone().project(camera);return {x:(.5+u.x*.5)*W,y:(.5-u.y*.5)*H,z:u.z}}
function batch(parent){
 parent.updateWorldMatrix(true,true);const inv=parent.matrixWorld.clone().invert(),buckets=new Map();
 for(const x of [...parent.children]){if(!x.isMesh||x.children.length||x.material.transparent||x.userData.move)continue;
 const key=x.material; if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(x)}
 for(const [key,xs] of buckets){if(xs.length<2)continue;
 const geo=mergeGeos(xs.map(x=>x.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,x.matrixWorld))));xs.forEach(x=>parent.remove(x));mesh(parent,geo,key)}
}
function cnv(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d', { willReadFrequently: true });
  return c;
}
function texOf(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = renderer.capabilities.getMaxAnisotropy ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
  return t;
}
function star4(g, x, y, r, w, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, y - r); g.quadraticCurveTo(x + w, y - w, x + r, y); g.quadraticCurveTo(x + w, y + w, x, y + r);
  g.quadraticCurveTo(x - w, y + w, x - r, y); g.quadraticCurveTo(x - w, y - w, x, y - r);
  g.fill();
}
const ALLY_SKIN = '#fbd5bd';
const ALLY_LOOK = [
  { grade: 2, eyeW: 42, eyeH: 48, hl: 2, brow: '#3a2a20', fem: false, glasses: false, smile: 15, bags: false },
  { grade: 3, eyeW: 37, eyeH: 42, hl: 1, brow: '#2a2024', fem: true, glasses: false, smile: 9, bags: true },
  { grade: 2, eyeW: 41, eyeH: 47, hl: 2, brow: '#5a3a28', fem: true, glasses: false, smile: 14, bags: false },
  { grade: 3, eyeW: 36, eyeH: 41, hl: 1, brow: '#1d1a1c', fem: false, glasses: true, smile: 8, bags: true },
];
// 명찰 2급·3급 (위 칸 2급, 아래 칸 3급)
function makeAllyBadgeAtlas() {
  const c = cnv(256, 256), g = c.getContext('2d');
  const t = texOf(c);
  const draw = () => {
    g.clearRect(0, 0, 256, 256);
    [FHLocale.t('2급'), FHLocale.t('3급')].forEach((txt, k) => {
      const y = k * 128;
      g.fillStyle = '#ffffff'; g.strokeStyle = '#1e2a4a'; g.lineWidth = 8;
      g.beginPath(); g.roundRect ? g.roundRect(6, y + 6, 244, 116, 16) : g.rect(6, y + 6, 244, 116); g.fill(); g.stroke();
      drawAgencyMark(g, 40, y + 64, 48, '#1e2a4a');
      g.fillStyle = '#1e2a4a'; g.font = '700 32px "Lab", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(FHLocale.t('정신건강'), 151, y + 44, 174);
      g.fillStyle = '#d3122c'; g.font = '400 52px "Lab", sans-serif';
      g.fillText(txt, 151, y + 92, 174);
    });
    t.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.load) {
    Promise.all([document.fonts.load('400 52px "Lab"'), document.fonts.load('700 36px "Lab"')]).then(draw, () => {});
  }
  return t;
}
function makeGradient(stops) {
  const d = new Uint8Array(stops.length * 4);
  stops.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; });
  const t = new THREE.DataTexture(d, stops.length, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}
const GRAD = makeGradient([118, 196, 255]);
function toon(color, extra = {}) { return new THREE.MeshToonMaterial({ color, gradientMap: GRAD, ...extra }); }

function outlineMat(color = 0x221a2b) {
  const m = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uPx = OUTLINE.px; sh.uniforms.uRes = OUTLINE.res;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uPx;\nuniform vec2 uRes;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 oN = normal;
        #ifdef USE_INSTANCING
          oN = mat3(instanceMatrix) * oN;
        #endif
        vec3 oV = normalize(normalMatrix * oN);
        vec2 oD = oV.xy; float oL = length(oD);
        oD = oL > 0.0001 ? oD / oL : vec2(0.0);
        gl_Position.xy += oD * uPx * 2.0 / uRes * gl_Position.w;`);
  };
  m.customProgramCacheKey = () => 'outline-v1';
  return m;
}
const OUT_MAT = outlineMat();

function mergeGeos(geos) {
  let vc = 0, ic = 0;
  const hasCol = geos.some((g) => g.attributes.color);
  for (const g of geos) { vc += g.attributes.position.count; ic += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2), idx = new Uint32Array(ic);
  const col = hasCol ? new Float32Array(vc * 3).fill(1) : null;
  let vo = 0, io = 0;
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color;
    for (let i = 0; i < p.count; i++) {
      pos[(vo + i) * 3] = p.getX(i); pos[(vo + i) * 3 + 1] = p.getY(i); pos[(vo + i) * 3 + 2] = p.getZ(i);
      nor[(vo + i) * 3] = n.getX(i); nor[(vo + i) * 3 + 1] = n.getY(i); nor[(vo + i) * 3 + 2] = n.getZ(i);
      if (u) { uv[(vo + i) * 2] = u.getX(i); uv[(vo + i) * 2 + 1] = u.getY(i); }
      if (col && c) { col[(vo + i) * 3] = c.getX(i); col[(vo + i) * 3 + 1] = c.getY(i); col[(vo + i) * 3 + 2] = c.getZ(i); }
    }
    if (g.index) { for (let i = 0; i < g.index.count; i++) idx[io + i] = g.index.getX(i) + vo; io += g.index.count; }
    else { for (let i = 0; i < p.count; i++) idx[io + i] = vo + i; io += p.count; }
    vo += p.count;
  }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  m.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (col) m.setAttribute('color', new THREE.BufferAttribute(col, 3));
  m.setIndex(new THREE.BufferAttribute(idx, 1));
  m.computeBoundingSphere();
  return m;
}
// 꼭짓점 색 칠하기 (여러 색이 한 부위에 섞일 때)
function paint(g, hex) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  const c = new THREE.Color(hex);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const G3 = {
  sphere: (r, w = 16, h = 12) => new THREE.SphereGeometry(r, w, h),
  ell: (sx, sy, sz, w = 16, h = 12) => { const g = new THREE.SphereGeometry(1, w, h); g.scale(sx, sy, sz); return g; },
  cap: (r, len, rs = 12) => new THREE.CapsuleGeometry(r, len, 5, rs),
};
// 얼굴용 구: 앞 반구는 평면 투영 UV, 뒤 반구는 무늬 없는 한 점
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
const C = { HIP_Y: 0.52, TORSO_H: 0.39, HEAD_R: 0.3, HEAD_UP: 0.262, SH_X: 0.2, SH_Y: 0.33, UARM: 0.19, FARM: 0.17, HIP_X: 0.095, THIGH: 0.22, SHIN: 0.22 };
const cap8 = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8);
function crowdHairGeo(r) {
  const parts = [];
  const back = new THREE.SphereGeometry(r * 1.06, 16, 9, Math.PI / 2 + 1.0, TAU - 2.0, 0, Math.PI * 0.6);
  const front = new THREE.SphereGeometry(r * 1.07, 8, 5, Math.PI / 2 - 1.02, 2.04, 0, Math.PI * 0.27);
  noisify(back, 0.04, 31, 27); noisify(front, 0.035, 29, 23);
  parts.push(back, front);
  // 헝클어진 앞머리 가닥
  const strands = [[-0.5, 0.55, 0.22], [-0.18, 0.62, 0.0], [0.15, 0.6, -0.15], [0.48, 0.52, 0.3]];
  for (const [a, h, tilt] of strands) {
    const st = G3.ell(0.055, 0.12, 0.045, 6, 4);
    st.rotateZ(tilt); st.rotateX(-0.35);
    st.translate(Math.sin(a) * r * 0.82, r * h, Math.cos(a) * r * 0.86);
    parts.push(st);
  }
  // 정수리 뻗친 머리
  for (const [x, z, rz] of [[0.04, -0.05, -0.5], [-0.07, 0.02, 0.6], [0.09, 0.05, -0.2]]) {
    const c = new THREE.ConeGeometry(0.045, 0.14, 5); c.rotateZ(rz); c.translate(x, r * 1.05, z); parts.push(c);
  }
  // 옆머리 (귀 위)
  for (const sx of [-1, 1]) { const e = G3.ell(0.06, 0.1, 0.09, 6, 4); e.translate(sx * r * 0.93, r * 0.05, -0.02); parts.push(e); }
  const m = mergeGeos(parts);
  m.translate(0, C.HEAD_UP, 0);
  return m;
}

const CROWD_GEO = (() => {
  const torso = new THREE.CapsuleGeometry(0.17, 0.11, 4, 10); torso.scale(1.18, 1, 0.8); torso.translate(0, 0.195, 0);
  const pelvis = G3.ell(0.182, 0.12, 0.135, 10, 6);
  const head = headGeo(C.HEAD_R, 18, 12); head.translate(0, C.HEAD_UP, 0);
  const hair = crowdHairGeo(C.HEAD_R);
  const uarm = cap8(0.062, 0.12); uarm.translate(0, -0.1, 0);
  const farm = cap8(0.056, 0.1); farm.translate(0, -0.088, 0);
  const hand = G3.sphere(0.066, 8, 6); hand.translate(0, -0.035, 0);
  const thigh = cap8(0.083, 0.08); thigh.translate(0, -0.1, 0);
  const shin = cap8(0.073, 0.1); shin.translate(0, -0.1, 0);
  const shoe = G3.ell(0.078, 0.052, 0.125, 8, 6); shoe.translate(0, -0.03, 0.04);
  return { torso, pelvis, head, hair, uarm, farm, hand, thigh, shin, shoe };
})();

const CROWD_COLORS = {
  shirt: ['#e0474f', '#f08a2c', '#efbd24', '#4fae4c', '#25a39d', '#3a7cd6', '#7a58d0', '#d1559c', '#8a8794', '#34456a', '#9c5530', '#2f2d3a', '#c95b2e', '#5b8f3a'],
  pants: ['#2c3a5c', '#393a42', '#6a6e78', '#7a6a50', '#232630', '#4a5c7c'],
  shoe: ['#f1f1f1', '#2a2a2e', '#c44a3a', '#6b7888', '#e7d9bf'],
  hair: ['#1d181b', '#2b211b', '#3c2a1f', '#55392a', '#141414', '#4a3b33'],
  skin: ['#f6d0b2', '#eec09c', '#e2ac88', '#f8dac4', '#d69f7c', '#f3c9a6'],
};

// 부위 정의: [이름, 지오메트리, 색 종류, 리그 노드]
const PART_DEFS = [
  ['torso', 'torso', 'shirt', 'torso'],
  ['pelvis', 'pelvis', 'pants', 'hips'],
  ['head', 'head', 'skin', 'neck'],
  ['hair', 'hair', 'hair', 'neck'],
  ['uarmL', 'uarm', 'shirt', 'shL'], ['uarmR', 'uarm', 'shirt', 'shR'],
  ['farmL', 'farm', 'shirt', 'elL'], ['farmR', 'farm', 'shirt', 'elR'],
  ['handL', 'hand', 'skin', 'wrL'], ['handR', 'hand', 'skin', 'wrR'],
  ['thighL', 'thigh', 'pants', 'hipL'], ['thighR', 'thigh', 'pants', 'hipR'],
  ['shinL', 'shin', 'pants', 'knL'], ['shinR', 'shin', 'pants', 'knR'],
  ['shoeL', 'shoe', 'shoe', 'anL'], ['shoeR', 'shoe', 'shoe', 'anR'],
];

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
const M = { HIP_Y: 0.6, TORSO_H: 0.44, HEAD_R: 0.31, HEAD_UP: 0.275, SH_X: 0.215, SH_Y: 0.37, UARM: 0.2, FARM: 0.18, HIP_X: 0.1, THIGH: 0.25, SHIN: 0.25 };
const H_GEO = (() => {
  const r = M.HEAD_R, front = Math.PI / 2;
  const torso = G3.cap(0.175, 0.12, 14); torso.rotateY(Math.PI); torso.scale(1.2, 1, 0.82); torso.translate(0, 0.215, 0);
  // 칼라 + 단추
  const collarParts = [];
  for (const sx of [-1, 1]) {
    const cg = new THREE.ConeGeometry(0.07, 0.12, 3); cg.rotateX(Math.PI); cg.rotateZ(sx * 0.5); cg.scale(1, 1, 0.45);
    cg.rotateX(-0.35); cg.translate(sx * 0.07, 0.4, 0.105); collarParts.push(cg);
  }
  const ring = new THREE.TorusGeometry(0.115, 0.03, 6, 16); ring.rotateX(Math.PI / 2); ring.scale(1.1, 1, 0.85); ring.translate(0, 0.415, 0.005); collarParts.push(ring);
  for (const [y, z] of [[0.33, 0.139], [0.26, 0.147], [0.19, 0.147]]) { const b = G3.sphere(0.013, 6, 5); b.scale(1, 1, 0.5); b.translate(0, y, z); collarParts.push(b); }
  const collar = mergeGeos(collarParts);
  // 명찰
  const badge = new THREE.PlaneGeometry(0.15, 0.075); badge.rotateY(0.32); badge.rotateX(-0.12); badge.translate(0.097, 0.29, 0.152);
  // 골반 + 허리띠
  const beltG = new THREE.CylinderGeometry(0.205, 0.205, 0.05, 16, 1, true); beltG.scale(1, 1, 0.78); beltG.translate(0, 0.05, 0);
  const buckle = new THREE.BoxGeometry(0.06, 0.04, 0.02); buckle.translate(0, 0.05, 0.165);
  const hips = mergeGeos([paint(G3.ell(0.19, 0.12, 0.145, 14, 8), '#2b3b67'), paint(beltG, '#5d3b22'), paint(buckle, '#4a4952')]);
  // 머리 (귀는 얼굴 아틀라스의 살색 구석을 씀)
  const hg = headGeo(r, 28, 20);
  const ears = [];
  for (const sx of [-1, 1]) { const e = G3.ell(0.048, 0.075, 0.036, 8, 6); e.translate(sx * (r - 0.005), -0.015, -0.01); const u = e.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.03, 0.97); ears.push(e); }
  const head = mergeGeos([hg, ...ears]); head.translate(0, M.HEAD_UP, 0);
  // 머리 A: 단정한 가르마
  const hf = new THREE.SphereGeometry(r * 1.065, 12, 6, front - 0.95, 1.9, 0, Math.PI * 0.25);
  const hsL = new THREE.SphereGeometry(r * 1.06, 8, 10, front + 0.95, 0.9, 0, Math.PI * 0.43);
  const hsR = new THREE.SphereGeometry(r * 1.06, 8, 10, front - 1.85, 0.9, 0, Math.PI * 0.43);
  const hb = new THREE.SphereGeometry(r * 1.055, 18, 12, front + 1.85, TAU - 3.7, 0, Math.PI * 0.6);
  const fr = G3.ell(0.21, 0.085, 0.12, 14, 8); fr.rotateZ(-0.3); fr.rotateX(-0.55); fr.translate(0.06, r * 0.73, r * 0.71);
  const fr2 = G3.ell(0.1, 0.065, 0.085, 10, 6); fr2.rotateZ(0.25); fr2.rotateX(-0.5); fr2.translate(-0.16, r * 0.69, r * 0.65);
  const hairA = mergeGeos([hf, hsL, hsR, hb, fr, fr2]); hairA.translate(0, M.HEAD_UP, 0);
  // 머리 B: 단발
  const bob = new THREE.SphereGeometry(r * 1.08, 22, 14, front + 1.12, TAU - 2.24, 0, Math.PI * 0.7);
  const cap = new THREE.SphereGeometry(r * 1.085, 22, 8, 0, TAU, 0, Math.PI * 0.3);
  const bang = new THREE.SphereGeometry(r * 1.09, 14, 6, front - 1.2, 2.4, 0, Math.PI * 0.355);
  const hairB = mergeGeos([bob, cap, bang]); hairB.translate(0, M.HEAD_UP, 0);
  // 팔 (긴 소매)
  const uarm = G3.cap(0.066, 0.13, 10); uarm.translate(0, -0.1, 0);
  const farm = G3.cap(0.06, 0.11, 10); farm.translate(0, -0.09, 0);
  const cuff = new THREE.CylinderGeometry(0.066, 0.066, 0.035, 10); cuff.translate(0, 0.01, 0);
  const handS = G3.sphere(0.068, 10, 8); handS.translate(0, -0.035, 0);
  const hand = mergeGeos([paint(handS, ALLY_SKIN), paint(cuff, '#ffffff')]);
  // 다리
  const thigh = G3.cap(0.088, 0.1, 10); thigh.translate(0, -0.11, 0);
  const shin = G3.cap(0.078, 0.12, 10); shin.translate(0, -0.11, 0);
  const shoeS = G3.ell(0.082, 0.055, 0.13, 12, 8); shoeS.translate(0, -0.03, 0.045);
  const sole = new THREE.BoxGeometry(0.15, 0.03, 0.25); sole.translate(0, -0.075, 0.045);
  const shoe = mergeGeos([paint(shoeS, '#f5f5f5'), paint(sole, '#9aa0ab')]);
  // 방망이: 손목 기준. 팔 방향(-y)에서 앞(+z)으로 35도 들림
  const grip = new THREE.CylinderGeometry(0.018, 0.019, 0.2, 8); grip.translate(0, 0.1, 0);
  const knob = new THREE.CylinderGeometry(0.028, 0.026, 0.022, 8); knob.translate(0, -0.008, 0);
  const barrel = new THREE.CylinderGeometry(0.043, 0.02, 0.44, 10); barrel.translate(0, 0.42, 0);
  const tip = G3.sphere(0.043, 10, 6); tip.scale(1, 0.55, 1); tip.translate(0, 0.64, 0);
  const bat = mergeGeos([paint(grip, '#2b2b33'), paint(knob, '#2b2b33'), paint(barrel, '#d8a057'), paint(tip, '#d8a057')]);
  bat.translate(0, -0.09, 0); bat.rotateX(Math.PI - 0.61); bat.translate(0, -0.035, 0.01);
  return {torso, collar, badge, hips, head, hairA, hairB, uarm, farm, hand, thigh, shin, shoe, bat};
})();
const H_DEFS = [
  ['torso', 'torso', 'tint', 'torso', true, 'shirt', null],
  ['collar', 'collar', 'white', 'torso', true, null, null],
  ['badge', 'badge', 'badge', 'torso', false, null, null],
  ['hips', 'hips', 'vc', 'hips', true, null, null],
  ['head', 'head', 'head', 'neck', true, null, null],
  ['hairA', 'hairA', 'tint', 'neck', true, 'hair', 'hairA'],
  ['hairB', 'hairB', 'tint', 'neck', true, 'hair', 'hairB'],
  ['uarmL', 'uarm', 'tint', 'shL', true, 'shirt', null], ['uarmR', 'uarm', 'tint', 'shR', true, 'shirt', null],
  ['farmL', 'farm', 'tint', 'elL', true, 'shirt', null], ['farmR', 'farm', 'tint', 'elR', true, 'shirt', null],
  ['handL', 'hand', 'vc', 'wrL', true, null, null], ['handR', 'hand', 'vc', 'wrR', true, null, null],
  ['thighL', 'thigh', 'navy', 'hipL', true, null, null], ['thighR', 'thigh', 'navy', 'hipR', true, null, null],
  ['shinL', 'shin', 'navy', 'knL', true, null, null], ['shinR', 'shin', 'navy', 'knR', true, null, null],
  ['shoeL', 'shoe', 'vc', 'anL', true, null, null], ['shoeR', 'shoe', 'vc', 'anR', true, null, null],
  ['bat', 'bat', 'vc', 'wrR', true, null, 'bat'],
  ['knife', 'knife', 'vc', 'wrL', true, null, 'knife'],
  ['sgclub', 'sgclub', 'vc', 'wrR', true, null, 'sgclub'],
  ['tube', 'tube', 'vc', 'wrR', true, null, 'tube'],
  ['batL', 'bat', 'vc', 'wrL', true, null, 'batL'],
];
const ALLY_DEFS = [
  { shirt: '#8fdcbf', hair: '#3b2a20', bob: false },   // 2급
  { shirt: '#c6b6f2', hair: '#2a2024', bob: true },    // 3급
  { shirt: '#f7bccf', hair: '#5a3a28', bob: true },    // 2급
  { shirt: '#f1da86', hair: '#1d1a1c', bob: false },   // 3급 (안경)
];
const shadowTex=paintTex(96,96,c=>{let gr=c.createRadialGradient(48,48,3,48,48,48);gr.addColorStop(0,'rgba(18,25,53,.52)');gr.addColorStop(.58,'rgba(32,31,52,.27)');gr.addColorStop(1,'rgba(21,25,50,0)');c.fillStyle=gr;c.fillRect(0,0,96,96)});
const sm=basic(0xffffff,{map:shadowTex,transparent:true,depthWrite:false});
const shadow=(p,x,y,z,w,d)=>plane(p,x,y+.009,z,w,d,sm,-PI/2);
const badges=makeAllyBadgeAtlas();
function crop(t,x,y,w,h){const cp=t.clone();cp.offset.set(x,y);cp.repeat.set(w,h);cp.needsUpdate=true;return cp}
const crowdFaces=FACE_OFF.map(([x,y])=>crop(crowdAtlas,x,y,1/3,.5));
const vc=toon(0xffffff,{vertexColors:true}),navy=toon('#2b3b67'),white=toon('#ffffff');
// 세 사람의 얼굴은 아래에서 저마다 따로 그려 끼운다
const blankFace=paintTex(4,4,c=>{c.fillStyle='#fff';c.fillRect(0,0,4,4)});
function face(){return blankFace}
const limbDown=V(0,-1,0);
function aimLimb(limb,vec,len){limb.scale.y=vec.length()/len;limb.quaternion.setFromUnitVectors(limbDown,vec.normalize())}
function arm(a,key,wrist,elbow){
 const R=a.R,sh=R['sh'+key],el=R['el'+key],wr=R['wr'+key],D=a.dim;
 // The wrist is solved in torso space so the raised hand stays against the brow as the head tilts.
 const m=V(...elbow),p=V(...wrist),u=m.clone().sub(sh.position),v=p.clone().sub(m);
 a.upper[key].scale.y=u.length()/D.UARM;
 sh.quaternion.setFromUnitVectors(limbDown,u.clone().normalize());
 el.position.y=-u.length();
 a.lower[key].scale.y=v.length()/D.FARM;
 el.quaternion.setFromUnitVectors(limbDown,v.clone().normalize()).premultiply(sh.quaternion.clone().invert());
 wr.position.y=-v.length();
}
function newActor(parent,k,isFriend,shirt,look,guest=false){
 const D=isFriend?M:C,R=buildRig(D),a={R,dim:D,k,isFriend,group:group(parent),phase:rr(0,TAU),upper:{},lower:{},hands:{},walk:0,dead:-1,hit:0};
 a.group.add(R.root);a.shade=shadow(a.group,0,0,0,1.15,.69);
 const skin=toon(isFriend?ALLY_SKIN:'#f9cfb0'),top=toon(shirt),hair=toon(isFriend?ALLY_DEFS[k].hair:CROWD_COLORS.hair[k%6]);
 a.faces=isFriend?{idle:face(k,'idle'),struggle:face(k,'struggle'),wink:face(k,'wink')}:{idle:crowdFaces[0],cry:crowdFaces[1],dead:crowdFaces[3]};
 a.faceM=toon(isFriend?0xffffff:'#ffdbc2',{map:a.faces.idle});
 const mats=isFriend?{head:a.faceM,white,vc,navy,badge:basic(0xffffff,{map:crop(badges,0,ALLY_LOOK[k].grade===2?.5:0,1,.5)})}:{skin,shirt:top,hair,pants:toon(CROWD_COLORS.pants[k%6]),shoe:toon(CROWD_COLORS.shoe[k%5])};a.mats=mats;
 for(const [name,geo,m,node] of isFriend?H_DEFS:PART_DEFS){
  if(guest&&(name.startsWith('hair')||(k===0||k===1)&&(name==='badge'||name==='collar')))continue;
  if(['knife','tube','sgclub','batL'].includes(name)||name==='hairA'&&ALLY_DEFS[k].bob||name==='hairB'&&!ALLY_DEFS[k].bob)continue;
  const material=guest&&k===0&&name==='torso'?white:m==='tint'?(name.startsWith('hair')?hair:top):name==='head'?a.faceM:mats[m];
  const obj=mesh(R[node],(isFriend?H_GEO:CROWD_GEO)[geo],material,0,0,0,name!=='badge');
  const side=name.slice(-1);
  if(geo==='uarm')a.upper[side]=obj;
  if(geo==='farm')a.lower[side]=obj;
  if(geo==='hand')a.hands[side]=obj;
  if(name==='bat'){a.bat=obj;obj.visible=!!look}
 }
 if(isFriend){
  const f=group(guest&&k===0?R.wrL:R.wrR);if(guest&&k===0)f.scale.x=-1;a.fingers=f;f.visible=false;
  orb(f,0,0,0,.072,.071,.05,skin,true);
  for(const j of [-1,1]){const y=j*.022;rod(f,.03,y,0,.16,y*1.28,0,.021,skin,true);orb(f,.16,y*1.28,0,.021,.021,.021,skin,true)}
  orb(f,.018,-.054,.018,.043,.036,.038,skin,true);orb(f,-.023,-.036,.044,.045,.031,.03,skin,true)
 }
 if(guest&&k!==1)guestModel(a,k===0);
 return a
}
function pose(a,x,y,z,yaw,mode='idle',walk=0,phase=0,k=0){
 const {R,dim:d}=a,t=worldTime+a.phase,st=sin(phase),struggle=mode==='trapped'?1:0,dead=mode==='dead',wave=mode==='salute',five=mode==='five',reach=mode==='reach'||mode==='crowd';
 a.group.position.set(x,y,z);a.group.visible=true;R.root.rotation.set(0,yaw,0);
 const tumble=dead?seg(k,0,.44):0; R.root.position.y=0;
 R.hips.position.y=d.HIP_Y-.009+sin(t*3)*.006-Math.abs(cos(phase))*.048*walk;
 R.torso.rotation.set(.03+.1*walk+struggle*(.11+.05*sin(11*t))+(reach?.1:0),struggle*.26*sin(t*9),struggle*.1*sin(7*t));
 R.neck.rotation.set(-.025-struggle*.22-(reach?.11:0),struggle*.41*sin(7*t)+.06*sin(t*1.3),struggle*.18*sin(t*9));
 a.faceM.map=a.faces[dead?'dead':a.isFriend?(struggle?'struggle':'idle'):(reach?'cry':'idle')]||a.faces.idle;
 a.shade.scale.set(1+tumble*.46,1+tumble*.67,1);
 if(a.fingers){a.fingers.visible=false;a.hands.R.visible=a.hands.L.visible=true}
 for(const side of ['L','R']){
  const n=side==='L'?1:-1,sh=R['sh'+side],el=R['el'+side],wr=R['wr'+side];
  el.position.y=-d.UARM;wr.position.y=-d.FARM;wr.quaternion.identity();a.upper[side].scale.y=a.lower[side].scale.y=1;
  R['hip'+side].rotation.set(-n*st*.69*walk,.03*n,.05*n);R['kn'+side].rotation.x=.06+Math.max(0,n*cos(phase))*.91*walk;
  R['an'+side].rotation.x=-.06;
  sh.rotation.set(-.12+n*st*.6*walk,0,n*.135);el.rotation.set(-.26-.39*walk,0,0);
  if(a.bat?.visible&&side==='R'){sh.rotation.x=-.46;el.rotation.x=-1.12;sh.rotation.z=-.36}
  if(struggle){sh.rotation.set(-.12-.5*sin(9*t+n),0,n*(.7+.4*sin(7*t)));el.rotation.x=-.7;R['kn'+side].rotation.x=.14+.12*sin(t*9+n)}
  if(reach){sh.rotation.set(-1.47+.14*sin(7*t+n),-n*.34,n*.095);el.rotation.x=-.22-.19*sin(8*t+n);R.neck.rotation.x=mode==='crowd'?-.21:.1}
  if(dead){sh.rotation.x=-.6;sh.rotation.z=n*(.22+.53*tumble);R['kn'+side].rotation.x=.13}
 }
 if(dead){R.root.rotation.x=-1.54*tumble;R.root.position.y=.19*tumble+.13*sin(PI*tumble);a.shade.position.z=-.55*tumble}
 if(wave){
  const up=seg(k,.25,.7),flick=seg(k,1.23,1.54),release=seg(k,1.83,2.22),hold=up*(1-release);
  R.neck.rotation.set(-(a.tilt||.36)*seg(k,0,.36),.024,-.11*hold+.12*flick*(1-release));R.torso.rotation.x=0;
  if(k>.71&&k<1.72)a.faceM.map=a.faces.wink;
  const wx=mix(-.29,-.279-.29*flick,hold),wy=mix(-.015,.967+.07*flick,hold),wz=mix(.07,.192-.015*flick,hold);
  const sign=a.chao?-1:1,key=a.chao?'L':'R';
  arm(a,key,[sign*wx,wy,wz],[sign*mix(-.26,-.46-.025*flick,hold),mix(.17,.566+.095*flick,hold),.052+.009*hold]);
  a.fingers.visible=hold>.14;a.hands[key].visible=!a.fingers.visible;
  a.fingers.position.copy(V(0,0,.062*hold).applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(0,sign*(-.45+.62*flick),sign*(-.048+2.33*flick))).invert())); a.fingers.scale.set(sign*1.045,1.035,1);
  R['wr'+key].quaternion.copy(R['el'+key].quaternion).invert().multiply(R['sh'+key].quaternion.clone().invert()).multiply(new T.Quaternion().setFromEuler(new T.Euler(0,sign*(-.45+.62*flick),sign*(-.048+2.33*flick))));
  const other=a.chao?'R':'L';
  R['sh'+other].rotation.z=.37*sign;R['el'+other].rotation.x=-.91;
 }
 if(five){
  const n=a.k===0?1:-1,p=seg(k,.05,.56)*(1-seg(k,.87,1.25)),hand=n===1?'L':'R';
  R.neck.rotation.set(-.33,n*.175,-n*.074);R.torso.rotation.x=0;R.hips.position.y+=.065*sin(p*PI);
  arm(a,hand,[n*mix(.25,.503,p),mix(-.007,.748,p),mix(.09,.26,p)],[n*mix(.245,.39,p),mix(.155,.453,p),mix(.03,.215,p)]);
 }
 if(a.cuffs)for(const side of ['L','R'])a.cuffs[side].position.y=R['wr'+side].position.y+d.FARM;
 R.root.updateMatrixWorld(true);
}
function joint(a,node,y=0){a.group.updateWorldMatrix(true,true);return V(0,y,0).applyMatrix4(a.R[node].matrixWorld)}
const head=a=>joint(a,'neck',a.dim.HEAD_UP);
// 움직이지 않는 조각들을 색을 입힌 한 덩어리로 합친다 (그리는 횟수를 줄인다). keep: 그대로 둘 것
const bakedMat={L:new T.MeshLambertMaterial({vertexColors:true}),T:new T.MeshToonMaterial({gradientMap:GRAD,vertexColors:true}),B:new T.MeshBasicMaterial({vertexColors:true})};
function bake(root,keep=new Set){
 root.updateWorldMatrix(true,true);const inv=root.matrixWorld.clone().invert(),jobs=new Map(),mx=new T.Matrix4(),nm=new T.Matrix3(),v=V();
 const plain=m=>!m.map&&!m.transparent&&!m.alphaTest;
 const visit=o=>{for(const c of [...o.children]){
  if(keep.has(c))continue;visit(c);
  if(!c.isMesh||c.isInstancedMesh||Array.isArray(c.material)||c.children.length)continue;
  const m=c.material,key=m===OUT_MAT?m:plain(m)?m.isMeshLambertMaterial?'L':m.isMeshToonMaterial?'T':m.isMeshBasicMaterial?'B':m:m;
  if(!jobs.has(key))jobs.set(key,{p:[],n:[],u:[],c:[],i:[],k:0});
  const J=jobs.get(key),g=c.geometry,P=g.attributes.position,N=g.attributes.normal,U=g.attributes.uv,K=m.vertexColors&&g.attributes.color,tint=typeof key==='string';
  mx.multiplyMatrices(inv,c.matrixWorld);nm.getNormalMatrix(mx);const flip=mx.determinant()<0;
  for(let i=0;i<P.count;i++){
   v.fromBufferAttribute(P,i).applyMatrix4(mx);J.p.push(v.x,v.y,v.z);v.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();J.n.push(v.x,v.y,v.z);
   if(!tint&&key!==OUT_MAT)J.u.push(U?U.getX(i):0,U?U.getY(i):0);if(tint)J.c.push(m.color.r*(K?K.getX(i):1),m.color.g*(K?K.getY(i):1),m.color.b*(K?K.getZ(i):1))
  }
  const n=g.index?g.index.count:P.count,at=i=>(g.index?g.index.getX(i):i)+J.k;for(let i=0;i<n;i+=3)J.i.push(at(i),at(i+(flip?2:1)),at(i+(flip?1:2)));J.k+=P.count;
  o.remove(c)
 }};
 visit(root);
 for(const [key,J] of jobs){
  const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(J.p,3));g.setAttribute('normal',new T.Float32BufferAttribute(J.n,3));
  if(J.u.length)g.setAttribute('uv',new T.Float32BufferAttribute(J.u,2));if(J.c.length)g.setAttribute('color',new T.Float32BufferAttribute(J.c,3));
  g.setIndex(J.k>65535?new T.Uint32BufferAttribute(J.i,1):J.i);g.computeBoundingSphere();root.add(new T.Mesh(g,typeof key==='string'?bakedMat[key]:key))
 }
}
const plaza=group();
// 뛰어다니는 사람들이 비켜 가는 자리 [x, z, 반지름]: 큰 화단 넷, 지하철 출입구 둘, 천막 둘
const OBST=[[-32.4,8.4,1.7],[-18.4,10.6,1.7],[-10,14.4,1.7],[4.4,10.6,1.7],[-28.6,17.9,.1],[-36,13.4,1.1],[9.2,14.2,1.1]];
const ink=0x263142,blue=0x326685,porcelain=0xede8dc,steel=0x547580,yellow=0xffc537,red=0xce2536;
const cream=basic(0xfff5da),glow=basic(0xffdd82),fluor=basic(0xbcffed),whiteLit=basic(0xfffff5);
function texPanel(w,h,fn){return new T.MeshBasicMaterial({map:paintTex(w,h,fn)})}
function grad(c,w,h,pairs){const gr=c.createLinearGradient(0,0,0,h);pairs.forEach(([v,col])=>gr.addColorStop(v,col));c.fillStyle=gr;c.fillRect(0,0,w,h)}
const tile=paintTex(512,512,(c,w,h)=>{
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){c.fillStyle=['#e7e2d9','#ebe8dd','#ebe6df','#eeebe4'][Math.floor(random()*4)];c.fillRect(i*128,j*128,128,128);c.strokeStyle='#c9c6c2';c.lineWidth=1.7;c.strokeRect(i*128,j*128,128,128)}
 for(let i=0;i<2000;i++){c.fillStyle='#6868820d';c.fillRect(rr(0,512),rr(0,512),2,2)}
},true);
function tiled(texture,x,y,col=0xffffff){const t=texture.clone();t.repeat.set(x,y);t.needsUpdate=true;return new T.MeshLambertMaterial({map:t,color:col})}
const poster=texPanel(448,640,(c,w,h)=>{
 c.fillStyle='#fffef4';c.fillRect(0,0,w,h);txt(c,tr('정신건강 캠페인'),224,60,29,'#4e706c','center',397);
 c.fillStyle='#53786c';c.fillRect(35,103,378,3);
 ['마음이 건강한','사람을','곁에 두세요'].forEach((s,i)=>txt(c,tr(s),224,179+i*69,54,'#252936','center',398));
 c.strokeStyle='#52776b';c.lineCap='round';c.lineWidth=11;
 for(let i of [-1,1]){let x=224+i*57;c.beginPath();c.arc(x,412,20,0,TAU);c.moveTo(x,434);c.lineTo(x,498);c.moveTo(x-55,469);c.lineTo(x+55,469);c.moveTo(x-29,539);c.lineTo(x,498);c.lineTo(x+29,539);c.stroke()}
 drawAgencyMark(c,69,592,44);txt(c,tr('국가정신건강등급심사원'),253,592,26,'#426677','center',324)
});
function tree(p,x,y,z,d=1){
 cyl(p,x,y+.9*d,z,.123*d,1.85*d,0x745340,9,.078*d);
 for(let i=0;i<6;i++){let a=TAU*i/5,r=i===5?0:.63*d;mesh(p,new T.DodecahedronGeometry(d*(i===5?1.12:rr(.64,.89)),0),[0x7aaf80,0x538d70,0x8bb37c,0x79a45f,0x4c8c6f,0x97ba70][i],x+sin(a)*r,y+(i===5?2.36:rr(1.54,1.98))*d,z+cos(a)*r)}
 shadow(p,x,y,z,4*d,2.4*d);
}
function skyline(p,r,base=0){
 const glass=[0x97bbcf,0x86a5b8,0xb8cdcb,0x91acb1,0xb0bccc];
 for(let i=0;i<49;i++){
  const angle=-1.39+i*.058,dist=rr(r,r*1.7),x=dist*sin(angle),z=-dist*cos(angle),w=rr(4,9),h=rr(6,28)+base;
  box(p,x,h/2-1,z,w,h,w,glass[i%5]);box(p,x,h-.84,z,w*.54,1.65,w*.6,0xadc0c8);
  for(let y=2;y<h-2;y+=1.84)box(p,x,y,z,w+.04,.71,w+.04,0x6287a4);
 }
}
const apartment=texPanel(384,512,(c,w,h)=>{
 c.fillStyle='#e7e4da';c.fillRect(0,0,w,h);
 for(let i=0;i<5;i++){for(let j=0;j<4;j++){
 const x=12+j*94,y=16+100*i;c.fillStyle='#bcc2c5';c.fillRect(x,y,74,57);c.fillStyle=rr(0,1)>.22?'#6b8895':'#ffdf94';c.fillRect(x+3,y+3,68,48);c.fillStyle='#a2b5b9';c.fillRect(x+34,y+2,3,50)}
 c.fillStyle='#cad2cc';c.fillRect(0,i*100+85,w,6)}
});
function house(p,x,z,h,w){
 box(p,x,h/2,z,w,h,w*.71,0xbcd3cf);
 for(let j=0;j<Math.ceil(h/8);j++)plane(p,x,h/(2*Math.ceil(h/8))+j*h/Math.ceil(h/8),z+w*.355+.004,w-.18,h/Math.ceil(h/8),apartment);
 box(p,x,h+.09,z,w+.3,.19,w*.71+.3,0xe2d6bc);box(p,x,h+.67,z-1,2,1.1,1.55,0x92abb0);
 cyl(p,x+w*.28,h+.8,z+.37,.68,1.5,0x89b1c0);cyl(p,x+w*.28,h+1.6,z+.37,.75,.21,0x517897);

}
// ── 옥상 ──
const ROOF={x:-14.3,y:17.9,z:26},deck=group(roof,ROOF.x,ROOF.y,ROOF.z);
const chair=group(deck,.27,0,2.39);chair.rotation.y=.35;
for(let n of [-1,1]){
 rod(chair,n*.31,.02,-.33,n*.31,.58,.36,.023,ink);rod(chair,n*.31,.02,.33,n*.31,.58,-.32,.023,ink);
 rod(chair,n*.31,.51,.32,n*.31,1.08,.41,.023,ink)
}
box(chair,0,.57,0,.76,.095,.69,0x9c5b3d,true);box(chair,0,.94,.397,.73,.28,.095,0xa5623f,true);shadow(chair,0,0,0,1.12,1.06);
const table=group(deck,0,0,.69);
for(let i of [-1,1])for(let j of [-1,1])box(table,i*.94,.43,j*.48,.07,.86,.07,ink);
box(table,0,.839,0,2.11,.125,1.19,0x6f4e38,true);
for(let j=-2;j<=2;j++)box(table,0,.91,j*.232,2.17,.064,.225,j%2?0xc18c56:0xdba66f);
shadow(deck,0,0,.71,3,2.83);
plane(table,-.61,.954,.196,.52,.39,poster,-PI/2).rotateZ(.24);
cyl(table,.696,1.047,-.188,.091,.197,porcelain);cyl(table,.696,1.146,-.188,.081,.002,0x41261d);
for(let i=0;i<4;i++)rod(table,.55+.061*i,.971,.27,.57+.07*i,.971,.39,.019,0xb18b38);
const rifle=group(deck,0,1.194,.68);rifle.rotation.y=.04;
const MILD=!!window.HG_MILD,alt=(a,b)=>MILD?b:a; // 순화버전이면 물총 색
const gunmetal=alt(0x2c3945,0x2f9be6),gunedge=alt(0x4b5b63,0x8fdcff),walnut=alt(0x8e452b,0x74cc2c),rim=alt(0x121721,0xff8b2e),brass=0xeeb455;
function barrel(x,y,z,len,r,col,line=true){return rod(rifle,x,y,z-len*.5,x,y,z+len*.5,r,col,line,18)}
box(rifle,0,-.052,.08,.135,.131,.94,walnut,true);box(rifle,0,.021,.07,.145,.102,.77,gunmetal,true);
box(rifle,0,-.141,.32,.114,.257,.123,walnut,true).rotation.x=-.35;
box(rifle,0,-.166,-.058,.102,.22,.154,gunmetal,true).rotation.x=.12;
box(rifle,0,-.058,.663,.118,.121,.45,walnut,true).rotation.x=.16;
box(rifle,0,-.104,.984,.145,.246,.48,walnut,true);box(rifle,0,-.099,1.224,.153,.257,.059,rim,true);
box(rifle,0,.008,.95,.119,.075,.375,alt(0xb85f32,0xffdc45),true);
barrel(0,.031,-.83,1.22,.041,gunmetal);barrel(0,.031,-1.386,.245,.061,rim);
for(let j=0;j<8;j++)barrel(0,.031,-.51-j*.045,.02,.047,gunedge,false);
barrel(0,.211,.024,.726,.068,gunmetal);
for(let i of [-.172,.19]){box(rifle,0,.121,i,.047,.108,.062,rim,true);barrel(0,.211,i,.061,.081,rim)}
barrel(0,.211,-.33,.25,.11,gunedge);barrel(0,.211,-.449,.052,.117,rim);barrel(0,.211,.378,.178,.106,rim);barrel(0,.211,.465,.016,.084,basic(0x3992ba),false);
for(let z of [-.19,.168,.313])barrel(0,.211,z,.012,.09,brass,false);
cyl(rifle,0,.305,.076,.049,.078,rim,14);
rod(rifle,.058,.044,.253,.188,.098,.34,.02,gunmetal);orb(rifle,.189,.099,.34,.037,.037,.037,rim);
for(let n of [-1,1])rod(rifle,0,-.02,-.32,n*.197,-.25,-.432,.016,gunmetal,true);
function guestFace(chao,emotion){
 return paintTex(512,512,c=>{
  const hurt=emotion==='struggle',wink=emotion==='wink',brown='#2b1721';
  c.lineCap='round';c.lineJoin='round';c.fillStyle=chao?'#ffe0c7':'#ebaf82';c.fillRect(0,0,512,512);
  function oval(x,y,w,h,color){c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fillStyle=color;c.fill()}
  function arch(col,w,x,y,cx,cy,bx,by){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(cx,cy,bx,by);c.stroke()}
  for(let s of [-1,1]){
   const x=256+90*s,y=257;
   const blush=c.createRadialGradient(x+s*25,310,1,x+s*25,310,62);blush.addColorStop(0,'#ee757673');blush.addColorStop(1,'#ff8a8300');oval(x+s*25,310,62,53,blush);
   if(!chao){
    for(let j of [-1,0,1])oval(x+s*27+j*21,306+(j===0?12:0),4,4,'#984532');
    arch('#633322',16,x-33,184+s*7,x-3,155,x+27,179-s*12);
    if(hurt||s<0&&wink){arch(brown,11,x-30,271,x,239,x+30,265);continue}
    oval(x,y,36,41,'#fff8dc');oval(x,y+2,24,33,'#25505b');oval(x,y,18,26,'#112933');oval(x-5,y-10,10,11,'white');oval(x+6,y+12,5,5,'#bbffff')
   }else{
    arch('#332033',10,x-47,hurt?173:197,x,164,x+52,hurt?205:159);
    if(hurt){arch(brown,10,x-30,243,x-3,255,x+19,267);arch(brown,10,x-31,281,x,272,x+19,267)}
    else if(wink&&s>0){arch(brown,12,385,237,339,247,309,264);arch(brown,10,309,264,350,262,385,283)}
    else{
     oval(x,y,38,28,'#fffaf3');oval(x-4,y,28,28,'#774456');oval(x-3,y-5,22,23,'#341e30');oval(x-9,y-9,7,7,'white');oval(x+7,y+9,4,4,'#f9bf80');
     c.fillStyle='#ffe0c7';c.beginPath();c.moveTo(x-50,204);c.lineTo(x+52,203);c.lineTo(x+50,231);c.quadraticCurveTo(x,233,x-50,255);c.fill();
     arch('#2b1721',11,x-40,254,x-8,232,x+49,230);arch('#2b1721',5,x+36,232,x+48,226,x+56,218);
     arch('#b47663',4,x-21,297,x,302,x+20,290)
    }
   }
  }
  if(hurt)arch(brown,9,225,369,261,333,291,371);
  else if(chao)arch(brown,8,214,360,263,381,311,344);
  else{oval(257,366,33,26,'#682d30');oval(256,378,21,10,'#f1908f');arch('white',8,235,350,255,356,279,351)}
 })
}
function fitChao(a) {
 const r=a.R;
 // Check spacing stays consistent down the shirt front, sleeves and placket.
 const flannel=paintTex(256,256,(c,w,h)=>{
  c.fillStyle='#4195e1';c.fillRect(0,0,w,h);
  for(let i=0;i<2;i++){
   c.fillStyle='#133772aa';c.fillRect(11,0,91,h);
   c.fillStyle='#113466b9';c.fillRect(121,0,10,h);
   c.fillStyle='#a5dfff9e';c.fillRect(169,0,52,h);
   c.fillStyle='#f4fcffce';c.fillRect(188,0,10,h);
   c.fillStyle='#15346b';c.fillRect(32,0,7,h);
   c.translate(w,0);c.rotate(PI/2)
  }
 },true);
 const jacket=toon(0xffffff,{map:flannel,side:T.DoubleSide});
 const seam=toon(0x143967),cuff=toon(0x20559a);
 const tee=toon(0xfffdfa),jeans=toon(0x284879);
 const skin=toon(0xffdbc0);
 const legSeam=toon(0x6687a8),hem=toon(0x527aa7);a.denim=[jeans,legSeam,hem];
 for(const s of ['L','R']){
  for(const [obj,offset] of [[a.upper[s],.10],[a.lower[s],-.10]]){
   let geom=obj.geometry=obj.geometry.clone(),v=geom.attributes.position,uv=geom.attributes.uv;
   for(let i=0;i<v.count;i++)uv.setXY(i,uv.getX(i)*2.9,(v.getY(i)+offset)/.148);
   obj.scale.x=obj.scale.z=1.09;obj.material=jacket;
  }
  for(const node of [r['hip'+s],r['kn'+s]])for(const m of node.children)if(m.isMesh){m.material=jeans;m.scale.x=m.scale.z=1.055}
  const sign=s==='L'?1:-1;
  const el=group(r['el'+s]);
  (a.cuffs??={})[s]=el;
  cyl(el,0,-.162,0,.07,.05,cuff,16,.074,true);
  cyl(el,0,-.136,0,.073,.008,seam,16);
  orb(el,.02*sign,-.16,.068,.008,.008,.005,tee);
  for(const node of [r['hip'+s],r['kn'+s]]){
   rod(node,sign*.088,-.035,.014,sign*.088,-.188,.014,.004,legSeam)
  }
  cyl(r['kn'+s],0,-.189,0,.088,.041,hem,16,.087,true);
 }
 // Slightly flared, independent fabric shell. The two sides leave a proper opening.
 const rows=[[-.034,.232,.171,.096],[.012,.231,.168,.092],[.117,.222,.166,.085],[.236,.219,.164,.079],[.326,.214,.157,.077],[.398,.174,.133,.096],[.437,.114,.104,.082]];
 const vertices=[],uvs=[],indices=[],edges=[[],[]],N=46;
 for(let i=0;i<rows.length;i++){
  const [y,rx,rz,gap]=rows[i],angle=Math.asin(gap/rx);
  for(let j=0;j<=N;j++){
   const u=j/N,t=mix(angle,TAU-angle,u),l=cos(t);
   const x=rx*sin(t),z=rz*l+.026*Math.pow(Math.max(0,l),5);
   vertices.push(x,y,z);uvs.push((u-.5)*7.24,(y+.027)/.151);
   if(j==0||j==N)edges[j==0?0:1].push(V(x,y,z));
   if(i&&j){const k=i*(N+1)+j;indices.push(k-N-2,k-N-1,k,k-N-2,k,k-1)}
  }
 }
 const geom=new T.BufferGeometry;
 geom.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geom.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
 geom.setIndex(indices);geom.computeVertexNormals();mesh(r.torso,geom,jacket);
 const neck=mesh(r.torso,new T.TorusGeometry(.094,.018,8,24),tee,0,.407,0);
 neck.rotation.x=PI/2;cyl(r.torso,0,.439,0,.085,.082,skin,18);
 cyl(r.torso,0,.141,0,.18,.225,tee,24,.184).scale.z=.8;
 for(let [j,edge] of edges.entries()){
  mesh(r.torso,new T.TubeGeometry(new T.CatmullRomCurve3(edge),16,.008,6,false),seam);
  let sign=j===0?1:-1;
  const lapel=new T.BufferGeometry;
  lapel.setAttribute('position',new T.Float32BufferAttribute([sign*.074,.436,.095,sign*.176,.373,.086,sign*.126,.302,.158,sign*.075,.393,.143],3));
  lapel.setIndex([0,1,2,2,3,0]);lapel.computeVertexNormals();
  mesh(r.torso,lapel,toon(0x2869a6,{side:T.DoubleSide}));
  rod(r.torso,sign*.176,.373,.086,sign*.126,.302,.158,.006,seam);
  rod(r.torso,sign*.126,.302,.158,sign*.075,.393,.143,.006,seam)
 }
 for(let [y,x] of [[.279,.101],[.164,.109],[.049,.117]])orb(r.torso,-x,y,.162,.0105,.0105,.006,tee);
}

function guestModel(a,isChao){
 const r=a.R,p=group(r.neck,0,M.HEAD_UP,0);
 for(let k of ['idle','wink','struggle'])a.faces[k]=guestFace(isChao,k);
 a.chao=isChao;
 const hair=toon(isChao?'#211f2c':'#934433'),shine=toon(isChao?'#343240':'#b85432');
 const lock=(path,widths,material,front=true)=>{
  const curve=new T.CatmullRomCurve3(path.map(v=>V(...v)));
  const pt=[],tr=[],n=22,sides=12;
  for(let j=0;j<=n;j++){
   const t=j/n,b=curve.getPoint(t),d=curve.getTangent(t),f=t*(widths.length-1),i=Math.floor(f);
   const w=mix(widths[i],widths[Math.min(i+1,widths.length-1)],f-i);
   const side=V(-d.y,d.x,0).normalize();
   for(let e=0;e<sides;e++){
    const h=TAU*e/sides;let x=b.x+side.x*w*cos(h),y=b.y+side.y*w*cos(h),z=b.z+sin(h)*w*(front?.35:.88);
    if(front)z+=Math.sqrt(Math.max(0,.335**2-x*x-y*y));
    pt.push(x,y,z);
    if(j){const l=j*sides+e,k=j*sides+(e+1)%sides;tr.push(l-sides,k-sides,l,k-sides,k,l)}
   }
  }
  const geo=new T.BufferGeometry;geo.setAttribute('position',new T.Float32BufferAttribute(pt,3));geo.setIndex(tr);geo.computeVertexNormals();
  mesh(p,geo,material,0,0,0,true)
 };
 mesh(p,new T.SphereGeometry(.344,28,12,0,TAU,0,.81),hair,0,.012,-.011,true);
 mesh(p,new T.SphereGeometry(.343,26,18,PI/2+1.12,TAU-2.24,0,1.96),hair,0,.009,-.018,true);
 if(isChao){
  lock([[.01,.322,.027],[-.102,.208,.019],[-.155,.043,.023],[-.269,-.128,.01]],[.047,.174,.113,.003],hair);
  lock([[.014,.331,.031],[.011,.211,.052],[-.052,.044,.052],[-.163,-.101,.036]],[.048,.086,.05,.003],hair);
  lock([[-.077,.302,.03],[-.231,.186,.019],[-.295,.043,.017],[-.328,-.018,.004]],[.031,.068,.028,.003],shine);
  lock([[.02,.327,.034],[.145,.228,.026],[.228,.132,.027],[.288,.012,.016]],[.04,.095,.069,.002],hair);
  lock([[.129,.293,.024],[.261,.154,.022],[.286,.002,.012],[.24,-.153,.009]],[.039,.06,.027,.002],hair);
  lock([[-.26,.128,.012],[-.286,0,.018],[-.26,-.19,.015]],[.043,.037,.002],hair);
  // The little curved point grows out of the parting.
  lock([[.003,.25,.068],[.052,.158,.078],[.119,.144,.084],[.18,.20,.07]],[.019,.034,.021,.001],toon('#15141e'));
  lock([[.041,.195,.094],[.075,.163,.098],[.118,.157,.101],[.157,.18,.085]],[.001,.005,.004,.0001],toon('#484654'));
  const pony=group(p,.2,-.155,-.19); a.pony=pony; const hairSet=p.children.length;orb(p,.198,-.16,-.214,.087,.074,.064,0x181922,true);
  lock([[.185,-.142,-.23],[.341,-.207,-.153],[.389,-.34,-.069],[.467,-.414,.043]],[.066,.107,.077,.003],hair,false);
  lock([[.193,-.161,-.195],[.298,-.25,-.108],[.349,-.405,.019],[.407,-.467,.074]],[.055,.087,.052,.003],shine,false);
  for(const ob of p.children.slice(hairSet)){ob.position.sub(pony.position);pony.add(ob)}fitChao(a);
 }else{
  for(let i=0;i<11;i++){
   const a=i*TAU/11;
   orb(p,.264*cos(a),.178+.047*cos(3*a),.232*sin(a),.102,.122,.113,i%3?hair:shine,true)
  }
  for(let i=-2;i<=2;i++)orb(p,i*.102,.277-i*i*.005,.054,.126,.136,.17,hair,true);
  for(let i of [-1,1]){
   rod(r.torso,i*.121,.41,.11,i*.104,.123,.142,.032,0x22648c,true);
   orb(r.torso,i*.108,.267,.168,.022,.023,.01,glow);
  }
  box(r.torso,0,.163,.146,.243,.159,.028,0x22648c,true);
  box(r.torso,0,.159,.165,.125,.077,.007,0x4a95b3);
 }
}
const visitors=[newActor(plaza,0,true,'#ffffff',false,true)];
const charcoal='#1f1a24',snow='#fffefa',gold='#ffdb51',blood='#db213c';
const unit=()=>clamp(S/445,.82,1.37);
function circ(x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()}
function line(x,y,a,b,c,w=1){g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.stroke()}
function flash(c,a){if(a<=0)return;g.save();g.globalAlpha=clamp(a);g.fillStyle=c;g.fillRect(0,0,W,H);g.restore()}
function outlined(s,x,y,f,c=snow,align='center',width=4){
 g.font='700 '+f+'px system-ui,sans-serif';g.textAlign=align;g.textBaseline='middle';g.strokeStyle=charcoal;g.lineWidth=width;g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y)
}
function sparkle(x,y,r){
 if(r<=0)return;
 g.save();g.shadowBlur=16;g.shadowColor=gold;star4(g,x,y,r*1.16,r*.32,'#ffd040');star4(g,x,y,r,r*.19,'white');g.restore()
}
function glint(){
 const p=project(head(visitors[0])),v=seg(winkClock,1.31,1.49)*(1-seg(winkClock,1.53,1.89)),n=1;
 sparkle(p.x+n*S*.124,p.y+.013*S,.049*S*v);
 sparkle(p.x+n*S*.162,p.y-.021*S,.02*S*v)
}
const noiseBank=new WeakMap();
function noiseFor(c){
 if(noiseBank.has(c))return noiseBank.get(c);
 const buf=c.createBuffer(1,c.sampleRate*2,c.sampleRate),b=buf.getChannelData(0);
 let s=745;for(let i=0;i<b.length;i++){s=(Math.imul(1664525,s)+1013904223)>>>0;b[i]=s/2147483648-1}
 noiseBank.set(c,buf);return buf
}
function synth(c,dest,t,n){
 function note(type,f,q,len,vol,delay=0,rise=.003){
  const gain=c.createGain(),a=t+delay,b=a+len;
  gain.connect(dest);gain.gain.setValueAtTime(.0001,a);gain.gain.exponentialRampToValueAtTime(vol,a+rise);gain.gain.exponentialRampToValueAtTime(.0001,b);
  let o,m,fl;
  if(type==='noise'){o=c.createBufferSource();o.buffer=noiseFor(c);o.loop=true;fl=c.createBiquadFilter();fl.type='bandpass';fl.Q.value=.76;m=fl.frequency;o.connect(fl);fl.connect(gain)}
  else{o=c.createOscillator();o.type=type;m=o.frequency;o.connect(gain)}
  m.setValueAtTime(f,a);m.exponentialRampToValueAtTime(q,b);o.start(a);o.stop(b+.02);
  // 끝난 소리는 뽑는다 (꽂아 둔 채면 소리 엔진이 계속 계산해 갈수록 지직거린다)
  o.onended=()=>{o.disconnect();fl?.disconnect();gain.disconnect()}
 }
 const noise=(...v)=>note('noise',...v),bell=(...v)=>note('sine',...v);
 switch(n){
 case 'enter': noise(1400,330,.79,.15,0,.15);bell(987,987,.49,.16);bell(740,740,.88,.17,.14);break;
 case 'door':noise(666,121,.52,.52);bell(155,51,.32,.23);noise(1500,200,.19,.33,.07);break;
 case 'step':noise(580,88,.19,.31);bell(122,45,.12,.117);noise(900,650,.1,.09,.053);break;
 case 'shot':case 'rifle':{
   const big=n==='rifle';
   if(MILD){noise(5600,1500,big?.3:.14,.62);bell(1500,420,.1,.13);if(big)noise(3000,900,.4,.2,.12);break}
   noise(5100,225,big?.76:.38,.98);noise(1200,86,big?1:.38,.74);bell(202,42,big?.47:.22,.54);
   noise(1600,140,big?1.2:.47,.24,big?.21:.09);noise(890,117,.61,.092,big?.39:.18);
   noise(5400,1800,.084,.23,.079);
   if(big){noise(2100,400,.165,.34,.29);noise(400,2890,.11,.44,.44);bell(1120,740,.14,.061,.448)}
   break}
 case 'bump':bell(100,43,.49,.5);noise(374,80,.38,.36);break;
 case 'load':noise(3456,1160,.2,.42);bell(660,330,.14,.072,.05);noise(1700,500,.21,.66,.22);noise(4355,3576,.12,.4,.27);break;
 case 'wind':noise(225,610,5.8,.084,0,1.12);noise(380,120,6,.078,2,1.8);break;
 case 'zoom':noise(376,2110,.54,.121,0,.221);break;
 case 'wink':bell(1318,1370,.56,.19);bell(1976,2030,.52,.13,.083);bell(2637,2670,.57,.065,.106);break;
 case 'clap':noise(3340,1400,.155,.91);noise(1250,670,.161,.59,.022);noise(2400,840,.36,.21,.092);break;
 case 'friends':[523.25,659.25,784,1046.5].forEach((f,i)=>{bell(f,f,.85,.197,i*.09);bell(2*f,2*f,.56,.035,i*.09)});break;
 }
}
function sfx(n){playCue(n,(c,dest)=>synth(c,dest,c.currentTime,n))}
const actor=visitors[0],floor=group(),battle=group();
const bump=(t,a,b,c)=>seg(t,a,b)*(1-seg(t,b,c)),pulse=(t,c,d)=>Math.exp(-((t-c)**2)/(d*d));
function keysAt(t,a){
 let i=0;while(i<a.length-2&&a[i+1][0]<t)i++;
 const left=a[i],right=a[i+1],v=seg(t,left[0],right[0]);
 return left.slice(1).map((x,k)=>mix(x,right[k+1],v))
}
const curve=(t,a)=>{
 let i=0;while(i<a.length-2&&a[i+1][0]<t)i++;
 const b=a[i],c=a[i+1],p=a[i-1]||[b[0]-1,...b.slice(1)],d=a[i+2]||[c[0]+1,...c.slice(1)];
 let len=c[0]-b[0],u=clamp((t-b[0])/len);return b.slice(1).map((v,j)=>{
 const k=j+1,l=v-p[k],h=c[k]-v,r=d[k]-c[k];
 const s=l*h<=0?0:Math.sign(h)*Math.min(2*Math.abs(h),Math.abs((l+h)*len/(c[0]-p[0]))),e=h*r<=0?0:Math.sign(h)*Math.min(2*Math.abs(h),Math.abs((h+r)*len/(d[0]-b[0])));
 return v+h*u*u*(3-2*u)+s*u*(1-u)**2-e*u*u*(1-u)
 })
};
const addV=(p,x,y,z)=>p.clone().add(V(x,y,z));
plane(floor,0,-.014,0,112,92,tiled(tile,26,21,0xf9f9f1),-PI/2);
const roadMat=tiled(tile,5,2,0x596375);
plane(floor,0,.001,-8.03,108,6.45,roadMat,-PI/2);
for(let z of [-4.58,-11.44]){
 box(floor,0,.02,z,100,.073,.23,0xaaa9a7);
 box(floor,0,.01,z+.24,100,.015,.1,0xffc743);
}
for(let j=-12;j<=12;j++)box(floor,2.01*j,.011,-8.05,1.02,.011,.1,0xf2eadd);
for(let j=0;j<8;j++)box(floor,-4.8,.012,-5.28-j*.76,2.23,.01,.41,0xfffee9);
for(let n=-5;n<=4;n++){
 const x=n*7.4+1.1;
 house(floor,x,-15.13,rr(8,17),7.14);
 const b=group(floor,x,0,-3.99);shadow(b,0,.019,.3,4.7,1.11);
 box(b,0,.17,0,3.42,.34,.88,0x9c9794);box(b,0,.355,0,3.52,.091,.941,0xcec4a8);
 for(let j=-3;j<=3;j++){
  mesh(b,new T.DodecahedronGeometry(rr(.377,.46),0),[0x52826a,0x87ae78,0x66a473][(j+3)%3],j*.44,.539,.01);
  for(let h=0;h<3;h++)orb(b,j*.44+.154*h-.138,rr(.567,.747),rr(.24,.33),.059,.066,.051,[0xffb438,0xffefb9,0xef7a60][h]);
 }
 tree(b,-.84,.3,0,.93);
 const s=group(floor,x+3.49,0,-3.47);
 for(let n of [-1,1]){box(s,n*.8,.235,0,.102,.47,.4,ink);box(s,n*.8,.53,-.23,.061,.635,.067,ink)}
 for(let j=-1;j<=1;j++)box(s,0,.461,j*.158,2.14,.08,.146,0xa7643e);
 for(let j=0;j<2;j++)box(s,0,.663+j*.176,-.227,2.14,.155,.08,0xc98249);
 shadow(s,.06,.01,0,2.88,1.13)
}
for(let i=0;i<58;i++){
 const x=rr(-14,12),z=rr(-3.1,3.92);
 if(Math.abs(z)<1.28&&Math.abs(x)<2)continue;
 const leaf=orb(floor,x,.002,z,.045,.009,.092,[0xd7a543,0xc3884a,0x98ad50][i%3]);leaf.rotation.y=rr(0,PI);
}
// ── 둘레 풍경: 옥상에서 맨눈으로 내려다볼 때 보이는 데까지 ──
// 하늘
scene.background=new T.Color(0xaedcee);
{
 const dome=new T.Mesh(new T.SphereGeometry(240,32,18,0,TAU,0,PI*.56),new T.MeshBasicMaterial({side:T.BackSide,depthWrite:false,map:paintTex(1024,512,(c,w,h)=>{
  const gr=c.createLinearGradient(0,0,0,h);gr.addColorStop(0,'#4aa3dd');gr.addColorStop(.5,'#8fcdeb');gr.addColorStop(.8,'#d9f1f3');gr.addColorStop(.9,'#fdf1d6');gr.addColorStop(1,'#fdf1d6');c.fillStyle=gr;c.fillRect(0,0,w,h);
  for(let i=0;i<26;i++){const x=rr(0,w),y=rr(h*.36,h*.76),s=rr(12,34);c.fillStyle='rgba(255,255,255,.8)';for(let j=0;j<6;j++){const a=x+(j-2.5)*s*.72;for(const o of [0,w,-w]){c.beginPath();c.ellipse(a+o,y-Math.abs(sin(j*1.7+i))*s*.4,s*rr(.6,.95),s*rr(.3,.48),0,0,TAU);c.fill()}}}
 })}));
 dome.position.set(-14,-6,0);dome.renderOrder=-2;scene.add(dome)
}
scene.add(new T.HemisphereLight(0xfff9ee,0xd4defa,1.86));
{const sun=new T.DirectionalLight(0xffeed9,2.07);sun.position.set(-7,13,7);scene.add(sun)}
// 넓은 땅과 길게 이어지는 찻길
// (아주 큰 면은 따로 둔다: 합치면 화면에서 가장 가까운 것까지의 거리를 잴 때 어림이 커져 먼 데가 깜빡일 수 있다)
plane(scene,0,-.13,-20,460,330,0xb9c6b4,-PI/2);
for(const s of [-1,1]){
 plane(floor,s*99,-.03,-8.03,90,6.45,tiled(tile,4.2,2,0x596375),-PI/2);
 for(let z of [-4.58,-11.44])box(floor,s*95,.02,z,90,.073,.23,0xaaa9a7);
 for(let j=0;j<20;j++)box(floor,s*(55+4*j),.011,-8.05,1.7,.011,.1,0xf2eadd)
}
// 뒤편에 늘어선 건물과 먼 빌딩
const far=group();
for(let n=-15;n<=12;n++){if(n>=-5&&n<=4)continue;house(far,n*7.4+1.1,-15.13-((n%3+3)%3)*.6,rr(8,19),7.14)}
for(let n=-13;n<=11;n++)house(far,n*8.6-3,-27-((n%2+2)%2)*4,rr(17,30),7.6);
const TWR=[];
for(let i=0;i<46;i++){
 // 서로 파고들지 않는 자리를 찾는다 (겹친 벽면은 어느 기기에서나 지글거린다)
 const a=-1.45+i*.0645,w=rr(9,18);let d=rr(74,150),x=0,z=0,ok=false;
 for(let k=0;k<60&&!ok;k++,d=74+(d-74+7)%118){x=-14+d*sin(a);z=4-d*cos(a);ok=TWR.every(t=>Math.abs(t[0]-x)>(t[2]+w)/2+1||Math.abs(t[1]-z)>(t[2]+w)/2+1)}
 if(!ok)continue;TWR.push([x,z,w]);
 const h=rr(24,66)*Math.max(1,Math.hypot(x+14,z-4)/125),c=[0x9fc2d2,0x8fb0c2,0xb9cfcd,0x9bb8bd,0xc6cfc6][i%5];
 box(far,x,h/2,z,w,h,w,c);box(far,x,h+.9,z,w*.5,1.8,w*.6,0xb3c6cc);for(let y=4;y<h-2;y+=4.2)box(far,x,y,z,w+.5,1.5,w+.5,0x7ea3b8)
}
// 양옆 상가 뒤로 이어지는 동네
for(const s of [-1,1])for(let i=0;i<4;i++)for(let j=0;j<9;j++){
 const x=s<0?-59-i*13-rr(0,3):33+i*13+rr(0,3),z=-6+j*11.5+rr(-1,1),w=rr(7.5,10),h=rr(7,15)+i*rr(2,5),c=[0xe6cfa8,0xc9d6d2,0xd9b9a0,0xb9c9d0,0xe4ddc8][(i*3+j+(s+1))%5];
 box(far,x,h/2,z,w,h,w,c);box(far,x,h+.16,z,w+.5,.32,w+.5,[0xb9795a,0x7f8f92,0x5d7f88][(i+j)%3]);for(let y=2;y<h-1;y+=2.7){box(far,x-s*(w/2+.02),y,z,.24,1.25,w*.8,0x6d95a6);box(far,x,y,z+w/2+.02,w*.8,1.25,.24,0x6d95a6)}
}
bake(far);
// 광장 바닥: 세 사람이 선 자리마다 동그란 무늬
const rosette=(cx,a,b,c0)=>{const m=paintTex(512,512,(c,w,h)=>{const R=w/2;c.clearRect(0,0,w,h);c.translate(R,R);
  c.fillStyle=a;c.beginPath();c.arc(0,0,R-3,0,TAU);c.fill();c.fillStyle='#f4eede';c.beginPath();c.arc(0,0,R*.86,0,TAU);c.fill();
  for(let i=0;i<16;i++){c.fillStyle=i%2?b:c0;c.beginPath();c.moveTo(0,0);c.arc(0,0,R*.8,i*TAU/16,(i+1)*TAU/16);c.fill()}
  c.strokeStyle='#f4eede';c.lineWidth=5;for(let i=0;i<16;i++){c.beginPath();c.moveTo(0,0);c.lineTo(R*.8*cos(i*TAU/16),R*.8*sin(i*TAU/16));c.stroke()}
  c.fillStyle='#f4eede';c.beginPath();c.arc(0,0,R*.4,0,TAU);c.fill();c.fillStyle=a;c.beginPath();c.arc(0,0,R*.33,0,TAU);c.fill()});
 const p=new T.Mesh(new T.CircleGeometry(3.7,44),new T.MeshLambertMaterial({map:m,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));p.rotation.x=-PI/2;p.position.set(cx,.004,0);p.renderOrder=-1;scene.add(p)};
rosette(-22.64,'#e9a53b','#f6d58c','#f0c063');rosette(-14.26,'#3f9f92','#a6dccf','#7cc7b8');rosette(-6.18,'#d86a55','#f5bda9','#ec9a84');
// 양옆 상가: 어두운 통로에서 사람들이 뛰어나온다
const shopSign=(s,c)=>new T.MeshBasicMaterial({map:paintTex(512,96,(g,w,h)=>{g.fillStyle=c;g.fillRect(0,0,w,h);txt(g,tr(s),w/2,h/2+4,60,'#fff','center',470)})});
const arcade=(x,dir)=>{
 // dir: 광장 쪽 (+1 이면 왼쪽 건물)
 const b=group(floor,x,0,0),D=11,w0=0x37424c,col=dir>0?0xefd9b4:0xd9e4dd;
 for(const [z,w] of [[-2.4,1.4],[2.9,1.2],[8.2,1.2],[13.5,1.2],[18.8,1.4]])box(b,-dir*D/2,1.7,z,D,3.4,w,col);
 box(b,-dir*D/2,8.4,8.2,D,10,22.6,col);box(b,-dir*D/2,13.5,8.2,D+.7,.4,23.3,0xb9795a);box(b,-dir*(D-.4),1.7,8.2,.6,3.4,21,w0);plane(b,-dir*D/2,.012,8.2,D,21.2,0x8b8f8c,-PI/2);
 for(let i=0;i<4;i++){
  const z=.25+i*5.3;box(b,dir*.35,3.62,z,1.5,.16,4.3,[0xe2574c,0x2f9d8f,0xf0b23c,0x4a78c4][i],false).rotation.z=-dir*.22;
  for(let k=0;k<3;k++)for(let j=0;j<2;j++){box(b,dir*.03,6+k*2.9,z-1.05+j*2.1,.1,1.75,1.5,0x6d95a6);box(b,dir*.06,5.02+k*2.9,z-1.05+j*2.1,.24,.14,1.8,0xf7f0dd)}
 }
 [['약국','#3a8f5a'],['카페','#8a5637'],['식당','#c9473b'],['꽃집','#c65f9a']].forEach(([s,c],i)=>{const m=plane(b,dir*.03,4.28,.25+i*5.3,4,.75,shopSign(s,c));m.rotation.y=dir*PI/2})
};
arcade(-40.4,1);arcade(14.4,-1);
// 지하철 출입구 둘: 지붕 밑 계단에서 사람들이 올라온다
const subway=(x,z)=>{
 const p=group(floor,x,0,z),glassy=0x7fb4c4;
 box(p,0,2.62,0,3.5,.16,6.2,0xf2f4ee);box(p,0,2.74,0,3.1,.1,5.8,0x2c7fb8);for(const s of [-1,1]){box(p,s*1.62,1.3,.2,.1,2.6,5.6,glassy);for(const q of [-2.7,-.8,1.1,2.9])box(p,s*1.64,1.3,q,.16,2.6,.16,0x3a5560)}
 box(p,0,1.3,3,3.3,2.6,.12,glassy);plane(p,0,.02,.2,3.1,5.7,0x2a333b,-PI/2);for(let i=0;i<8;i++)box(p,0,.03,-2.5+i*.6,3.0,.02,.3,0x59646c);
 const s=group(p,1.95,0,-2.6);cyl(s,0,1.5,0,.07,3,0x3a5560,8);box(s,0,3.1,0,.9,.9,.14,0x2c7fb8);plane(s,0,3.1,-.09,.8,.8,shopSign('역','#2c7fb8')).rotation.y=PI;plane(s,0,3.1,.09,.8,.8,shopSign('역','#2c7fb8'))
};
subway(-28.6,17.6);subway(.4,17.6);
// 멈춰 선 버스: 문에서 사람들이 쏟아져 내린다
const bus=(x,z)=>{
 const p=group(floor,x,0,z);shadow(p,0,.015,.3,13,4.4);
 box(p,0,1.62,0,10.4,2.5,2.35,0x2f8f5b);box(p,0,2.95,0,10.2,.2,2.2,0xeef2ea);box(p,0,.98,0,10.44,.2,2.39,0xf4f1e2);for(const a of [-3.4,-1,1.4])box(p,a,3.12,0,1.3,.2,1.3,0xcfd8d2);
 for(const s of [-1,1]){for(let i=0;i<7;i++){if(s>0&&(i===1||i===4))continue;box(p,-4.3+i*1.42,2.06,s*1.18,1.22,.98,.05,0x223440)}for(const a of [-3.3,3.1]){const w=cyl(p,a,.46,s*1.0,.46,.34,0x23262c,16);w.rotation.x=PI/2;const h=cyl(p,a,.46,s*1.18,.2,.04,0xb9c3c4,12);h.rotation.x=PI/2}}
 for(const a of [-2.88,1.38]){box(p,a,1.42,1.18,1.28,2.24,.06,0x11181e);for(const s of [-1,1])box(p,a+s*.78,1.42,1.26,.3,2.2,.07,0x7fb4c4)}
 box(p,5.22,2.06,0,.06,1.1,2.1,0x223440);box(p,-5.22,2.06,0,.06,1.0,2.0,0x223440);for(const s of [-1,1])box(p,5.24,1.0,s*.8,.06,.24,.4,0xfff2b0)
};
bus(-15.6,-6.55);
const car=(x,z,c,d=1)=>{const p=group(floor,x,0,z);shadow(p,0,.015,.2,5.6,2.9);box(p,0,.68,0,4.2,.62,1.78,c);box(p,-.15*d,1.2,0,2.3,.55,1.56,0x26343e);box(p,-.15*d,1.5,0,2.15,.09,1.5,c);for(const a of [-1.3,1.3])for(const s of [-1,1]){const w=cyl(p,a,.34,s*.86,.34,.2,0x23262c,14);w.rotation.x=PI/2}box(p,2.11*d,.74,0,.03,.18,1.5,0xfff2b0);box(p,-2.11*d,.74,0,.03,.18,1.5,0xd23b32)};
car(-30.5,-9.75,0xe7e3d8,-1);car(-1.5,-9.7,0xe2b13a,-1);car(9.8,-6.4,0x3f73b5);car(-39,-6.4,0xc9473b);car(22,-9.75,0xeef0ee,-1);car(-54,-9.7,0x6d7b86,-1);
// 화단, 가로등, 노점 천막
const planter=(x,z)=>{const p=group(floor,x,0,z);cyl(p,0,.24,0,1.35,.48,0xb7aa97,24,1.45);cyl(p,0,.5,0,1.22,.06,0x6d5238,24);tree(p,0,.4,0,1.05);for(let i=0;i<14;i++){const a=i*TAU/14;orb(p,.98*cos(a),.62,.98*sin(a),.17,.14,.17,[0xffb438,0xef7a60,0x72b06a,0xf6e3b0][i%4])}};
for(const [x,z] of OBST.filter(o=>o[2]>1.2))planter(x,z);
for(const [x,z] of [[-36.2,3.4],[-27.2,11.4],[-14.2,12.2],[-3.6,11.8],[8.6,10.4],[-18.45,-3.2],[-10.2,-3.2]]){cyl(floor,x,2.1,z,.06,4.2,0x37464f,8,.045);cyl(floor,x,.12,z,.16,.24,0x37464f,10);for(const s of [-1,1]){rod(floor,x,4.05,z,x+s*.62,4.3,z,.03,0x37464f,false,6);orb(floor,x+s*.66,4.2,z,.19,.2,.19,0xfff4d2)}}
const tent=(x,z,c)=>{const p=group(floor,x,0,z);for(const a of [-1.3,1.3])for(const b of [-1.1,1.1])cyl(p,a,1.1,b,.04,2.2,0xf0efe8,6);const r=cyl(p,0,2.62,0,2.15,.85,c,4,.05);r.rotation.y=PI/4;box(p,0,2.16,0,3.02,.16,2.62,0xfff8e8);box(p,0,.5,.3,2.3,1,.8,0xf4ead6);shadow(p,.2,.012,0,4,3.6)};
tent(-36,13.4,0xe2574c);tent(9.2,14.2,0x2f9d8f);
// 연구소 현관 차양: 건물로 뛰어드는 사람이 그 밑으로 들어간다
{const p=group();box(p,-10.9,3.1,23.6,10.5,.3,5.4,0x2a9aa0);box(p,-10.9,3.3,23.6,10.1,.12,5.0,0xf4efe0);for(const x of [-15.6,-6.2])cyl(p,x,1.5,21.2,.12,3,0x4d6a72,10);plane(p,-10.9,.01,22,6,7,0x35505a,-PI/2);bake(p)}
bake(floor);
const shadowCanvas=paintTex(256,256,c=>{
 let gr=c.createRadialGradient(128,128,60,128,128,119);gr.addColorStop(0,'rgba(41,35,60,.19)');gr.addColorStop(.64,'rgba(41,35,60,.155)');gr.addColorStop(1,'rgba(41,35,60,0)');c.fillStyle=gr;c.fillRect(0,0,256,256)
});
const tintShadow=basic(0xffffff,{map:shadowCanvas,transparent:true,depthWrite:false});
function shade(P,s){let sh=plane(P,.23*s,.002,-.3*s,.82*s,1.45*s,tintShadow,-PI/2);sh.rotateZ(.68);return sh}
shade(actor.group,1);
const dark=toon(0x38262a),timber=toon(0xad5e2f),iron=toon(0x65697b),silver=toon(0xc5dae7);
const bat=group();
cyl(bat,0,.12,0,.045,.59,0x6c392b,14,.059,true);
cyl(bat,0,.45,0,.05,.457,timber,16,.099,true);
cyl(bat,0,.874,0,.099,.419,timber,16,.099,true);
orb(bat,0,1.08,0,.099,.058,.099,timber,true);
cyl(bat,0,-.181,0,.062,.051,timber,16,.06,true);
for(let i=0;i<5;i++){const k=cyl(bat,0,.045*i-.117,0,.048,.033,i===2?0xc83833:0x342a32,16);k.rotation.z=.045}
for(let y of [.598,1.036])cyl(bat,0,y,0,y<.7?.096:.102,.044,dark,16);
for(const [h,ang,len,sl] of [[.697,.12,.226,-.19],[.801,PI-.05,.223,.17],[.950,-.06,.255,.23],[.635,PI-.12,.187,-.24],[.876,1.49,.202,.13],[.984,PI+.03,.178,.36],[.768,-1.6,.2,-.13]]){
 const peg=group(bat,0,h,0);peg.rotation.order='YXZ';peg.rotation.y=ang;peg.rotation.z=-PI/2+sl;
 cyl(peg,0,len*.48,0,.018,len*.96,iron,8,.016,true);
 cyl(peg,0,len+.01,0,.019,.076,silver,8,.0001,true);
 cyl(peg,0,.106,0,.031,.028,iron,10);
}
const gripHand=orb(bat,0,0,0,.084,.073,.076,0xffd7ae,true);
for(let i=0;i<3;i++)orb(bat,.014,-.036+i*.034,.053,.052,.021,.026,0xffd7ae);
function pointBat(pos,dir){
 bat.position.copy(pos);
 const y=dir.clone().normalize(),x=V().crossVectors(y,V(0,0,1)).normalize(),z=V().crossVectors(x,y);
 bat.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}
function makeKitten(k){
 const cat=group(battle),body=group(cat),skull=group(body),tailRoot=group(body),fur=[0xf09332,0x282739,0xfff4d9][k],vanilla=0xfff5dc,ebony=0x26222b,ginger=0xda782d;
 const deep=[0x9c461e,0x191829,0x272531][k],light=k===1?0x333146:vanilla,legs=[],eyes=[],tail=[],ears=[];
 const inkEye=basic(0x1a1424);
 const hull=orb(body,0,.22,-.024,.136,.155,.269,fur,true);
 const chest=orb(body,0,.233,.13,.117,.15,.117,light);
 const rump=orb(body,0,.171,-.147,.155,.126,.152,fur,true);
 const spots=[];
 if(k===0)for(let n=-1;n<=1;n++)spots.push(orb(body,0,.228,n*.099-.028,.139,.151,.032,0xc86a24));
 if(k===2){
  spots.push(orb(body,-.024,.261,-.116,.135,.14,.133,ebony));
  spots.push(orb(body,.054,.244,.056,.099,.135,.087,ginger))
 }
 const coat=toon(fur);
 const shape=orb(skull,0,0,0,.217,.18,.178,coat,true);
 const v=shape.geometry.attributes.position;
 const geo=new T.SphereGeometry(1,52,40);
 geo.scale(.217,.18,.178);shape.geometry=geo;shape.children[0].geometry=geo;
 const uv=geo.attributes.uv,points=geo.attributes.position;
 const colors=[];
 for(let n=0;n<points.count;n++){
  const x=points.getX(n),y=points.getY(n),z=points.getZ(n);let col=fur;
  if(k===2&&x<-.035&&y>.087+x*.81+.01*sin(z*43))col=ebony;
  if(k===2&&x>.004&&y>.151-x*.89)col=ginger;
  if(k===0&&Math.abs(x)<.083&&y>.076+Math.abs(x)*.57&&Math.cos(x*91)>.45)col=0xb7551e;
  if(k===0&&y<-.036-Math.abs(x)*.25)col=vanilla;
  colors.push(...new T.Color(col).toArray())
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));coat.color.setHex(0xffffff);coat.vertexColors=true;
 for(const sign of [-1,1]){
  const ear=group(skull,sign*.13,.115,-.01);
  ear.rotation.z=-sign*.281;ears.push(ear);
  const outer=k===2?(sign<0?ebony:ginger):fur;
  const tri=cyl(ear,0,.056,0,.096,.168,outer,4,.009,true);tri.scale.z=.74;
  const inside=cyl(ear,0,.065,.052,.055,.098,k===1?0x996c83:0xf59a92,4,.004);inside.scale.z=.36;inside.rotation.x=-.3;
  const pupil=group(skull,sign*.086,0,.161);pupil.rotation.y=sign*.31;
  eyes.push(pupil);
  orb(pupil,0,0,0,.038,.047,.014,k===1?basic(0xffd65f):k===0?basic(0x785027):basic(0x8aa793));
  orb(pupil,0,0,.01,.028,.038,.012,inkEye);
  orb(pupil,-.009,.016,.021,.009,.012,.004,basic(0xffffff));
  if(k!==1)orb(skull,sign*.024,-.05,.17,.045,.034,.012,vanilla);
  for(let j=0;j<2;j++)rod(skull,sign*.123,-.042-j*.019,.15,sign*.238,-.023-j*.047,.16,.0037,k===1?0xd4ccd4:0x593d34);
  const mouth=k===1?0xb3a2ac:0x412026;
  rod(skull,0,-.054,.181,sign*.018,-.066,.178,.0037,mouth);
  rod(skull,sign*.018,-.066,.178,sign*.033,-.059,.178,.0036,mouth);
  for(let j=0;j<2;j++){
   const leg=group(body,sign*.079,.19,j===0?.131:-.15);
   const limb=orb(leg,0,-.065,0,.052,.105,.057,fur,true);
   const paw=orb(leg,0,-.148,.024,.054,.045,.07,k===1?fur:vanilla,true);
   legs.push({leg,sign,j,limb,paw})
  }
 }
 orb(skull,0,-.041,.183,.019,.013,.01,0xce6662);
 let last=tailRoot;
 for(let j=0;j<10;j++){
  const part=group(last,0,j?.058:0,0);tail.push(part);
  let c=k===0?(j>=8?vanilla:j%3===0?0xc2571c:fur):k===1?fur:(j>7?ebony:j>4?vanilla:ginger);
  orb(part,0,.029,0,.036,.055,.036,c);last=part
 }
 shadow(cat,0,0,0,.711,.578);
 shade(cat,.35);
 const scale=[1.03,.937,.99][k];body.scale.setScalar(scale);
 function show(t,x,z,dir,sit,look,walk,stride,tilt){
  cat.position.set(x,.009,z);body.rotation.y=dir;
  const bob=.025*Math.abs(Math.sin(stride))*walk;
  hull.rotation.x=-sit*.78;hull.position.set(0,.226+bob+.021*sit,-.024);
  rump.position.y=.179+bob-.036*sit;
  chest.position.set(0,.232+bob+.041*sit,.125);
  for(const ob of spots)ob.visible=sit<.49;
  skull.position.set(0,.35+.102*sit+bob,.216-.1*sit);
  skull.rotation.set(.176-.888*look+.037*sin(t*4+k), (1-look)*(.13*sin(t*3+k)+tilt)-dir*look, .052*sin(t*3+k)+look*[.13,-.036,-.14][k],'YXZ');
  for(const e of eyes)e.scale.y=1-.96*pulse((t+k*.56)%3.09,1.91,.057);
  for(const a of legs){
   let b=sin(stride+(a.j?PI:0))*a.sign*walk;
   a.leg.rotation.x=.665*b;
   a.leg.position.y=.192+.051*Math.max(0,cos(stride+(a.j?PI:0))*a.sign)*walk-.034*a.j*sit;
   a.leg.position.z=a.j?-.151+.064*sit:.131;
   a.leg.scale.y=1-.28*a.j*sit;
  }
  tailRoot.position.set(0,.241-.113*sit+bob,-.209);
  for(let j=0;j<tail.length;j++){
   tail[j].rotation.order='ZXY';tail[j].rotation.x=(j===0?-.93:j<5?.245:.048+.094*sin(t*4-j*.33+k))*(1-sit)+sit*(j===0?-.28:j<6?.036:.139);
   tail[j].rotation.z=(j===0?.21*cos(t*4+k):.039*sin(t*5-j*.6+k))*(1-sit)+sit*(j===0?(k===2?1.895:-1.895):(k===2?-1:1)*((j<4?.085:.31)+.043*sin(t*4+k-j*.43)))
  }
  cat.updateWorldMatrix(true,true);tail.forEach((p,j)=>tailI.setMatrixAt(j,tm.multiplyMatrices(p.matrixWorld,lift)));tailI.instanceMatrix.needsUpdate=true
 }
 // 머리·눈·다리는 한 덩어리씩, 꼬리 열 마디는 한 번에 그린다
 bake(skull,new Set(eyes));for(const e of eyes)bake(e);for(const a of legs)bake(a.leg);
 const tailI=new T.InstancedMesh(G3.ell(.036,.055,.036,10,7),toon(0xffffff),tail.length),lift=new T.Matrix4().makeTranslation(0,.029,0),tm=new T.Matrix4();
 tail.forEach((p,j)=>{const o=p.children.find(x=>x.isMesh);tailI.setColorAt(j,o.material.color);p.remove(o)});tailI.frustumCulled=false;battle.add(tailI);
 return {show,cat,skull,tailI}
}
const kittens=[0,1,2].map(makeKitten);

const leftX=-22.64,midX=-14.26,home=-6.18;
const guests=[newActor(battle,2,true,'#ffb535',false,true),newActor(battle,1,true,'#88e3c5',false,true),actor];
const peopleX=[leftX,midX,home];
function winter(a){
 const p=group(a.R.neck,0,M.HEAD_UP,0),cap=toon(0x17867d),hem=toon(0x0c5c5d),hair=toon(0x503327),pom=toon(0xffba45);
 const dome=mesh(p,new T.SphereGeometry(.356,28,15,0,TAU,0,1.32),cap,0,.05,-.02,true);
 const band=cyl(p,0,.17,-.015,.365,.101,hem,32,.345,true);
 cyl(p,0,.14,-.015,.367,.016,pom,36,.366);
 for(let j=0;j<13;j++){
  let a=TAU*j/13;
  rod(p,.34*sin(a),.219,.34*cos(a)-.02,.242*sin(a),.313,.242*cos(a)-.02,.005,0x50a598)
 }
 orb(p,0,.426,-.03,.089,.085,.089,pom,true);
 for(let i of [-1,1]){
  orb(p,i*.276,.011,-.04,.082,.173,.164,hair,true);
  for(let j=0;j<5;j++)orb(p,i*(.257+.022*cos(j*3)+.02*j),-.131-j*.061,-.050,.075-.006*j,.075-.006*j,.061,hair,true);
  orb(p,i*.346,-.36,-.055,.054,.031,.068,pom);
  const rim=mesh(p,new T.TorusGeometry(.098,.011,7,26),0x261b22,i*.118,-.015,.296);
  rim.rotation.y=.35*i;
  rod(p,i*.216,-.013,.253,i*.303,0,.051,.009,0x251b29);
 }
 rod(p,-.023,0,.329,.023,0,.329,.011,0x271f32);
 for(let j=-2;j<=2;j++)orb(p,.074*j,.103+.006*(j%2),.27-.011*(j*j),.05,.055,.036,hair);
 const scarf=mesh(a.R.torso,new T.TorusGeometry(.136,.049,9,26),0xf16a46,0,.431,0);scarf.rotation.x=1.57;
 for(let e of ['idle','struggle','wink']){
  const cv=paintTex(512,512,c=>{
   c.fillStyle='#ffe0b9';c.fillRect(0,0,512,512);c.lineCap='round';
   const line=(x0,y0,x1,y1,x2,y2,w,col)=>{c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(x1,y1,x2,y2);c.lineWidth=w;c.strokeStyle=col;c.stroke()};
   for(let n of [-1,1]){
    let x=256+n*88;
    c.fillStyle='#ff9e8e';c.beginPath();c.ellipse(x+7*n,314,26,11,0,0,TAU);c.fill();
    line(x-32,176+n*12,x-4,168,x+28,176-n*13,10,'#472124');
    if(e==='struggle'){
     line(x-23,258,x,230,x+23,263,11,'#381b25');
     line(x+n*15,265,x+n*30,291,x+n*19,317,12,'#9ee9fb')
    }else{c.fillStyle='#271b25';c.beginPath();c.ellipse(x,259,15,22,0,0,TAU);c.fill()}
   }
   c.fillStyle='#6a3332';c.beginPath();c.ellipse(256,e==='struggle'?358:355,26,e==='struggle'?32:17,0,0,TAU);c.fill();
   line(242,370,255,357,273,370,10,'#ff8a75');
   if(e!=='struggle'){c.fillStyle='#ffe0b9';c.fillRect(210,322,94,84);line(211,351,256,427,301,351,13,'#482532')}
  });a.faces[e]=cv
 }
}
winter(guests[1]);
for(let a of guests.slice(0,2))shade(a.group,1);
const slots=[[0,.875,'low'],[-.512,.53,'kneel'],[.512,.53,'kneel'],[-.796,-.084,'side'],[.488,-.95,'stand'],[.798,-.046,'side']];
const hits=[7.51,8.58,9.54,10.85];
const mobRigs=[];
function extra(k){
 const a=newActor(battle,k,false,CROWD_COLORS.shirt[k]);a.foot=shade(a.group,.85);mobRigs.push(a);
 return a
}
// 셋째 사람이 방망이를 휘두르는 장면에 나오는 사람들 (끝까지 매달려 있던 셋 포함)
const surround=[[],[],Array.from({length:9},(_,i)=>extra(([5,12,3,6,9,0,7,4,1][i]+8)%14))];
function walkTo(a,x,z,tx,tz,run,phase){
 a.foot.visible=true;
 pose(a,x,0,z,Math.atan2(tx-x,tz-z),'reach',run,phase);
 const r=a.R;
 r.neck.rotation.x=-.19;
 r.torso.rotation.x=.197;
 for(let k of ['L','R']){
  r['sh'+k].rotation.x=-1.364+.148*sin(phase+k.length*2.1);
  r['sh'+k].rotation.z=(k==='L'?1:-1)*.34;
  r['el'+k].rotation.x=-.26
 }
}
function grapple(a,x,z,cx,cz,t,kind,i){
 const r=a.R,low=kind==='low',kneel=kind==='kneel',side=kind==='side',st=sin(8.1*t+i*1.431);
 const h=low?.316:kneel?.349:.52;
 const lean=low?.76:kneel?.45:side?.224:.167;
 const angle=Math.atan2(cx-x,cz-z);
 pose(a,x,0,z,angle,'reach',0,0);
 a.foot.visible=true;
 r.hips.position.y=h+.016*st;
 r.torso.rotation.set(lean+.041*st,.066*cos(t*8+i),.056*st);
 r.neck.rotation.set(-lean-.124,-.126*st,0);
 for(const [k,s] of [['L',1],['R',-1]]){
  r['hip'+k].rotation.set(kneel||low?-1.326:.081*s-.21,0,.239*s);
  r['kn'+k].rotation.x=kneel||low?1.573:.342;
  r['an'+k].rotation.x=kneel||low?-.3:-.2;
  r['sh'+k].rotation.set(-1.64-lean+.15*s*st,.09,.24*s);
  r['el'+k].rotation.x=-.178
 }
}
function pinned(a,x,z,t,k){
 const v=t+1.3*k;
 pose(a,x,0,z,.09*sin(7*v),'trapped',0,0);
 const r=a.R;
 r.torso.rotation.x=.049+.062*sin(6*v);
 r.neck.rotation.x=-.29+.098*sin(7*v);
 r.neck.rotation.y=.244*sin(4*v);
 r.neck.rotation.z=.078*sin(v*6);
 r.hips.position.y=.584+.023*sin(v*8);
 if(k===2){
  r.shR.rotation.set(-.92,0,-.588);
  r.elR.rotation.x=-.78;
  a.hands.R.visible=false;
  pointBat(joint(a,'wrR'),V(-.295+.07*sin(7*v),.892,-.12).normalize())
 }
}
const fly=(o,t)=>{
 const a=o.a,d=t-o.t,r=a.R;
 if(d>1.28||d<0){a.group.visible=false;return}
 const sh=o.shot,secs=sh?.652:.736+(o.id%4)*.046,p=clamp(d/secs),l=clamp(d/(secs+.317));
 const u=(1.553*l-.553*l*l),hang=4*p*(1-p);
 let h=hang*(sh?1.072:(1.428+.135*(o.id%6))*(o.round===3?1.24:1));
 const second=clamp((d-secs)/.24);h+=.18*second*(1-second)*4;
 const xx=o.x+o.vx*u,zz=o.z+o.vz*u;
 pose(a,xx,0,zz,0,'idle');
 a.faceM.map=a.faces.dead;
 a.foot.visible=false;
 const yrot=Math.atan2(-o.vx,-o.vz)+.235*sin(p*PI);
 const roll=1.556+(sh?0:TAU*(o.id%3===1?0:1));
 r.root.rotation.set(-roll*(p*(1.18-.18*p)),yrot,.24*sin(p*PI)*(o.id%2?1:-1));
 const v=V(0,.781,0).applyQuaternion(r.root.quaternion);
 r.root.position.set(-v.x,.767+h-v.y-.436*seg(p,.72,1),-v.z);
 r.torso.rotation.x=.072;
 for(let n of ['L','R']){
  let f=n==='L'?1:-1;
  r['sh'+n].rotation.set(-.698+.24*f,0,f*(1.298+.297*sin(d*12)));
  r['hip'+n].rotation.z=f*.376;r['kn'+n].rotation.x=.52+.288*cos(d*10)
 }
 let f=1-seg(d,secs+.152,secs+.395);a.shade.scale.setScalar(f*(1-.142*h));r.root.scale.setScalar(f);
 if(f<.001)a.group.visible=false;
};
const steps=[[0,home,0],[7.18,home,0],[7.34,home-.113,-.087],[7.55,home,.028],[7.72,home+.053,.04],[8.34,-4.134,-.206],[8.61,-3.75,-.172],[8.78,-3.64,-.142],[9.33,-1.883,.254],[9.62,-1.552,.24],[9.76,-1.451,.208],[10.28,-.16,-.056],[10.822,.904,0],[11.135,.958,.059],[11.36,.916,0],[12.8,.916,0],[13.69,.916,0],[14.31,.916,0],[17.53,.916,0],[18.05,1.38,.05],[19.43,5.2,.016],[23,15,.1]];
const at=t=>curve(t,steps)[0],velocity=t=>(at(t+.022)-at(t-.022))/.044;
function batting(t){
 let hit=hits.reduce((a,b)=>Math.abs(t-a)<Math.abs(t-b)?a:b),i=hits.indexOf(hit),d=t-hit,reverse=i===1||i===3;
 const [x,z]=curve(t,steps),fast=clamp(velocity(t)/2.22),travel=clamp(velocity(t)/1.12),phase=x*6.05;
 const whack=bump(d,-.47,-.205,.42),push=bump(d,-.218,.02,.58),load=bump(d,-.54,-.18,-.012),strike=seg(d,-.45,-.19)*(1-seg(d,.28,.58));
 const settle=seg(t,11.06,11.287)*(1-seg(t,11.97,12.584));
 const tired=0,reel=0,look=0,startled=0,stoop=.43*settle+bump(t,12.71,13.18,13.97)*.63;
 const finalTurn=seg(t,13.43,14.2)*(1-seg(t,17.55,18.1));
 const turnHand=bump(t,14.03,14.46,17.86),carry=seg(t,13.93,14.49);
 const salute=(t-14.91)*.971;
 winkClock=salute+.1;
 const sign=reverse?-1:1;
 const spin=seg(d,-.149,.239),twist=(spin-.5)*TAU*sign;
 const burst=seg(d,-.381,-.116)*(1-seg(d,.21,.45));
 const ready=seg(t,6.66,7.292);
 const yaw=mix(mix(.062,.945+.051*fast,ready),.025,finalTurn)+(twist+sign*PI)+(.572*sign*load)+burst*(reverse?2.03:-.216);
  actor.tilt=.46;
 pose(actor,x,0,z,yaw,'salute',0,0,salute);
 const R=actor.R,breath=sin(t*(tired>0?8.2:3.96));
 const jump=(i===2?.376:i===3?.789:.081)*Math.max(0,1-((d+(i===3?.26:.045))/(i===3?.322:.227))**2);
 const low=.124*load+.089*push+.054*bump(t,6.41,6.59,6.921)+.106*stoop+.072*tired+.047*reel;
 const spread=(1-fast)*(.19+strike*.27+tired*.16+settle*.291)*(1-.78*finalTurn);
 const run=travel*(1-strike);
 R.hips.position.y=.596-.026*run*Math.abs(cos(phase))+.021*run*Math.abs(sin(phase))-.008*breath-low+jump;
 for(let side of ['L','R']){
  let n=side==='L'?1:-1,hip=R['hip'+side],kn=R['kn'+side],an=R['an'+side],sine=n*sin(phase),step=sin(phase+PI/2)*n;
  let bend=(1-run)*(.12+Math.sqrt(Math.max(0,low))*2.59)+run*(.17+.93*Math.max(0,step))+.5*jump;
  hip.rotation.set(-sine*.73*run+n*spread-bend*.49,.09*n,n*(.065+.25*strike+.09*tired+.185*settle));
  kn.rotation.set(bend,0,0);an.rotation.set(-bend*.5-n*spread+.186*sine*run,0,0)
 }
 R.torso.rotation.set(.048+.145*run+.153*push+.15*load+.294*stoop-.36*reel+.1*tired-.045*finalTurn, (reverse?-1:1)*(.51*load-.49*push)+.072*run*cos(phase),.09*load-.171*push+.1*reel+.055*breath*tired);
 R.neck.rotation.set(-.18-.14*bump(t,6.4,6.93,7.34)-.164*run-.171*push-.257*startled-.302*finalTurn-.161*reel+.038*tired,-.43*ready+.48*push+.479*settle-.057*load+.427*finalTurn-.212*startled+.525*look,R.neck.rotation.z-.21*reel);
 actor.pony.rotation.set(.13+.36*run+.12*sin(t*5)+.185*run*sin(phase)-.35*push,.42*push+.17*run*cos(phase),.15*sin(t*4)+.28*load);
 if(reel>.077||stoop>.51)actor.faceM.map=actor.faces.struggle;
 if(salute<0||salute>2.25){
  R.shL.rotation.set(-.4-.74*run*sin(phase)-.65*load+.82*push-.52*tired,.05*push,.25+.234*load+.223*push+.45*reel);
  R.elL.rotation.set(-.42-.67*run-.42*tired,0,0);
 }
 const ax=-.291-.112*load+.106*push,ay=.23+.028*run*cos(phase)+.234*load+.134*push-.144*tired-.087*stoop;
 let wrist=V(ax,ay,.244-.11*load+.293*push+.052*run*cos(phase));
 const rest=V(-.235,.23,.299);
 wrist.lerp(V(-.39,.33+.157*load,.397),burst);
 wrist.lerp(V(-.15,.165,.399),settle);
 wrist.lerp(rest,carry);
 let upper=V(-.34,.153,.008).lerp(V(-.422,.278,.046),load).lerp(V(-.31,.222,.211),push);
 upper.y-=.114*tired+.05*stoop;
 upper.lerp(V(-.319,.128,.018),carry);
 arm(actor,'R',wrist.toArray(),upper.toArray());
 actor.hands.R.visible=false;
 actor.cuffs.R.position.y=R.wrR.position.y+actor.dim.FARM;
 R.root.updateMatrixWorld(true);
 const ankles=['L','R'].map(n=>joint(actor,'an'+n).y);
 R.hips.position.y+=.086-Math.min(...ankles)+jump+.036*run*(1-Math.abs(sin(phase)));
 const origin=joint(actor,'wrR');
 const relaxed=V(-.81,.626+.09*sin(phase)*run,-.16).normalize();
 const angle=yaw+R.torso.rotation.y-.663;
 const aimBat=V(sin(angle),.11-.33*push+.23*load+(i===3?.64*load:0),cos(angle));
 const dir=V(-.33,.923,-.16).lerp(relaxed,ready).lerp(aimBat.normalize(),burst).normalize();
 if(t>11.05&&t<12.58){
  const az=mix(1.718,-1.762,seg(t,11.977,12.576));
  const fall=seg(t,11.05,11.33);
  const h=mix(-.38,.635,seg(t,11.992,12.503));
  dir.lerp(V(sin(az),h,cos(az)).normalize(),fall).normalize()
 }
 dir.lerp(V(-.691,.607,-.582).normalize(),carry*(1-seg(t,17.48,18.08)));
  pointBat(origin,dir);
 return {x,z,origin,dir,hit,d,i,reverse,angle,tilt:reel}
}
function catFrame(t,clock=t){
 const targets=[[.643,.325],[.004,.665],[-.663,.333]];
 kittens.forEach((a,i)=>{
  function track(w){
   const px=home-1.51-.723*i;
   const mid=seg(w,7.92+i*.216,11.69+i*.186);
    const wait=[-.808,-1.53,-2.205][i],settle=seg(w,12.46+i*.134,14.32+i*.155);
   const sx=Math.min(wait,mix(px,wait,mid));
   const side=mix(1.315-i*.298,(i===0?.72:i===1?.877:.557),mid);
   const [fx,fz]=targets[i];
   const wx=mix(sx,.916+fx,settle),wz=mix(side,fz,settle);
   const gone=seg(w,17.91+i*.135,18.66+i*.18);
   return [mix(wx,at(w)-1.29-i*.873,gone),mix(wz,.416+.112*sin(i),gone)]
  }
  const [x,z]=track(t),v=(track(t+.022)[0]-track(t-.022)[0])/.044,move=clamp(Math.abs(v)/1.5);
  const sit1=(1-seg(t,7.75+i*.215,8.08+i*.213)+seg(t,11.59+i*.18,12.01+i*.154))*(1-seg(t,12.28+i*.136,12.63+i*.13)),settle=seg(t,13.85+i*.145,14.385+i*.117);
  const leave=seg(t,17.68+i*.154,18.04+i*.154);
  let dir=mix(1.425,.91,sit1);
  dir=mix(dir,[-.6,-.13,.57][i],settle);
  const look=seg(t,15.79+i*.048,16.113+i*.041)*(1-seg(t,17.38,17.89));
  dir=mix(dir,[-.185,.02,.158][i],look);
  dir+=.424*move*settle*(1-leave);dir=mix(dir,1.393,leave);
  a.show(clock,x,z,dir,(sit1+settle)*(1-leave),look,move,x*10.18+i*2,.38*sit1-.094)
 })
}
// Each sweep has one ring of victims, and each victim belongs to one sweep.
const packs=[
 [[5,1.595,.84],[4,3.127,.89],[3,4.83,.88],[6,.80,1.265],[7,5.646,1.27],[8,2.342,1.38]],
 [[0,2.61,1.37],[1,1.911,1.39],[2,1.17,1.24],[3,.57,1.376],[4,-.49,1.25],[5,-2.512,1.27]],
 [[0,.516,1.38],[1,1.28,1.29],[2,2.03,1.294],[3,2.77,1.34],[4,3.61,1.28]],
 [[0,3.52,1.315],[1,2.703,1.45],[2,1.95,1.36],[3,1.226,1.37],[4,.533,1.49],[5,-.337,1.465],[6,-1.182,1.37],[7,-2.129,1.42]]
];
const swarms=packs.flatMap((pack,round)=>{
 const [cx,cz]=curve(hits[round],steps);
 return pack.map(([k,ang,rad],i)=>{
  const id=round*10+k,heroStart=!round,sl=heroStart&&k<6?slots[k]:null;
  const a=heroStart?surround[2][k]:extra((id*3+1)%14);
  const x=cx+rad*sin(ang),z=cz+rad*cos(ang);
  const clock=heroStart?[0,.069,.136,-.032,.174,.035][i]:-.027+.176*i/(pack.length-1);
  const phi=ang+(.061*sin(5*id))+(round%2?-.129:.094);
  const dist=3.99+.54*(id%5)+(round===3?1.13:0);
  let vx=dist*sin(phi),vz=dist*cos(phi);
  if(heroStart&&k===7){vx=1.18;vz=6.94}
  if(heroStart&&k===3)vz=-2.28;
  if(round===3&&k===5){vx=-.307;vz=7.69}
  if(round===3&&k===6){vx=-7.43;vz=.152}
  if(round===3&&k===7){vx=-6.194;vz=-2.241}
  return {id,round,k,a,sl,ang,x,z,vx,vz,cx,cz,t:hits[round]+clock}
 })
});
function brawl(t,tx,w){
 for(let o of swarms){
  const {cx,cz,x,z,k,a,ang,sl,round,id}=o,dt=o.t-t;
  a.group.visible=false;
  if(a.dead>=0||dt<-1.28)continue;
  a.R.root.position.set(0,0,0);a.R.root.scale.setScalar(1);
  if(dt<=0){fly(o,t);continue}
  if(sl){
   const f=seg(t,7.238,7.478);
   const start=slots[o.initial];
   const spread=seg(t,6.52,7.255);
   grapple(a,mix(home+mix(start[0],sl[0],spread),x,f),mix(mix(start[1],sl[1],spread),z,f),home,0,t,spread<.55?start[2]:sl[2],id);continue
  }
  let sx,sz;
  if(!round){
   const j=k-6,b=1,f=seg(t,6.598,7.508);
   const dx=[2.84,-2.35,1.825][j],dz=[1.435,-1.472,-2.075][j];
   sx=mix(home+dx*(1.196-.336*b),x,f);
   sz=mix(dz*(1.24-.36*b),z,f);
  }else{
   const h=Math.max(0,dt-.048);
   const run=(2.02+.51*(id%4))*h;
   const drift=Math.max(-.62,Math.min(1,sin(ang)));
   const q=round===3&&k===6?.12:.65;
   sx=x+(q+.605*drift)*run+Math.max(0,h-1.1)*1.77;
   sz=z+(.956*cos(ang)+.119*sin(id*3))*run;
   if(sz< -2.67){sx+=.905*(-sz-2.67);sz=-2.67+.145*sin(id*1.54)}
  }
  if(Math.abs(sx-tx)>w*.59+.51||Math.abs(sz)>w*.95+1.51)continue;
  walkTo(a,sx,sz,cx,cz,round||t>6.638?.948:.523,t*(round?13.6:8.25)+id*3)
 }
}
function poly(points,c){
 g.beginPath();points.forEach(({x,y},i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c;g.fill()
}
function bursting(p,d,rad,mode,seed){
 if(d<0||d>.439)return;
 g.save();g.translate(p.x,p.y);g.rotate(.721*seed);
 const u=clamp(d/.364),sc=1-seg(d,.048,.174),pep=mode===1?'#ffca3e':mode===2?'#f5f8ff':'#ff9c69';
 if(sc>0){
  const stroke=(w,h,col)=>{
   const a=[];
   for(let j=0;j<20;j++){
    const z=j*PI/10,r=(j%2===0?w*(.72+.28*sin(j*7+seed)):h)*rad*sc;
    a.push({x:r*cos(z),y:r*sin(z)})
   }
   poly(a,col)
  };
  stroke(1.12,.382,pep);stroke(.773,.284,'#fffffb')
 }
 for(let j=0;j<12;j++){
  g.save();g.rotate(TAU*j/12+cos(j*3+seed)*.101);
  const mult=(.58+.59*(sin(j*2+seed)**2))*rad;
  const lead=(.46+1.264*Math.sqrt(u))*mult,trail=lead-.54*mult*(1-u)**.811;
  g.globalAlpha=1-seg(u,.41,1);
  const w=(1-u)*.066*rad;
  g.fillStyle=j%2===0?pep:'#fffef0';g.beginPath();g.moveTo(trail,0);g.lineTo(lead-w*1.7,w);g.lineTo(lead,0);g.lineTo(lead-w*1.7,-w);g.fill();g.restore()
 }
 if(mode===2){
  g.globalAlpha=1-seg(d,.034,.198);g.strokeStyle='#fffeec';g.lineWidth=rad*.033;
  g.beginPath();g.arc(0,0,(.33+u)*rad,0,TAU);g.stroke()
 }
 g.restore()
}
function foley(t,hero){
 g.save();g.beginPath();g.arc(W/2,H/2,S*.475,0,TAU);g.clip();
 const unit= S/(2*Math.tan(camera.fov*PI/360)*34.94);
 hits.forEach((s,i)=>windArc(t,i));
 for(const o of swarms){
  if(o.a.dead>=0)continue;
  let d=t-o.t;
  if(d<0||d>1.2)continue;
  const is=o.shot,v=project(V(o.x,is?o.cy:1.053,o.z));
  if(is&&d<.12){
   g.save();g.globalAlpha=.265*(1-seg(d,0,.1));g.fillStyle='#ffe8ba';g.fillRect(0,0,W,H);g.restore()
  }
  bursting(v,d,(is?.449:.466)*unit,is?2:1,o.id);
  if(d>.69){
   const f=clamp((d-.69)/.425),root=project(o.a.group.position);
   for(let j=0;j<6;j++){
    g.globalAlpha=.72*(1-f);
    const x=root.x+cos(11*j)*unit*(.12+.56*f),y=root.y-unit*(.033+.2*f*(1+.51*sin(j)));
    circ(x,y,unit*(.094+.044*cos(4*j))*Math.sin(f*PI),'#fffcdb')
   }
   g.globalAlpha=1
  }
 }
 for(let f of [7.865,8.075,8.28,8.945,9.154,9.35,9.933,10.125,10.283,10.906,18.05,18.26,18.47,18.68,18.89,19.1,19.31,19.52]){
  let d=t-f;
  if(d<0||d>.34)continue;
  let n=d/.34;
  const toe=project(V(at(f)-.07-.21*n,.052+.12*n,0));
  for(let h=0;h<3;h++){
   g.globalAlpha=.69*(1-n);circ(toe.x-.102*h*unit,toe.y+.05*h*unit,unit*(.1-.021*h)*sin(PI*n),'#fffcec')
  }
  g.globalAlpha=1
 }
 g.restore()
}
function windArc(t,i){
 const d=t-hits[i],big=i===3;
 if(d<-.145||d>.53)return;
 const [cx,cz]=curve(t,steps),k=i%2?-1:1;
 const u=clamp((d+.139)/.367);
 const unit=S/(2*Math.tan(camera.fov*PI/360)*34.94);
 const progress=seg(d,-.152,.239);
 const h=.878+(big?.275:i===2?.19:.103)*(1-seg(d,-.056,.095));
 const front=(i%2?2.916:-.16)+TAU*progress*k;
 g.save();
 if(d<.318){
  const fade=seg(d,-.139,-.018)*(1-seg(d,.124,.318));
  const sweep=6.39*Math.min(.839,progress+.038)*(big?1:.892);
  const radius=(big?1.846:1.655)+.398*seg(d,.038,.294);
  g.globalAlpha=fade;
  function arc(offset,thick,color,advance,length,dh){
   const p=[],q=[];
   for(let j=0;j<=40;j++){
    let r0=j/40,an=front+k*(advance-(1-r0)*length*sweep),
        rad=radius+offset+.14*(1-r0),
        edge=thick*r0**.74*(1-seg(r0,.88,1)),
        y=h+dh+.206*cos(an)*k-.113*r0;
    p.push(project(V(cx+sin(an)*rad,y,cz+cos(an)*rad)));
    q.push(project(V(cx+sin(an)*(rad-edge),y-.21*edge,cz+cos(an)*(rad-edge))))
   }
   poly([...p,...q.reverse()],color)
  }
  arc(.058,.55,'rgba(255,170,51,.47)',.182,.96,0);
  arc(.032,.234,'#ffe890',.172,.926,0);
  arc(.022,.141,'#fffef2',.184,.798,.017);
  arc(.187,.058,'#fffdf3',.09,1.156,.052);
  arc(-.261,.049,'rgba(255,255,244,.81)',-.394,.61,-.014);
 }
 if(d>=0){
  const b=clamp(d/.481),a=1-(1-b)**2,r0=.655+(big?2.52:1.767)*a;
  g.globalAlpha=.718*(1-seg(b,0,.85));
  for(let j=0;j<9;j++){
   const p=[],q=[];
   for(let n=0;n<=15;n++){
    let an=j*TAU/9+n*.041+a*.4,rad=r0-.123*sin(n/15*PI)*(1-b);
    p.push(project(V(cx+r0*sin(an),.082,cz+r0*cos(an))));
    q.push(project(V(cx+rad*sin(an),.082,cz+rad*cos(an))))
   }
   poly([...p,...q.reverse()],'#fffef0')
  }
  for(let j=0;j<20;j++){
   const ang=j*2.3999+.755*i,dd=r0*(.875+.148*(sin(j*3.75)+1));
   const p=project(V(cx+dd*sin(ang),.066+.231*b,cz+dd*cos(ang)));
   g.globalAlpha=.597*(1-b);
   circ(p.x,p.y,unit*(.058+.069*sin(j*3)**2)*(1.0+.722*b),'#fffbe1')
  }
  g.globalAlpha=(big?.174:.084)*(1-seg(d,.012,.106));
  g.fillStyle='#fffced';g.fillRect(0,0,W,H);
  if(d<.249){
   g.globalAlpha=(big?.675:.479)*(1-seg(d,.038,.231));
   for(let j=0;j<28;j++){
    const r=S*.482,angle=j*2.3999+1.33*i,len=S*(.051+.079*sin(j*9.36)**2)*(1-seg(d,.04,.25));
    const po=(angle,r)=>({x:W*.5+cos(angle)*r,y:H*.5+sin(angle)*r});
    poly([po(angle-.011,r),po(angle,r-len),po(angle+.011,r)],'#fffceb')
   }
  }
 }
 g.restore()
}
// Chaochang's reaction uses a single clock for stunt timing, lens, movement, and foley.
const cameraKeys=[
 [6.31,home+.512,.689,4.512],[6.401,home+.512,.689,4.512],[6.883,home,1.032,3.84],
 [7.092,home,1.029,3.948],[7.478,home+.146,.88,6.29],[7.854,home+.33,1.098,8.406],[8.443,-3.93,.981,6.871],[8.874,-3.19,1.021,8.218],[9.44,-1.62,.999,6.183],[9.89,-1.02,1.18,7.958],
 [10.32,-.032,1.06,7.142],[10.687,.795,1.369,6.382],[10.81,.942,1.09,6.914],[11.23,.871,1.287,9.832],[11.672,.798,.984,9.213],[12.63,1.145,.911,6.688],[13.32,.686,.714,5.04],[14.33,.857,.821,3.432],[15.34,.863,.843,2.873],[16.67,.895,.841,2.829],[17.41,.899,.829,2.893],[18.161,1.11,.851,4.11],[19.075,2.075,.829,5.161],[20.45,2.362,.773,5.68]];
// Only the selected encounter advances while the scope follows a rescue.
const durations=[4.46,5.51,20.89-6.31];
let focus=-1,followTime=0;
const rescued=[false,false,false];
// 털모자 친구의 손. finger: 점을 따라 휘고 끝으로 갈수록 가늘어지는 손가락 (양 끝은 둥글다)
function finger(p,pts,r0,r1,c,n=12,line=true){
 const cv=new T.CatmullRomCurve3(pts.map(q=>V(...q))),F=cv.computeFrenetFrames(n,false),pos=[],nor=[],idx=[],K=11,u=V();
 const ring=(i,r,s)=>{   // s: 끝을 둥글게 마무리하는 각도
  const at=cv.getPointAt(i/n).addScaledVector(F.tangents[i],r*sin(s));
  for(let j=0;j<=K;j++){
   const a=TAU*j/K;u.copy(F.normals[i]).multiplyScalar(cos(a)).addScaledVector(F.binormals[i],sin(a)).multiplyScalar(cos(s));
   pos.push(at.x+u.x*r,at.y+u.y*r,at.z+u.z*r);u.addScaledVector(F.tangents[i],sin(s));nor.push(u.x,u.y,u.z)
  }
 };
 for(const s of [-1.56,-1.1,-.55])ring(0,r0,s);
 for(let i=0;i<=n;i++)ring(i,mix(r0,r1,i/n),0);
 for(const s of [.55,1.1,1.56])ring(n,r1,s);
 for(let i=0;i<n+6;i++)for(let j=0;j<K;j++){const a=i*(K+1)+j,b=a+K+1;idx.push(a,a+1,b,b,a+1,b+1)}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));g.setIndex(idx);return mesh(p,g,c,0,0,0,line)
}
const cap=guests[1],curl=guests[0],hands=[],bands=[],palmSkin=toon(ALLY_SKIN);
// 손 망원경: 엄지와 검지로 눈 앞에 동그라미를 만들고 나머지 세 손가락은 바깥쪽 위로 편다. 손바닥이 이쪽을 본다
const EYE=[.12,M.HEAD_UP-.006,.36],WRIST=[.205,-.16,-.05];
for(const n of [-1,1]){
 const h=group(cap.R.neck,n*EYE[0],EYE[1],EYE[2]),at=a=>a.map(([x,y,z])=>[n*x,y,z]);
 finger(h,at([[.176,-.04,-.06],[.236,.03,-.052],[.28,.086,-.036]]),.031,.025,palmSkin);   // 새끼
 finger(h,at([[.166,-.02,-.054],[.212,.084,-.046],[.238,.162,-.026]]),.034,.028,palmSkin);     // 약지
 finger(h,at([[.148,0,-.046],[.166,.114,-.036],[.167,.2,-.014]]),.035,.029,palmSkin);     // 중지
 const palm=orb(h,n*.158,-.066,-.036,.066,.094,.042,palmSkin,true);palm.rotation.z=n*.34;
 // 검지와 엄지: 바깥쪽 손아귀에서 만나 동그라미가 끊기지 않고, 안쪽에서는 엄지 끝이 검지 끝 위로 겹친다
 finger(h,at([[.125,-.05,-.05],[.112,.012,-.026],[.083,.07,-.012],[.02,.107,-.008],[-.045,.094,-.008],[-.084,.052,-.01],[-.094,.004,-.012]]),.036,.027,palmSkin,18);
 finger(h,at([[.142,-.03,-.05],[.116,-.05,-.004],[.066,-.092,.016],[0,-.109,.026],[-.055,-.09,.034],[-.084,-.054,.04],[-.09,-.03,.042]]),.04,.03,palmSkin,18);
 h.visible=false;hands.push(h);
 // 손목과 하얀 소매 끝 (주먹 쥔 손을 감추는 동안 대신 보인다)
 const w=group(cap.R[n>0?'wrL':'wrR']);
 orb(w,0,.004,0,.075,.032,.075,0xffffff,true);orb(w,0,-.034,0,.05,.05,.048,palmSkin,true);
 w.visible=false;bands.push(w)
}
// 엄지 척: 네 손가락을 말아 쥐고 엄지만 세운다
const thumbs=group(cap.R.torso);
orb(thumbs,.012,0,-.012,.086,.092,.076,palmSkin,true);
for(let k=0;k<4;k++){
 const y=.06-.0415*k,r=.0248-.0008*k,z=.0145;finger(thumbs,[[.066,y,.026],[.034,y,.07],[-.034,y,.079],[-.08,y-.002,.04]],r,r*.94,palmSkin,8);
 if(k)finger(thumbs,[[.07,y+.021,.036],[.036,y+.021,.07+z],[-.034,y+.021,.079+z],[-.084,y+.02,.046]],.0046,.004,basic(0x221a2b),8,false)   // 손가락 사이 금
}
finger(thumbs,[[.036,.03,.012],[.034,.105,.02],[.022,.182,.012]],.04,.034,palmSkin,10);
thumbs.visible=false;
const watchCue=[
 [[.899,'step'],[1.09,'friends'],[1.421,'step'],[1.92,'step'],[2.44,'step'],[3.31,'step'],[3.58,'step'],[3.85,'step']],
 [[.565,'zoom'],[1.29,'zoom'],[2.515,'zoom'],[2.8,'wink'],[4.333,'step'],[4.6,'step'],[4.866,'step']],
 [...hits.flatMap(t=>[[t-.251,'zoom'],[t,'hit'],[t+.112,'clap'],[t+.207,'bump'],[t+.809,'step']]),
  ...[7.86,8.094,8.296,8.942,9.19,9.893,10.16,10.372,12.39,13.61,14.087,18.11,18.42,18.73,19.04,19.35].map(t=>[t,'step']),
  [10.27,'zoom'],[11.16,'door'],[11.96,'zoom'],[12.36,'load'],[13.443,'zoom'],[15.21,'zoom'],[16.32,'wink']].map(([t,name])=>[t-6.31,name])
];
// survivors: 끝까지 매달려 있던 세 사람의 자리 번호 (0~5)
function follow(j,survivors=[]){
 focus=j;followTime=0;watching=true;winkClock=0;
 if(j===2){
  const alive=survivors.map(i=>({a:surround[2][i],i})).sort((u,v)=>slots[u.i][0]-slots[v.i][0]);
  surround[2].forEach((a,i)=>{a.dead=i>5||survivors.includes(i)?-1:0});
  for(const o of swarms){
   if(!o.sl)continue;
   const from=alive[o.k-3];
   o.a=from.a;o.initial=from.i
  }
 }
 sfx('zoom')
}
// 끝나면 true
function watchTick(dt){
 const prev=followTime;
 followTime+=dt;
 for(const [t,c] of watchCue[focus])if(prev<t&&followTime>=t){
  if(c==='hit'){sfx('clap');sfx('bump');sfx('door')}else sfx(c)
 }
 if(followTime<durations[focus])return false;
 rescued[focus]=true;watching=false;return true
}
function spinTime(t){
 for(const n of hits)if(t>n+.016&&t<n+.33){
  const dt=t-n-.016;t-=Math.min(.059,dt*.889)*(1-seg(dt,.081,.314))
 }
 return t
}
function gesture(j,t){
 const a=guests[j],r=a.R,sgn=j?1:-1,runAt=j?4.185:3.089;
 const turn=seg(t,runAt-.179,runAt+.311);
 const x=peopleX[j]+sgn*Math.max(0,t-runAt)*3.27;
 const up=seg(t,.173,.664)*(1-seg(t,runAt-.186,runAt+.191));
 pose(a,x,.034*turn*Math.abs(sin(t*11)),0,1.56*sgn*turn,'idle',turn,12*t);
 r.neck.rotation.x=-.536*up;
 r.neck.rotation.y=(1-turn)*.346*sin(6.3*t)*(1-seg(t,.27,.83));
 if(!j){
  const swing=seg(t,.564,.902)*(1-seg(t,2.56,3.043));
  const hop=clamp((t-.831)/.531,0,3);
  const p=hop%1,launch=4*p*(1-p);
  a.group.position.y+=.342*launch-.054*bump(t,.55,.799,.893);
  r.torso.rotation.z=.092*sin(12*t)*swing;
  r.neck.rotation.z=-.12*sin(10*t)*swing;
  for(const [side,n] of [['L',1],['R',-1]]){
   r['sh'+side].rotation.z=n*(.129+swing*(2.394+.323*sin(14.7*t+n*.47)));
   r['el'+side].rotation.z=n*.246*swing;
   r['hip'+side].rotation.z=n*(.05+.329*launch);
   r['kn'+side].rotation.x+=.79*launch
  }
 }else{
  const peep=seg(t,.82,1.26)*(1-seg(t,2.06,2.45));
  const adjust=bump(t,.316,.596,.988);
  const good=seg(t,2.414,2.815)*(1-seg(t,3.672,4.121));
  const smile=seg(t,2.33,2.85)*(1-turn);
  r.neck.rotation.z=-.165*smile+.052*peep*sin(t*6);
  r.neck.rotation.y+=.09*sin(6*t)*peep;
  r.root.updateMatrixWorld(true);
  for(const [side,n] of [['L',1],['R',-1]]){
   const h=n>0?1:0,eye=hands[h],m=n>0?good:0,l=n<0?adjust:0;
   eye.visible=peep>.55;eye.scale.setScalar(mix(.82,1,seg(peep,.55,.85)));eye.position.set(n*EYE[0],EYE[1],EYE[2]);
   const wrist=V(n*.293,.029,.041).lerp(V(n*.187,.791,.361),l);
   const p=r.torso.worldToLocal(eye.localToWorld(V(n*WRIST[0],WRIST[1],WRIST[2])));
   wrist.lerp(p,peep).add(V(n*.05,.08,.17).multiplyScalar(4*peep*(1-peep)));   // 얼굴을 뚫고 지나가지 않게 앞으로 둥글게 올린다
   eye.position.add(wrist.clone().sub(p).applyQuaternion(r.neck.quaternion.clone().invert()));   // 올리고 내리는 동안 손은 손목을 따라간다
   wrist.lerp(V(.454,.555,.406),m);
   const elbow=V(.282,.174,0).lerp(V(.494,.457,.186),Math.max(l,m)).lerp(V(.41,.43,.17),peep);
   if(t>4.12)continue;
   arm(a,side,wrist.toArray(),[n*elbow.x,elbow.y,elbow.z]);
   a.hands[side].visible=!eye.visible&&m<.879;bands[h].visible=!a.hands[side].visible;
   if(n===1){thumbs.visible=m>=.879;thumbs.position.copy(wrist)}
  }
 }
}
function focusView(t){
 if(focus!==2){
  const j=focus,x=peopleX[j],run=j?4.185:3.089;
  const [tx,ty,w]=curve(t,[[0,x,.84,4.826],[.68,x,.94,3.047],[1.318,x,1.044,j?2.531:3.073],[run-.43,x,.912,j?2.518:3.012],[run+.443,x,.86,3.68],[run+1.31,x+(j?.722:-.722),.804,4.99]]);
  return {x:tx,y:ty,z:0,w,h:19.22,d:30.04,ox:0,r:.003*sin(6.31*t)}
 }
 const u=spinTime(6.31+t);
 let [x,y,w]=curve(u,cameraKeys);
 let shake=0;
 for(const tm of hits){let s=u-tm;if(s>=0&&s<.3)shake+=Math.exp(-s*13)*sin(65*s)}
 x+=sin(u*5.32)*.018+sin(u*13)*.005+shake*.146;
 y+=cos(u*4.62)*.013+.105*shake;
 const move=seg(u,8.65,12.73);
 return {x,y,w,z:0,h:mix(19.22,16.73,move),d:mix(30.04,31.4,move),ox:-x*.969*move,r:.023*shake+.002*sin(u*3)}
}
// Share the original crowd meshes and submit each visible body part in one draw call.
const crowds=group(plaza),batches=new Map(),flatToon=toon(0xffffff);
function instances(key,geo,mat,outline=true){
 if(!batches.has(key)){
  const pool=new T.InstancedMesh(geo,mat,mobRigs.length*2);pool.frustumCulled=false;pool.count=0;pool.instanceMatrix.setUsage(T.DynamicDrawUsage);
  pool.castShadow=false;crowds.add(pool);
  if(outline){
   const line=new T.InstancedMesh(geo,OUT_MAT,mobRigs.length*2);line.instanceMatrix=pool.instanceMatrix;line.frustumCulled=false;line.count=0;crowds.add(line);pool.twin=line
  }
  batches.set(key,pool)
 }
 return batches.get(key)
}
const faces=[0,1,3].map(i=>toon('#ffdbc2',{map:crowdFaces[i]}));
for(const a of mobRigs){
 a.draw=[];a.R.root.traverse(m=>{
  if(!m.isMesh||m.material===OUT_MAT)return;
  if(m.material===a.faceM){a.facePart=m;return}
  a.draw.push([m,instances(m.geometry.id,m.geometry,flatToon)])
 });
 a.draw.push([a.shade,instances('shadow',mobRigs[0].shade.geometry,sm,false)])
}
function submitCrowd(){
 for(const b of batches.values())b.count=0;
 for(const a of mobRigs){
  if(!a.group.visible)continue;
  a.group.updateMatrixWorld(true);
  for(const [m,b] of a.draw){
   b.setMatrixAt(b.count,m.matrixWorld);
   if(b.material===flatToon)b.setColorAt(b.count,m.material.color);
   b.count++
  }
  const j=a.faceM.map===a.faces.dead?2:a.faceM.map===a.faces.cry?1:0;
  const b=instances('face'+j,a.facePart.geometry,faces[j]);b.setMatrixAt(b.count++,a.facePart.matrixWorld);
  a.group.visible=false
 }
 for(const b of batches.values()){
  if(b.twin)b.twin.count=b.count;
  b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true
 }
}

// 세 사람: 뼈대마디마다 붙은 조각을 한 덩어리로 합쳐 둔다 (움직이거나 켜고 끄는 조각은 빼고)
for(const a of guests){
 const nodes=new Set(Object.values(a.R)),loose=[a.fingers,a.pony,a===cap?thumbs:null].filter(Boolean),keep=new Set([...nodes,...loose,a.bat,...hands,...bands,a.upper.L,a.upper.R,a.lower.L,a.lower.R,a.hands.L,a.hands.R]);
 for(const n of nodes)bake(n,keep);for(const n of loose)bake(n)
}
for(const h of [...hands,...bands])bake(h);
bake(bat);


// 세 사람과 장면에 나오는 사람들의 이번 프레임 자세
let currentView={x:0,w:9};
function frame(){
 for(const a of mobRigs)a.group.visible=false;
 bat.visible=false;
 for(const k of kittens)k.cat.visible=k.tailI.visible=!rescued[2];
 for(let j=0;j<3;j++){
  const a=guests[j];
  a.group.visible=false;
  if(rescued[j])continue;
  if(watching&&focus===j){
   if(j<2){gesture(j,followTime);continue}
   const tt=spinTime(6.31+followTime);
   if(tt<6.47)pinned(a,home,0,tt,2);else batting(tt);
   bat.visible=true;catFrame(tt);brawl(tt,currentView.x,currentView.w)
  }else{
   for(const h of j===1?[...hands,...bands]:[])h.visible=false;
   if(j===1)thumbs.visible=false;
   pinned(a,peopleX[j],0,worldTime,j);
   if(j===2){bat.visible=true;catFrame(6.29,worldTime)}
  }
 }
 submitCrowd()
}
// 구출 장면 위에 그리는 그림 (바람 가르는 선, 반짝임)
function draw(){
 if(!watching)return;
 if(focus===2){
  foley(spinTime(6.31+followTime));
  if(winkClock>0)glint()
 }else if(focus===1&&followTime>2.73&&followTime<3.12){
  const p=project(thumbs.localToWorld(V(.01,.23,0)));
  sparkle(p.x,p.y,.039*S*sin(PI*(followTime-2.73)/.39))
 }
}
return {
 scene,roof,deck,ROOF,rifle,box,cyl,orb,rod,plane,group,batch,toon,basic,art,txt,shadow,paintTex,tiled,texPanel,mergeGeos,
 guestX:peopleX,slots,obstacles:OBST,rescued,durations,surround,
 lowGeo:CROWD_GEO,parts:PART_DEFS,colors:CROWD_COLORS,
 resize(w,h){W=w;H=h;S=Math.min(w,h)},
 tick(dt){worldTime+=dt},
 get time(){return worldTime},get followTime(){return followTime},get focus(){return focus},get watching(){return watching},
 start:follow,step:watchTick,focusView(t=followTime){const v=focusView(t);currentView=v;return v},
 frame,draw,sfx
};
}
