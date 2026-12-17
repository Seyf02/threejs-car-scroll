// V8 motoru: blok, krank, biyel, piston, silindir kapağı, eksantrik, supap kapağı, bobin, triger zinciri.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import {
  DIM, SIDES, BANK_LEN, CHAIN_X, cylX, bankCX, bankPoint, bankFrame, xf, merge, crease, ext,
  alongX, alongY, cylAlongX, roundRect, circleHole, gearShape, loopPath, polyline, boxUV,
  boltMesh, mesh, V,
} from './engine-geo.js';

function polyHole(x, y, r, n) {
  const p = new THREE.Path();
  for (let i = 0; i <= n; i++) {
    const a = -(i / n) * Math.PI * 2;
    if (i === 0) p.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
    else p.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  return p;
}

/* ------------------------------------------------------------------ blok */
export function buildBlock(M, boltGeo) {
  const g = new THREE.Group();
  g.name = 'blok';

  // Karter gövdesi: V kesitli profil, x boyunca çekilir.
  const prof = new THREE.Shape();
  prof.moveTo(-0.3, -0.2);
  prof.lineTo(0.3, -0.2);
  prof.lineTo(0.315, 0.07);
  prof.lineTo(0, 0.215);
  prof.lineTo(-0.315, 0.07);
  prof.closePath();
  const parts = [alongX(ext(prof, 1.32, { bevel: 0.012, curve: 2 }), -0.66, 0.66)];
  for (const side of SIDES) {
    // döküm nervürleri ve motor takozu yuvaları
    for (const x of [-0.47, -0.155, 0.155, 0.47]) {
      parts.push(xf(new THREE.BoxGeometry(0.026, 0.22, 0.03), [x, -0.085, side * 0.306]));
    }
    parts.push(xf(new RoundedBoxGeometry(0.16, 0.11, 0.06, 1, 0.012), [-0.31, -0.02, side * 0.318]));
    parts.push(xf(new RoundedBoxGeometry(0.16, 0.11, 0.06, 1, 0.012), [0.31, -0.02, side * 0.318]));
  }
  // ön yüz: su pompası ve yağ pompası yuvaları
  parts.push(cylAlongX(0.065, 0.03, -0.66, -0.02, 0, 24));
  const crankcase = boxUV(merge(parts), 1);
  g.add(mesh(crankcase, M.block, 'karter-govdesi'));

  // Silindir sıraları (delikli profil, sıra ekseni boyunca çekilir)
  for (const side of SIDES) {
    const f = bankFrame(side, 'silindir-sirasi');
    const cx = bankCX(side);
    const sh = roundRect(BANK_LEN, DIM.BANK_W, 0.02, cx, 0);
    for (let j = 0; j < 4; j++) sh.holes.push(circleHole(cylX(side, j), 0, DIM.BORE));
    const bank = alongY(ext(sh, DIM.DECK - DIM.S0, { bevel: 0.008, seg: 1, curve: 18 }), DIM.S0);
    const bankParts = [crease(bank, 0.6)];
    // yan duvar su ceketi kabartmaları
    for (let j = 0; j < 4; j++) {
      bankParts.push(xf(new RoundedBoxGeometry(0.22, 0.25, 0.02, 1, 0.006), [cylX(side, j), 0.36, DIM.BANK_W / 2]));
    }
    f.add(mesh(boxUV(merge(bankParts), 1), M.block, 'sira'));

    // conta (MLS) - blokla kalır, kapak kalkınca silindir ağızları görünür
    const gs = roundRect(BANK_LEN, DIM.BANK_W + 0.01, 0.02, cx, 0);
    for (let j = 0; j < 4; j++) {
      const x = cylX(side, j);
      gs.holes.push(circleHole(x, 0, DIM.BORE + 0.006));
      for (const [dx, dy] of [[-0.14, 0.13], [0.14, -0.13]]) gs.holes.push(polyHole(x + dx, dy, 0.008, 8));
    }
    const gasket = alongY(ext(gs, DIM.GASKET, { curve: 16 }), DIM.DECK);
    f.add(mesh(gasket, M.gasket, 'conta'));

    // pirinç tapalar
    const plugs = [];
    for (let j = 0; j < 3; j++) {
      const p = new THREE.CylinderGeometry(0.025, 0.025, 0.012, 20);
      p.rotateX(Math.PI / 2);
      plugs.push(xf(p, [cylX(side, j) + DIM.S / 2, 0.25, DIM.BANK_W / 2 + 0.004]));
    }
    f.add(mesh(merge(plugs), M.brass, 'tapalar'));
    g.add(f);
  }
  return { group: g };
}

/* ----------------------------------------------------------------- krank */
function webShape() {
  const R = DIM.R;
  const rp = 0.062;
  const rc = 0.13;
  const s = new THREE.Shape();
  s.moveTo(rp, R);
  s.absarc(0, R, rp, 0, Math.PI, false);
  s.lineTo(-0.078, 0);
  s.absarc(0, 0, rc, Math.PI * 1.08, Math.PI * 1.92, false);
  s.lineTo(0.078, 0);
  s.lineTo(rp, R);
  return s;
}

export const CRANK_PHASE = [0, Math.PI / 2, (3 * Math.PI) / 2, Math.PI]; // çapraz düzlem (90°)

export function buildCrank(M) {
  const g = new THREE.Group();
  g.name = 'krank-mili';
  const { S, R } = DIM;
  const forged = [];
  const pol = [];
  for (let k = -2; k <= 2; k++) pol.push(cylAlongX(0.055, 0.058, k * S, 0, 0, 32));
  const web = webShape();
  for (let j = 0; j < 4; j++) {
    const xp = (j - 1.5) * S;
    const a = CRANK_PHASE[j];
    pol.push(cylAlongX(0.045, 0.145, xp, R * Math.cos(a), R * Math.sin(a), 28));
    for (const [x0, x1] of [[xp - S / 2 + 0.029, xp - 0.0725], [xp + 0.0725, xp + S / 2 - 0.029]]) {
      const w = alongX(ext(web, x1 - x0, { bevel: 0.005, seg: 1, curve: 12 }), x0, x1);
      w.rotateX(a);
      forged.push(crease(w, 0.6));
    }
  }
  // burun (ön) ve arka flanş
  forged.push(cylAlongX(0.04, 0.17, -0.649 - 0.085, 0, 0, 24));
  forged.push(cylAlongX(0.085, 0.05, 0.674, 0, 0, 32));
  // triger dişlileri (her sıra zinciri için bir tane)
  const dark = [];
  for (const side of SIDES) {
    const gear = alongX(ext(gearShape(0.041, 18, 0.008), 0.014, { curve: 2 }), 0, 0);
    gear.translate(CHAIN_X[side] + 0.007, 0, 0);
    dark.push(gear);
  }
  g.add(mesh(merge(forged), M.steel, 'krank-dovme'));
  g.add(mesh(merge(pol), M.polished, 'krank-muylu'));
  g.add(mesh(merge(dark), M.darkSteel, 'krank-disli'));
  return { group: g };
}

/* ------------------------------------------------------- biyel & piston */
export function rodGeometry() {
  const L = DIM.L;
  const r1 = 0.07;
  const r2 = 0.032;
  const psi = Math.PI / 2 - Math.acos((r1 - r2) / L);
  const e = (a, r, cy = 0) => [r * Math.cos(a), cy + r * Math.sin(a)];

  // gövde (gövde ağı ince)
  const s = new THREE.Shape();
  s.moveTo(...e(psi, r1));
  s.lineTo(...e(psi, r2, L));
  s.absarc(0, L, r2, psi, Math.PI - psi, false);
  s.lineTo(...e(Math.PI - psi, r1));
  s.absarc(0, 0, r1, Math.PI - psi, Math.PI * 2 + psi, false);
  s.holes.push(circleHole(0, 0, 0.046), circleHole(0, L, 0.019));
  const parts = [crease(alongX(ext(s, 0.026, { curve: 10 }), -0.013, 0.013))];

  // I-kesit: kalın göz halkaları ve kenar flanşları
  const ring = (cy, ro, ri) => {
    const r = new THREE.Shape();
    r.absarc(0, cy, ro, 0, Math.PI * 2, false);
    r.holes.push(circleHole(0, cy, ri));
    return crease(alongX(ext(r, 0.05, { bevel: 0.004, seg: 1, curve: 12 }), -0.025, 0.025));
  };
  parts.push(ring(0, r1, 0.046), ring(L, r2, 0.019));
  for (const sgn of [1, -1]) {
    const a = sgn > 0 ? psi : Math.PI - psi;
    const [x1, y1] = e(a, r1);
    const [x2, y2] = e(a, r2, L);
    const nx = -Math.cos(a) * 0.013;
    const ny = -Math.sin(a) * 0.013;
    const b = new THREE.Shape();
    b.moveTo(x1, y1);
    b.lineTo(x2, y2);
    b.lineTo(x2 + nx, y2 + ny);
    b.lineTo(x1 + nx, y1 + ny);
    b.closePath();
    parts.push(alongX(ext(b, 0.05, { bevel: 0.004, seg: 1, curve: 1 }), -0.025, 0.025));
  }
  // biyel cıvataları ve somunları
  for (const z of [0.058, -0.058]) {
    parts.push(xf(new THREE.CylinderGeometry(0.0085, 0.0085, 0.075, 8, 1, true), [0, -0.012, z]));
    parts.push(xf(new THREE.CylinderGeometry(0.0135, 0.0135, 0.016, 6), [0, -0.055, z]));
  }
  return merge(parts);
}

export function pistonGeometries() {
  const P = (r, y) => new THREE.Vector2(r, y);
  const prof = [
    P(0, 0.094), P(0.06, 0.095), P(0.1, 0.0915), P(0.113, 0.0885), P(0.117, 0.084),
    P(0.117, 0.03), P(0.1166, -0.02), P(0.115, -0.066), P(0.111, -0.071),
    P(0.104, -0.069), P(0.104, 0.012), P(0, 0.016),
  ].reverse(); // aşağıdan yukarı: dış yüz normalleri dışa baksın
  const body = crease(new THREE.LatheGeometry(prof, 30), 0.5);

  const rings = [];
  for (const [yb, yt] of [[0.074, 0.08], [0.06, 0.066], [0.043, 0.052]]) {
    const ri = 0.1108;
    const ro = 0.1182;
    const r = [P(ri, yb + 0.0006), P(ro, yb + 0.0006), P(ro, yt - 0.0006), P(ri, yt - 0.0006), P(ri, yb + 0.0006)];
    rings.push(crease(new THREE.LatheGeometry(r, 30), 0.5));
  }
  // piston pimi (biyel küçük gözünden görünür)
  const pin = cylAlongX(0.0185, 0.19, 0, 0, 0, 10);
  return { body, rings: merge(rings), pin };
}

/* ------------------------------------------------- silindir kapağı + eksantrik */
function camLobeShape() {
  const s = new THREE.Shape();
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.max(0, Math.cos(a));
    const r = 0.025 + 0.014 * Math.pow(c, 2.2);
    const x = r * Math.cos(a);
    const y = r * Math.sin(a);
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  return s;
}

function camGeometries(side) {
  const xFront = CHAIN_X[side] - bankCX(side);
  const pol = [cylAlongX(0.016, 0.62 - xFront, (0.62 + xFront) / 2, 0, 0, 12)];
  const lobe = camLobeShape();
  const LOBE_PH = [0, Math.PI, Math.PI / 2, (3 * Math.PI) / 2];
  for (let j = 0; j < 4; j++) {
    for (const v of [-1, 1]) {
      const x = (j - 1.5) * DIM.S + v * 0.05;
      const g = crease(alongX(ext(lobe, 0.022, { curve: 1 }), x - 0.011, x + 0.011), 0.7);
      g.rotateX(LOBE_PH[j] + (v > 0 ? 0.3 : 0) + side * 0.2);
      pol.push(g);
    }
  }
  for (let k = 0; k <= 4; k++) pol.push(cylAlongX(0.022, 0.032, (k - 2) * DIM.S, 0, 0, 14));
  const sp = gearShape(0.077, 26, 0.008);
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    sp.holes.push(circleHole(0.045 * Math.cos(a), 0.045 * Math.sin(a), 0.014));
  }
  const sprocket = [alongX(ext(sp, 0.012, { curve: 6 }), 0, 0)];
  sprocket[0].translate(xFront + 0.006, 0, 0);
  sprocket.push(cylAlongX(0.026, 0.03, xFront + 0.02, 0, 0, 20));
  return { cam: merge(pol), sprocket: merge(sprocket) };
}

