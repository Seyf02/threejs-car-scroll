import { SITE } from '../shared/site.js';
// Prosedürel spor coupé. Dışarıdan model ya da doku yok: gövde kesitlerden örülür,
// cam kabin, ışıklar, jantlar ve frenler kodla kurulur.
//
// createCar({ quality }) → {
//   group      araba kökü (tekerlekler zeminde, y = 0)
//   shadow     temas gölgesi düzlemi (sahne platforma ekler)
//   setLights(0..1)   far ve stop şeridi
//   setBeams(0..1)    far hüzmesi konileri
//   setWheelSpin(rad/s)  tekerlek dönüşü (+ ileri)
//   bump(hız)    süspansiyona darbe (iniş anı)
//   update(dt)  dispose()  info
// }
// Eksenler: +x burun, y yukarı, z yanlar. Birim metre.

import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// ---------------------------------------------------------------- ölçüler
const XR = -2.31, XF = 2.31;          // arka / ön uç
const AXF = 1.40, AXR = -1.36;        // akslar
const WR = 0.345;                     // lastik yarıçapı
const WZF = 0.78, WZR = 0.81;         // tekerlek merkezi z (ön / arka)
const ARCH = 0.395;                   // çamurluk kavsi
const RE_F = 0.22, RE_R = 0.21;       // uç yuvarlatma

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const gauss = (x, m, s) => Math.exp(-((x - m) * (x - m)) / (2 * s * s));
const spow = (v, e) => Math.pow(Math.max(v, 0), e);

// Tekdüze kübik (Fritsch–Carlson) profil: [[x, y], ...] x artan
function profile(pts) {
  const n = pts.length, xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// ---------------------------------------------------------------- geometri yardımcıları
function gridGeometry(rows, cols, fn, closedCols = false) {
  const pos = new Float32Array(rows * cols * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    fn(i, j, v);
    const o = (i * cols + j) * 3; pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
  }
  const idx = [];
  const cm = closedCols ? cols : cols - 1;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cm; j++) {
    const j2 = (j + 1) % cols;
    const a = i * cols + j, b = i * cols + j2, c = (i + 1) * cols + j, d = (i + 1) * cols + j2;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Normaller dışa baksın: centerFn(p, out) iç referans noktası verir.
function orientOutward(g, centerFn) {
  const p = g.attributes.position, n = g.attributes.normal;
  const q = new THREE.Vector3(), c = new THREE.Vector3();
  let s = 0;
  for (let k = 0; k < p.count; k += 3) {
    q.fromBufferAttribute(p, k); centerFn(q, c);
    s += (q.x - c.x) * n.getX(k) + (q.y - c.y) * n.getY(k) + (q.z - c.z) * n.getZ(k);
  }
  if (s < 0) {
    const ix = g.index.array;
    for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
    g.index.needsUpdate = true;
    g.computeVertexNormals();
  }
  return g;
}

function offsetAlongNormals(g, d) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) + n.getX(k) * d, p.getY(k) + n.getY(k) * d, p.getZ(k) + n.getZ(k) * d);
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}

// z'de aynala ve üçgen sırasını çevir (yüzler dışa bakmaya devam etsin)
function mirrorZ(g) {
  const m = normalizeGeo(g.clone());
  m.scale(1, 1, -1);
  const ix = m.index.array;
  for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
  m.index.needsUpdate = true;
  return m;
}

function tube(points, radius, segs, radial = 6) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const g = new THREE.TubeGeometry(curve, segs, radius, radial, false);
  g.deleteAttribute('uv');
  return g;
}

// Yüzeyi izleyen dikey şerit: noktalar + dış normaller, yarı yükseklik h
function ribbon(points, normals, h, off = 0.002) {
  const n = points.length;
  return gridGeometry(n, 2, (i, j, out) => {
    const p = points[i], q = normals[i];
    out.set(p.x + q.x * off, p.y + q.y * off + (j ? h : -h), p.z + q.z * off);
  });
}

// Birleştirme için öznitelikleri eşitle (yalnız position + normal, indeksli)
function normalizeGeo(g) {
  let q = g;
  for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k);
  if (!q.index) {
    q.deleteAttribute('normal');
    q = mergeVertices(q, 1e-5);
    q.computeVertexNormals();
  }
  if (!q.attributes.normal) q.computeVertexNormals();
  return q;
}

class PartBin {
  constructor() { this.map = new Map(); }
  add(mat, geo, matrix) {
    if (matrix) geo.applyMatrix4(matrix);
    if (!this.map.has(mat)) this.map.set(mat, []);
    this.map.get(mat).push(normalizeGeo(geo));
  }
  build(parent) {
    const meshes = [];
    for (const [mat, list] of this.map) {
      const g = list.length === 1 ? list[0] : mergeGeometries(list, false);
      list.forEach((x) => { if (x !== g) x.dispose(); });
      const m = new THREE.Mesh(g, mat);
      parent.add(m); meshes.push(m);
    }
    return meshes;
  }
}

// ---------------------------------------------------------------- malzemeler
function makeMaterials() {
  const M = {
    paint: new THREE.MeshPhysicalMaterial({
      color: SITE.boya, metalness: 0.72, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.035,
      envMapIntensity: 1.0, name: 'lav-kirmizisi',
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x05070a, metalness: 0.35, roughness: 0.035, clearcoat: 1, clearcoatRoughness: 0.02,
      envMapIntensity: 1.7, name: 'cam',
    }),
    gloss: new THREE.MeshPhysicalMaterial({ color: 0x040506, metalness: 0.4, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05, name: 'parlak-siyah' }),
    matte: new THREE.MeshStandardMaterial({ color: 0x0a0b0d, metalness: 0.1, roughness: 0.82, name: 'mat-siyah' }),
    trim: new THREE.MeshStandardMaterial({ color: 0x8b9099, metalness: 1, roughness: 0.16, name: 'koyu-krom' }),
    rim: new THREE.MeshPhysicalMaterial({ color: 0x24272d, metalness: 1, roughness: 0.26, clearcoat: 0.7, clearcoatRoughness: 0.08, name: 'jant' }),
    barrel: new THREE.MeshStandardMaterial({ color: 0x1d2025, metalness: 1, roughness: 0.35, side: THREE.BackSide, name: 'jant-kovan' }),
    rimLip: new THREE.MeshStandardMaterial({ color: 0xc4c9d1, metalness: 1, roughness: 0.16, name: 'jant-dudak' }),
    tire: new THREE.MeshStandardMaterial({ color: 0x101113, metalness: 0, roughness: 0.9, name: 'lastik' }),
    disc: new THREE.MeshStandardMaterial({ color: 0x80848b, metalness: 1, roughness: 0.4, name: 'disk' }),
    caliper: new THREE.MeshPhysicalMaterial({ color: 0xff3d1c, metalness: 0.1, roughness: 0.32, clearcoat: 1, name: 'kaliper' }),
    mirror: new THREE.MeshStandardMaterial({ color: 0xaab2bc, metalness: 1, roughness: 0.03, name: 'ayna' }),
    tailLens: new THREE.MeshPhysicalMaterial({ color: 0x1c0202, metalness: 0.2, roughness: 0.08, clearcoat: 1, name: 'stop-lens' }),
    head: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, name: 'far-led' }),
    headDim: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, name: 'far-ince' }),
    tail: new THREE.MeshBasicMaterial({ color: 0xff2a10, toneMapped: false, name: 'stop-led' }),
    exhaust: new THREE.MeshStandardMaterial({ color: 0x5a5d63, metalness: 1, roughness: 0.3, side: THREE.DoubleSide, name: 'egzoz' }),
    liner: new THREE.MeshStandardMaterial({ color: 0x060607, metalness: 0, roughness: 1, side: THREE.DoubleSide, name: 'davlumbaz' }),
  };
  return M;
}

