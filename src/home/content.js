// Ana sayfa bölümlerinin HTML'i. Sayıların hepsi kanallar.js'ten (kanal-verisi.json) gelir.
import { SITE, sayi, kisaSayi } from '../shared/site.js';
import {
  instagram, youtube, SERILER, ozet, yakindakiKanallar, OLCUM_TARIHI,
  KANALLAR, ARABA, TUM_REELS, sayiYazi,
} from '../data/kanallar.js';

// Platformların gösterdiği biçim: 10 binin altı tam, üstü kısaltılmış
export const izl = (v) => (v >= 10000 ? kisaSayi(v) : sayi(v));
const tarihKisa = (iso) => { const [, m, d] = iso.split('-'); return `${d}.${m}`; };
const kac = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const reelUrl = (id) => '#video-' + id;

// ---------------------------------------------------------------- çubuk grafik
// Gösterge bölgeleri: veri için yeşil → amber → vurgu
const BOLGE = [
  { ust: 50000, cls: 'z1', ad: '50 B altı' },
  { ust: 200000, cls: 'z2', ad: '50–200 B' },
  { ust: Infinity, cls: 'z3', ad: '200 B ve üstü' },
];
const bolge = (v) => BOLGE.find((b) => v < b.ust);

function grafikHTML() {
  const veri = [...instagram.reels].reverse(); // eskiden yeniye
  const W = 600, H = 230, L = 44, R = 8, T = 14, B = 34;
  const pw = W - L - R, ph = H - T - B;
  const enCok = Math.max(...veri.map((r) => r.views));
  const ust = Math.ceil(enCok / 100000) * 100000;
  const slot = pw / veri.length, bw = Math.min(24, slot * 0.64);
  const y = (v) => T + ph - (v / ust) * ph;
  let izgara = '';
  for (let v = 0; v <= ust; v += 100000) {
    izgara += `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" class="${v === 0 ? 'ch-base' : 'ch-grid'}"/>`;
    izgara += `<text x="${L - 8}" y="${(y(v) + 4).toFixed(1)}" class="ch-ax" text-anchor="end">${v === 0 ? '0' : kisaSayi(v)}</text>`;
  }
  const cubuklar = veri.map((r, i) => {
    const x = L + slot * i + (slot - bw) / 2, top = y(r.views), h = T + ph - top;
    const rr = Math.min(4, h);
    const d = `M${x.toFixed(1)} ${(T + ph).toFixed(1)} V${(top + rr).toFixed(1)} Q${x.toFixed(1)} ${top.toFixed(1)} ${(x + rr).toFixed(1)} ${top.toFixed(1)} H${(x + bw - rr).toFixed(1)} Q${(x + bw).toFixed(1)} ${top.toFixed(1)} ${(x + bw).toFixed(1)} ${(top + rr).toFixed(1)} V${(T + ph).toFixed(1)} Z`;
    const seri = r.seri || 'Tek bölüm';
    const enIyi = r.views === enCok;
    return `
      <g class="ch-bar ${bolge(r.views).cls}" tabindex="0" role="listitem"
         aria-label="${tarihKisa(r.tarih)}, ${kac(seri)}: ${kac(r.baslik)}. ${izl(r.views)} izlenme"
         data-tarih="${tarihKisa(r.tarih)}" data-seri="${kac(seri)}" data-baslik="${kac(r.baslik)}" data-izl="${izl(r.views)}">
        <rect class="ch-hit" x="${(L + slot * i).toFixed(1)}" y="${T}" width="${slot.toFixed(1)}" height="${ph}"/>
        <path d="${d}" style="--i:${i}"/>
        ${enIyi ? `<text x="${(x + bw / 2).toFixed(1)}" y="${(top - 7).toFixed(1)}" class="ch-val" text-anchor="middle">${izl(r.views)}</text>` : ''}
        <text x="${(x + bw / 2).toFixed(1)}" y="${H - 12}" class="ch-x${i % 2 ? ' ch-x-odd' : ''}" text-anchor="middle">${tarihKisa(r.tarih)}</text>
      </g>`;
  }).join('');
  const tablo = veri.map((r) => `<tr><td>${tarihKisa(r.tarih)}</td><td>${kac(r.seri || 'Tek bölüm')}</td><td>${kac(r.baslik)}</td><td>${izl(r.views)}</td></tr>`).join('');
  const anahtar = BOLGE.map((b) => `<li><i class="${b.cls}"></i>${b.ad}</li>`).join('');
  return `
    <figure class="chart" data-reveal>
      <figcaption>
        <span class="chart-title">Reel başına izlenme</span>
        <span class="note">Paylaşım sırasıyla, ${veri.length} reel</span>
      </figcaption>
      <div class="chart-box">
        <svg viewBox="0 0 ${W} ${H}" role="list" aria-label="Reel başına izlenme, paylaşım sırasıyla">${izgara}${cubuklar}</svg>
        <div class="ch-tip" role="status" aria-live="polite"></div>
      </div>
      <ul class="ch-key" aria-label="Renk anahtarı">${anahtar}</ul>
      <table class="sr-only"><caption>Reel başına izlenme</caption><thead><tr><th>Tarih</th><th>Seri</th><th>Başlık</th><th>İzlenme</th></tr></thead><tbody>${tablo}</tbody></table>
    </figure>`;
}

