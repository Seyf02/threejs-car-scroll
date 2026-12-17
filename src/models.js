// models.html?model=car veya models.html?model=engine
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCar } from './home/car.js';
import { createEngine } from './home/engine.js';

const canvas = document.querySelector('canvas');
const engine = new URLSearchParams(location.search).get('model') === 'engine';
canvas.setAttribute('aria-label', engine ? 'V8 motor' : 'Spor otomobil');

if (canvas.getContext('webgl2')) {
  renderModel();
} else {
  const note = document.createElement('p');
  note.textContent = '3D model için WebGL 2 desteği gerekiyor.';
  canvas.replaceWith(note);
}

function renderModel() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  room.dispose();
  pmrem.dispose();

  const model = engine ? createEngine() : createCar({ quality: 'high' });
  scene.add(model.group);
  if (engine) {
    model.setRPM(1400);
    model.setExplode(0.28);
  } else {
    model.setLights(1);
  }
  const camera = new THREE.PerspectiveCamera(34, 1, 0.05, 100);
  const target = new THREE.Vector3(0, engine ? 0.15 : 0.65, 0);
  const direction = new THREE.Vector3(engine ? -1 : 0.8, engine ? 0.65 : 0.3, 1).normalize();

  function resize() {
    const w = Math.max(canvas.clientWidth, 1);
    const h = Math.max(canvas.clientHeight, 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const distance = engine ? Math.max(5.5, 5.8 / camera.aspect) : Math.max(6.3, 9.2 / camera.aspect);
    camera.position.copy(target).addScaledVector(direction, distance);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();

  let last = performance.now();
  let raf = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = true;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    model.group.rotation.y += dt * 0.2;
    model.update(dt);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(frame);
  }
  function sync() {
    cancelAnimationFrame(raf);
    if (visible && !document.hidden && !reduce.matches) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(canvas);
  reduce.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
}