// ---------------------------------------------------------------- gövde
function buildBody(Q) {
  const K1 = Q.k1, K2 = Q.k2, M = K1 + K2, NR = 2 * M;

  const yBase = profile([[XR, 0.27], [-2.0, 0.21], [AXR - ARCH - 0.02, 0.185], [0, 0.17], [AXF + ARCH + 0.02, 0.165], [2.1, 0.155], [XF, 0.15]]);
  const archY = (x) => {
    let y = -1;
    for (const ax of [AXR, AXF]) { const dx = x - ax; if (Math.abs(dx) <= ARCH) y = Math.max(y, WR + Math.sqrt(ARCH * ARCH - dx * dx)); }
    return y;
  };
  const yBot = (x) => Math.max(yBase(x), archY(x));
  const yTopP = profile([[XR, 0.965], [-2.14, 0.998], [-1.8, 0.995], [-1.2, 0.99], [-0.4, 0.975], [0.3, 0.955], [0.7, 0.932], [1.1, 0.898], [1.45, 0.86], [1.8, 0.805], [2.1, 0.745], [XF, 0.70]]);
  const halfWP = profile([[XR, 0.73], [-2.1, 0.835], [-1.75, 0.885], [-1.5, 0.90], [-0.5, 0.895], [0.6, 0.89], [1.5, 0.885], [1.95, 0.845], [XF, 0.75]]);
  const halfW = (x) => halfWP(x) + 0.062 * gauss(x, AXR, 0.42) + 0.036 * gauss(x, AXF, 0.38);
  const yEqP = profile([[XR, 0.56], [-1.5, 0.61], [-0.4, 0.57], [0.9, 0.57], [1.6, 0.6], [XF, 0.47]]);
  const rise = (x) => 0.042 * gauss(x, AXF, 0.36) + 0.03 * gauss(x, AXR, 0.42);
  const nUp = (x) => lerp(3.0, 3.7, smooth(0.4, 1.5, x));
  const crease = (x) => lerp(0.78, 0.71, smooth(-1.8, 1.9, x));

  const NLd = 56, NUd = 120;
  const lz = new Float64Array(NLd + 1), ly = new Float64Array(NLd + 1);
  const uz = new Float64Array(NUd + 1), uy = new Float64Array(NUd + 1);
  const cum = new Float64Array(NUd + 2);

  // Eğriliğe ağırlık veren yay uzunluğu ile yeniden örnekleme
  function resample(zs, ys, N, n, out, offset) {
    let total = 0; cum[0] = 0; let prevA = null;
    for (let k = 1; k < N; k++) {
      const dz = zs[k] - zs[k - 1], dy = ys[k] - ys[k - 1];
      const ds = Math.hypot(dz, dy), a = Math.atan2(dy, dz);
      let da = 0; if (prevA !== null) { da = Math.abs(a - prevA); if (da > Math.PI) da = 2 * Math.PI - da; }
      prevA = a;
      total += ds + 0.06 * da; cum[k] = total;
    }
    let seg = 0;
    for (let k = 0; k <= n; k++) {
      const target = (total * k) / n;
      while (seg < N - 2 && cum[seg + 1] < target) seg++;
      const L = cum[seg + 1] - cum[seg] || 1;
      const t = clamp((target - cum[seg]) / L, 0, 1);
      out[(offset + k) * 2] = lerp(zs[seg], zs[seg + 1], t);
      out[(offset + k) * 2 + 1] = lerp(ys[seg], ys[seg + 1], t);
    }
  }

  // Sağ yarı kesit: alt orta → ekvator → üst orta ; d: uç yuvarlatma içe çekmesi
  function sectionHalf(x, d, out) {
    const yb = yBot(x) + d * 0.35;
    const yt = yTopP(x) - d;
    const a = halfW(x) - d;
    let ye = Math.max(yEqP(x), yb + 0.06);
    ye = Math.min(ye, yt - 0.045);
    ye = Math.max(ye, yb + 0.012);
    const nL = 4, nU = nUp(x), bL = ye - yb, bU = yt - ye;
    const rs = rise(x) * (1 - clamp(d / 0.2, 0, 1));
    const ycl = crease(x);
    const door = smooth(-0.75, -0.35, x) * (1 - smooth(0.75, 1.0, x));
    for (let k = 0; k <= NLd; k++) {
      const f = -Math.PI / 2 + (k / NLd) * (Math.PI / 2);
      let z = a * spow(Math.cos(f), 2 / nL);
      const y = ye - bL * spow(-Math.sin(f), 2 / nL);
      z -= 0.014 * door * gauss(y, 0.43, 0.075) * smooth(0.6, 0.95, z / a);
      lz[k] = z; ly[k] = y;
    }
    for (let k = 0; k <= NUd; k++) {
      const f = (k / NUd) * (Math.PI / 2);
      const h = spow(Math.sin(f), 2 / nU);
      let z = a * spow(Math.cos(f), 2 / nU) * (1 - 0.045 * h);
      let y = ye + bU * h;
      y += rs * smooth(0.25, 0.8, z / a) * smooth(0.2, 0.9, h);
      if (z / a > 0.8) z += 0.0065 * Math.exp(-(((y - ycl) / 0.013) ** 2)) * smooth(0.8, 0.9, z / a);
      uz[k] = z; uy[k] = y;
    }
    resample(lz, ly, NLd + 1, K1, out, 0);
    resample(uz, uy, NUd + 1, K2, out, K1);
  }

  // İstasyonlar
  const S = [];
  const NRr = Q.endSeg, NRf = Q.endSeg;
  for (let k = 0; k <= NRr; k++) {
    const th = (Math.PI / 2) * (1 - k / NRr);
    S.push({ x: XR + RE_R * (1 - Math.sin(th)), d: RE_R * (1 - Math.cos(th)) });
  }
  const x0 = XR + RE_R, x1 = XF - RE_F;
  const inArch = (x) => Math.abs(x - AXR) < ARCH + 0.03 || Math.abs(x - AXF) < ARCH + 0.03;
  const mids = [];
  for (let x = x0 + Q.step; x < x1 - Q.step * 0.5; x += Q.step) if (!inArch(x)) mids.push(x);
  for (const ax of [AXR, AXF]) {
    for (let k = 0; k <= Q.archSeg; k++) mids.push(ax + ARCH * Math.cos((Math.PI * k) / Q.archSeg));
    mids.push(ax + ARCH + 0.004, ax - ARCH - 0.004);
  }
  mids.push(x1);
  mids.sort((p, q) => p - q);
  let last = x0;
  for (const x of mids) { if (x - last > 0.0015) { S.push({ x, d: 0 }); last = x; } }
  for (let k = 1; k <= NRf; k++) {
    const th = (Math.PI / 2) * (k / NRf);
    S.push({ x: XF - RE_F + RE_F * Math.sin(th), d: RE_F * (1 - Math.cos(th)) });
  }
  const NS = S.length;

  const half = new Float32Array((M + 1) * 2);
  const geo = gridGeometry(NS, NR, (() => {
    let cur = -1;
    return (i, j, out) => {
      if (cur !== i) { sectionHalf(S[i].x, S[i].d, half); cur = i; }
      const k = j <= M ? j : NR - j, sg = j <= M ? 1 : -1;
      out.set(S[i].x, half[k * 2 + 1], sg * half[k * 2]);
    };
  })(), true);
  orientOutward(geo, (p, c) => c.set(p.x, 0.55, 0));

  const pos = geo.attributes.position.array, nor = geo.attributes.normal.array;
  const xs = S.map((s) => s.x);

  // Uç kapakları (düz yüz)
  function cap(i, dir) {
    const ring = [];
    for (let j = 0; j < NR; j++) { const o = (i * NR + j) * 3; ring.push(new THREE.Vector3(pos[o], pos[o + 1], pos[o + 2])); }
    const c = ring.reduce((s, p) => s.add(p), new THREE.Vector3()).multiplyScalar(1 / NR);
    const P = [c.x, c.y, c.z];
    const idx = [];
    for (const p of ring) P.push(p.x, p.y, p.z);
    for (let j = 0; j < NR; j++) {
      const a = 1 + j, b = 1 + ((j + 1) % NR);
      idx.push(0, a, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    if (g.attributes.normal.getX(0) * dir < 0) {
      for (let k = 0; k < idx.length; k += 3) { const t = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = t; }
      g.setIndex(idx);
    }
    const nn = new Float32Array((NR + 1) * 3);
    for (let k = 0; k <= NR; k++) nn[k * 3] = dir;
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 3));
    return { geo: g, ring, center: c };
  }
  const capR = cap(0, -1), capF = cap(NS - 1, 1);

  // ---- yüzey sorguları (ızgara üzerinden)
  function stationU(x) {
    if (x <= xs[0]) return 0;
    if (x >= xs[NS - 1]) return NS - 1;
    let lo = 0, hi = NS - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (xs[mid] <= x) lo = mid; else hi = mid; }
    return lo + (x - xs[lo]) / (xs[hi] - xs[lo]);
  }
  const tP = new THREE.Vector3(), tN = new THREE.Vector3();
  function lerpVert(arr, i, j0, t, out) {
    const a = (i * NR + j0) * 3, b = (i * NR + ((j0 + 1) % NR)) * 3;
    out.set(lerp(arr[a], arr[b], t), lerp(arr[a + 1], arr[b + 1], t), lerp(arr[a + 2], arr[b + 2], t));
  }
  // i istasyonunda sağ yüzde y yüksekliğini ilk kesen nokta (alttan yukarı)
  function crossY(i, y, outP, outN) {
    for (let j = 0; j < M; j++) {
      const y0 = pos[(i * NR + j) * 3 + 1], y1 = pos[(i * NR + j + 1) * 3 + 1];
      if (y0 <= y && y1 > y) {
        const t = (y - y0) / (y1 - y0);
        lerpVert(pos, i, j, t, outP); lerpVert(nor, i, j, t, outN); outN.normalize();
        return j + t;
      }
    }
    return -1;
  }
  // i istasyonunda üst yüzde z yanal konumu (üst ortadan dışa)
  function crossZ(i, z, outP, outN) {
    for (let j = M; j > 0; j--) {
      const z0 = pos[(i * NR + j) * 3 + 2], z1 = pos[(i * NR + j - 1) * 3 + 2];
      if (z0 <= z && z1 > z) {
        const t = (z - z0) / (z1 - z0);
        lerpVert(pos, i, j - 1, 1 - t, outP); lerpVert(nor, i, j - 1, 1 - t, outN); outN.normalize();
        return j - t;
      }
    }
    return -1;
  }
  const qa = new THREE.Vector3(), qb = new THREE.Vector3(), na = new THREE.Vector3(), nb = new THREE.Vector3();
  function query(fn, x, val) {
    const u = stationU(x), i0 = Math.floor(u), i1 = Math.min(i0 + 1, NS - 1), f = u - i0;
    const ja = fn(i0, val, qa, na), jb = fn(i1, val, qb, nb);
    if (ja < 0 && jb < 0) return null;
    if (ja < 0) return { p: qb.clone(), n: nb.clone() };
    if (jb < 0) return { p: qa.clone(), n: na.clone() };
    return { p: qa.clone().lerp(qb, f), n: na.clone().lerp(nb, f).normalize() };
  }
  const sideAt = (x, y) => query(crossY, x, y);
  const topAt = (x, z) => query(crossZ, x, z);
  // Sabit yükseklik eğrisi: [xa, xb] aralığındaki istasyonlarda
  function isoY(y, xa, xb) {
    const P = [], N = [];
    for (let i = 0; i < NS; i++) {
      if (xs[i] < xa || xs[i] > xb) continue;
      if (crossY(i, y, tP, tN) >= 0) { P.push(tP.clone()); N.push(tN.clone()); }
    }
    return { P, N };
  }

  // Analitik üst yüz (sera tabanı için)
  const tmpHalf = new Float32Array((M + 1) * 2);
  function topHalf(x) { sectionHalf(x, 0, tmpHalf); return Float32Array.from(tmpHalf); }
  function topYFromHalf(hf, z) {
    for (let k = M; k > 0; k--) {
      const z0 = hf[k * 2], z1 = hf[(k - 1) * 2];
      if (z0 <= z && z1 >= z) { const t = (z - z0) / (z1 - z0 || 1); return lerp(hf[k * 2 + 1], hf[(k - 1) * 2 + 1], t); }
    }
    return hf[K1 * 2 + 1];
  }

  return {
    geo, caps: [capR.geo, capF.geo], capR, capF, sideAt, topAt, isoY, topHalf, topYFromHalf,
    yTopP, halfW, yBot, stations: NS, M,
  };
}