export function buildHead(M, side, boltGeo) {
  const g = new THREE.Group();
  g.name = 'silindir-kapagi';
  const cx = bankCX(side);
  const len = BANK_LEN + 0.02;
  const { H0, H1 } = DIM;

  const sh = new THREE.Shape();
  sh.moveTo(-0.18, H0);
  sh.lineTo(0.18, H0);
  sh.lineTo(0.18, H1 - 0.025);
  sh.lineTo(0.163, H1);
  sh.lineTo(-0.163, H1);
  sh.lineTo(-0.18, H1 - 0.025);
  sh.closePath();
  const parts = [alongX(ext(sh, len, { bevel: 0.012, curve: 2 }), cx - len / 2, cx + len / 2)];

  const bolts = [];
  for (let j = 0; j < 4; j++) {
    const x = cylX(side, j);
    // egzoz (dış) ve emme (iç) port flanşları
    parts.push(xf(new RoundedBoxGeometry(0.12, 0.075, 0.022, 1, 0.008), [x, 0.606, 0.188]));
    parts.push(xf(new RoundedBoxGeometry(0.12, 0.075, 0.022, 1, 0.008), [x, 0.606, -0.188]));
    // buji kuyusu
    parts.push(xf(new THREE.CylinderGeometry(0.02, 0.024, 0.05, 16), [x, H1 + 0.012, 0]));
  }
  // eksantrik yatak kepleri
  for (let k = 0; k <= 4; k++) {
    const x = cylX(side, 0) - DIM.S / 2 + k * DIM.S + (k === 0 ? 0.03 : 0) - (k === 4 ? 0.03 : 0);
    for (const z of [DIM.CAM_P, -DIM.CAM_P]) {
      parts.push(xf(new RoundedBoxGeometry(0.036, 0.05, 0.068, 1, 0.006), [x, H1 + 0.025, z]));
      for (const dz of [0.026, -0.026]) bolts.push({ p: V(x, H1 + 0.05, z + dz), n: V(0, 1, 0) });
    }
  }
  g.add(mesh(boxUV(merge(parts), 1), M.castAlu, 'kapak-govdesi'));
  g.add(boltMesh(boltGeo, M.bolt, bolts));

  // eksantrik milleri (krankın yarı hızında döner)
  const geo = camGeometries(side);
  const cams = [];
  for (const z of [DIM.CAM_P, -DIM.CAM_P]) {
    const c = new THREE.Group();
    c.name = 'eksantrik';
    c.position.set(cx, DIM.CAM_Y, z);
    c.add(mesh(geo.cam, M.polished), mesh(geo.sprocket, M.darkSteel));
    g.add(c);
    cams.push(c);
  }
  return { group: g, cams, geos: [geo.cam, geo.sprocket] };
}

