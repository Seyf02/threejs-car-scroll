// V8 motoru: emme, şarj borusu, egzoz, turbo, triger kapağı, kasnaklar + kayış,
// alternatör, klima kompresörü, volan, karter, yağ filtresi.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  DIM, SIDES, BANK_LEN, BELT_X, cylX, bankCX, bankPoint, xf, merge, crease, ext, alongX, alongY,
  cylAlongX, roundRect, circleHole, gearShape, loopPath, heatTube, paint, boxUV, boltMesh, mesh, V,
} from './engine-geo.js';

const HALF_PI = Math.PI / 2;

/** Lathe (Y ekseni) → x ekseni */
function latheX(points, seg, x = 0, y = 0, z = 0) {
  const g = new THREE.LatheGeometry(points, seg);
  g.rotateZ(-HALF_PI);
  g.translate(x, y, z);
  return g;
}
/** Lathe (Y ekseni) → z ekseni */
function latheZ(points, seg, x = 0, y = 0, z = 0) {
  const g = new THREE.LatheGeometry(points, seg);
  g.rotateX(HALF_PI);
  g.translate(x, y, z);
  return g;
}
const P2 = (r, y) => new THREE.Vector2(r, y);
/** Halka kesiti (iç-dış yarıçap, eksen boyunca y0..y1) */
const ringProfile = (ri, ro, y0, y1) => [P2(ri, y0), P2(ro, y0), P2(ro, y1), P2(ri, y1), P2(ri, y0)];

/* -------------------------------------------------------------- emme */
export function buildIntake(M, boltGeo) {
  const g = new THREE.Group();
  g.name = 'emme-manifoldu';
  const alu = [];
  const plenum = alongX(ext(roundRect(0.22, 0.13, 0.05, 0, 0.685), 0.98, { bevel: 0.035, seg: 4, curve: 10 }), -0.52, 0.46);
  alu.push(crease(plenum, 0.7));

  const runners = [];
  const rail = [];
  const inj = [];
  const bolts = [];
  for (const side of SIDES) {
    for (let j = 0; j < 4; j++) {
      const x = cylX(side, j);
      const curve = new THREE.CatmullRomCurve3([
        V(x, 0.7, side * 0.03),
        V(x, 0.748, side * 0.14),
        bankPoint(side, x, 0.635, -0.255),
        bankPoint(side, x, 0.606, -0.17),
      ], false, 'centripetal');
      runners.push(new THREE.TubeGeometry(curve, 28, 0.028, 12, false));
      // ağız flanşı
      runners.push(xf(new RoundedBoxGeometry(0.1, 0.072, 0.012, 1, 0.004), bankPoint(side, x, 0.606, -0.205).toArray(), [side * Math.PI / 4, 0, 0]));
      for (const dx of [-0.04, 0.04]) {
        bolts.push({ p: bankPoint(side, x + dx, 0.606, -0.211), n: V(0, Math.SQRT1_2, -side * Math.SQRT1_2) });
      }
      // enjektör
      inj.push(xf(new THREE.CylinderGeometry(0.0095, 0.0075, 0.055, 10), bankPoint(side, x, 0.668, -0.212).toArray(), [side * Math.PI / 4, 0, 0]));
    }
    // yakıt rayı
    const rp = bankPoint(side, bankCX(side), 0.7, -0.215);
    rail.push(cylAlongX(0.013, BANK_LEN - 0.1, rp.x, rp.y, rp.z, 16));
  }
  alu.push(...runners);

  // gaz kelebeği gövdesi
  const tb = [];
  tb.push(latheX(ringProfile(0.048, 0.062, -0.62, -0.52), 40));
  tb.push(latheX(ringProfile(0.048, 0.074, -0.535, -0.52), 40));
  tb.push(latheX(ringProfile(0.048, 0.07, -0.62, -0.608), 40));
  tb.push(xf(new RoundedBoxGeometry(0.05, 0.05, 0.03, 2, 0.006), [-0.57, 0.685, 0.07]));
  alu.push(...tb);
  const butterfly = xf(new THREE.CylinderGeometry(0.047, 0.047, 0.004, 32), [-0.575, 0.685, 0], [0, 0, -HALF_PI + 0.9]);
  const shaft = xf(new THREE.CylinderGeometry(0.005, 0.005, 0.15, 8), [-0.575, 0.685, 0], [HALF_PI, 0, 0]);
  const linkage = xf(new THREE.CylinderGeometry(0.032, 0.032, 0.008, 28), [-0.575, 0.685, 0.093], [HALF_PI, 0, 0]);
  const tps = xf(new RoundedBoxGeometry(0.045, 0.06, 0.025, 2, 0.006), [-0.575, 0.685, -0.08]);

  g.add(mesh(merge(alu), M.alu, 'emme-govde'));
  g.add(mesh(merge([...rail, butterfly, shaft, linkage]), M.polished, 'yakit-rayi'));
  g.add(mesh(merge([...inj, tps]), M.plastic, 'enjektorler'));

  // karbon kapak
  const cover = alongY(ext(roundRect(0.82, 0.17, 0.045), 0.012, { bevel: 0.004, curve: 8 }), 0.75);
  g.add(mesh(cover, M.carbon, 'karbon-kapak'));
  for (const x of [-0.36, 0, 0.36]) {
    for (const z of [0.065, -0.065]) bolts.push({ p: V(x, 0.762, z), n: V(0, 1, 0) });
  }
  g.add(boltMesh(boltGeo, M.bolt, bolts));
  return { group: g };
}