// ---------------------------------------------------------------- cam kabin (sera)
function buildGreenhouse(B, Q, bin, M) {
  const GX1 = -1.80, GX0 = 0.72, XRB = -0.80, XRF = 0.06, XB = -0.56;
  const roofP = profile([[GX1, 0.94], [-1.45, 1.075], [-1.0, 1.205], [-0.5, 1.283], [-0.12, 1.30], [0.12, 1.278], [0.40, 1.17], [0.60, 1.03], [GX0, 0.92]]);
  const wgP = profile([[GX1, 0.50], [-1.3, 0.645], [-0.6, 0.71], [0.2, 0.725], [GX0, 0.70]]);
  const zAP = profile([[GX1, 0.40], [-1.2, 0.50], [-0.4, 0.555], [0.1, 0.56], [0.45, 0.60], [GX0, 0.645]]);
  const NG = 3.1, LEAN = 0.36;
  const xc = (v) => lerp(-1.24, XRB, v); // C direği ön kenarı (alt → üst)

  const cache = new Map();
  function par(x) {
    const key = Math.round(x * 1e5);
    let p = cache.get(key);
    if (p) return p;
    const hf = B.topHalf(x);
    const yTopC = hf[B.M * 2 + 1];
    const H = Math.max(0, roofP(x) - yTopC);
    const wg = wgP(x);
    const zt = Math.min(zAP(x), wg - 0.012);
    const zOf = (f) => { const h = spow(Math.sin(f), 2 / NG); return (wg - LEAN * H * h) * spow(Math.cos(f), 2 / NG); };
    let lo = 0, hi = Math.PI / 2;
    for (let k = 0; k < 28; k++) { const mid = (lo + hi) / 2; if (zOf(mid) > zt) lo = mid; else hi = mid; }
    p = { hf, H, wg, phiA: (lo + hi) / 2 };
    cache.set(key, p);
    return p;
  }
  // v: 0 sağ taban, 1 sağ A çizgisi, 2 tavan ortası, 3 sol A çizgisi, 4 sol taban
  function G(x, v, out) {
    const p = par(x);
    const sg = v <= 2 ? 1 : -1, w = v <= 2 ? v : 4 - v;
    const f = w <= 1 ? p.phiA * w : p.phiA + (Math.PI / 2 - p.phiA) * (w - 1);
    const h = spow(Math.sin(f), 2 / NG);
    const z = (p.wg - LEAN * p.H * h) * spow(Math.cos(f), 2 / NG);
    const y = B.topYFromHalf(p.hf, z) + p.H * h - 0.004;
    return out.set(x, y, sg * z);
  }
  const SV1 = Q.gs1, SV2 = Q.gs2, COLS = 2 * (SV1 + SV2) + 1;
  const colV = (j) => {
    const t = j <= SV1 + SV2 ? j : 2 * (SV1 + SV2) - j;
    const w = t <= SV1 ? t / SV1 : 1 + (t - SV1) / SV2;
    return j <= SV1 + SV2 ? w : 4 - w;
  };
  const center = (p, c) => c.set(p.x, 0.75, 0);

  // Cam
  const NX = Q.gx;
  const glass = gridGeometry(NX, COLS, (i, j, out) => G(lerp(GX1, GX0, i / (NX - 1)), colV(j), out));
  orientOutward(glass, center);
  bin.add(M.glass, glass);

  // Tavan (boya)
  const roof = gridGeometry(Math.round(NX * 0.4), 2 * SV2 + 1, (i, j, out) => {
    const x = lerp(XRB, XRF, i / (Math.round(NX * 0.4) - 1));
    G(x, 1 + (2 * j) / (2 * SV2), out);
  });
  orientOutward(roof, center); offsetAlongNormals(roof, 0.0035);
  bin.add(M.paint, roof);

  // C direkleri (boya), iki yan
  for (const side of [1, -1]) {
    const R = 12, C = 26;
    const g = gridGeometry(R, C, (i, j, out) => {
      const v = i / (R - 1); const x = lerp(GX1 - 0.01, xc(v), j / (C - 1));
      G(x, side > 0 ? v : 4 - v, out);
    });
    orientOutward(g, center); offsetAlongNormals(g, 0.0035);
    bin.add(M.paint, g);
  }

  // Çıtalar
  const P = new THREE.Vector3();
  const line = (fn, n) => { const pts = []; for (let k = 0; k <= n; k++) pts.push(fn(k / n, P).clone()); return pts; };
  const lift = (pts, d) => pts.map((p) => { const q = p.clone(); q.y += d * 0.6; q.z += Math.sign(q.z) * d * 0.5; return q; });
  for (const side of [1, -1]) {
    const vA = side > 0 ? 1 : 3, vB = side > 0 ? 0.035 : 3.965;
    // A direği + tavan rayı + C hattı (siyah parlak)
    const aLine = line((t, o) => G(lerp(GX0 - 0.02, GX1 + 0.04, t), vA, o), 90);
    bin.add(M.gloss, tube(lift(aLine, 0.006), 0.0125, 140, 6));
    // Kemer çizgisi + C direği ön kenarı (koyu krom)
    const belt = line((t, o) => G(lerp(GX0 - 0.06, xc(0) + 0.01, t), vB, o), 50);
    const cEdge = line((t, o) => G(xc(t) + 0.006, side > 0 ? t * 0.98 : 4 - t * 0.98, o), 14);
    bin.add(M.trim, tube(lift([...belt, ...cEdge.slice(1)], 0.004), 0.0065, 120, 5));
    // B direği
    const bp = line((t, o) => G(XB, side > 0 ? t * 0.97 : 4 - t * 0.97, o), 10);
    bin.add(M.gloss, tube(lift(bp, 0.006), 0.016, 16, 6));
  }
  // Ön cam üst kenarı ve arka cam üst kenarı
  bin.add(M.gloss, tube(lift(line((t, o) => G(XRF, 1 + 2 * t, o), 30), 0.004), 0.011, 40, 5));
  bin.add(M.gloss, tube(lift(line((t, o) => G(XRB, 1 + 2 * t, o), 30), 0.004), 0.011, 40, 5));
  // Ön cam alt kaportası (silecek yuvası)
  const cowl = line((t, o) => G(GX0 - 0.085, 0.4 + 3.2 * t, o), 40);
  bin.add(M.matte, tube(cowl, 0.012, 50, 5));

  return { G, par, beltY: (x) => G(x, 0, new THREE.Vector3()).y, GX0, GX1 };
}

