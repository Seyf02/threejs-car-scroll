// Ana sayfa: prosedürel V8 motor modülü (Three.js).
// Sözleşme:
//   const e = createEngine();
//   e.group      THREE.Group, orijinde ortalı, x ekseninde ~2,2 birim, y yukarı (ön = −x)
//   e.labels     [{ id, text, sub, anchor: THREE.Object3D }]
//   e.setExplode(t)  0 = birleşik, 1 = tam patlatılmış görünüm
//   e.setRPM(rpm)    600..7500
//   e.update(dt)     saniye
//   e.dispose()
// Işık, sahne, kamera ve ortam yansıması (PMREM) ana sahnededir; burada yalnız grup ve malzemeler var.
import * as THREE from 'three';
import { DIM, SIDES, BANK_ANGLE, cylX, bankCX, bankPoint, bankFrame, boltGeometry, V } from './engine-geo.js';
import { createMaterials } from './engine-materials.js';
import {
  buildBlock, buildCrank, CRANK_PHASE, rodGeometry, pistonGeometries, buildHead, buildCover, buildCoils, buildChains,
} from './engine-core.js';
import {
  buildIntake, buildChargePipe, buildExhaust, buildRearPipes, buildTurbo, buildTimingCover, buildPulleys,
  buildAlternator, buildAC, buildFlywheel, buildOilPan, buildOilFilter, FILTER_DIR,
} from './engine-ancillary.js';

