// Ana sayfa 3D sahnesi: sabit tam ekran tuval, yansımalı döner platform, kuyu (motor bölümü),
// zemin hız çizgileri, tavan hüzmeleri, bloom. Durum her karede apply(st) ile verilir.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { createCar } from './car.js';
import { createEngine } from './engine.js';
import { createMaterials as createEngineMaterials } from './engine-materials.js';

export const ENGINE_Y = -9.6;
const PR = 3.3;               // platform yarıçapı
const SHAFT_DEPTH = 34;
const BG = 0x07080b;
const DEG = Math.PI / 180;

// ---------------------------------------------------------------- ortam (yansımalar)
function buildEnvironment(renderer) {
  const env = new RoomEnvironment();
  // Tepedeki güçlü alan ışığını kıs: tavan ve arka cam yansıması bloom'da patlamasın
  env.traverse((o) => { if (o.isMesh && o.material?.isMeshBasicMaterial && o.position.y > 19) o.material.color.multiplyScalar(0.3); });
  const box = new THREE.BoxGeometry();
  const strip = (color, intensity, pos, scale) => {
    const m = new THREE.Mesh(box, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) }));
    m.position.set(...pos); m.scale.set(...scale); env.add(m); return m;
  };
  // Boya üzerinde uzun çizgi yansımaları için tavan şeritleri + sıcak/soğuk kenar ışıkları
  strip(0xffffff, 16, [0, 23, -2.2], [26, 0.12, 0.5]);
  strip(0xffffff, 16, [0, 23, 2.2], [26, 0.12, 0.5]);
  strip(0xff5a36, 9, [-14.5, 6, -6], [0.1, 3, 9]);
  strip(0x7fd6ff, 6, [14.5, 5, 6], [0.1, 2.5, 8]);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  env.traverse((o) => { if (o.isMesh && o.material !== undefined && o.geometry === box) o.material.dispose(); });
  env.dispose(); pmrem.dispose(); box.dispose();
  return tex;
}

// ---------------------------------------------------------------- dokular
function floorTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#16181d'; g.fillRect(0, 0, 512, 512);
  // ince beton dokusu
  const img = g.getImageData(0, 0, 512, 512);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 10;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(255,255,255,0.07)'; g.lineWidth = 2;
  g.strokeRect(1, 1, 510, 510);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(14, 14);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