// ---------------------------------------------------------------- jant / lastik / fren
function filletPolygon(pts, rad, steps = 3, corners = null) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n];
    if (corners && !corners.has(i)) { out.push(p1.clone()); continue; }
    const d1 = p1.distanceTo(p0), d2 = p1.distanceTo(p2);
    const r = Math.min(rad, d1 * 0.4, d2 * 0.4);
    const a = p1.clone().lerp(p0, r / d1), b = p1.clone().lerp(p2, r / d2);
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, u = 1 - t;
      out.push(new THREE.Vector2(u * u * a.x + 2 * u * t * p1.x + t * t * b.x, u * u * a.y + 2 * u * t * p1.y + t * t * b.y));
    }
  }
  return out;
}

function buildWheelGeos(Q) {
  const seg = Q.wheelSeg;
  // Lastik (Lathe, yanak yazısız, üç diş kanalı)
  const pr = [[0.246, -0.112], [0.262, -0.123], [0.29, -0.131], [0.316, -0.129], [0.333, -0.121], [0.342, -0.107], [0.345, -0.092]];
  const tread = [];
  for (const g of [-0.05, 0.0, 0.05]) tread.push([0.345, g - 0.008], [0.334, g - 0.0055], [0.334, g + 0.0055], [0.345, g + 0.008]);
  const outer = pr.slice().reverse().map(([r, w]) => [r, -w]);
  const tireProf = [...pr, ...tread, ...outer].map(([r, w]) => new THREE.Vector2(r, w));
  const tire = new THREE.LatheGeometry(tireProf, seg);
  tire.rotateX(Math.PI / 2);
  tire.deleteAttribute('uv');

  // Jant dudağı ve göbek kovanı
  const lipProf = [[0.252, 0.088], [0.256, 0.098], [0.252, 0.106], [0.24, 0.107], [0.229, 0.1], [0.224, 0.084]].map(([r, w]) => new THREE.Vector2(r, w));
  const lip = new THREE.LatheGeometry(lipProf, seg);
  lip.rotateX(Math.PI / 2);
  const barrel = new THREE.CylinderGeometry(0.226, 0.226, 0.2, seg, 1, true);
  barrel.rotateX(Math.PI / 2); barrel.translate(0, 0, -0.015);

  // Çok kollu yüz: 5 çift kol (Y), pencereli Shape + Extrude, içbükey eğilmiş
  const RF = 0.234, CONC = 0.05;
  const shape = new THREE.Shape();
  const NC = 80;
  for (let k = 0; k <= NC; k++) {
    const a = (k / NC) * Math.PI * 2;
    if (k === 0) shape.moveTo(RF * Math.cos(a), RF * Math.sin(a)); else shape.lineTo(RF * Math.cos(a), RF * Math.sin(a));
  }
  const spokes = [];
  for (let k = 0; k < 5; k++) { const b = (k / 5) * Math.PI * 2 + Math.PI / 2; spokes.push(b - 0.125, b + 0.125); }
  const hw = (r) => (0.0105 + 0.0065 * (1 - clamp((r - 0.08) / 0.14, 0, 1))) / r;
  for (let i = 0; i < spokes.length; i++) {
    const aL = spokes[i], aR = i + 1 < spokes.length ? spokes[i + 1] : spokes[0] + Math.PI * 2;
    const narrow = aR - aL < 0.4;
    const r2 = 0.211, r1 = narrow ? 0.142 : 0.09;
    const pts = [], corners = new Set();
    const arc = (r, from, to, n) => {
      corners.add(pts.length);
      for (let k = 0; k <= n; k++) { const a = lerp(from, to, k / n); pts.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))); }
      corners.add(pts.length - 1);
    };
    arc(r2, aL + hw(r2), aR - hw(r2), narrow ? 3 : 9);
    for (let k = 1; k < 4; k++) { const r = lerp(r2, r1, k / 4); const a = aR - hw(r); pts.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))); }
    arc(r1, aR - hw(r1), aL + hw(r1), narrow ? 1 : 4);
    for (let k = 1; k < 4; k++) { const r = lerp(r1, r2, k / 4); const a = aL + hw(r); pts.push(new THREE.Vector2(r * Math.cos(a), r * Math.sin(a))); }
    const f = filletPolygon(pts, narrow ? 0.004 : 0.011, 3, corners);
    shape.holes.push(new THREE.Path(f));
  }
  let face = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.0045, bevelSegments: 2, curveSegments: 1 });
  face.deleteAttribute('uv'); face.deleteAttribute('normal');
  face = mergeVertices(face, 1e-6);
  {
    const p = face.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k), r = Math.hypot(x, y);
      p.setZ(k, z + 0.063 - CONC * Math.pow(clamp(1 - r / RF, 0, 1), 1.3));
    }
    face.computeVertexNormals();
  }
  // Göbek kapağı + bijonlar
  const hubZ = 0.088 - CONC * Math.pow(1 - 0.06 / RF, 1.3);
  const capG = new THREE.CylinderGeometry(0.04, 0.043, 0.014, 32); capG.rotateX(Math.PI / 2); capG.translate(0, 0, hubZ + 0.004);
  const nuts = [];
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2 + Math.PI / 2 + Math.PI / 5;
    const n = new THREE.CylinderGeometry(0.0095, 0.0095, 0.018, 6); n.rotateX(Math.PI / 2);
    n.translate(0.064 * Math.cos(a), 0.064 * Math.sin(a), hubZ + 0.002);
    nuts.push(normalizeGeo(n));
  }
  const rimFace = mergeGeometries([normalizeGeo(face), normalizeGeo(capG), ...nuts]);

  // Fren diski + kaliper
  const disc = new THREE.CylinderGeometry(0.188, 0.188, 0.026, seg, 1, false); disc.rotateX(Math.PI / 2); disc.translate(0, 0, -0.016);
  const hat = new THREE.CylinderGeometry(0.088, 0.088, 0.034, 32); hat.rotateX(Math.PI / 2); hat.translate(0, 0, 0.004);
  const discAll = mergeGeometries([normalizeGeo(disc), normalizeGeo(hat)]);
  const cal = new RoundedBoxGeometry(0.155, 0.078, 0.07, 2, 0.014);
  const th = 0.62;
  cal.rotateZ(th); cal.translate(-Math.sin(th) * 0.168, Math.cos(th) * 0.168, -0.008);

  return { tire, lip: normalizeGeo(lip), barrel: normalizeGeo(barrel), rimFace, disc: discAll, caliper: normalizeGeo(cal) };
}