/* ---------------------------------------------------------- supap kapağı */
export function buildCover(M, side, boltGeo) {
  const g = new THREE.Group();
  g.name = 'supap-kapagi';
  const cx = bankCX(side);
  const len = BANK_LEN - 0.02;
  const { H1, H2, COVER_H: H } = DIM;

  const sh = new THREE.Shape();
  sh.moveTo(-0.178, H1);
  sh.lineTo(0.178, H1);
  sh.lineTo(0.178, H1 + 0.02);
  sh.lineTo(0.15, H1 + 0.024);
  sh.quadraticCurveTo(0.143, H1 + 0.092, 0.122, H1 + H);
  sh.lineTo(-0.122, H1 + H);
  sh.quadraticCurveTo(-0.143, H1 + 0.092, -0.15, H1 + 0.024);
  sh.lineTo(-0.178, H1 + 0.02);
  sh.closePath();
  const parts = [crease(alongX(ext(sh, len, { bevel: 0.02, seg: 3, curve: 8 }), cx - len / 2, cx + len / 2), 0.7)];
  // kanatçıklar (iç yarı)
  for (const z of [-0.06, -0.083, -0.106]) {
    parts.push(xf(new RoundedBoxGeometry(len * 0.8, 0.014, 0.008, 1, 0.003), [cx, H2 + 0.005, z]));
  }
  g.add(mesh(boxUV(merge(parts), 1), M.red, 'kapak-boyali'));

  // "APEX" kabartma plaka (dış yarı)
  const base = xf(new RoundedBoxGeometry(0.8, 0.008, 0.074, 2, 0.003), [cx, H2 + 0.003, 0.081]);
  g.add(mesh(base, M.polished, 'plaka-cerceve'));
  const plate = new THREE.PlaneGeometry(0.77, 0.064);
  plate.rotateX(-Math.PI / 2);
  plate.translate(cx, H2 + 0.0072, 0.081);
  if (side < 0) {
    // aynalı sıra: yazı dışarıdan bakana doğru okunsun
    const uv = plate.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  }
  g.add(mesh(plate, M.plaque, 'plaka-yazi'));

  if (side < 0) {
    // yağ doldurma kapağı
    const cap = merge([
      xf(new THREE.CylinderGeometry(0.034, 0.036, 0.022, 28), [cx - 0.5, H2 + 0.011, 0.08]),
      xf(new THREE.BoxGeometry(0.05, 0.012, 0.012), [cx - 0.5, H2 + 0.026, 0.08]),
    ]);
    g.add(mesh(cap, M.plastic, 'yag-kapagi'));
  }

  const bolts = [];
  for (const x of [-0.55, -0.33, -0.11, 0.11, 0.33, 0.55]) {
    for (const z of [0.164, -0.164]) bolts.push({ p: V(cx + x, H1 + 0.022, z), n: V(0, 1, 0) });
  }
  g.add(boltMesh(boltGeo, M.bolt, bolts));
  return { group: g, plaqueGeo: plate };
}