// ---------------------------------------------------------------- kanal kartları
// Yayındaki her kanal için bir kart; sayılar kanalın kendi verisinden
function kanalKart(k, i) {
  const ig = k.instagram, yt = k.youtube;
  const platformlar = [ig && 'Instagram', yt && 'YouTube'].filter(Boolean).join(' + ');
  const sayilar = [
    ig && ['Instagram izlenme', kisaSayi(k.ozet.igIzlenme)],
    ig && ['Takipçi', sayi(ig.takipci)],
    yt && ['YouTube abone', sayi(yt.abone)],
    !yt && ['Dizi', k.seriler.length],
    ['İçerik', k.ozet.icerikSayisi],
  ].filter(Boolean);
  const seriEtiket = (s) => (k.bicim === 'interaktif-dizi' ? `${s.ad} · ${s.adet} bölüm` : s.ad);
  const linkler = [
    ig?.url && { ad: 'Instagram', url: ig.url },
    yt?.url && { ad: 'YouTube', url: yt.url },
  ].filter(Boolean);
  return `
        <article class="glass kanal kanal-canli${k.bicim === 'interaktif-dizi' ? ' kanal-ih' : ''}" data-reveal${i ? ` data-reveal-delay="${Math.min(i, 3)}"` : ''}>
          <div class="kanal-ust"><span class="chip live">Yayında</span><span class="note">${platformlar}</span></div>
          <h3>${kac(k.ad)}</h3>
          <p class="muted">${kac(k.konu)}</p>
          <dl class="kanal-sayi">
            ${sayilar.map(([dt, dd]) => `<div><dt>${dt}</dt><dd>${dd}</dd></div>`).join('')}
          </dl>
          <ul class="kanal-seri">${k.seriler.map((s) => `<li>${kac(seriEtiket(s))}</li>`).join('')}</ul>
          <div class="kanal-link">
            ${linkler.map((s) => `<a class="btn btn-glass btn-sm" href="${s.url}">${s.ad} ↗</a>`).join('')}
          </div>
        </article>`;
}