/* --------------------------------------------------------- şarj borusu */
export const COMP_OUTLET = V(0.968, 0.29, 0.55);
export function buildChargePipe(M) {
  const g = new THREE.Group();
  g.name = 'sarj-borusu';
  const curve = new THREE.CatmullRomCurve3([
    COMP_OUTLET.clone(), V(0.968, 0.36, 0.56), V(0.93, 0.44, 0.63), V(0.7, 0.45, 0.76),
    V(0.3, 0.43, 0.785), V(-0.4, 0.43, 0.785), V(-0.7, 0.47, 0.75), V(-0.86, 0.58, 0.55),
    V(-0.885, 0.66, 0.2), V(-0.8, 0.685, 0.02), V(-0.68, 0.685, 0), V(-0.6, 0.685, 0),
  ], false, 'centripetal');
  g.add(mesh(new THREE.TubeGeometry(curve, 120, 0.042, 14, false), M.alu, 'sarj-borusu'));
  const rubber = [
    cylAlongX(0.049, 0.05, -0.64, 0.685, 0, 24),
    xf(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 24), [0.968, 0.305, 0.55]),
  ];
  const clamps = [
    cylAlongX(0.052, 0.008, -0.628, 0.685, 0, 24),
    cylAlongX(0.052, 0.008, -0.655, 0.685, 0, 24),
    xf(new THREE.CylinderGeometry(0.053, 0.053, 0.008, 24), [0.968, 0.322, 0.55]),
    // boşaltma valfi
    xf(new THREE.CylinderGeometry(0.026, 0.03, 0.06, 20), [-0.2, 0.48, 0.785]),
  ];
  g.add(mesh(merge(rubber), M.rubber, 'silikon-baglanti'));
  g.add(mesh(merge(clamps), M.polished, 'kelepceler'));
  return { group: g };
}