/* ---------------------------------------------------------------- bobinler */
export function buildCoils(M, side) {
  const g = new THREE.Group();
  g.name = 'bobinler';
  const { H2 } = DIM;
  const cx = bankCX(side);
  const body = [];
  const wires = [];
  const loomPts = [V(cx - 0.66, H2 + 0.03, -0.075)];
  for (let j = 0; j < 4; j++) {
    const x = cylX(side, j);
    body.push(xf(new RoundedBoxGeometry(0.062, 0.085, 0.052, 1, 0.009), [x, H2 + 0.034, 0]));
    body.push(xf(new RoundedBoxGeometry(0.03, 0.024, 0.03, 1, 0.004), [x, H2 + 0.056, -0.036]));
    body.push(xf(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 16, 1, true), [x, H2 + 0.004, 0]));
    loomPts.push(V(x - 0.08, H2 + 0.1, -0.062), V(x + 0.04, H2 + 0.098, -0.064));
    const drop = new THREE.CatmullRomCurve3([V(x + 0.02, H2 + 0.098, -0.064), V(x + 0.006, H2 + 0.09, -0.06), V(x, H2 + 0.066, -0.052)]);
    wires.push(new THREE.TubeGeometry(drop, 8, 0.0045, 6, false));
    wires.push(xf(new THREE.CylinderGeometry(0.0085, 0.0085, 0.014, 12), [x, H2 + 0.06, -0.053], [Math.PI / 2, 0, 0]));
  }
  loomPts.push(V(cx + 0.62, H2 + 0.05, -0.075));
  const loom = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(loomPts), 64, 0.0085, 7, false);
  g.add(mesh(merge(body), M.plastic, 'bobin'));
  g.add(mesh(loom, M.rubber, 'kablo-demeti'));
  g.add(mesh(merge(wires), M.amber, 'buji-kablolari'));
  return { group: g };
}

