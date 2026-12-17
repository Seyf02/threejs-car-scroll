// Gösterge (devir saati / yükleme ibresi), motor etiketleri katmanı ve yükleme ekranı.
import { sayi } from '../shared/site.js';

const A0 = 135, SWEEP = 270;           // gösterge yayı: sol alttan sağ alta, saat yönünde
const rad = (d) => (d * Math.PI) / 180;
const pt = (cx, cy, r, a) => [cx + r * Math.cos(rad(a)), cy + r * Math.sin(rad(a))];
const arc = (cx, cy, r, a1, a2) => {
  const [x1, y1] = pt(cx, cy, r, a1), [x2, y2] = pt(cx, cy, r, a2);
  return `M${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
};

// max: ölçek üst değeri; major: büyük çentik aralığı; labelEvery: rakam yazılacak aralık; red: kırmızı bölge başlangıcı
export function gaugeSVG({ max = 8, major = 1, minor = 0.5, labelEvery = 1, red = 6.5, cls = '' } = {}) {
  const cx = 100, cy = 100, R = 84;
  const ang = (v) => A0 + (SWEEP * v) / max;
  let ticks = '';
  for (let v = 0; v <= max + 1e-6; v += minor) {
    const isMajor = Math.abs(v / major - Math.round(v / major)) < 1e-6;
    const [x1, y1] = pt(cx, cy, R - (isMajor ? 13 : 7), ang(v)), [x2, y2] = pt(cx, cy, R - 1, ang(v));
    ticks += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" class="g-tick${isMajor ? ' g-major' : ''}${v >= red ? ' g-red' : ''}"/>`;
    if (isMajor && Math.abs(v / labelEvery - Math.round(v / labelEvery)) < 1e-6) {
      const [tx, ty] = pt(cx, cy, R - 25, ang(v));
      ticks += `<text x="${tx.toFixed(1)}" y="${(ty + 3.5).toFixed(1)}" class="g-num${v >= red ? ' g-red' : ''}">${Math.round(v)}</text>`;
    }
  }
  return `
  <svg class="gauge ${cls}" viewBox="0 0 200 200" aria-hidden="true">
    <path d="${arc(cx, cy, R + 6, A0, A0 + SWEEP)}" class="g-rim"/>
    <path d="${arc(cx, cy, R, ang(red), A0 + SWEEP)}" class="g-redzone"/>
    <path d="${arc(cx, cy, R + 6, A0, A0 + SWEEP)}" class="g-fill" pathLength="1000" stroke-dasharray="0 1000"/>
    ${ticks}
    <g class="g-needle" style="transform-origin:100px 100px;transform:rotate(${A0}deg)">
      <line x1="100" y1="100" x2="${100 + R - 8}" y2="100"/>
      <line x1="100" y1="100" x2="84" y2="100" class="g-tail"/>
    </g>
    <circle cx="100" cy="100" r="7" class="g-hub"/>
  </svg>`;
}

export function setGauge(svg, v, max) {
  const t = Math.max(0, Math.min(1, v / max));
  const n = svg.querySelector('.g-needle');
  if (n) n.style.transform = `rotate(${A0 + SWEEP * t}deg)`;
  const f = svg.querySelector('.g-fill');
  if (f) f.setAttribute('stroke-dasharray', `${(t * 1000).toFixed(1)} 1000`);
}

// ---------------------------------------------------------------- yükleme ekranı
export function createLoader(root) {
  if (!root) return { set() {}, done: async () => {} };
  const slot = root.querySelector('[data-gauge]');
  if (slot && !slot.querySelector('svg')) slot.innerHTML = gaugeSVG({ max: 100, major: 10, minor: 5, labelEvery: 20, red: 85 });
  const svg = slot?.querySelector('svg');
  const out = root.querySelector('[data-pct]');
  let shown = 0, target = 0, raf = 0;
  const tick = () => {
    shown += (target - shown) * 0.16;
    if (Math.abs(target - shown) < 0.2) shown = target;
    if (svg) setGauge(svg, shown, 100);
    if (out) out.textContent = String(Math.round(shown));
    if (shown !== target) raf = requestAnimationFrame(tick); else raf = 0;
  };
  return {
    set(v) { target = Math.max(target, v); if (!raf) raf = requestAnimationFrame(tick); },
    async done() {
      this.set(100);
      await new Promise((r) => setTimeout(r, 420));
      root.classList.add('bitti');
      document.documentElement.classList.remove('yukleniyor');
      await new Promise((r) => setTimeout(r, 650));
      root.remove();
    },
  };
}

