// Kaydırma koreografisi. Sayfadaki çapa noktaları (ScrollTrigger konumları) kaydırmayı
// tek bir "hikâye zamanı" S'ye çevirir; S üzerindeki anahtar karelerden sahne durumu üretilir.
// Böylece aynı özelliği süren çakışan tween'ler olmaz, hızlı kaydırmada da durum tutarlıdır.
import { ScrollTrigger } from '../shared/layout.js';
import { ENGINE_Y } from './scene.js';

const BASE = {
  tx: 0, ty: 0.55, tz: 0, r: 9.0, az: 0, el: 7, fov: 30,
  sx: 0.21, sy: 0.02, msx: 0, msy: -0.34,
  platY: 0, yaw: -124, lift: 0, pitch: 0,
  lights: 1, beams: 0, spin: 0, speed: 0.1, streak: 0,
  ey: ENGINE_Y - 7, es: 0, explode: 0, rpm: 800, engYaw: -32,
  shaft: 0.25, cones: 1, labels: 0, hud: 0,
};

// [S, değişenler] — her anahtar bir öncekinden miras alır
const KEYS = [
  [0, {}],
  [1, { r: 8.7, az: -6, el: 11, ty: 0.58, sx: 0.2, sy: 0.0, msy: -0.2, yaw: 38, cones: 0.55, speed: 0.06 }],
  [2.0, { r: 7.6, el: 9, az: -4, sx: 0, sy: 0, msy: 0, yaw: 64, shaft: 0.6 }],
  [2.17, { ty: -3.3, r: 6.4, el: 3, platY: -5.2, yaw: 92, shaft: 1, cones: 0.15, ey: ENGINE_Y - 5.5, es: 1, sx: 0.12 }],
  [2.3, { ty: ENGINE_Y + 0.12, r: 6.5, el: 7, az: 30, platY: -17.5, ey: ENGINE_Y, cones: 0, hud: 1, rpm: 900, sx: 0.2 }],
  [2.36, { labels: 1, explode: 0, rpm: 1400, az: 24 }],
  [2.62, { explode: 1, az: 4, rpm: 4300, engYaw: -18 }],
  [2.86, { explode: 0, az: -16, rpm: 6600, engYaw: -6 }],
  [2.93, { rpm: 7000, az: -20, labels: 0 }],
  [3.0, { es: 0.3, ey: ENGINE_Y + 1.4, ty: ENGINE_Y + 1.9, hud: 0, rpm: 7000 }],
  [3.5, { ty: -0.6, r: 7.4, az: 0, el: 4, platY: -0.7, es: 0, yaw: 0, spin: 4, shaft: 0.4, sx: 0 }],
  [4.0, { ty: 0.5, r: 8.6, az: 0, el: 3.5, sx: 0, sy: 0.2, msy: 0.22, platY: 0, yaw: 0, spin: 9, speed: 1, streak: 1, shaft: 0.2, cones: 0.25 }],
  [5.0, { r: 9.4, az: 20, el: 2.6, sy: -0.3, msy: -0.3, streak: 0.6 }],
  [6.0, { r: 9.0, az: -24, el: 5, sy: -0.28, msy: -0.3 }],
  [7.0, { yaw: -128, spin: 0, speed: 0.04, streak: 0, beams: 1, lights: 1.25, r: 8.6, az: 2, el: 5, sx: 0.25, sy: 0.02, msx: 0, msy: -0.22, cones: 0.12 }],
  [8.0, { r: 10.5, el: 19, az: -10, sx: 0, sy: 0.08, msy: 0.05, beams: 0.35, lights: 0.95, yaw: -176, cones: 0.8, speed: 0.12 }],
];

const PROPS = Object.keys(BASE);
const FRAMES = (() => {
  let cur = { ...BASE };
  return KEYS.map(([s, o]) => { cur = { ...cur, ...o }; return { s, v: { ...cur } }; });
})();

const ease = (t) => t * t * (3 - 2 * t);

export function sampleStory(S, out = {}) {
  const F = FRAMES;
  if (S <= F[0].s) { Object.assign(out, F[0].v); return out; }
  if (S >= F[F.length - 1].s) { Object.assign(out, F[F.length - 1].v); return out; }
  let k = 0; while (S > F[k + 1].s) k++;
  const a = F[k], b = F[k + 1];
  const t = ease((S - a.s) / (b.s - a.s));
  for (const p of PROPS) out[p] = a.v[p] + (b.v[p] - a.v[p]) * t;
  return out;
}

// el: { stats, motorPin (ScrollTrigger), kanallar, hikPin (ScrollTrigger | null), hikayeler, arababul, markalar }
export function createStory(el, { reduced = false } = {}) {
  const mk = (trigger, start) => ScrollTrigger.create({ trigger, start });
  const aStats = mk(el.stats, 'top 32%');
  const aKan = mk(el.kanallar, 'top 42%');
  const aHik0 = mk(el.hikayeler, 'top 55%');
  const aHik1 = mk(el.hikayeler, 'bottom 55%');
  const aAb = mk(el.arababul, 'center 55%');
  const aMk = mk(el.markalar, 'center 62%');
  const anchors = () => {
    const hp = typeof el.hikPin === 'function' ? el.hikPin() : el.hikPin;
    const A = [
      0,
      aStats.start,
      el.motorPin.start,
      el.motorPin.end,
      aKan.start,
      hp ? hp.start : aHik0.start,
      hp ? hp.end : aHik1.start,
      aAb.start,
      aMk.start,
    ];
    for (let i = 1; i < A.length; i++) if (!(A[i] > A[i - 1])) A[i] = A[i - 1] + 1;
    return A;
  };
  let A = anchors();
  ScrollTrigger.addEventListener('refresh', () => { A = anchors(); });

  let Sd = null;
  const state = { ...BASE };

  function storyTime(y) {
    if (y <= A[0]) return 0;
    for (let i = 0; i < A.length - 1; i++) if (y < A[i + 1]) return i + (y - A[i]) / (A[i + 1] - A[i]);
    return A.length - 1;
  }

  return {
    get S() { return Sd ?? 0; },
    // Motor bölümündeki ilerleme (0..1), aşama tespiti için
    motorProgress() { return Math.max(0, Math.min(1, (this.S - 2) / 1)); },
    update(dt) {
      const S = storyTime(window.scrollY);
      if (Sd === null || reduced || this.snap) Sd = S;
      else Sd += (S - Sd) * (1 - Math.exp(-dt * 6.5));
      return sampleStory(Sd, state);
    },
    refresh() { A = anchors(); },
  };
}