// ---------------------------------------------------------------- bölümler
export function anaSayfaHTML() {
  const ig = instagram, yt = youtube, en = ozet.enIyiReel;
  const seriAdlari = SERILER.map((s) => `<span>${s.ad}</span>`).join('');
  // Örnek bölümler: bütün kanallardan (Hikâyeler şeridi)
  const enCoklar = [...TUM_REELS].sort((a, b) => b.views - a.views).slice(0, 8);

  return `
  <section class="h-hero" id="ust">
    <div class="wrap h-hero-in">
      <span class="eyebrow">${SITE.ad} · Otomobil stüdyosu</span>
      <h1>Otomobilin<br><span class="accent">içine bak.</span></h1>
      <p class="lead">Viraja girerken süspansiyon ne yapar? Bir V8 neden böyle ses çıkarır? Kamera ve üç boyutlu modellerle kaportanın altına bakıyoruz.</p>
      <div class="h-cta">
        <a class="btn btn-primary" href="#kanallar">Kanalları gör <span class="arrow">→</span></a>
        <a class="btn btn-glass" href="#motor">Motoru keşfet <span class="arrow">→</span></a>
      </div>
      <ul class="h-hero-meta">
        <li><span class="chip live">Örnek kanallar · ${KANALLAR.map((k) => kac(k.ad)).join(' · ')}</span></li>
        <li class="mono">${kac(ARABA.ad)}: ${kisaSayi(ozet.igIzlenme)} izlenme · ${ozet.igGun} gün · ${ig.reels.length} reel</li>
      </ul>
    </div>
    <a class="h-scroll" href="#rakamlar" aria-label="Rakamlara in"><span>Kaydır</span><i></i></a>
  </section>

  <div class="marquee h-marquee" aria-label="Seriler">
    <div class="marquee-track">${seriAdlari}${seriAdlari}</div>
  </div>

  <section class="h-stats section" id="rakamlar">
    <div class="wrap">
      <div class="h-stats-col">
        <span class="eyebrow" data-reveal>Rakamlar · ${kac(ARABA.ad)}</span>
        <h2 data-reveal>${ozet.igGun} günde<br>${kisaSayi(ozet.igIzlenme)} izlenme.</h2>
        <div class="h-stat-grid">
          <article class="glass st-big" data-reveal>
            <span class="st-k">Instagram toplam izlenme</span>
            <div class="stat-num"><span data-count="${ozet.igIzlenme}" data-format="mn">0</span><small> Mn</small></div>
            <span class="st-pill"><b>${ozet.igGun} günde</b> · ilk reel ${ig.ilkPaylasim.split('-').reverse().join('.')}</span>
          </article>
          <article class="glass" data-reveal data-reveal-delay="1">
            <span class="st-k">Instagram takipçi</span>
            <div class="stat-num sm"><span data-count="${ig.takipci}" data-format="tam">0</span></div>
            <span class="st-sub">${ig.gonderi} gönderi</span>
          </article>
          <article class="glass" data-reveal data-reveal-delay="2">
            <span class="st-k">En çok izlenen reel</span>
            <div class="stat-num sm"><span data-count="${en.views}" data-format="b">0</span><small> B</small></div>
            <a class="st-sub st-link" href="${reelUrl(en.id)}">${kac(en.baslik)} ↗</a>
          </article>
          <article class="glass st-yt" data-reveal data-reveal-delay="1">
            <span class="st-k">YouTube Shorts</span>
            <dl>
              <div><dt>Abone</dt><dd data-count="${yt.abone}" data-format="tam">0</dd></div>
              <div><dt>Video</dt><dd data-count="${yt.video}" data-format="tam">0</dd></div>
              <div><dt>İzlenme</dt><dd data-count="${ozet.ytIzlenme}" data-format="tam">0</dd></div>
            </dl>
          </article>
        </div>
        <div class="glass glass-chart">${grafikHTML()}</div>
        <p class="note h-olcum" data-reveal>${OLCUM_TARIHI} itibarıyla, temsili veriler</p>
      </div>
    </div>
  </section>

  <section class="h-motor" id="motor" aria-labelledby="motor-baslik">
    <div class="h-motor-in">
      <div class="wrap h-motor-head">
        <span class="eyebrow">Üretim hattı</span>
        <h2 id="motor-baslik">Bir videonun altı parçası.</h2>
        <p class="muted">Motoru açmak ve her parçanın üretimdeki rolünü görmek için kaydır.</p>
      </div>
      <div class="h-hud" aria-hidden="true">
        <div class="hud-gauge" data-tach></div>
        <div class="hud-read">
          <span class="hud-k">Devir</span>
          <span class="hud-rpm"><b data-rpm>800</b> d/dk</span>
          <span class="hud-k hud-step-k">Adım <b data-step-no>01 / 06</b></span>
          <span class="hud-step" data-step-name></span>
          <span class="hud-steps" data-steps></span>
        </div>
      </div>
    </div>
  </section>

  <section class="h-kanallar section" id="kanallar">
    <div class="wrap">
      <span class="eyebrow" data-reveal>Kanallar</span>
      <h2 data-reveal>${sayiYazi(KANALLAR.length)} kanal yayında,<br>yenileri hazırlanıyor.</h2>
      <div class="h-kanal-grid">
        ${KANALLAR.map(kanalKart).join('')}
        ${yakindakiKanallar.map((k, i) => `
        <article class="glass kanal" data-reveal data-reveal-delay="${Math.min(i + KANALLAR.length, 3)}">
          <div class="kanal-ust"><span class="chip">${k.durum}</span><span class="note">Yakında</span></div>
          <h3>${k.ad}</h3>
          <p class="muted">${k.konu}</p>
        </article>`).join('')}
      </div>
      <a class="btn btn-glass h-kanal-tum" href="#hikayeler" data-reveal>Hikâyelere geç <span class="arrow">→</span></a>
    </div>
  </section>

  <section class="h-hikayeler" id="hikayeler">
    <div class="h-hik-pin">
      <div class="wrap h-hik-head">
        <div>
          <span class="eyebrow">Örnek bölümler</span>
          <h2>Hikâyeler</h2>
        </div>
        <a class="btn btn-glass" href="#araba-bul">Atölyeye git <span class="arrow">→</span></a>
      </div>
      <div class="h-hik-track" tabindex="0" aria-label="En çok izlenen reel'ler">
        ${enCoklar.map((r, i) => `
        <article class="hik">
          <a class="hik-ekran" href="${reelUrl(r.id)}" aria-label="${kac(r.baslik)}: Özeti aç">
            <span class="hik-sira">${String(i + 1).padStart(2, '0')}</span>
            <span class="hik-oku" aria-hidden="true">Oku ↗</span>
            <span class="hik-izl"><b>${izl(r.views)}</b> izlenme</span>
          </a>
          <div class="hik-alt">
            <span class="chip">${r.seri || 'Tek bölüm'}</span>
            <h3>${kac(r.baslik)}</h3>
            <div class="hik-meta"><span class="note">${tarihKisa(r.tarih)}.${r.tarih.slice(0, 4)}</span><a href="${reelUrl(r.id)}">Özeti oku →</a></div>
          </div>
        </article>`).join('')}
        <a class="hik hik-son" href="#araba-bul"><span>Atölyeye git</span><span class="arrow">→</span></a>
      </div>
    </div>
  </section>

  <section class="h-arababul section" id="araba-bul">
    <div class="wrap">
      <div class="glass ab-kutu" data-reveal>
        <span class="eyebrow">Atölye</span>
        <h2>Bir motoru katman katman incele.</h2>
        <p class="lead">Motor bölümüne dön ve her aşamada bir parçanın nasıl yerine oturduğuna bak.</p>
        <ul class="ab-chips"><li class="chip">Piston</li><li class="chip">Turbo</li><li class="chip">Krank</li><li class="chip">Egzoz</li><li class="chip">Supap</li></ul>
        <a class="btn btn-primary" href="#motor">Motoru keşfet <span class="arrow">→</span></a>
      </div>
    </div>
  </section>

  <section class="h-markalar section" id="markalar">
    <div class="wrap">
      <div class="glass mk-kutu" data-reveal>
        <span class="eyebrow">Markalar için</span>
        <h2>Ürününüzü hikâyenin içine koyalım.</h2>
        <p class="lead">Bir parça, bir model veya yeni bir teknoloji için birlikte bir bölüm tasarlayalım.</p>
        <div class="h-cta">
          <a class="btn btn-primary" href="#ust">Başlangıca dön <span class="arrow">→</span></a>
          <a class="btn btn-glass" href="mailto:${SITE.eposta}">${SITE.eposta}</a>
        </div>
      </div>
    </div>
  </section>`;
}

