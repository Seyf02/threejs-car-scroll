// V8 motoru: ortak ölçüler ve geometri yardımcıları.
// Koordinatlar "motor birimi"; engine.js sonunda grubu ~2,2 birim boya ölçekler.
// x: krank ekseni (ön = −x), y: yukarı, z: sağ sıra (+z) / sol sıra (−z).
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const DIM = {
  S: 0.31, // silindir aralığı
  OFF: 0.04, // sıralar arası x kaydırması (biyeller yan yana)
  R: 0.095, // krank yarıçapı (strok / 2)
  L: 0.33, // biyel boyu
  BORE: 0.12, // silindir yarıçapı
  S0: 0.14, // silindir sırasının alt başlangıcı (sıra ekseni boyunca)
  DECK: 0.52, // blok üst yüzeyi
  GASKET: 0.006,
  HEAD_H: 0.17,
  COVER_H: 0.11,
  BANK_W: 0.31,
};
DIM.H0 = DIM.DECK + DIM.GASKET; // kapak alt yüzü
DIM.H1 = DIM.H0 + DIM.HEAD_H; // kapak üst yüzü (eksantrikler burada)
DIM.H2 = DIM.H1 + DIM.COVER_H; // supap kapağı üstü
DIM.CAM_Y = DIM.H1 + 0.03;
DIM.CAM_P = 0.075;

export const BANK_ANGLE = Math.PI / 4; // 90° V → her sıra dikeyden 45°
export const SIDES = [1, -1]; // 1 = sağ sıra (+z), −1 = sol sıra (−z)
export const BANK_LEN = 3 * DIM.S + DIM.BANK_W;
export const BELT_X = -0.83; // kayış düzlemi
export const CHAIN_X = { 1: -0.705, '-1': -0.725 }; // triger zinciri düzlemleri

export const cylX = (side, j) => (j - 1.5) * DIM.S + (side > 0 ? -DIM.OFF : DIM.OFF);
export const bankCX = (side) => (side > 0 ? -DIM.OFF : DIM.OFF);

/** Sıra koordinatı (x, s: sıra ekseni, p: dışa doğru) → motor koordinatı */
export function bankPoint(side, x, s, p, target = new THREE.Vector3()) {
  const c = Math.cos(BANK_ANGLE);
  const sn = Math.sin(BANK_ANGLE);
  return target.set(x, s * c - p * sn, side * (s * sn + p * c));
}

/** Sıra çerçevesi: yerel y = sıra ekseni, yerel z = dışa doğru. Sol sıra aynalı. */
export function bankFrame(side, name) {
  const g = new THREE.Group();
  g.name = name;
  g.rotation.x = side * BANK_ANGLE;
  g.scale.z = side;
  return g;
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();

/** Geometriye konum / dönüş (XYZ Euler) / ölçek uygular. */
export function xf(g, t = [0, 0, 0], r = [0, 0, 0], s = 1) {
  _e.set(r[0], r[1], r[2]);
  _q.setFromEuler(_e);
  if (typeof s === 'number') _s.set(s, s, s);
  else _s.set(s[0], s[1], s[2]);
  _m.compose(_p.set(t[0], t[1], t[2]), _q, _s);
  g.applyMatrix4(_m);
  return g;
}

/** Geometrileri tek geometriye birleştirir (indekssiz). keep: korunacak ek öznitelikler. */
export function merge(list, keep = []) {
  const allowed = ['position', 'normal', 'uv', ...keep];
  const prepared = list.map((g) => {
    const h = g.index ? g.toNonIndexed() : g;
    if (h !== g) g.dispose();
    for (const k of Object.keys(h.attributes)) if (!allowed.includes(k)) h.deleteAttribute(k);
    if (!h.attributes.normal) h.computeVertexNormals();
    if (!h.attributes.uv) {
      h.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(h.attributes.position.count * 2), 2));
    }
    h.clearGroups();
    h.morphAttributes = {};
    return h;
  });
  const out = mergeGeometries(prepared, false);
  prepared.forEach((p) => p.dispose());
  return out;
}

/** Yumuşak eğri + keskin kenar normalleri. */
export function crease(g, angle = 0.55) {
  const out = toCreasedNormals(g, angle);
  if (out !== g) g.dispose();
  return out;
}