/* -------------------------------------------------------------- egzoz */
export function buildExhaust(M, side, boltGeo) {
  const g = new THREE.Group();
  g.name = 'egzoz-manifoldu';
  const tubes = [];
  const bolts = [];
  const o = V(0, -Math.SQRT1_2, side * Math.SQRT1_2);
  for (let j = 0; j < 4; j++) {
    const x = cylX(side, j);
    const curve = new THREE.CatmullRomCurve3([
      bankPoint(side, x, 0.606, 0.165),
      bankPoint(side, x, 0.606, 0.25),
      bankPoint(side, x + 0.02, 0.535, 0.325),
      bankPoint(side, x + 0.06, 0.45, 0.345),
      bankPoint(side, x + 0.12, 0.4, 0.34),
    ], false, 'centripetal');
    tubes.push(heatTube(curve, 26, 0.027, 10, 0.0, 0.6));
    for (const dx of [-0.045, 0.045]) bolts.push({ p: bankPoint(side, x + dx, 0.606, 0.213), n: o });
  }
  const xs = cylX(side, 0) - 0.06;
  const pts = [bankPoint(side, xs, 0.4, 0.34), bankPoint(side, 0.1, 0.4, 0.34), bankPoint(side, 0.45, 0.4, 0.34)];
  if (side > 0) pts.push(V(0.6, 0.048, 0.515), V(0.72, 0.065, 0.47), V(0.8, 0.1, 0.39), V(0.85, 0.13, 0.33));
  else pts.push(V(0.6, 0.044, -0.52));
  const col = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  tubes.push(heatTube(col, side > 0 ? 60 : 40, 0.045, 12, 0.5, 0.9));
  tubes.push(paint(xf(new THREE.SphereGeometry(0.045, 12, 8), pts[0].toArray()), 0.5));
  // flanş plakası
  const fl = new RoundedBoxGeometry(cylX(side, 3) - cylX(side, 0) + 0.15, 0.085, 0.014, 1, 0.006);
  tubes.push(paint(xf(fl, bankPoint(side, (cylX(side, 0) + cylX(side, 3)) / 2, 0.606, 0.206).toArray(), [side * Math.PI / 4, 0, 0]), 0.08));
  // oksijen sensörü
  const o2 = bankPoint(side, 0.3, 0.4, 0.34).add(V(0, -0.05, side * 0.02));
  const sensor = xf(new THREE.CylinderGeometry(0.011, 0.013, 0.06, 12), o2.toArray(), [side * 0.35, 0, 0]);

  g.add(mesh(merge(tubes, ['color']), M.heat, 'egzoz-boru'));
  g.add(mesh(sensor, M.steel, 'o2-sensoru'));
  g.add(boltMesh(boltGeo, M.bolt, bolts));
  return { group: g, anchor: bankPoint(side, 0.1, 0.4, 0.4) };
}

export function buildRearPipes(M) {
  const g = new THREE.Group();
  g.name = 'egzoz-arka';
  const cross = new THREE.CatmullRomCurve3([
    V(0.6, 0.044, -0.52), V(0.74, 0.0, -0.44), V(0.8, -0.04, -0.2), V(0.81, -0.03, 0.08),
    V(0.84, 0.06, 0.24), V(0.86, 0.12, 0.29),
  ], false, 'centripetal');
  const down = new THREE.CatmullRomCurve3([
    V(0.88, 0.2, 0.25), V(0.88, 0.2, 0.17), V(0.96, 0.12, 0.12), V(1.01, -0.08, 0.1), V(1.02, -0.32, 0.1),
  ], false, 'centripetal');
  const parts = [
    heatTube(cross, 70, 0.04, 14, 0.78, 0.95),
    heatTube(down, 50, 0.046, 16, 0.85, 1),
    paint(xf(new THREE.CylinderGeometry(0.058, 0.058, 0.018, 24), [1.02, -0.3, 0.1]), 1),
  ];
  g.add(mesh(merge(parts, ['color']), M.heat, 'egzoz-arka-boru'));
  return { group: g };
}

/* -------------------------------------------------------------- turbo */
class Spiral extends THREE.Curve {
  constructor(z, r0, r1, a0, a1) {
    super();
    Object.assign(this, { z, r0, r1, a0, a1 });
  }
  getPoint(t, out = new THREE.Vector3()) {
    const a = this.a0 + (this.a1 - this.a0) * t;
    const r = this.r0 + (this.r1 - this.r0) * t;
    return out.set(Math.cos(a) * r, Math.sin(a) * r, this.z);
  }
}