// ---------------------------------------------------------------- temas gölgesi dokusu
function shadowTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.save(); g.translate(256, 128); g.scale(1, 0.48);
  let gr = g.createRadialGradient(0, 0, 10, 0, 0, 250);
  gr.addColorStop(0, 'rgba(0,0,0,0.82)'); gr.addColorStop(0.5, 'rgba(0,0,0,0.62)'); gr.addColorStop(0.8, 'rgba(0,0,0,0.2)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 250, 0, Math.PI * 2); g.fill(); g.restore();
  // Lastik temas lekeleri
  const W = 5.6, D = 2.8;
  for (const [x, wz] of [[AXF, WZF], [AXR, WZR]]) for (const z of [wz, -wz]) {
    const px = 256 + (x / W) * 512, py = 128 + (z / D) * 256;
    g.save(); g.translate(px, py); g.scale(1.4, 1);
    gr = g.createRadialGradient(0, 0, 2, 0, 0, 26);
    gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 26, 0, Math.PI * 2); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- far hüzmesi
function beamMaterial() {
  return new THREE.ShaderMaterial({
    // forceSinglePass: katkılı karışımda yüz sırası sonucu değiştirmez; tek çizim
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uI: { value: 0 }, uColor: { value: new THREE.Color(0xdfe9ff) } },
    vertexShader: /* glsl */`
      varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){
        vA = uv.y;
        vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uI; uniform vec3 uColor; varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){
        float edge = pow(abs(dot(vN, vV)), 1.6);
        float along = pow(vA, 2.2) * smoothstep(0.0, 0.08, 1.0 - vA);
        gl_FragColor = vec4(uColor * uI * edge * along * 0.32, 1.0);
      }`,
  });
}