const TARGET_LEN = 2.2;
const VIS = 0.035; // görsel hız ölçeği: 7500 dev/dk → ~4,4 tur/sn (stroboskop olmasın)
const RPM_MIN = 600;
const RPM_MAX = 7500;
const SPAN = 0.6; // her parçanın patlama süresi (t biriminde)

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// mats: önceden üretilmiş malzemeler (sahne kurulumu doku üretimini ayrı bir görevde yapabilsin diye)
export function createEngine(mats = createMaterials()) {
  const { M, textures } = mats;
  const boltGeo = boltGeometry();

  const group = new THREE.Group();
  group.name = 'V8-motor';
  const root = new THREE.Group();
  root.name = 'motor-kok';
  group.add(root);

  const explodables = [];
  const addPart = (obj, dir, dist, delay, parent = root) => {
    parent.add(obj);
    explodables.push({ obj, dir: dir.clone().normalize(), dist, delay, base: obj.position.clone() });
  };

  /* ---- sabit gövde ---- */
  const block = buildBlock(M, boltGeo);
  root.add(block.group);

  /* ---- dönen grup: krank, biyeller, pistonlar ---- */
  const crank = buildCrank(M);
  root.add(crank.group);
  const rodGeo = rodGeometry();
  const pg = pistonGeometries();
  const cyl = [];
  for (const side of SIDES) {
    for (let j = 0; j < 4; j++) {
      const x = cylX(side, j);
      const piston = new THREE.Group();
      piston.name = `piston-${side > 0 ? 'R' : 'L'}${j + 1}`;
      piston.add(new THREE.Mesh(pg.body, M.piston), new THREE.Mesh(pg.rings, M.ring), new THREE.Mesh(pg.pin, M.polished));
      piston.position.x = x;
      piston.rotation.x = side * BANK_ANGLE;
      const rod = new THREE.Mesh(rodGeo, M.steel);
      rod.name = `biyel-${side > 0 ? 'R' : 'L'}${j + 1}`;
      rod.position.x = x;
      root.add(piston, rod);
      cyl.push({ beta: side * BANK_ANGLE, piston, rod, phase: CRANK_PHASE[j] });
    }
  }

  /* ---- sıralar: silindir kapağı, supap kapağı, bobinler (sıra ekseninde ayrılır) ---- */
  const cams = [];
  const covers = {};
  const up = V(0, 1, 0);
  for (const side of SIDES) {
    const frame = bankFrame(side, side > 0 ? 'sag-sira' : 'sol-sira');
    root.add(frame);
    const head = buildHead(M, side, boltGeo);
    addPart(head.group, up, 0.3, 0.2, frame);
    head.cams.forEach((c, i) => cams.push({ obj: c, sign: side, off: i * 0.6 + (side > 0 ? 0 : 0.9) }));
    const cover = buildCover(M, side, boltGeo);
    addPart(cover.group, up, 0.6, 0.26, frame);
    covers[side] = cover;
    const coils = buildCoils(M, side);
    addPart(coils.group, up, 0.84, 0.3, frame);
  }

  /* ---- yardımcılar ---- */
  const intake = buildIntake(M, boltGeo);
  addPart(intake.group, V(0, 1, 0), 0.62, 0.34);
  const charge = buildChargePipe(M);
  addPart(charge.group, V(0, 0.45, 1), 0.62, 0.38);
  const exh = {};
  for (const side of SIDES) {
    exh[side] = buildExhaust(M, side, boltGeo);
    addPart(exh[side].group, V(0, -0.35, side), 0.44, 0.16);
  }
  const rear = buildRearPipes(M);
  addPart(rear.group, V(1, -0.5, 0), 0.34, 0.12);
  const turbo = buildTurbo(M);
  addPart(turbo.group, V(0.6, 0.35, 0.75), 0.52, 0.24);
  const tcover = buildTimingCover(M, boltGeo);
  addPart(tcover.group, V(-1, 0, 0), 0.36, 0.1);
  const chains = buildChains(M);
  addPart(chains.group, V(-1, 0, 0), 0.16, 0.16);
  const pulleys = buildPulleys(M);
  addPart(pulleys.group, V(-1, 0, 0), 0.64, 0.02);
  const alt = buildAlternator(M);
  addPart(alt.group, V(-1, 0.15, 0.55), 0.56, 0.06);
  const ac = buildAC(M);
  addPart(ac.group, V(-1, 0.1, -0.55), 0.52, 0.06);
  const flywheel = buildFlywheel(M);
  addPart(flywheel.group, V(1, 0, 0), 0.3, 0.05);
  const pan = buildOilPan(M, boltGeo);
  addPart(pan.group, V(0, -1, 0), 0.42, 0);
  const filter = buildOilFilter(M);
  addPart(filter.group, FILTER_DIR, 0.3, 0.04);

  /* ---- etiket noktaları ---- */
  const anchor = (parent, pos) => {
    const o = new THREE.Object3D();
    o.position.copy(pos);
    parent.add(o);
    return o;
  };
  const labels = [
    { id: 'supap-kapagi', text: 'Fikir', sub: 'Her bölüm bir iddiayla açılır', anchor: anchor(covers[1].group, V(bankCX(1) - 0.1, DIM.H2 + 0.02, 0.08)) },
    { id: 'emme-manifoldu', text: 'Araştırma', sub: 'Kaynak, test, liste fiyatı', anchor: anchor(intake.group, V(-0.12, 0.775, 0)) },
    { id: 'pistonlar', text: 'Senaryo', sub: 'Kanca, merak, cevap', anchor: anchor(root, bankPoint(1, cylX(1, 1), 0.47, 0)) },
    { id: 'turbo', text: 'Görsel', sub: 'Yapay zekâyla üretim', anchor: turbo.anchor },
    { id: 'krank-mili', text: 'Kurgu', sub: 'Ritim, altyazı, ses', anchor: anchor(root, V(0.155, -0.06, 0)) },
    { id: 'egzoz', text: 'Yayın', sub: 'Her gün, iki platformda', anchor: anchor(exh[1].group, exh[1].anchor) },
  ];

  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  /* ---- ortala ve ölçekle (birleşik hâlde) ---- */
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const k = TARGET_LEN / size.x;
  root.scale.setScalar(k);
  root.position.copy(center).multiplyScalar(-k);

  /* ---- durum ---- */
  let theta = 0;
  let rpm = 900;
  let targetRpm = 900;
  let turboAngle = 0;
  let explodeT = 0;
  const { R, L } = DIM;

  function kinematics() {
    crank.group.rotation.x = theta;
    flywheel.group.rotation.x = theta;
    for (const c of cyl) {
      const a = theta + c.phase;
      const cy = R * Math.cos(a);
      const cz = R * Math.sin(a);
      const rel = a - c.beta;
      const w = R * Math.sin(rel);
      const s = R * Math.cos(rel) + Math.sqrt(L * L - w * w);
      const py = s * Math.cos(c.beta);
      const pz = s * Math.sin(c.beta);
      c.piston.position.y = py;
      c.piston.position.z = pz;
      c.rod.position.y = cy;
      c.rod.position.z = cz;
      c.rod.rotation.x = Math.atan2(pz - cz, py - cy);
    }
    // eksantrikler krankın yarı hızında (sol sıra aynalı çerçevede → işaret ters)
    for (const c of cams) c.obj.rotation.x = c.sign * theta * 0.5 + c.off;
    for (const p of pulleys.spin) p.obj.rotation.x = theta * p.ratio;
    alt.rotor.rotation.x = theta * alt.ratio;
    ac.rotor.rotation.x = theta * ac.ratio;
    chains.update(-theta * 0.036);
    turbo.wheel.rotation.z = turboAngle;
  }

  function setExplode(t) {
    explodeT = clamp01(Number(t) || 0);
    for (const p of explodables) {
      const e = easeInOut(clamp01((explodeT - p.delay) / SPAN));
      p.obj.position.copy(p.base).addScaledVector(p.dir, p.dist * e);
    }
    // blok röntgen gibi saydamlaşır: içteki krank ve pistonlar görünür
    const x = clamp01((explodeT - 0.12) / 0.45);
    const xr = x * x * (3 - 2 * x);
    M.block.opacity = 1 - 0.8 * xr;
    M.block.depthWrite = M.block.opacity > 0.97;
  }

  function setRPM(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    targetRpm = Math.min(RPM_MAX, Math.max(RPM_MIN, n));
  }

  function update(dt) {
    dt = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    rpm += (targetRpm - rpm) * (1 - Math.exp(-dt * 2.5));
    theta += (rpm / 60) * Math.PI * 2 * VIS * dt;
    turboAngle += dt * (5 + 30 * ((rpm - RPM_MIN) / (RPM_MAX - RPM_MIN)));
    kinematics();
  }

  function dispose() {
    const geos = new Set();
    group.traverse((o) => {
      if (o.geometry) geos.add(o.geometry);
      if (o.isInstancedMesh) o.dispose();
    });
    geos.forEach((g) => g.dispose());
    boltGeo.dispose();
    Object.values(M).forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
    if (group.parent) group.parent.remove(group);
    root.clear();
    explodables.length = 0;
  }

  setExplode(0);
  kinematics();

  return {
    group,
    labels,
    setExplode,
    setRPM,
    update,
    dispose,
    get rpm() {
      return rpm;
    },
    get explode() {
      return explodeT;
    },
  };
}