function compressorWheel() {
  const parts = [latheZ([P2(0, 0.0), P2(0.034, 0.0), P2(0.022, 0.012), P2(0.013, 0.03), P2(0.009, 0.046), P2(0, 0.048)], 24)];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const b = new THREE.BoxGeometry(0.003, 0.028, 0.04, 1, 3, 4);
    b.translate(0, 0.026, 0.022);
    const pos = b.attributes.position;
    const v = new THREE.Vector3();
    for (let k = 0; k < pos.count; k++) {
      v.fromBufferAttribute(pos, k);
      // kanat bükümü: eksen boyunca dönen profil + uca doğru daralma
      const tw = (v.z - 0.022) * 14;
      const sh = 1 - Math.max(0, v.z - 0.02) * 9 * (v.y / 0.04);
      v.y *= THREE.MathUtils.clamp(sh, 0.45, 1);
      v.applyAxisAngle(new THREE.Vector3(0, 0, 1), tw + (i / n) * Math.PI * 2);
      pos.setXYZ(k, v.x, v.y, v.z);
    }
    b.computeVertexNormals();
    parts.push(b);
  }
  return merge(parts);
}

export function buildTurbo(M) {
  const g = new THREE.Group();
  g.name = 'turbo';
  g.position.set(0.88, 0.2, 0);

  // kompresör (soğuk taraf, fırçalanmış alüminyum)
  const cA0 = 0.35;
  const cA1 = Math.PI * 2;
  const cv = new Spiral(0.55, 0.058, 0.088, cA0, cA1);
  const alu = [heatTube(cv, 72, 0.048, 18, 0, 0, (t) => 0.022 + 0.026 * t)];
  alu.push(xf(new THREE.CylinderGeometry(0.048, 0.048, 0.1, 20), [0.088, 0.05, 0.55]));
  alu.push(xf(new THREE.CylinderGeometry(0.054, 0.054, 0.012, 20), [0.088, 0.094, 0.55]));
  alu.push(xf(new THREE.CylinderGeometry(0.076, 0.076, 0.03, 40), [0, 0, 0.515], [HALF_PI, 0, 0]));
  alu.push(latheZ(ringProfile(0.044, 0.07, 0.572, 0.595), 40));
  alu.push(latheZ(ringProfile(0.044, 0.056, 0.595, 0.665), 40));
  alu.push(latheZ(ringProfile(0.044, 0.062, 0.655, 0.67), 40));
  // wastegate aktüatörü
  alu.push(cylAlongX(0.03, 0.055, -0.03, -0.12, 0.55, 24));
  alu.push(xf(new THREE.BoxGeometry(0.02, 0.04, 0.012), [-0.03, -0.095, 0.55]));
  g.add(mesh(merge(alu), M.alu, 'kompresor-govdesi'));

  // filtre
  const fil = new THREE.CylinderGeometry(0.058, 0.07, 0.15, 64, 3, true);
  const fp = fil.attributes.position;
  for (let k = 0; k < fp.count; k++) {
    const x = fp.getX(k);
    const z = fp.getZ(k);
    const a = Math.atan2(z, x);
    const s = 1 + 0.045 * Math.cos(a * 32);
    fp.setX(k, x * s);
    fp.setZ(k, z * s);
  }
  fil.computeVertexNormals();
  fil.rotateX(HALF_PI);
  fil.translate(0, 0, 0.745);
  g.add(mesh(fil, M.fabric, 'hava-filtresi'));
  const cap = merge([
    xf(new THREE.CylinderGeometry(0.062, 0.062, 0.012, 40), [0, 0, 0.822], [HALF_PI, 0, 0]),
    xf(new THREE.CylinderGeometry(0.073, 0.073, 0.014, 40), [0, 0, 0.672], [HALF_PI, 0, 0]),
  ]);
  g.add(mesh(cap, M.polished, 'filtre-kapak'));

  // kompresör çarkı (döner)
  const wheel = new THREE.Mesh(compressorWheel(), M.polished);
  wheel.name = 'kompresor-carki';
  wheel.position.set(0, 0, 0.56);
  g.add(wheel);

  // türbin (sıcak taraf, ısı renkli)
  const tA1 = Math.PI * 1.5;
  const tv = new Spiral(0.3, 0.052, 0.082, tA1 - Math.PI * 2 + 0.35, tA1);
  const hot = [heatTube(tv, 72, 0.045, 16, 0.25, 0.5, (t) => 0.02 + 0.025 * t)];
  hot.push(paint(cylAlongX(0.045, 0.08, -0.04, -0.082, 0.3, 18), 0.4));
  hot.push(paint(xf(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 36), [0, 0, 0.3], [HALF_PI, 0, 0]), 0.3));
  hot.push(paint(xf(new THREE.CylinderGeometry(0.052, 0.052, 0.07, 28), [0, 0, 0.24], [HALF_PI, 0, 0]), 0.55));
  hot.push(paint(xf(new THREE.CylinderGeometry(0.066, 0.066, 0.014, 28), [0, 0, 0.262], [HALF_PI, 0, 0]), 0.5));
  g.add(mesh(merge(hot, ['color']), M.heat, 'turbin-govdesi'));

  // orta gövde (CHRA) + yağ hattı
  const chra = [
    latheZ([P2(0, 0.33), P2(0.05, 0.33), P2(0.05, 0.36), P2(0.042, 0.37), P2(0.042, 0.48), P2(0.05, 0.49), P2(0.05, 0.505), P2(0, 0.505)], 32),
    xf(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 12), [0, 0.05, 0.42]),
    xf(new THREE.CylinderGeometry(0.01, 0.01, 0.03, 12), [0.045, -0.02, 0.42], [0, 0, HALF_PI]),
  ];
  g.add(mesh(merge(chra), M.darkSteel, 'turbo-orta-govde'));
  const oil = new THREE.CatmullRomCurve3([V(0, 0.06, 0.42), V(-0.06, 0.11, 0.43), V(-0.18, 0.08, 0.38), V(-0.25, -0.06, 0.33), V(-0.26, -0.2, 0.312)]);
  g.add(mesh(new THREE.TubeGeometry(oil, 40, 0.0075, 8, false), M.steel, 'yag-hatti'));

  const anchor = new THREE.Object3D();
  anchor.position.set(0, 0.02, 0.6);
  g.add(anchor);
  return { group: g, wheel, anchor };
}