/* ---------------------------------------------------------- triger zinciri */
export function buildChains(M) {
  const g = new THREE.Group();
  g.name = 'triger-zinciri';
  const linkGeo = new THREE.BoxGeometry(0.013, 0.008, 0.0112);
  const chains = [];
  for (const side of SIDES) {
    const ex = bankPoint(side, 0, DIM.CAM_Y, DIM.CAM_P);
    const inn = bankPoint(side, 0, DIM.CAM_Y, -DIM.CAM_P);
    const crank = { c: [0, 0], r: 0.036 };
    const E = { c: [ex.z, ex.y], r: 0.072 };
    const I = { c: [inn.z, inn.y], r: 0.072 };
    const pl = polyline(loopPath(side > 0 ? [crank, E, I] : [crank, I, E], 0.0045, 0.005));
    const n = Math.round(pl.total / 0.0125);
    const im = new THREE.InstancedMesh(linkGeo, M.chain, n);
    im.name = 'zincir';
    chains.push({ im, pl, n, x: CHAIN_X[side] });
    g.add(im);
  }
  const P = new THREE.Vector2();
  const T = new THREE.Vector2();
  const X = new THREE.Vector3(1, 0, 0);
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const M4 = new THREE.Matrix4();
  function update(shift) {
    for (const c of chains) {
      const pitch = c.pl.total / c.n;
      for (let i = 0; i < c.n; i++) {
        c.pl.at(i * pitch + shift, P, T);
        Z.set(0, T.y, T.x);
        Y.set(0, T.x, -T.y);
        M4.makeBasis(X, Y, Z).setPosition(c.x, P.y, P.x);
        c.im.setMatrixAt(i, M4);
      }
      c.im.instanceMatrix.needsUpdate = true;
    }
  }
  update(0);
  for (const c of chains) {
    c.im.computeBoundingBox();
    c.im.computeBoundingSphere();
  }
  return { group: g, update, geos: [linkGeo] };
}
