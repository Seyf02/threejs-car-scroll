import { SITE } from '../shared/site.js';
// V8 motoru: kodla üretilen dokular (CanvasTexture) ve paylaşımlı malzemeler.
// Ortam yansıması (PMREM) ana sahneden gelir; metalness/roughness buna göre ayarlı.
import * as THREE from 'three';

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

// Basit, döşenebilir değer gürültüsü (sarmalı ızgara).
function makeNoise(size, freqs, seed = 1) {
  let s = seed * 9301 + 49297;
  const rnd = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  const out = new Float32Array(size * size);
  let ampSum = 0;
  for (const [freq, amp] of freqs) {
    const grid = new Float32Array(freq * freq).map(() => rnd());
    ampSum += amp;
    for (let y = 0; y < size; y++) {
      const gy = (y / size) * freq;
      const y0 = Math.floor(gy);
      const fy = gy - y0;
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < size; x++) {
        const gx = (x / size) * freq;
        const x0 = Math.floor(gx);
        const fx = gx - x0;
        const sx = fx * fx * (3 - 2 * fx);
        const a = grid[(y0 % freq) * freq + (x0 % freq)];
        const b = grid[(y0 % freq) * freq + ((x0 + 1) % freq)];
        const c = grid[((y0 + 1) % freq) * freq + (x0 % freq)];
        const d = grid[((y0 + 1) % freq) * freq + ((x0 + 1) % freq)];
        out[y * size + x] += amp * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= ampSum;
  return out;
}

function grayTexture(size, fn, repeat = 1) {
  const c = canvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = Math.max(0, Math.min(255, Math.round(fn(x, y) * 255)));
      const k = (y * size + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  return t;
}

function castTexture() {
  const size = 256;
  const n = makeNoise(size, [[4, 0.5], [16, 0.6], [32, 0.5], [64, 0.6], [128, 0.5]], 3);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return grayTexture(size, (x, y) => 0.32 + n[y * size + x] * 0.55 + (rnd() - 0.5) * 0.18, 6);
}

function crinkleTexture() {
  const size = 256;
  const a = makeNoise(size, [[16, 1], [32, 0.8]], 11);
  const b = makeNoise(size, [[64, 1], [128, 0.5]], 17);
  return grayTexture(size, (x, y) => {
    const i = y * size + x;
    const ridge = 1 - Math.abs(a[i] - 0.5) * 2; // sırt
    const fine = 1 - Math.abs(b[i] - 0.5) * 2;
    return Math.pow(ridge, 3) * 0.6 + Math.pow(fine, 4) * 0.4;
  }, 14);
}

function brushedTexture() {
  const w = 512;
  const h = 512;
  const c = canvas(w, h);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#8c8c8c';
  ctx.fillRect(0, 0, w, h);
  let s = 5;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 2600; i++) {
    const y = rnd() * h;
    const v = Math.round(100 + rnd() * 110);
    ctx.strokeStyle = `rgba(${v},${v},${v},${0.25 + rnd() * 0.5})`;
    ctx.lineWidth = 0.5 + rnd() * 1.4;
    const x = rnd() * w;
    const len = 80 + rnd() * 400;
    ctx.beginPath();
    ctx.moveTo(x - len / 2, y);
    ctx.lineTo(x + len / 2, y);
    ctx.stroke();
    // kenardan taşanı sar (döşenebilirlik)
    ctx.beginPath();
    ctx.moveTo(x - len / 2 - w, y);
    ctx.lineTo(x + len / 2 - w, y);
    ctx.moveTo(x - len / 2 + w, y);
    ctx.lineTo(x + len / 2 + w, y);
    ctx.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2, 2);
  t.anisotropy = 8;
  return t;
}

function carbonTexture() {
  const size = 256;
  const cell = 16;
  const c = canvas(size);
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(size, size);
  const fib = makeNoise(size, [[128, 1]], 23);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = Math.floor(x / cell);
      const j = Math.floor(y / cell);
      const horiz = ((i + j) & 3) < 2; // 2x2 twill
      const f = horiz ? (y % cell) / cell : (x % cell) / cell;
      const along = horiz ? (x % (cell * 2)) / (cell * 2) : (y % (cell * 2)) / (cell * 2);
      const shade = Math.sin(f * Math.PI) * (0.75 + 0.25 * Math.sin(along * Math.PI));
      const v = (horiz ? 26 : 16) + shade * (horiz ? 46 : 34) + (fib[y * size + x] - 0.5) * 14;
      const k = (y * size + x) * 4;
      img.data[k] = v;
      img.data[k + 1] = v + 1;
      img.data[k + 2] = v + 4;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(5, 5);
  t.anisotropy = 8;
  return t;
}

// "APEX" kabartma plakası: renk, maske (metal + kabartma), pürüzlülük.
function plaqueTextures() {
  const w = 1024;
  const h = 86;
  const draw = (bg, fg, frame) => {
    const c = canvas(w, h);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = frame;
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = fg;
    ctx.font = "900 58px 'Arial Black', 'Segoe UI Black', 'Helvetica Neue', Arial, sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '22px';
    ctx.fillText(SITE.plaka, w / 2 + 11, h / 2 + 3);
    // yan çizgiler
    ctx.fillRect(40, h / 2 - 2, 230, 4);
    ctx.fillRect(w - 270, h / 2 - 2, 230, 4);
    const t = new THREE.CanvasTexture(c);
    t.anisotropy = 8;
    return t;
  };
  const color = draw('#1c0c0d', '#d9dadc', '#9a9ca0');
  color.colorSpace = THREE.SRGBColorSpace;
  const mask = draw('#000000', '#ffffff', '#cfcfcf');
  const rough = draw('#b4b4b4', '#2a2a2a', '#3a3a3a');
  return { color, mask, rough };
}

export function createMaterials() {
  const cast = castTexture();
  const crinkle = crinkleTexture();
  const brushed = brushedTexture();
  const carbon = carbonTexture();
  const plq = plaqueTextures();
  const textures = [cast, crinkle, brushed, carbon, plq.color, plq.mask, plq.rough];

  const std = (o) => new THREE.MeshStandardMaterial(o);
  const phy = (o) => new THREE.MeshPhysicalMaterial(o);

  const M = {
    // döküm demir blok (patlatmada röntgen saydamlığı alır)
    block: std({
      color: 0x34373c, metalness: 0.7, roughness: 0.78,
      roughnessMap: cast, bumpMap: cast, bumpScale: 1.6,
      transparent: true, opacity: 1,
    }),
    // döküm alüminyum (silindir kapağı, triger kapağı)
    castAlu: std({
      color: 0x9da1a6, metalness: 0.9, roughness: 0.62,
      roughnessMap: cast, bumpMap: cast, bumpScale: 1.0,
    }),
    // fırçalanmış alüminyum (anizotropik)
    alu: phy({
      color: 0xc7cbd0, metalness: 1, roughness: 0.5,
      roughnessMap: brushed, anisotropy: 0.8, anisotropyRotation: 0,
    }),
    steel: std({ color: 0x8b9097, metalness: 1, roughness: 0.36 }),
    darkSteel: std({ color: 0x45484e, metalness: 1, roughness: 0.4 }),
    polished: std({ color: 0xe2e5e9, metalness: 1, roughness: 0.12 }),
    chrome: std({ color: 0xffffff, metalness: 1, roughness: 0.05 }),
    piston: std({ color: 0xbfc3c8, metalness: 1, roughness: 0.34 }),
    ring: std({ color: 0x2d3034, metalness: 1, roughness: 0.25 }),
    paintBlack: phy({
      color: 0x141518, metalness: 0.45, roughness: 0.5,
      bumpMap: crinkle, bumpScale: 0.6, clearcoat: 0.5, clearcoatRoughness: 0.3,
    }),
    rubber: std({ color: 0x0e0f11, metalness: 0, roughness: 0.85 }),
    plastic: std({ color: 0x18191c, metalness: 0.1, roughness: 0.4 }),
    // kırmızı kırışık boya (supap kapağı)
    red: phy({
      color: 0xa10f18, metalness: 0.25, roughness: 0.62,
      bumpMap: crinkle, bumpScale: 2.2, clearcoat: 0.55, clearcoatRoughness: 0.32,
    }),
    plaque: std({
      map: plq.color, metalnessMap: plq.mask, roughnessMap: plq.rough,
      bumpMap: plq.mask, bumpScale: 3, metalness: 1, roughness: 1,
    }),
    carbon: phy({
      map: carbon, metalness: 0.35, roughness: 0.38,
      clearcoat: 1, clearcoatRoughness: 0.05,
    }),
    // ısı renkli egzoz (vertex color: mavi-bronz gradyan)
    heat: std({
      vertexColors: true, metalness: 1, roughness: 0.4,
      bumpMap: cast, bumpScale: 0.5,
    }),
    bolt: std({ color: 0xa3a8af, metalness: 1, roughness: 0.28 }),
    brass: std({ color: 0xb48c45, metalness: 1, roughness: 0.32 }),
    gasket: std({ color: 0x737880, metalness: 1, roughness: 0.38 }),
    filter: phy({
      color: 0x123f8f, metalness: 0.55, roughness: 0.3,
      clearcoat: 1, clearcoatRoughness: 0.12,
    }),
    amber: std({ color: 0xffa51f, metalness: 0.15, roughness: 0.45, emissive: 0x2a1600 }),
    fabric: std({ color: 0x2b2d31, metalness: 0.2, roughness: 0.92, bumpMap: crinkle, bumpScale: 3 }),
    chain: std({ color: 0x5c6067, metalness: 1, roughness: 0.32 }),
  };
  return { M, textures };
}