/* ------------------------------------------------------ triger kapağı */
const COVER_R = [[0.29, -0.19], [0.32, 0.06], [0.66, 0.41], [0.7, 0.48], [0.47, 0.71], [0.4, 0.7], [0.13, 0.45]];
export function buildTimingCover(M, boltGeo) {
  const g = new THREE.Group();
  g.name = 'triger-kapagi';
  const s = new THREE.Shape();
  s.moveTo(-COVER_R[0][0], COVER_R[0][1]);
  COVER_R.forEach(([z, y]) => s.lineTo(z, y));
  s.lineTo(0, 0.43);
  [...COVER_R].reverse().forEach(([z, y]) => s.lineTo(-z, y));
  const parts = [alongX(ext(s, 0.105, { bevel: 0.014, seg: 3, curve: 2 }), -0.77, -0.665)];
  parts.push(cylAlongX(0.09, 0.03, -0.785, 0.34, 0, 36)); // su pompası gövdesi
  parts.push(cylAlongX(0.066, 0.012, -0.776, 0, 0, 32)); // keçe yuvası
  for (const side of SIDES) {
    // eksantrik dişlisi kabartmaları
    const c = bankPoint(side, 0, DIM.CAM_Y, 0);
    parts.push(xf(new THREE.CylinderGeometry(0.15, 0.15, 0.012, 40), [-0.774, c.y, c.z], [0, 0, HALF_PI]));
    // nervürler
    parts.push(xf(new THREE.BoxGeometry(0.012, 0.3, 0.018), [-0.774, 0.18, side * 0.2], [side * 0.6, 0, 0]));
  }
  g.add(mesh(boxUV(merge(parts), 1), M.castAlu, 'triger-kapagi'));
  const bolts = [];
  const all = [...COVER_R, [0, 0.43], ...[...COVER_R].reverse().map(([z, y]) => [-z, y])];
  for (let i = 0; i < all.length - 1; i++) {
    const [z0, y0] = all[i];
    const [z1, y1] = all[i + 1];
    const mz = (z0 + z1) / 2;
    const my = (y0 + y1) / 2;
    const len = Math.hypot(z1 - z0, y1 - y0);
    if (len < 0.1) continue;
    // kenardan içeri
    const k = 0.028 / Math.hypot(mz, my - 0.25);
    bolts.push({ p: V(-0.77, my - (my - 0.25) * k, mz - mz * k), n: V(-1, 0, 0) });
  }
  g.add(boltMesh(boltGeo, M.bolt, bolts));
  return { group: g };
}