// ================================================================= createCar
export function createCar({ quality = 'high' } = {}) {
  const hi = quality !== 'low';
  const Q = hi
    ? { k1: 16, k2: 34, step: 0.036, archSeg: 30, endSeg: 11, gs1: 9, gs2: 16, gx: 84, wheelSeg: 72 }
    : { k1: 11, k2: 24, step: 0.06, archSeg: 18, endSeg: 7, gs1: 6, gs2: 11, gx: 52, wheelSeg: 44 };

  const M = makeMaterials();
  const group = new THREE.Group(); group.name = 'araba';
  const body = new THREE.Group(); body.name = 'govde';
  group.add(body);
  const bin = new PartBin();

  // --- gövde kabuğu
  const B = buildBody(Q);
  bin.add(M.paint, B.geo);
  bin.add(M.paint, B.caps[0]);
  bin.add(M.paint, B.caps[1]);

  // --- sera
  const GH = buildGreenhouse(B, Q, bin, M);

  // --- kapı derzleri
  {
    const xF = 0.86, xRr = -0.52, yLow = 0.29;
    const pts = [];
    const topF = GH.beltY(xF) - 0.006, topR = GH.beltY(xRr) - 0.006;
    for (let k = 0; k <= 14; k++) { const s = B.sideAt(xF - 0.03 * (k / 14), lerp(topF, yLow + 0.03, k / 14)); if (s) pts.push(s.p.addScaledVector(s.n, -0.0015)); }
    for (let k = 1; k <= 24; k++) { const s = B.sideAt(lerp(xF - 0.05, xRr + 0.03, k / 24), yLow); if (s) pts.push(s.p.addScaledVector(s.n, -0.0015)); }
    for (let k = 0; k <= 14; k++) { const s = B.sideAt(xRr + 0.02 * (1 - k / 14), lerp(yLow + 0.03, topR, k / 14)); if (s) pts.push(s.p.addScaledVector(s.n, -0.0015)); }
    const g = tube(pts, 0.0034, 160, 4);
    bin.add(M.matte, g);
    bin.add(M.matte, mirrorZ(g));
  }

  // --- yan marşpiyel bıçağı, yan hava girişi, kapı kolu, ayna
  {
    const iso = B.isoY(0.245, AXR + ARCH + 0.05, AXF - ARCH - 0.05);
    const g = ribbon(iso.P, iso.N, 0.032, 0.014);
    orientOutward(g, (p, c) => c.set(p.x, p.y, 0));
    bin.add(M.gloss, g); bin.add(M.gloss, mirrorZ(g));

    // arka çamurluk önündeki hava girişi
    const vent = gridGeometry(10, 8, (i, j, out) => {
      const y = lerp(0.5, 0.6, j / 7);
      const x = lerp(-0.72, -0.9, i / 9) + (y - 0.5) * 0.9;
      const s = B.sideAt(x, y); out.copy(s.p).addScaledVector(s.n, 0.0025);
    });
    orientOutward(vent, (p, c) => c.set(p.x, p.y, 0));
    bin.add(M.matte, vent); bin.add(M.matte, mirrorZ(vent));

    // kapı kolu (gömme)
    const h = B.sideAt(-0.2, 0.83);
    const handle = new RoundedBoxGeometry(0.17, 0.024, 0.02, 2, 0.008);
    const m4 = new THREE.Matrix4().lookAt(new THREE.Vector3(), h.n, new THREE.Vector3(0, 1, 0));
    m4.setPosition(h.p.clone().addScaledVector(h.n, 0.002));
    const hg = handle.applyMatrix4(m4);
    bin.add(M.trim, hg); bin.add(M.trim, mirrorZ(hg));

    // yan ayna
    const mx = 0.5;
    const base = B.sideAt(mx, GH.beltY(mx) - 0.03);
    const arm = new RoundedBoxGeometry(0.07, 0.022, 0.12, 2, 0.008);
    arm.translate(base.p.x + 0.0, base.p.y + 0.02, base.p.z + 0.04);
    const hous = new THREE.SphereGeometry(1, 24, 14);
    hous.scale(0.075, 0.046, 0.1); hous.translate(base.p.x - 0.015, base.p.y + 0.06, base.p.z + 0.12);
    const glassM = new THREE.SphereGeometry(1, 16, 10);
    glassM.scale(0.005, 0.036, 0.082);
    glassM.translate(base.p.x - 0.074, base.p.y + 0.06, base.p.z + 0.12);
    bin.add(M.gloss, arm); bin.add(M.gloss, mirrorZ(arm));
    bin.add(M.paint, hous); bin.add(M.paint, mirrorZ(hous));
    bin.add(M.mirror, glassM); bin.add(M.mirror, mirrorZ(glassM));
  }

  // --- ön: far LED şeridi, far yuvası, ızgara, yan girişler, splitter, kaput delikleri
  const lightMeshes = { head: [], tail: [] };
  const lights = new THREE.Group(); body.add(lights);
  let headPos = new THREE.Vector3(XF - 0.2, 0.56, 0.62);
  {
    const yH = 0.565;
    const iso = B.isoY(yH, XF - 0.62, XF);
    // iz: dış kenardan burna doğru; z > 0.2 olanlar
    const P = [], N = [];
    iso.P.forEach((p, k) => { if (p.z > 0.2) { P.push(p); N.push(iso.N[k]); } });
    // P x'e göre artan (arka→ön) → dış yandan merkeze
    const strip = P.filter((p) => p.z > 0.34);
    const stripN = N.filter((_, k) => P[k].z > 0.34);
    const ledPts = strip.map((p, k) => p.clone().addScaledVector(stripN[k], 0.004));
    const led = tube(ledPts, 0.0085, 80, 6);
    const ledM = new THREE.Mesh(led, M.head); lights.add(ledM);
    const ledL = new THREE.Mesh(mirrorZ(led), M.head); lights.add(ledL);
    lightMeshes.head.push(ledM, ledL);
    // orta ince DRL hattı (iki far arasını birleştirir)
    const mid = P.filter((p) => p.z <= 0.36).map((p, k, a) => p.clone().addScaledVector(N[P.indexOf(a[k])], 0.003));
    if (mid.length > 2) {
      const all = [...mid.slice().reverse(), ...mid.map((p) => new THREE.Vector3(p.x, p.y, -p.z))];
      all.sort((a, b) => b.z - a.z);
      const drl = new THREE.Mesh(tube(all, 0.0035, 60, 5), M.headDim); lights.add(drl);
      lightMeshes.head.push(drl);
    }
    // far yuvası: LED'in altında siyah parlak bant
    const hp = strip.map((p) => p.clone()), hn = stripN.map((n) => n.clone());
    const housing = ribbon(hp.map((p) => p.clone().setY(p.y - 0.034)), hn, 0.03, 0.0025);
    orientOutward(housing, (p, c) => c.set(0, 0.4, 0));
    bin.add(M.gloss, housing); bin.add(M.gloss, mirrorZ(housing));
    // projektör gözleri
    for (const t of [0.35, 0.62]) {
      const k = Math.floor(t * (hp.length - 1));
      const eye = new THREE.CylinderGeometry(0.02, 0.02, 0.01, 20);
      const m4 = new THREE.Matrix4().lookAt(new THREE.Vector3(), hn[k], new THREE.Vector3(0, 1, 0));
      eye.rotateX(Math.PI / 2);
      eye.applyMatrix4(m4);
      eye.translate(hp[k].x, hp[k].y - 0.034, hp[k].z);
      eye.translate(hn[k].x * 0.004, hn[k].y * 0.004, hn[k].z * 0.004);
      const em = new THREE.Mesh(eye, M.headDim); lights.add(em);
      const em2 = new THREE.Mesh(mirrorZ(eye), M.headDim); lights.add(em2);
      lightMeshes.head.push(em, em2);
    }
    const mk = Math.floor(hp.length * 0.5);
    headPos = hp[mk].clone();

    // ön yüz detayları (kapak düzlemi x = XF)
    const capRing = B.capF.ring;
    let yMin = Infinity, yMax = -Infinity, zMax = 0;
    for (const p of capRing) { yMin = Math.min(yMin, p.y); yMax = Math.max(yMax, p.y); zMax = Math.max(zMax, p.z); }
    const fx = XF + 0.003;
    const rr = (w, h, r) => {
      const s = new THREE.Shape(); const x = -w / 2, y = -h / 2;
      s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
      s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
      s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
    };
    const gh = (yMax - yMin) * 0.5, gw = zMax * 1.05;
    const grille = new THREE.ExtrudeGeometry(rr(gw, gh, 0.04), { depth: 0.012, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 4 });
    grille.rotateY(Math.PI / 2); grille.translate(fx - 0.01, yMin + gh * 0.5 + 0.035, 0);
    bin.add(M.matte, grille);
    for (let k = 0; k < 4; k++) {
      const sl = new THREE.BoxGeometry(0.012, 0.007, gw - 0.07);
      sl.translate(fx + 0.004, yMin + 0.055 + k * (gh - 0.04) / 3.2, 0);
      bin.add(M.gloss, sl);
    }
    // yan hava perdeleri
    for (const s of [1, -1]) {
      const sh = new THREE.Shape();
      sh.moveTo(0, 0); sh.lineTo(0.13, 0.02); sh.lineTo(0.1, gh * 1.25); sh.lineTo(0.02, gh * 1.15); sh.lineTo(0, 0);
      const sg = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 1 });
      sg.rotateY(Math.PI / 2);
      if (s < 0) sg.scale(1, 1, -1);
      sg.translate(fx - 0.006, yMin + 0.02, s * (gw / 2 + 0.17));
      bin.add(M.matte, sg);
    }
    // splitter
    const sp = new THREE.Shape();
    sp.moveTo(-0.16, -0.74); sp.lineTo(-0.04, -0.72); sp.quadraticCurveTo(0.1, -0.5, 0.1, 0); sp.quadraticCurveTo(0.1, 0.5, -0.04, 0.72);
    sp.lineTo(-0.16, 0.74); sp.lineTo(-0.16, -0.74);
    const spg = new THREE.ExtrudeGeometry(sp, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 10 });
    spg.rotateX(-Math.PI / 2); spg.translate(XF - 0.1, 0.13, 0);
    bin.add(M.matte, spg);
    // kaput hava delikleri
    for (const s of [1, -1]) {
      const g = gridGeometry(9, 5, (i, j, out) => {
        const x = lerp(1.62, 1.92, i / 8), z = lerp(0.26, 0.42, j / 4) - (x - 1.62) * 0.18;
        const q = B.topAt(x, z); out.copy(q.p).addScaledVector(q.n, 0.002);
      });
      orientOutward(g, (p, c) => c.set(p.x, 0, 0));
      bin.add(M.matte, s < 0 ? mirrorZ(g) : g);
    }
  }

  // --- arka: boydan boya stop şeridi, lens bandı, difüzör, egzozlar
  let tailPos = new THREE.Vector3(XR, 0.76, 0);
  {
    let capTop = -1; for (const p of B.capR.ring) capTop = Math.max(capTop, p.y);
    const yT = capTop - 0.045;
    const iso = B.isoY(yT, XR, XR + 0.42);
    // ön→arka sırası: iso x artan → sondan başa çevir (yan → köşe → arka yüz)
    const sideP = iso.P.slice().reverse(), sideN = iso.N.slice().reverse();
    const edge = sideP[sideP.length - 1];
    const bar = [];
    for (let k = 0; k < sideP.length; k++) bar.push(sideP[k].clone().addScaledVector(sideN[k], 0.005));
    const across = [];
    for (let k = 1; k < 12; k++) { const z = lerp(edge.z, -edge.z, k / 12); across.push(new THREE.Vector3(XR - 0.006, yT, z)); }
    const left = bar.slice().reverse().map((p) => new THREE.Vector3(p.x, p.y, -p.z));
    const path = [...bar, ...across, ...left];
    const tg = new THREE.Mesh(tube(path, 0.0115, 240, 6), M.tail); lights.add(tg);
    lightMeshes.tail.push(tg);
    // lens bandı
    const lensN = [...sideN, ...across.map(() => new THREE.Vector3(-1, 0, 0)), ...sideN.slice().reverse().map((n) => new THREE.Vector3(n.x, n.y, -n.z))];
    const lensP = [...sideP, ...across.map((p) => new THREE.Vector3(XR, p.y, p.z)), ...sideP.slice().reverse().map((p) => new THREE.Vector3(p.x, p.y, -p.z))];
    const lens = ribbon(lensP, lensN, 0.03, 0.0022);
    orientOutward(lens, (p, c) => c.set(0, p.y, 0));
    bin.add(M.tailLens, lens);
    tailPos = new THREE.Vector3(XR, yT, 0);

    // arka alt etek (siyah bant) + eğimli difüzör + egzozlar
    {
      const yV = 0.385;
      const iv = B.isoY(yV, XR, XR + 0.5);
      const sp = iv.P.slice().reverse(), sn = iv.N.slice().reverse();
      const e = sp[sp.length - 1];
      const acr = [];
      for (let k = 1; k < 12; k++) acr.push(new THREE.Vector3(XR, yV, lerp(e.z, -e.z, k / 12)));
      const vp = [...sp, ...acr, ...sp.slice().reverse().map((p) => new THREE.Vector3(p.x, p.y, -p.z))];
      const vn = [...sn, ...acr.map(() => new THREE.Vector3(-1, 0, 0)), ...sn.slice().reverse().map((n) => new THREE.Vector3(n.x, n.y, -n.z))];
      const band = ribbon(vp, vn, 0.055, 0.003);
      orientOutward(band, (p, c) => c.set(0, p.y, 0));
      bin.add(M.gloss, band);
    }
    const dsh = new THREE.Shape();
    dsh.moveTo(0, 0); dsh.lineTo(0.5, 0); dsh.lineTo(0.5, 0.03); dsh.lineTo(0.02, 0.2); dsh.lineTo(0, 0.2); dsh.lineTo(0, 0);
    const dif = new THREE.ExtrudeGeometry(dsh, { depth: 1.36, bevelEnabled: false, curveSegments: 1 });
    dif.translate(0, 0, -0.68); dif.translate(XR + 0.035, 0.13, 0);
    bin.add(M.matte, dif);
    for (let k = -3; k <= 3; k++) {
      if (Math.abs(k) === 2 || Math.abs(k) === 3) continue;
      const fs = new THREE.Shape();
      fs.moveTo(0, 0); fs.lineTo(0.42, 0); fs.lineTo(0.02, 0.19); fs.lineTo(0, 0.19); fs.lineTo(0, 0);
      const fin = new THREE.ExtrudeGeometry(fs, { depth: 0.008, bevelEnabled: false, curveSegments: 1 });
      fin.translate(XR + 0.03, 0.12, k * 0.15 - 0.004);
      bin.add(M.gloss, fin);
    }
    // egzoz çıkışları (dörtlü, difüzör yanlarında)
    for (const z of [-0.6, -0.47, 0.47, 0.6]) {
      const pipe = new THREE.CylinderGeometry(0.042, 0.042, 0.09, 28, 1, true);
      pipe.rotateZ(Math.PI / 2); pipe.translate(XR + 0.03, 0.235, z);
      bin.add(M.exhaust, pipe);
      const inner = new THREE.CircleGeometry(0.04, 24); inner.rotateY(-Math.PI / 2); inner.translate(XR + 0.05, 0.235, z);
      bin.add(M.matte, inner);
    }
  }

  // --- alt kasa ve davlumbazlar (karşıyı görmeyi engeller)
  {
    for (const ax of [AXF, AXR]) {
      const bx = new THREE.BoxGeometry(0.84, 0.62, 1.22); bx.translate(ax, 0.43, 0);
      bin.add(M.matte, bx);
      for (const s of [1, -1]) {
        const lin = new THREE.CylinderGeometry(ARCH - 0.008, ARCH - 0.008, 0.34, 40, 1, true, Math.PI / 2 - 0.35, Math.PI + 0.7);
        lin.rotateX(Math.PI / 2); lin.translate(ax, WR, s * (ax > 0 ? 0.70 : 0.73));
        bin.add(M.liner, lin);
      }
    }
    const floor = new THREE.BoxGeometry(XF - XR - 0.5, 0.05, 1.2); floor.translate(0, 0.165, 0);
    bin.add(M.matte, floor);
  }

  bin.build(body);

  // --- tekerlekler
  const WG = buildWheelGeos(Q);
  const wheels = [];
  for (const [ax, s, wz] of [[AXF, 1, WZF], [AXF, -1, WZF], [AXR, 1, WZR], [AXR, -1, WZR]]) {
    const root = new THREE.Group();
    root.position.set(ax, WR, s * wz);
    if (s < 0) root.scale.z = -1;
    const spin = new THREE.Group();
    spin.add(new THREE.Mesh(WG.tire, M.tire));
    spin.add(new THREE.Mesh(WG.rimFace, M.rim));
    spin.add(new THREE.Mesh(WG.barrel, M.barrel));
    spin.add(new THREE.Mesh(WG.lip, M.rimLip));
    spin.add(new THREE.Mesh(WG.disc, M.disc));
    root.add(spin);
    root.add(new THREE.Mesh(WG.caliper, M.caliper));
    group.add(root);
    wheels.push({ root, spin });
  }

  // --- far hüzmeleri
  const beamMat = beamMaterial();
  const beamGeo = new THREE.CylinderGeometry(0.05, 1.15, 7, 32, 1, true);
  beamGeo.translate(0, -3.5, 0);           // tepe orijinde, gövde -y yönünde
  beamGeo.rotateZ(Math.PI / 2);            // -y → +x
  const beams = [];
  for (const s of [1, -1]) {
    const b = new THREE.Mesh(beamGeo, beamMat);
    b.position.set(headPos.x + 0.02, headPos.y - 0.03, s * Math.abs(headPos.z));
    b.rotation.z = -0.06; b.rotation.y = -s * 0.05;
    b.visible = false; b.renderOrder = 5;
    body.add(b); beams.push(b);
  }

  // --- temas gölgesi
  const shTex = shadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 2.8).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shTex, transparent: true, depthWrite: false, opacity: 1, toneMapped: false })
  );
  shadow.position.y = 0.004; shadow.renderOrder = 1; shadow.name = 'golge';

  // --- durum
  const headOn = new THREE.Color(0xf2f6ff).multiplyScalar(7.5);
  const headOff = new THREE.Color(0x30343b);
  const dimOn = new THREE.Color(0xdfe8ff).multiplyScalar(3.2);
  const tailOn = new THREE.Color(0xff2410).multiplyScalar(6.5);
  const tailOff = new THREE.Color(0x2a0402);
  let lightLevel = 0, beamLevel = 0, spinSpeed = 0;
  const susp = { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0 };
  let tAcc = 0;

  function applyLights() {
    const t = clamp(lightLevel, 0, 1.4);
    M.head.color.copy(headOff).lerp(headOn, Math.min(t, 1)).multiplyScalar(t > 1 ? t : 1);
    M.headDim.color.copy(headOff).lerp(dimOn, Math.min(t, 1));
    M.tail.color.copy(tailOff).lerp(tailOn, Math.min(t, 1)).multiplyScalar(t > 1 ? t : 1);
  }
  applyLights();

  let triangles = 0;
  group.traverse((o) => { if (o.isMesh && o.material !== beamMat) triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });

  return {
    group, shadow,
    info: { triangles: Math.round(triangles), length: XF - XR, width: 1.92, height: 1.3, wheelbase: AXF - AXR, headPos, tailPos },
    setLights(t) { if (t !== lightLevel) { lightLevel = t; applyLights(); } },
    setBeams(t) {
      beamLevel = t; beamMat.uniforms.uI.value = t;
      for (const b of beams) b.visible = t > 0.01;
    },
    setWheelSpin(w) { spinSpeed = w; },
    bump(v = 0.6) { susp.vy -= v; susp.vp += v * 0.05; },
    update(dt) {
      dt = Math.min(dt, 0.05);
      tAcc += dt;
      for (const w of wheels) w.spin.rotation.z -= spinSpeed * dt;
      // yay-sönüm (gövde yüksekliği, yunuslama)
      const k = 140, c = 9.5;
      susp.vy += (-k * susp.y - c * susp.vy) * dt; susp.y += susp.vy * dt;
      susp.vp += (-k * 0.9 * susp.p - c * susp.vp) * dt; susp.p += susp.vp * dt;
      const drive = clamp(Math.abs(spinSpeed) / 10, 0, 1);
      const vib = drive * (Math.sin(tAcc * 31) * 0.0011 + Math.sin(tAcc * 17.3) * 0.0009);
      body.position.y = clamp(susp.y, -0.06, 0.05) + vib;
      body.rotation.z = clamp(susp.p, -0.04, 0.04) - drive * 0.006;
      void beamLevel;
    },
    dispose() {
      group.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      Object.values(M).forEach((m) => m.dispose());
      beamMat.dispose(); beamGeo.dispose();
      shTex.dispose(); shadow.geometry.dispose(); shadow.material.dispose();
    },
  };
}