// Grafik ipucu (fare + klavye)
export function grafikEtkilesim(root) {
  const modal = document.createElement('dialog');
  modal.className = 'ozet-dialog';
  modal.setAttribute('aria-labelledby', 'ozet-baslik');
  modal.innerHTML = '<h2 id="ozet-baslik"></h2><p></p><form method="dialog"><button class="btn btn-primary">Kapat</button></form>';
  document.body.append(modal);
  root.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#video-"]');
    if (!link) return;
    event.preventDefault();
    const story = TUM_REELS.find(item => reelUrl(item.id) === link.hash);
    if (!story) return;
    modal.querySelector('h2').textContent = story.baslik;
    modal.querySelector('p').textContent = story.ozet;
    modal.showModal();
  });
  const box = root.querySelector('.chart-box');
  if (!box) return;
  const tip = box.querySelector('.ch-tip');
  const goster = (g) => {
    const d = g.dataset;
    tip.innerHTML = `<span class="note">${d.tarih} · ${kac(d.seri)}</span><b>${d.izl} izlenme</b><span>${kac(d.baslik)}</span>`;
    const bb = g.querySelector('path').getBoundingClientRect(), kb = box.getBoundingClientRect();
    const x = bb.left + bb.width / 2 - kb.left;
    tip.style.left = `${Math.max(90, Math.min(kb.width - 90, x))}px`;
    tip.style.top = `${bb.top - kb.top}px`;
    tip.classList.add('acik');
    box.querySelectorAll('.ch-bar').forEach((b) => b.classList.toggle('dim', b !== g));
  };
  const gizle = () => { tip.classList.remove('acik'); box.querySelectorAll('.ch-bar').forEach((b) => b.classList.remove('dim')); };
  box.querySelectorAll('.ch-bar').forEach((g) => {
    g.addEventListener('pointerenter', () => goster(g));
    g.addEventListener('focus', () => goster(g));
    g.addEventListener('blur', gizle);
  });
  box.addEventListener('pointerleave', gizle);
}