/* ------------------------------------------------- kasnaklar ve kayış */
function pulleyGeometry(r, w, ribs = 5, seg = 40) {
  const h = w / 2;
  const p = [P2(0, -h + 0.01), P2(r - 0.012, -h + 0.01), P2(r - 0.008, -h), P2(r + 0.008, -h), P2(r + 0.008, -h + 0.005), P2(r, -h + 0.009)];
  if (ribs > 0) {
    const span = w - 0.018;
    for (let k = 0; k < ribs; k++) {
      const y = -h + 0.009 + (span * (k + 0.5)) / ribs;
      p.push(P2(r - 0.0035, y), P2(r, y + span / ribs / 2));
    }
  } else {
    p.push(P2(r, h - 0.009));
  }
  p.push(P2(r + 0.008, h - 0.005), P2(r + 0.008, h), P2(r - 0.008, h), P2(r - 0.012, h - 0.01), P2(0.022, h - 0.01), P2(0.022, h + 0.005), P2(0, h + 0.006));
  return crease(latheX(p, seg), 0.6);
}

function faceMarks(r, x, n = 5) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    out.push(cylAlongX(r * 0.16, 0.004, x, Math.cos(a) * r * 0.55, Math.sin(a) * r * 0.55, 16));
  }
  return out;
}

export const PULLEYS = {
  crank: { c: [0, 0], r: 0.115 },
  alt: { c: [0.48, 0.1], r: 0.05 },
  idler: { c: [0.29, 0.27], r: 0.04 },
  wp: { c: [0, 0.34], r: 0.075 },
  tens: { c: [-0.23, 0.26], r: 0.045 },
  ac: { c: [-0.46, 0.06], r: 0.062 },
};

export function buildPulleys(M) {
  const g = new THREE.Group();
  g.name = 'kasnaklar';
  const W = 0.042;
  const spin = [];
  const geos = [];
  const add = (key, ribbed, extra) => {
    const P = PULLEYS[key];
    const grp = new THREE.Group();
    grp.name = `kasnak-${key}`;
    grp.position.set(0, P.c[1], P.c[0]);
    const geo = pulleyGeometry(P.r, W, ribbed ? 5 : 0, P.r > 0.06 ? 40 : 28);
    geo.translate(BELT_X, 0, 0);
    grp.add(mesh(geo, M.polished));
    const marks = merge(faceMarks(P.r, BELT_X - W / 2 + 0.009));
    grp.add(mesh(marks, M.rubber));
    if (extra) extra(grp);
    g.add(grp);
    spin.push({ obj: grp, ratio: PULLEYS.crank.r / P.r });
    geos.push(geo, marks);
  };
  add('crank', true, (grp) => {
    // titreşim damperi
    const d = merge([cylAlongX(0.105, 0.028, -0.795, 0, 0, 48), cylAlongX(0.075, 0.03, -0.795, 0, 0, 40)]);
    grp.add(mesh(d, M.steel, 'damper'));
    grp.add(mesh(cylAlongX(0.1065, 0.004, -0.795, 0, 0, 48), M.rubber, 'damper-kaucuk'));
    grp.add(mesh(xf(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 6), [BELT_X - 0.028, 0, 0], [0, 0, HALF_PI]), M.bolt, 'krank-civatasi'));
  });
  add('wp', false);
  add('idler', false);
  add('tens', false, () => {
    // gergi kolu (dönmez: ayrı eklenir)
  });
  // gergi kolu ve yayı
  const t = PULLEYS.tens;
  const arm = merge([
    xf(new RoundedBoxGeometry(0.016, 0.14, 0.04, 2, 0.006), [BELT_X + 0.03, t.c[1] - 0.05, t.c[0] + 0.03], [0.45, 0, 0]),
    cylAlongX(0.03, 0.03, BELT_X + 0.04, t.c[1] - 0.11, t.c[0] + 0.06, 24),
  ]);
  g.add(mesh(arm, M.castAlu, 'gergi-kolu'));

  // kayış (iç yüzey kasnak yarıçapında)
  const order = ['crank', 'alt', 'idler', 'wp', 'tens', 'ac'].map((k) => PULLEYS[k]);
  const outer = loopPath(order, 0.007, 0.008);
  const inner = loopPath(order, 0, 0.008);
  const shape = new THREE.Shape(outer);
  shape.holes.push(new THREE.Path(inner));
  const belt = alongX(ext(shape, 0.03, { curve: 1 }), BELT_X - 0.015, BELT_X + 0.015);
  g.add(mesh(belt, M.rubber, 'kayis'));
  return { group: g, spin };
}