/**
 * Şekli Z boyunca [0, depth] aralığında çeker; pah yan duvarı küçültmez
 * (bevelOffset = −bevel) → delikler ve dış hat nominal ölçüde kalır.
 */
export function ext(shape, depth, { bevel = 0, seg = 2, curve = 24 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(1e-4, depth - 2 * bevel),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: seg,
    curveSegments: curve,
    steps: 1,
  });
  g.translate(0, 0, bevel);
  return g;
}

/** ext() çıktısını x ekseni boyunca [x0, x1]'e yerleştirir. Şekil X → z, Y → y. */
export function alongX(g, x0, x1) {
  g.rotateY(-Math.PI / 2); // Z → −x, X → +z
  g.translate(x1, 0, 0);
  return g;
}

/** ext() çıktısını y ekseni boyunca [y0, y1]'e yerleştirir. Şekil X → x, Y → −z. */
export function alongY(g, y0) {
  g.rotateX(-Math.PI / 2);
  g.translate(0, y0, 0);
  return g;
}

/** x ekseni boyunca silindir (merkez x, y, z). */
export function cylAlongX(r, len, x, y = 0, z = 0, seg = 24) {
  const g = new THREE.CylinderGeometry(r, r, len, seg, 1);
  g.rotateZ(-Math.PI / 2);
  g.translate(x, y, z);
  return g;
}

export function roundRect(w, h, r, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x0 = cx - w / 2;
  const y0 = cy - h / 2;
  s.moveTo(x0 + r, y0);
  s.lineTo(x0 + w - r, y0);
  s.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
  s.lineTo(x0 + w, y0 + h - r);
  s.quadraticCurveTo(x0 + w, y0 + h, x0 + w - r, y0 + h);
  s.lineTo(x0 + r, y0 + h);
  s.quadraticCurveTo(x0, y0 + h, x0, y0 + h - r);
  s.lineTo(x0, y0 + r);
  s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

export function circleHole(x, y, r) {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, Math.PI * 2, true);
  return p;
}

/** Dişli dış hattı (merkez 0,0). */
export function gearShape(R, teeth, toothH, holeR = 0) {
  const s = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts = [
      [R - toothH, a],
      [R, a + step * 0.18],
      [R, a + step * 0.45],
      [R - toothH, a + step * 0.63],
    ];
    pts.forEach(([r, ang], k) => {
      const x = r * Math.cos(ang);
      const y = r * Math.sin(ang);
      if (i === 0 && k === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    });
  }
  s.closePath();
  if (holeR > 0) s.holes.push(circleHole(0, 0, holeR));
  return s;
}

/**
 * Kayış / zincir yolu: çemberlerin dışından saran kapalı yol.
 * circles: [{ c: [z, y], r }] saat yönü tersine (önden bakışta) sıralı.
 */
export function loopPath(circles, add = 0, step = 0.01) {
  const n = circles.length;
  const tang = [];
  for (let i = 0; i < n; i++) {
    const a = circles[i];
    const b = circles[(i + 1) % n];
    const ra = a.r + add;
    const rb = b.r + add;
    const dx = b.c[0] - a.c[0];
    const dy = b.c[1] - a.c[1];
    const L = Math.hypot(dx, dy);
    tang.push(Math.atan2(dy, dx) - Math.acos(THREE.MathUtils.clamp((ra - rb) / L, -1, 1)));
  }
  const pts = [];
  for (let i = 0; i < n; i++) {
    const c = circles[i];
    const r = c.r + add;
    const a0 = tang[(i - 1 + n) % n];
    let a1 = tang[i];
    while (a1 < a0) a1 += Math.PI * 2;
    const steps = Math.max(2, Math.ceil(((a1 - a0) * r) / step));
    for (let k = 0; k <= steps; k++) {
      const a = a0 + ((a1 - a0) * k) / steps;
      pts.push(new THREE.Vector2(c.c[0] + r * Math.cos(a), c.c[1] + r * Math.sin(a)));
    }
  }
  return pts;
}