// ---------------------------------------------------------------- yansıtıcı platform gölgelendiricisi
const PlatformShader = {
  name: 'PlatformReflector',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uStrength: { value: 0.55 }, uRadius: { value: PR }, uBlur: { value: 0.0035 },
  },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec2 vP;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vP = position.xy;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 color; uniform sampler2D tDiffuse;
    uniform float uStrength; uniform float uRadius; uniform float uBlur;
    varying vec4 vUv; varying vec2 vP;
    #include <logdepthbuf_pars_fragment>
    void main() {
      #include <logdepthbuf_fragment>
      float b = uBlur * vUv.w;
      vec3 r = texture2DProj(tDiffuse, vUv).rgb * 0.36;
      r += texture2DProj(tDiffuse, vUv + vec4( b, 0.0, 0.0, 0.0)).rgb * 0.16;
      r += texture2DProj(tDiffuse, vUv + vec4(-b, 0.0, 0.0, 0.0)).rgb * 0.16;
      r += texture2DProj(tDiffuse, vUv + vec4(0.0,  b, 0.0, 0.0)).rgb * 0.16;
      r += texture2DProj(tDiffuse, vUv + vec4(0.0, -b, 0.0, 0.0)).rgb * 0.16;
      float d = length(vP) / uRadius;
      float rings = 0.82 + 0.18 * smoothstep(0.0, 0.08, abs(fract(d * 9.0) - 0.5));
      float fade = 1.0 - smoothstep(0.55, 1.0, d) * 0.65;
      vec3 base = color * (0.75 + 0.25 * (1.0 - d));
      gl_FragColor = vec4(base + r * uStrength * fade * rings, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// ---------------------------------------------------------------- katkılı ışık konisi
function coneMaterial(color, strength) {
  return new THREE.ShaderMaterial({
    // forceSinglePass: katkılı karışımda arka/ön yüz sırası sonucu değiştirmez; tek çizim, her karede program araması yok
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { uI: { value: 1 }, uColor: { value: new THREE.Color(color) }, uS: { value: strength } },
    vertexShader: /* glsl */`
      varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){ vA = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0);
        vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */`
      uniform float uI; uniform float uS; uniform vec3 uColor; varying float vA; varying vec3 vN; varying vec3 vV;
      void main(){ float e = pow(abs(dot(vN, vV)), 2.0); float a = smoothstep(0.0, 0.7, vA) * smoothstep(1.0, 0.85, vA);
        gl_FragColor = vec4(uColor * e * a * uI * uS, 1.0); }`,
  });
}

// ---------------------------------------------------------------- zemin hız çizgileri
function streakFloorMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOff: { value: 0 }, uI: { value: 0 }, uWarm: { value: new THREE.Color(0xff4d2e) }, uCool: { value: new THREE.Color(0xbfd8ff) } },
    vertexShader: /* glsl */`
      varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */`
      uniform float uOff; uniform float uI; uniform vec3 uWarm; uniform vec3 uCool; varying vec2 vP;
      float h1(float n){ return fract(sin(n * 91.345) * 43758.5453); }
      void main(){
        float lanes = 5.0;
        float L = floor(vP.y * lanes);
        float w = fract(vP.y * lanes);
        float hr = h1(L);
        float line = 1.0 - smoothstep(0.0, 0.07 + 0.05 * hr, abs(w - 0.5));
        float x = vP.x * (0.045 + 0.03 * hr) + uOff * (0.35 + 0.5 * hr) + hr * 17.0;
        float s = fract(x);
        float streak = smoothstep(0.0, 0.55, s) * (1.0 - smoothstep(0.55, 0.6, s));
        float on = step(0.42, h1(L + 3.7));
        float r = length(vP);
        float fade = (1.0 - smoothstep(5.0, 15.0, r)) * (0.35 + 0.65 * smoothstep(2.6, 3.6, r));
        vec3 col = mix(uCool, uWarm, step(0.72, hr));
        gl_FragColor = vec4(col * line * streak * on * fade * uI * 1.6, 1.0);
      }`,
  });
}

// ================================================================= createStage
// Kurulum aşamalara bölünür ve aşamalar arasında tarayıcıya nefes aldırılır (tek görev ~150 ms'yi aşmasın).
export async function createStage(canvas, { mobile = false, reduced = false } = {}) {
  // ön hazırlık / kurulum süre kaydı (ölçüm için; stage.isinma)
  const isinmaKaydi = { toplamMs: 0, adimlar: {} };
  const nefes = () => (globalThis.scheduler?.yield ? globalThis.scheduler.yield() : new Promise((r) => setTimeout(r, 0)));
  function kaydet(adim, ms, is) {
    const a = isinmaKaydi.adimlar[adim] ??= { basMs: Math.round(performance.now() - ms), toplamMs: 0, enUzunMs: 0, dilim: 0, is: 0 };
    a.toplamMs = +(a.toplamMs + ms).toFixed(1); a.enUzunMs = Math.max(a.enUzunMs, +ms.toFixed(1)); a.dilim++; a.is += is;
  }
  let tAsama = performance.now();
  const asamaBitti = async (adim) => { kaydet(adim, performance.now() - tAsama, 1); await nefes(); tAsama = performance.now(); };

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  // Kalite ayarları. Q0 bugünkü (tam) görüntüdür; uyarlanabilir kalite setQuality(k) ile kademe kademe düşürür.
  //   dpr: piksel oranı · refl: yansıma hedefi / tuval oranı · bloomRes: bloom hedefi / tuval oranı
  //   samples: ara tampon MSAA örneği · bloom: bloom açık mı
  const baseDpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.3 : 1.75);
  const Q0 = { dpr: baseDpr, refl: 0.5, bloomRes: mobile ? 0.35 : 0.5, samples: mobile ? 0 : 4, bloom: true };
  // Sıra ölçüme göre (Intel UHD, 1280×960): MSAA 4→2 görüntüyü neredeyse hiç değiştirmeden ~%30 kazandırır,
  // bu yüzden piksel oranından önce gelir. Ayarı değiştirmeyen kademe atlanır (ör. mobilde MSAA zaten 0).
  const KADEME = [
    {},                                                    // 0: tam kalite (bugünkü görüntü)
    { samples: Math.min(Q0.samples, 2) },                  // 1: MSAA 4 → 2
    { dpr: Math.min(baseDpr, 1.0) },                       // 2: piksel oranı en çok 1
    { dpr: Math.min(baseDpr, 0.85) },                      // 3: piksel oranı en çok 0,85
    { refl: 0.25, bloomRes: mobile ? 0.25 : 0.35 },        // 4: yansıma ve bloom hedefleri yarıya/0,7'ye
    { bloom: false },                                      // 5: bloom kapalı
  ];
  const qualityAt = (k) => { const q = { ...Q0 }; for (let i = 1; i <= k; i++) Object.assign(q, KADEME[i]); return q; };
  const Q = { ...Q0 };
  let kademe = 0;
  renderer.setPixelRatio(Q.dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, 0.042);
  scene.environment = buildEnvironment(renderer);
  scene.environmentIntensity = 0.7;
  await asamaBitti('kurulum-ortam');

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 140);

  // --- ışıklar (odak noktasını izleyen düzen)
  const rig = new THREE.Group(); scene.add(rig);
  const key = new THREE.DirectionalLight(0xffffff, 0.7); key.position.set(4, 9, 6);
  const keyT = new THREE.Object3D(); rig.add(keyT); key.target = keyT; rig.add(key);
  // Kenar ışıkları: speküler noktası olmasın diye geniş, yumuşak yarım küre ışığı
  const hemi = new THREE.HemisphereLight(0x6fa8d6, 0x2a0a05, 0.35); rig.add(hemi);

  // --- platform (döner tabla + araba)
  const platform = new THREE.Group(); scene.add(platform);
  const turn = new THREE.Group(); platform.add(turn);
  let reflector = null;
  const discGeo = new THREE.CircleGeometry(PR, 96);
  if (!mobile) {
    reflector = new Reflector(discGeo, { clipBias: 0.003, textureWidth: 512, textureHeight: 512, color: 0x0a0b0e, shader: PlatformShader, multisample: 0 });
    reflector.rotation.x = -Math.PI / 2;
    turn.add(reflector);
  } else {
    const disc = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ color: 0x0b0d11, metalness: 0.7, roughness: 0.26 }));
    disc.rotation.x = -Math.PI / 2; turn.add(disc);
  }
  const accent = new THREE.Color(0xff4d2e);
  const ringMat = new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(3.2), toneMapped: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(PR - 0.012, PR + 0.03, 160), ringMat);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003; platform.add(ring);
  const innerRing = new THREE.Mesh(new THREE.RingGeometry(PR - 0.32, PR - 0.31, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(0.22), toneMapped: false }));
  innerRing.rotation.x = -Math.PI / 2; innerRing.position.y = 0.002; turn.add(innerRing);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x0e1014, metalness: 0.8, roughness: 0.35 });
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(PR + 0.03, PR + 0.03, 0.4, 96, 1, true), wallMat);
  wall.position.y = -0.2; platform.add(wall);
  const under = new THREE.Mesh(new THREE.CircleGeometry(PR + 0.03, 64), wallMat);
  under.rotation.x = Math.PI / 2; under.position.y = -0.4; platform.add(under);
  const lowRing = new THREE.Mesh(new THREE.TorusGeometry(PR + 0.035, 0.012, 6, 160), new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(2.2), toneMapped: false }));
  lowRing.rotation.x = Math.PI / 2; lowRing.position.y = -0.38; platform.add(lowRing);

  await asamaBitti('kurulum-platform');
  const car = createCar({ quality: mobile ? 'low' : 'high' });
  turn.add(car.group);
  turn.add(car.shadow);
  await asamaBitti('kurulum-araba');

  // --- dış zemin (kuyu ağzı açık)
  const floorTex = floorTexture();
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x8c919c, map: floorTex, metalness: 0.45, roughness: 0.5 });
  const floor = new THREE.Mesh(new THREE.RingGeometry(PR + 0.05, 46, 128, 1), floorMat);
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const lip = new THREE.Mesh(new THREE.RingGeometry(PR + 0.05, PR + 0.075, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(0.35), toneMapped: false }));
  lip.rotation.x = -Math.PI / 2; lip.position.y = 0.002; scene.add(lip);

  // --- kuyu (motor bölümü)
  const shaft = new THREE.Group(); scene.add(shaft);
  const shaftWall = new THREE.Mesh(
    new THREE.CylinderGeometry(PR + 0.06, PR + 0.06, SHAFT_DEPTH, 72, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x0b0d10, metalness: 0.75, roughness: 0.42, side: THREE.BackSide })
  );
  shaftWall.position.y = -SHAFT_DEPTH / 2; shaft.add(shaftWall);
  const ringGeo = new THREE.TorusGeometry(PR + 0.02, 0.014, 6, 120, Math.PI * 2 - 1.9);
  ringGeo.rotateZ(Math.PI / 2 + 0.95); ringGeo.rotateX(Math.PI / 2);
  const shaftRingMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const NRINGS = 16;
  const rings = new THREE.InstancedMesh(ringGeo, shaftRingMat, NRINGS);
  const tmpO = new THREE.Object3D(), tmpC = new THREE.Color();
  for (let k = 0; k < NRINGS; k++) {
    tmpO.position.set(0, -0.9 - k * 2.05, 0); tmpO.updateMatrix();
    rings.setMatrixAt(k, tmpO.matrix);
    rings.setColorAt(k, k % 3 === 1 ? tmpC.set(0xff4d2e) : tmpC.set(0xdfe8ff));
  }
  shaft.add(rings);
  const railGeo = new THREE.BoxGeometry(0.05, SHAFT_DEPTH, 0.09);
  const railMat = new THREE.MeshStandardMaterial({ color: 0x1a1d23, metalness: 0.9, roughness: 0.3 });
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + 0.2;
    if (Math.cos(a) > 0.6 && Math.abs(Math.sin(a)) < 0.6) continue;
    const r = new THREE.Mesh(railGeo, railMat);
    r.position.set(Math.sin(a) * (PR - 0.0), -SHAFT_DEPTH / 2, Math.cos(a) * (PR - 0.0));
    r.rotation.y = a; shaft.add(r);
  }
  // motor kaidesi
  const ped = new THREE.Group(); ped.position.y = ENGINE_Y - 0.95; shaft.add(ped);
  const pedDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.7, 0.16, 64), new THREE.MeshStandardMaterial({ color: 0x101217, metalness: 0.8, roughness: 0.3 }));
  ped.add(pedDisc);
  const pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.012, 6, 120), new THREE.MeshBasicMaterial({ color: accent.clone().multiplyScalar(3), toneMapped: false }));
  pedRing.rotation.x = Math.PI / 2; pedRing.position.y = 0.085; ped.add(pedRing);

  // --- motor
  await asamaBitti('kurulum-zemin-kuyu');
  const engineRoot = new THREE.Group(); engineRoot.position.y = ENGINE_Y; scene.add(engineRoot);
  const motorMalzeme = createEngineMaterials(); // kodla üretilen dokular (ayrı görev)
  await asamaBitti('kurulum-motor-doku');
  const engine = createEngine(motorMalzeme);
  engineRoot.add(engine.group);
  const engLight = new THREE.PointLight(0xffd2b0, 14, 9, 1.6); engLight.position.set(1.8, 2.2, 2.6); engineRoot.add(engLight);
  const engLight2 = new THREE.PointLight(0x6fd3ff, 5, 6, 1.8); engLight2.position.set(-1.3, 1.4, -0.9); engineRoot.add(engLight2);
  await asamaBitti('kurulum-motor');

  // --- zemin hız çizgileri
  const streakFloor = new THREE.Mesh(new THREE.PlaneGeometry(64, 28), streakFloorMaterial());
  streakFloor.rotation.x = -Math.PI / 2; streakFloor.position.y = 0.008; streakFloor.renderOrder = 2;
  scene.add(streakFloor);

  // --- havada hız çizgileri
  const NSTREAK = mobile ? 34 : 70;
  const airGeo = new THREE.PlaneGeometry(1, 0.007);
  const airMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const air = new THREE.InstancedMesh(airGeo, airMat, NSTREAK);
  const airData = [];
  for (let k = 0; k < NSTREAK; k++) {
    const z = -1.4 - Math.random() * 6;
    airData.push({ x: (Math.random() * 2 - 1) * 16, y: 0.15 + Math.random() * 2.6, z, len: 1 + Math.random() * 3.5, sp: 0.7 + Math.random() * 0.8 });
    air.setColorAt(k, Math.random() < 0.25 ? tmpC.setRGB(1.3, 0.38, 0.22) : tmpC.setRGB(0.75, 0.85, 1.0));
  }
  air.frustumCulled = false; air.renderOrder = 3;
  scene.add(air);

  // --- tavan hüzmeleri
  const coneGeo = new THREE.CylinderGeometry(0.35, 2.3, 10, 40, 1, true);
  const cones = [];
  for (const [x, z, rz, s] of [[-3.4, -2.6, 0.08, 0.9], [0.4, -4.2, -0.04, 1], [3.8, -1.6, -0.1, 0.75]]) {
    const m = new THREE.Mesh(coneGeo, coneMaterial(0xdfe6ff, 0.09 * s));
    m.position.set(x, 5, z); m.rotation.z = rz; m.renderOrder = 4;
    scene.add(m); cones.push(m);
  }

  // --- toz
  const NDUST = mobile ? 160 : 380;
  const dustPos = new Float32Array(NDUST * 3);
  for (let k = 0; k < NDUST; k++) { dustPos[k * 3] = (Math.random() * 2 - 1) * 8; dustPos[k * 3 + 1] = Math.random() * 6; dustPos[k * 3 + 2] = (Math.random() * 2 - 1) * 6 - 1; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9aa6b8, size: 0.018, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // --- son işlem
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: Q.samples });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(Q.dpr);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), mobile ? 0.45 : 0.55, 0.32, 1.5);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // --- boyut
  let W = 1, H = 1;
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    renderer.setSize(W, H, false);
    composer.setSize(W, H);
    const bs = Q.bloomRes;
    bloom.setSize(Math.max(64, Math.round(W * Q.dpr * bs)), Math.max(64, Math.round(H * Q.dpr * bs)));
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    if (reflector) reflector.getRenderTarget().setSize(Math.round(W * Q.dpr * Q.refl), Math.round(H * Q.dpr * Q.refl));
  }
  resize();
  kaydet('kurulum-son', performance.now() - tAsama, 1);

  // --- kalite kademesi (yalnız hedef boyutları ve bloom değişir; yeni gölgelendirici derlenmez)
  function setQuality(k) {
    k = Math.max(0, Math.min(KADEME.length - 1, k | 0));
    const q = qualityAt(k);
    const msaaDegisti = q.samples !== Q.samples;
    Object.assign(Q, q); kademe = k;
    renderer.setPixelRatio(Q.dpr);
    composer.setPixelRatio(Q.dpr);
    if (msaaDegisti) for (const t of [composer.renderTarget1, composer.renderTarget2]) { t.samples = Q.samples; t.dispose(); }
    bloom.enabled = Q.bloom;
    resize();
    return k;
  }
  // Bir sonraki etkili kademeye in (ayarı değiştirmeyen kademeyi atla). İnilecek yer yoksa -1.
  function lowerQuality() {
    const simdi = JSON.stringify(qualityAt(kademe));
    for (let k = kademe + 1; k < KADEME.length; k++) if (JSON.stringify(qualityAt(k)) !== simdi) return setQuality(k);
    return -1;
  }

  // --- durum uygulama
  const T = new THREE.Vector3();
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  let streakOff = 0, time = 0;
  const portrait = () => W / H < 1;

  function apply(st, dt) {
    time += dt;
    // kamera
    const asp = W / H;
    const frameK = asp >= 1.25 ? 1 : 1 + 0.95 * Math.min(1, (1.25 - asp) / 0.8);
    mouse.x += (mouse.tx - mouse.x) * Math.min(1, dt * 3);
    mouse.y += (mouse.ty - mouse.y) * Math.min(1, dt * 3);
    const az = (st.az + mouse.x * 2.6) * DEG, el = (st.el + mouse.y * 1.3) * DEG;
    const r = st.r * frameK;
    T.set(st.tx, st.ty, st.tz);
    camera.position.set(T.x + Math.sin(az) * Math.cos(el) * r, T.y + Math.sin(el) * r, T.z + Math.cos(az) * Math.cos(el) * r);
    camera.lookAt(T);
    const fov = portrait() ? st.fov + 6 : st.fov;
    if (camera.fov !== fov) { camera.fov = fov; }
    const sx = portrait() ? st.msx : st.sx, sy = portrait() ? st.msy : st.sy;
    camera.setViewOffset(W, H, -sx * W, sy * H, W, H);
    rig.position.set(0, st.ty - 0.55, 0);

    // platform + araba
    platform.position.y = st.platY;
    turn.rotation.y = st.yaw * DEG;
    car.group.position.y = st.lift;
    car.group.rotation.z = st.pitch * DEG;
    car.shadow.material.opacity = 1 - Math.min(1, st.lift / 1.4);
    car.setLights(st.lights);
    car.setBeams(st.beams);
    car.setWheelSpin(st.spin);
    const carVis = st.platY > -15;
    car.group.visible = carVis;
    if (reflector) reflector.visible = st.platY > -9 && camera.position.y > st.platY + 0.05;
    ringMat.color.copy(accent).multiplyScalar(2.2 + 1.2 * st.lights);

    // motor
    const es = Math.max(st.es, 0.0001);
    engineRoot.visible = st.es > 0.003;
    engineRoot.position.y = st.ey;
    engineRoot.scale.setScalar(es);
    engineRoot.rotation.y = (st.engYaw + (reduced ? 0 : Math.sin(time * 0.25) * 4)) * DEG;
    if (engineRoot.visible) {
      engine.setExplode(st.explode);
      engine.setRPM(st.rpm + (reduced ? 0 : Math.sin(time * 9) * 40 * (st.rpm / 7000)));
    }

    // kuyu ışıkları
    shaftRingMat.color.setScalar(0.4 + 2.6 * st.shaft);
    shaft.visible = camera.position.y < 3.5 || st.platY < -0.05;

    // hız çizgileri
    streakOff += dt * st.speed * 2.2;
    streakFloor.material.uniforms.uOff.value = streakOff;
    streakFloor.material.uniforms.uI.value = st.speed;
    streakFloor.visible = st.speed > 0.01 && camera.position.y > -0.5;
    airMat.opacity = st.streak * 0.45;
    air.visible = st.streak > 0.01;
    if (air.visible) {
      for (let k = 0; k < NSTREAK; k++) {
        const d = airData[k];
        d.x -= dt * st.streak * 18 * d.sp;
        if (d.x < -18) d.x += 36;
        tmpO.position.set(d.x, d.y, d.z); tmpO.scale.set(d.len * (0.4 + st.streak), 1, 1); tmpO.updateMatrix();
        air.setMatrixAt(k, tmpO.matrix);
      }
      air.instanceMatrix.needsUpdate = true;
    }

    // tavan hüzmeleri, toz
    for (const c of cones) c.material.uniforms.uI.value = st.cones;
    for (const c of cones) c.visible = st.cones > 0.01 && camera.position.y > -3;
    dust.visible = camera.position.y > -3;
    if (!reduced) dust.rotation.y = time * 0.01;
  }

  function update(dt) {
    car.update(dt);
    engine.update(dt);
  }

  // GPU süresi ölçümü (EXT_disjoint_timer_query_webgl2 varsa). Uyarlanabilir kalite yavaşlığın GPU'dan
  // geldiğini doğrulamak için kullanır; sonuçlar birkaç kare sonra, beklemeden toplanır.
  const gl = renderer.getContext();
  const zamanlayici = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const sorgular = [];
  let gpuMs = [];
  function gpuTopla() {
    while (sorgular.length && gl.getQueryParameter(sorgular[0], gl.QUERY_RESULT_AVAILABLE)) {
      const q = sorgular.shift();
      if (!gl.getParameter(zamanlayici.GPU_DISJOINT_EXT)) gpuMs.push(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6);
      gl.deleteQuery(q);
    }
  }

  function render() {
    const q = zamanlayici && sorgular.length < 8 ? gl.createQuery() : null;
    if (q) gl.beginQuery(zamanlayici.TIME_ELAPSED_EXT, q);
    composer.render();
    if (q) { gl.endQuery(zamanlayici.TIME_ELAPSED_EXT); sorgular.push(q); }
    if (sorgular.length) gpuTopla();
  }
  // Toplanan GPU sürelerini (ms) verir ve sıfırlar; ölçüm yoksa null
  function takeGpuTimes() { if (!zamanlayici) return null; const a = gpuMs; gpuMs = []; return a; }

  // --- ön hazırlık (yükleme ekranı açıkken; kaydırırken gölgelendirici derleme / yükleme donması olmasın)
  // three'nin compile()'ı ışıkları yalnız o an görünen nesnelerden toplar ve hedef tampon bağlı değilken
  // ekran varyantını (ACES + sRGB) derler. Oysa sahne her zaman composer'ın ara tamponuna (ton eşlemesiz,
  // doğrusal) çizilir ve motor gizliyken iki nokta ışığı da sahneden düşer (ışık sayısı programın parçası).
  // Bu yüzden: 1) dokuları yükle; 2) ara tampon bağlıyken iki ışık düzeninde (motor ışıkları açık / kapalı)
  // derle; 3) programlar hazır olunca her nesneyi (gizliler dahil) ekran dışı küçük bir hedefe bir kez çiz:
  // geometri tamponları, uniform konumları ve yansıma hedefi burada hazırlanır; 4) son işlem zincirini
  // (bloom, çıkış) bir kez çalıştır. Hepsi yükleme ekranının altında olur.
  // İş küçük parçalara bölünür ve parçalar arasında tarayıcıya nefes aldırılır (tek görev ~150 ms'yi aşmasın,
  // sayfa yüklenirken kaydırma/tıklama yanıt versin). Adım süreleri stage.isinma'ya yazılır.
  // İşleri sırayla yap; dilim ~butce ms'yi geçince nefes aldır
  async function dilimle(adim, isler, butce = 30) {
    let t = performance.now(), n = 0;
    for (const is of isler) {
      is(); n++;
      const ms = performance.now() - t;
      if (ms > butce) { kaydet(adim, ms, n); await nefes(); t = performance.now(); n = 0; }
    }
    if (n) kaydet(adim, performance.now() - t, n);
    await nefes();
  }
  // Derlenen programların hazır olmasını bekle (KHR_parallel_shader_compile: arka planda, ana iş parçacığı boş)
  async function hazirBekle(adim, bitis) {
    const t = performance.now(), liste = renderer.info.programs;
    let i = 0;
    while (i < liste.length && performance.now() < bitis) {
      if (liste[i].isReady()) { i++; continue; }
      await new Promise((r) => setTimeout(r, 20));
    }
    isinmaKaydi.adimlar[adim] = { beklemeMs: Math.round(performance.now() - t), hazir: i, program: liste.length };
  }

  async function compile({ sureMs = 10000 } = {}) {
    const t0 = performance.now(), bitis = t0 + sureMs;
    const kayit = [];
    scene.traverse((o) => kayit.push([o, o.visible, o.frustumCulled]));
    const geriAl = () => { for (const [o, v, f] of kayit) { o.visible = v; o.frustumCulled = f; } };
    const oncekiHedef = renderer.getRenderTarget();
    const cizilir = (o) => o.isMesh || o.isPoints || o.isLine || o.isSprite;
    const say = (o) => { let n = 0; o.traverse((x) => { if (cizilir(x)) n++; }); return n; };
    const isikli = (o) => { let v = false; o.traverse((x) => { if (x.isLight) v = true; }); return v; };
    const motorda = (o) => { for (let p = o; p; p = p.parent) if (p === engineRoot) return true; return false; };

    // Birimler: ışık içermeyen, en çok ~12 çizilir nesneli alt ağaçlar (ışıklı alt ağaç derlemede ışıkları
    // iki kez saydırır; büyük alt ağaç tek görevi uzatır). Her çizilir nesne tam bir birimde.
    const birimler = [];
    const ayir = (o) => {
      if (o.isLight) return;
      if (!isikli(o) && (say(o) <= 12 || !o.children.length || cizilir(o))) { if (say(o)) birimler.push(o); return; }
      for (const c of o.children) ayir(c);
    };
    for (const c of scene.children) ayir(c);

    // 1) dokular (hedef dokuları hariç: onlar zaten GPU'da)
    const dokular = new Set();
    const dokuEkle = (v) => { if (v && v.isTexture && !v.isRenderTargetTexture && v.image) dokular.add(v); };
    scene.traverse((o) => {
      for (const m of Array.isArray(o.material) ? o.material : o.material ? [o.material] : []) {
        for (const k in m) dokuEkle(m[k]);
        if (m.uniforms) for (const k in m.uniforms) dokuEkle(m.uniforms[k].value);
      }
    });
    await dilimle('doku', [...dokular].map((t) => () => renderer.initTexture(t)));

    // 2) gerçek çizim yolunun anahtarlarıyla derle: A motor ışıkları açık (bütün birimler), B kapalı (motor dışı)
    const derle = (b) => () => {
      renderer.setRenderTarget(composer.readBuffer);
      renderer.compile(b, camera, scene);
      renderer.setRenderTarget(oncekiHedef);
    };
    try {
      for (const [o] of kayit) o.visible = true;
      await dilimle('derle-A', birimler.map(derle));
      engineRoot.visible = false;
      await dilimle('derle-B', birimler.filter((b) => !motorda(b)).map(derle));
    } finally { geriAl(); }
    await hazirBekle('bekle-sahne', bitis);

    // 3) ısınma çizimi: her birim ayrı, iki ışık düzeninde, ekran dışı küçük bir hedefe (geometri tamponları,
    // uniform konumları, yansıma hedefi)
    const isinma = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType });
    const ciz = (b) => () => {
      for (const u of birimler) u.visible = u === b;
      renderer.setRenderTarget(isinma);
      renderer.render(scene, camera);
      renderer.setRenderTarget(oncekiHedef);
    };
    try {
      for (const [o] of kayit) { o.visible = true; o.frustumCulled = false; }
      camera.position.set(0, 4, 10); camera.lookAt(0, 0, 0); // platformun üstünde: yansıma da çizilsin
      await dilimle('isinma-A', birimler.map(ciz));
      engineRoot.visible = false;
      await dilimle('isinma-B', birimler.filter((b) => !motorda(b)).map(ciz));
    } finally {
      geriAl();
      isinma.dispose();
    }

    // 4) bloom gölgelendiricileri: geçişin kendi tam ekran üçgeniyle, ara tampon bağlıyken arka planda derle
    const bloomMalz = [];
    for (const k in bloom) {
      const v = bloom[k];
      for (const m of Array.isArray(v) ? v : [v]) if (m?.isShaderMaterial) bloomMalz.push(m);
    }
    const ucgen = new THREE.BufferGeometry();
    ucgen.setAttribute('position', new THREE.Float32BufferAttribute([-1, 3, 0, -1, -1, 0, 3, -1, 0], 3));
    ucgen.setAttribute('uv', new THREE.Float32BufferAttribute([0, 2, 0, 0, 2, 0], 2));
    const tamEkran = new THREE.Mesh(ucgen), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    await dilimle('derle-bloom', bloomMalz.map((m) => () => {
      tamEkran.material = m;
      renderer.setRenderTarget(composer.readBuffer);
      renderer.compile(tamEkran, ortho);
      renderer.setRenderTarget(oncekiHedef);
    }));
    ucgen.dispose();
    await hazirBekle('bekle-bloom', bitis);

    // 5) son işlem zinciri bir kez (yükleme ekranının altında ekrana çizer; çıkış gölgelendiricisi burada derlenir)
    await dilimle('son-islem', [() => composer.render()]);
    isinmaKaydi.toplamMs = Math.round(performance.now() - t0);
    isinmaKaydi.birim = birimler.length;
  }

  function setMouse(nx, ny) { mouse.tx = nx; mouse.ty = ny; }

  // Motor etiketi ekran konumları
  const tmpV = new THREE.Vector3();
  function project(obj, out) {
    obj.getWorldPosition(tmpV);
    tmpV.project(camera);
    out.x = (tmpV.x * 0.5 + 0.5) * W; out.y = (-tmpV.y * 0.5 + 0.5) * H; out.z = tmpV.z;
    return out;
  }

  function dispose() {
    for (const q of sorgular) gl.deleteQuery(q);
    sorgular.length = 0;
    car.dispose(); engine.dispose();
    composer.dispose?.(); rt.dispose();
    if (reflector) reflector.dispose();
    scene.traverse((o) => {
      if (o.isMesh || o.isPoints || o.isInstancedMesh) { o.geometry?.dispose(); (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m?.dispose()); }
    });
    floorTex.dispose(); scene.environment?.dispose();
    renderer.dispose();
  }

  return {
    renderer, scene, camera, car, engine, engineRoot,
    apply, update, render, resize, compile, setMouse, project, dispose,
    setQuality, lowerQuality, takeGpuTimes,
    isinma: isinmaKaydi, // ön hazırlık adım süreleri (ölçüm için)
    get size() { return { W, H }; },
    // hata ayıklama / ölçüm için o anki kalite ayarları
    get quality() {
      return { kademe, pikselOrani: Q.dpr, yansima: reflector ? Q.refl : 0, bloom: Q.bloom ? Q.bloomRes : 0, msaa: Q.samples };
    },
  };
}