export function buildAlternator(M) {
  const g = new THREE.Group();
  g.name = 'alternator';
  const P = PULLEYS.alt;
  g.position.set(0, P.c[1], P.c[0]);
  const body = [];
  const prof = [P2(0, -0.79), P2(0.07, -0.79), P2(0.085, -0.775)];
  for (let k = 0; k < 6; k++) {
    const y = -0.765 + k * 0.016;
    prof.push(P2(0.085, y), P2(0.079, y + 0.005), P2(0.079, y + 0.011), P2(0.085, y + 0.016));
  }
  prof.push(P2(0.085, -0.66), P2(0.06, -0.655), P2(0, -0.655));
  // lathe x ekseninde: profil "y" değeri x konumu olur
  body.push(latheX(prof, 28));
  body.push(xf(new RoundedBoxGeometry(0.06, 0.05, 0.12, 2, 0.01), [-0.7, -0.04, -0.1]));
  body.push(xf(new RoundedBoxGeometry(0.05, 0.12, 0.04, 2, 0.01), [-0.69, -0.1, -0.05]));
  g.add(mesh(merge(body), M.alu, 'alternator-govde'));
  g.add(mesh(xf(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 20), [-0.66, 0.045, 0.03], [0, 0, HALF_PI]), M.plastic, 'alternator-soket'));

  const rot = new THREE.Group();
  rot.name = 'alternator-rotor';
  const pul = pulleyGeometry(P.r, 0.042, 5, 28);
  pul.translate(BELT_X, 0, 0);
  const fan = [];
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    fan.push(xf(new THREE.BoxGeometry(0.012, 0.03, 0.004), [-0.8, Math.cos(a) * 0.05, Math.sin(a) * 0.05], [a + 0.4, 0, 0]));
  }
  fan.push(cylAlongX(0.03, 0.012, -0.8, 0, 0, 20));
  rot.add(mesh(pul, M.polished), mesh(merge(fan), M.darkSteel, 'fan'));
  g.add(rot);
  return { group: g, rotor: rot, ratio: PULLEYS.crank.r / P.r };
}

export function buildAC(M) {
  const g = new THREE.Group();
  g.name = 'klima-kompresoru';
  const P = PULLEYS.ac;
  g.position.set(0, P.c[1], P.c[0]);
  const prof = [P2(0, -0.8), P2(0.07, -0.8), P2(0.078, -0.79), P2(0.078, -0.7), P2(0.072, -0.695), P2(0.072, -0.64), P2(0.06, -0.625), P2(0, -0.625)];
  const body = [latheX(prof, 36)];
  body.push(xf(new RoundedBoxGeometry(0.08, 0.05, 0.06, 2, 0.01), [-0.67, 0.085, 0]));
  body.push(xf(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 14), [-0.69, 0.12, 0.012]));
  body.push(xf(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 14), [-0.65, 0.12, -0.012]));
  g.add(mesh(merge(body), M.alu, 'klima-govde'));
  const rot = new THREE.Group();
  rot.name = 'klima-kasnak';
  const pul = pulleyGeometry(P.r, 0.042, 5, 32);
  pul.translate(BELT_X, 0, 0);
  rot.add(mesh(pul, M.polished));
  rot.add(mesh(merge(faceMarks(P.r, BELT_X - 0.012, 3)), M.darkSteel));
  g.add(rot);
  return { group: g, rotor: rot, ratio: PULLEYS.crank.r / P.r };
}