/** Kapalı çoklu çizgi üzerinde yay uzunluğuyla örnekleme. */
export function polyline(pts) {
  const cum = [0];
  for (let i = 1; i <= pts.length; i++) {
    cum.push(cum[i - 1] + pts[i % pts.length].distanceTo(pts[i - 1]));
  }
  const total = cum[cum.length - 1];
  return {
    total,
    /** u: yay uzunluğu → { p: Vector2, t: Vector2 (birim teğet) } */
    at(u, outP, outT) {
      u = ((u % total) + total) % total;
      let lo = 0;
      let hi = cum.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (cum[mid] <= u) lo = mid;
        else hi = mid;
      }
      const a = pts[lo % pts.length];
      const b = pts[hi % pts.length];
      const f = (u - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]);
      outP.set(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
      outT.set(b.x - a.x, b.y - a.y).normalize();
    },
  };
}

/** Isı renklenmesi: altın → bronz → mor → mavi → çelik. */
const HEAT = [
  [0.0, new THREE.Color('#c9a774')],
  [0.24, new THREE.Color('#9c6c48')],
  [0.46, new THREE.Color('#5e4660')],
  [0.68, new THREE.Color('#3a5182')],
  [0.86, new THREE.Color('#4c5b73')],
  [1.0, new THREE.Color('#686e77')],
];
const _c = new THREE.Color();
export function heatColor(u, out = _c) {
  u = THREE.MathUtils.clamp(u, 0, 1);
  for (let i = 1; i < HEAT.length; i++) {
    if (u <= HEAT[i][0]) {
      const f = (u - HEAT[i - 1][0]) / (HEAT[i][0] - HEAT[i - 1][0]);
      return out.copy(HEAT[i - 1][1]).lerp(HEAT[i][1], f);
    }
  }
  return out.copy(HEAT[HEAT.length - 1][1]);
}

/** Isı renkli boru: u0..u1 boyunca gradyan (vertex color). */
export function heatTube(curve, tubSeg, radius, radSeg, u0, u1, taper) {
  const g = new THREE.TubeGeometry(curve, tubSeg, radius, radSeg, false);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const center = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubSeg; i++) {
    const t = i / tubSeg;
    heatColor(u0 + (u1 - u0) * t, _c);
    if (taper) curve.getPointAt(t, center);
    for (let j = 0; j <= radSeg; j++) {
      const k = i * (radSeg + 1) + j;
      col[k * 3] = _c.r;
      col[k * 3 + 1] = _c.g;
      col[k * 3 + 2] = _c.b;
      if (taper) {
        v.fromBufferAttribute(pos, k).sub(center).multiplyScalar(taper(t) / radius).add(center);
        pos.setXYZ(k, v.x, v.y, v.z);
      }
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Tek renk boyar (ısı malzemesiyle birleştirilecek parçalar için). */
export function paint(g, u) {
  heatColor(u, _c);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** Kutu izdüşümlü UV (döküm / kırışık dokular için eşit doku yoğunluğu). */
export function boxUV(g, scale = 1) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    let u;
    let w;
    if (nx >= ny && nx >= nz) {
      u = pos.getZ(i);
      w = pos.getY(i);
    } else if (ny >= nz) {
      u = pos.getX(i);
      w = pos.getZ(i);
    } else {
      u = pos.getX(i);
      w = pos.getY(i);
    }
    uv[i * 2] = u * scale;
    uv[i * 2 + 1] = w * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Cıvata başı geometrisi (altıgen, yüzeyde oturur, +y yönünde). */
export function boltGeometry() {
  const g = new THREE.CylinderGeometry(0.0105, 0.0105, 0.011, 6, 1);
  g.translate(0, 0.0055, 0);
  return g;
}

const _up = new THREE.Vector3(0, 1, 0);
const _one = new THREE.Vector3(1, 1, 1);
/** list: [{ p: Vector3, n: Vector3 }] → InstancedMesh */
export function boltMesh(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, list.length);
  const n = new THREE.Vector3();
  list.forEach((b, i) => {
    _q.setFromUnitVectors(_up, n.copy(b.n).normalize());
    _m.compose(b.p, _q, _one);
    m.setMatrixAt(i, _m);
  });
  m.instanceMatrix.needsUpdate = true;
  m.computeBoundingBox();
  m.computeBoundingSphere();
  m.name = 'civatalar';
  return m;
}

export function mesh(geo, mat, name) {
  const m = new THREE.Mesh(geo, mat);
  if (name) m.name = name;
  return m;
}

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
