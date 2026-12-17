// Ana sayfa: içerik katmanı + sabit 3D sahne + kaydırma koreografisi.
import { mountLayout, gsap, ScrollTrigger, getLenis } from '../shared/layout.js';
import '../home/home.css';
import { anaSayfaHTML, grafikEtkilesim } from '../home/content.js';
import { createLoader, createTach, createLabels } from '../home/hud.js';

const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
const dokunmatik = matchMedia('(pointer: coarse)').matches;
const darEkran = () => window.innerWidth <= 760;

document.body.classList.add('ana');
const loader = createLoader(document.getElementById('yukleme'));
loader.set(10);

document.getElementById('icerik').innerHTML = anaSayfaHTML();
mountLayout('home');
grafikEtkilesim(document);
getLenis()?.stop();
loader.set(26);

const bekle = () => new Promise((r) => { requestAnimationFrame(() => r()); setTimeout(r, 60); });

// --- sabitlenen bölümler (sıra önemli: yukarıdan aşağı)
const motorEl = document.getElementById('motor');
const motorPin = ScrollTrigger.create({
  trigger: motorEl, start: 'top top', end: () => '+=' + Math.round(window.innerHeight * 2.8),
  pin: true, pinSpacing: true, anticipatePin: 1,
});

let hikPin = null;
const mm = gsap.matchMedia();
mm.add('(min-width: 761px)', () => {
  const track = document.querySelector('.h-hik-track');
  const mesafe = () => Math.max(0, track.scrollWidth - window.innerWidth + 32);
  const tw = gsap.to(track, { x: () => -mesafe(), ease: 'none' });
  hikPin = ScrollTrigger.create({
    trigger: '#hikayeler', start: 'top top', end: () => '+=' + Math.max(window.innerHeight, mesafe()),
    pin: true, scrub: azHareket ? true : 0.6, animation: tw, invalidateOnRefresh: true,
  });
  return () => { hikPin = null; };
});

async function baslat() {
  let stage = null, story = null, kalite = null;
  try {
    const [{ createStage }, { createStory }, { createKalite }] = await Promise.all([import('../home/scene.js'), import('../home/story.js'), import('../home/kalite.js')]);
    loader.set(48);
    await bekle();
    stage = await createStage(document.getElementById('sahne'), { mobile: darEkran() || dokunmatik, reduced: azHareket });
    loader.set(72);
    story = createStory({
      stats: document.getElementById('rakamlar'),
      motorPin,
      kanallar: document.getElementById('kanallar'),
      hikPin: () => hikPin,
      hikayeler: document.getElementById('hikayeler'),
      arababul: document.getElementById('araba-bul'),
      markalar: document.getElementById('markalar'),
    }, { reduced: azHareket });
    await stage.compile(); // gölgelendiriciler, dokular, ısınma çizimi (bkz. scene.js)
    kalite = createKalite(stage);
    loader.set(90);
  } catch (err) {
    console.warn('3D sahne başlatılamadı, düz görünüm kullanılıyor.', err);
    document.body.classList.add('no3d');
    stage = null;
  }

  try { await document.fonts?.ready; } catch { /* yazı tipi beklenemedi */ }
  ScrollTrigger.refresh();
  story?.refresh();

  if (!stage) {
    window.__kalite = { kademe: null, neden: '3D sahne yok (no3d)' };
    await loader.done(); document.body.classList.add('basladi'); getLenis()?.start(); return;
  }

  // --- HUD ve etiketler
  const labels = stage.engine.labels || [];
  const tach = createTach(document.querySelector('.h-hud'));
  tach.setSteps(labels);
  const etiket = createLabels(document.getElementById('motor-etiketler'), labels);
  const hud = document.querySelector('.h-hud');
  const motorBas = document.querySelector('.h-motor-head');
  const merkez = { x: 0, y: 0, z: 0 };

  // --- açılış (araba yukarıdan iner)
  const intro = { lift: 3.6, pitch: -7, lights: 0, r: 1.5 };
  const tepede = window.scrollY < window.innerHeight * 0.5;
  if (azHareket || !tepede) Object.assign(intro, { lift: 0, pitch: 0, lights: 1, r: 0 });

  const dbg = {};
  // --- döngü
  let son = performance.now(), raf = 0;
  function kare(now) {
    raf = requestAnimationFrame(kare);
    tick(now);
    kalite.frame(now);
  }
  function tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - son) / 1000)); son = now;
    const st = story.update(dt);
    st.lift += intro.lift; st.pitch += intro.pitch; st.r += intro.r;
    st.lights *= intro.lights;
    if (dbg.override) Object.assign(st, dbg.override);
    // Yerleşim ölçümleri DOM'a yazmadan önce: yazıdan sonra okumak her karede zorunlu yerleşim hesabı yaptırır
    const { W, H } = stage.size;
    const etiketVar = labels.length > 0 && st.labels > 0.02;
    const minY = etiketVar ? motorBas.getBoundingClientRect().bottom + 14 : 0;
    const maxY = etiketVar ? hud.getBoundingClientRect().top - 12 : H;
    stage.apply(st, azHareket ? 0 : dt);
    stage.update(azHareket ? 0 : dt);
    stage.render();

    // HUD + etiketler
    hud.classList.toggle('acik', st.hud > 0.5);
    const S = story.S;
    const n = labels.length;
    const aktif = n ? Math.max(0, Math.min(n - 1, Math.floor(((S - 2.33) / (2.88 - 2.33)) * n))) : -1;
    if (st.hud > 0.02) tach.update(st.rpm, aktif, labels);
    if (n) {
      stage.project(stage.engineRoot, merkez);
      etiket.update({ project: stage.project, center: merkez, W, H, opacity: st.labels, active: aktif, minY, maxY });
    }
  }

  if (new URLSearchParams(location.search).has('debug')) window.__ana = Object.assign(dbg, { stage, story, intro, kalite, ScrollTrigger, frame: () => tick(performance.now()) });
  const tIlk = performance.now();
  tick(performance.now()); // ilk gerçek kare (doğru ışık düzeni ve kamera) yükleme ekranının altında
  stage.isinma.ilkKareMs = Math.round(performance.now() - tIlk);
  loader.set(100);
  await loader.done();
  document.body.classList.add('basladi');
  getLenis()?.start();
  son = performance.now();
  raf = requestAnimationFrame(kare);

  if (!(azHareket || !tepede)) {
    const tl = gsap.timeline({ delay: 0.1 });
    tl.to(intro, { lift: 0, duration: 2.1, ease: 'power3.out' }, 0)
      .to(intro, { pitch: 0, duration: 1.5, ease: 'power2.inOut' }, 0.55)
      .to(intro, { r: 0, duration: 3, ease: 'power2.out' }, 0)
      .add(() => stage.car.bump(0.6), 1.45)
      .to(intro, { keyframes: { lights: [0, 0.75, 0.08, 1, 0.35, 1] }, duration: 0.75, ease: 'none' }, 1.65);
  }

  // --- olaylar
  addEventListener('resize', () => stage.resize());
  if (!dokunmatik && !azHareket) {
    addEventListener('pointermove', (e) => {
      stage.setMouse((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    }, { passive: true });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; kalite.sifirla(); }
    else if (!raf) { son = performance.now(); raf = requestAnimationFrame(kare); }
  });
}

baslat();