/* ------------------------------------------------------------- volan */
export function buildFlywheel(M) {
  const g = new THREE.Group();
  g.name = 'volan';
  const s = gearShape(0.25, 72, 0.01, 0.03);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    s.holes.push(circleHole(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.04));
  }
  const parts = [crease(alongX(ext(s, 0.026, { curve: 8 }), 0.7, 0.726), 0.6)];
  const bolts = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.5;
    bolts.push(xf(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 6), [0.731, Math.cos(a) * 0.06, Math.sin(a) * 0.06], [0, 0, HALF_PI]));
  }
  g.add(mesh(merge(parts), M.steel, 'volan'));
  g.add(mesh(merge(bolts), M.bolt, 'volan-civatalari'));
  return { group: g };
}

/* ------------------------------------------------------------ karter */
export function buildOilPan(M, boltGeo) {
  const g = new THREE.Group();
  g.name = 'yag-karteri';
  const flange = alongY(ext(roundRect(1.34, 0.64, 0.03), 0.014, { curve: 6 }), -0.215);
  const shallow = new THREE.Shape();
  shallow.moveTo(-0.27, -0.205);
  shallow.lineTo(0.27, -0.205);
  shallow.lineTo(0.25, -0.31);
  shallow.lineTo(-0.25, -0.31);
  shallow.closePath();
  const sump = new THREE.Shape();
  sump.moveTo(-0.23, -0.3);
  sump.lineTo(0.23, -0.3);
  sump.lineTo(0.2, -0.45);
  sump.lineTo(-0.2, -0.45);
  sump.closePath();
  const parts = [
    flange,
    alongX(ext(shallow, 1.28, { bevel: 0.03, seg: 3, curve: 2 }), -0.64, 0.64),
    alongX(ext(sump, 0.62, { bevel: 0.035, seg: 3, curve: 2 }), -0.02, 0.6),
  ];
  for (let k = 0; k < 6; k++) parts.push(xf(new THREE.BoxGeometry(0.5, 0.018, 0.007), [0.29, -0.456, -0.14 + k * 0.056]));
  parts.push(xf(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 6), [0.5, -0.46, 0.12]));
  g.add(mesh(boxUV(merge(parts), 1), M.paintBlack, 'karter'));
  const bolts = [];
  for (let k = 0; k <= 8; k++) {
    const x = -0.63 + (k * 1.26) / 8;
    for (const z of [0.3, -0.3]) bolts.push({ p: V(x, -0.215, z), n: V(0, -1, 0) });
  }
  for (const x of [-0.65, 0.65]) for (const z of [-0.15, 0, 0.15]) bolts.push({ p: V(x, -0.215, z), n: V(0, -1, 0) });
  g.add(boltMesh(boltGeo, M.bolt, bolts));
  return { group: g };
}

export const FILTER_DIR = V(0, -0.5, -0.866);
export function buildOilFilter(M) {
  const g = new THREE.Group();
  g.name = 'yag-filtresi';
  g.position.set(0.12, -0.06, -0.31);
  g.quaternion.setFromUnitVectors(V(0, 1, 0), FILTER_DIR);
  const adapter = new THREE.CylinderGeometry(0.05, 0.055, 0.035, 32);
  adapter.translate(0, 0.0175, 0);
  g.add(mesh(adapter, M.castAlu, 'filtre-yuvasi'));
  const can = new THREE.LatheGeometry([P2(0, 0.035), P2(0.05, 0.035), P2(0.059, 0.045), P2(0.059, 0.14), P2(0.057, 0.15), P2(0.05, 0.162), P2(0.03, 0.167), P2(0, 0.168)], 40);
  const pos = can.attributes.position;
  for (let k = 0; k < pos.count; k++) {
    const y = pos.getY(k);
    if (y > 0.138) {
      const x = pos.getX(k);
      const z = pos.getZ(k);
      const s = 1 + 0.035 * Math.cos(Math.atan2(z, x) * 16);
      pos.setX(k, x * s);
      pos.setZ(k, z * s);
    }
  }
  can.computeVertexNormals();
  g.add(mesh(can, M.filter, 'filtre'));
  return { group: g };
}