// ---------------------------------------------------------------- devir saati HUD
export function createTach(root) {
  const slot = root.querySelector('[data-tach]');
  slot.innerHTML = gaugeSVG({ max: 8, major: 1, minor: 0.5, labelEvery: 1, red: 6.5, cls: 'tach' });
  const svg = slot.querySelector('svg');
  const val = root.querySelector('[data-rpm]');
  const stepNo = root.querySelector('[data-step-no]');
  const stepName = root.querySelector('[data-step-name]');
  const segs = root.querySelector('[data-steps]');
  let lastRpm = -1, lastStep = -2, n = 0;
  return {
    setSteps(labels) {
      n = labels.length;
      segs.innerHTML = labels.map(() => '<i></i>').join('');
    },
    update(rpm, step, labels) {
      const r = Math.round(rpm / 10) * 10;
      if (r !== lastRpm) { lastRpm = r; setGauge(svg, rpm / 1000, 8); val.textContent = sayi(r); }
      if (step !== lastStep) {
        lastStep = step;
        const s = Math.max(0, step);
        stepNo.textContent = `${String(s + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`;
        stepName.textContent = labels[s] ? labels[s].text : '';
        [...segs.children].forEach((el, k) => el.classList.toggle('on', k <= step));
      }
    },
  };
}

// ---------------------------------------------------------------- motor etiketleri
// Çapa noktasından yana açılan kartlar; iki sütunda dikeyde çakışmasız dağıtılır.
export function createLabels(layer, labels) {
  layer.innerHTML = `<svg class="lbl-lines" aria-hidden="true"></svg>` + labels.map((l, k) => `
    <div class="lbl" data-k="${k}">
      <span class="lbl-no">${String(k + 1).padStart(2, '0')}</span>
      <span class="lbl-txt"><b>${l.text}</b>${l.sub ? `<small>${l.sub}</small>` : ''}</span>
    </div>`).join('');
  const svg = layer.querySelector('.lbl-lines');
  const els = [...layer.querySelectorAll('.lbl')];
  const paths = labels.map(() => {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.innerHTML = '<path/><circle r="3.5"/>';
    svg.appendChild(g); return g;
  });
  const P = labels.map(() => ({ x: 0, y: 0, z: 0 }));
  let visible = false, viewBox = '';

  return {
    update({ project, center, W, H, opacity, active, minY, maxY }) {
      const show = opacity > 0.02;
      if (show !== visible) { layer.classList.toggle('acik', show); visible = show; }
      if (!show) return;
      layer.style.opacity = String(opacity);
      const vb = `0 0 ${W} ${H}`;
      if (vb !== viewBox) { svg.setAttribute('viewBox', vb); viewBox = vb; } // aynı değeri her karede yazma
      const narrow = W < 700;
      const c = center;
      labels.forEach((l, k) => project(l.anchor, P[k]));
      const items = P.map((p, k) => ({ k, p, side: p.x < c.x ? -1 : 1 }));
      const boxH = narrow ? 34 : 46, gap = narrow ? 6 : 10;
      const top = Math.max(H * (narrow ? 0.26 : 0.16), minY ?? 0);
      const bottom = Math.max(top + 3 * (boxH + gap), Math.min(H * (narrow ? 0.8 : 0.86), maxY ?? H) - boxH);
      for (const side of [-1, 1]) {
        const col = items.filter((it) => it.side === side).sort((a, b) => a.p.y - b.p.y);
        let y = top;
        for (const it of col) { it.y = Math.max(y, Math.min(it.p.y, bottom)); y = it.y + boxH + gap; }
        let over = col.length ? col[col.length - 1].y + boxH - bottom : 0;
        for (let i = col.length - 1; i >= 0 && over > 0; i--) {
          const lim = i > 0 ? col[i - 1].y + boxH + gap : top;
          const mv = Math.min(over, col[i].y - lim);
          col[i].y -= mv; over -= mv;
          for (let j = i + 1; j < col.length; j++) col[j].y = Math.max(col[j].y, col[j - 1].y + boxH + gap) - 0;
        }
      }
      const spread = narrow ? Math.min(W * 0.5 - 8, 150) : Math.min(W * 0.36, 420);
      for (const it of items) {
        const el = els[it.k];
        const bx = it.side < 0 ? Math.max(12, c.x - spread) : Math.min(W - 12, c.x + spread);
        el.style.transform = `translate3d(${bx.toFixed(1)}px, ${it.y.toFixed(1)}px, 0) translateX(${it.side < 0 ? '0' : '-100%'})`;
        el.classList.toggle('sag', it.side > 0);
        el.classList.toggle('on', it.k === active);
        const ex = it.side < 0 ? bx + (narrow ? 118 : 182) : bx - (narrow ? 118 : 182);
        const ey = it.y + boxH / 2;
        const mx = ex + (it.p.x - ex) * 0.35;
        paths[it.k].querySelector('path').setAttribute('d', `M${ex.toFixed(1)} ${ey.toFixed(1)} L${mx.toFixed(1)} ${ey.toFixed(1)} L${it.p.x.toFixed(1)} ${it.p.y.toFixed(1)}`);
        const ci = paths[it.k].querySelector('circle');
        ci.setAttribute('cx', it.p.x.toFixed(1)); ci.setAttribute('cy', it.p.y.toFixed(1));
        paths[it.k].classList.toggle('on', it.k === active);
      }
    },
  };
}
