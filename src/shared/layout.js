// Ortak sayfa iskeleti: yazı tipleri, üst menü, alt bilgi, yumuşak kaydırma,
// görünürken belirme ve sayaçlar. Her sayfa: mountLayout('anahtar').
import '@fontsource/unbounded/400.css';
import '@fontsource/unbounded/600.css';
import '@fontsource/unbounded/700.css';
import '@fontsource-variable/manrope';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './base.css';

import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SITE, MENU, sayi } from './site.js';
import { SIRKET } from '../data/kanallar.js';


gsap.registerPlugin(ScrollTrigger);

const wordmark = '<strong class="wordmark">' + SITE.ad + '</strong>';

function navHTML(aktif) {
  const linkler = MENU.map(
    (m) => `<li><a href="${m.url}"${m.key === aktif ? ' aria-current="page"' : ''}>${m.ad}</a></li>`
  ).join('');
  return `
  <nav class="site-nav" aria-label="Ana menü">
    <div class="wrap">
      <a class="logo" href="#ust" aria-label="${SITE.ad} ana sayfa">${wordmark}</a>
      <ul class="nav-links">${linkler}</ul>
      <a class="btn btn-primary nav-cta" href="#markalar">İş Birliği <span class="arrow">→</span></a>
      <button class="nav-burger" aria-label="Menüyü aç" aria-expanded="false"><span></span><span></span></button>
    </div>
  </nav>`;
}

function footerHTML() {
  const menu = MENU.map((m) => `<li><a href="${m.url}">${m.ad}</a></li>`).join('');
  const sosyal = SITE.sosyal.map((s) => `<li><a href="${s.url}" target="_blank" rel="noopener">${s.ad} ↗</a></li>`).join('');
  return `
  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-word" aria-hidden="true">${SITE.adKisa}</div>
      <div class="footer-grid">
        <div>
          <a class="logo" href="#ust" aria-label="${SITE.ad} ana sayfa">${wordmark}</a>
          <p class="muted" style="margin-top:16px;max-width:42ch">${SITE.slogan}. </p>
        </div>
        <div><h4>Menü</h4><ul>${menu}</ul></div>
        <div><h4>Kanallar</h4><ul>${sosyal}<li><a href="mailto:${SITE.eposta}">${SITE.eposta}</a></li></ul></div>
      </div>
      <div class="footer-alt">
        <span class="note">© ${new Date().getFullYear()} ${SITE.ad}</span>
        <span class="note">Örnek veriler · ${SIRKET.olcum}.</span>
      </div>
    </div>
  </footer>`;
}

let lenis;
export function getLenis() { return lenis; }

export function mountLayout(aktif, { footer = true } = {}) {
  document.documentElement.lang = 'tr';
  document.body.insertAdjacentHTML('afterbegin', navHTML(aktif));
  if (footer) document.body.insertAdjacentHTML('beforeend', footerHTML());

  // Mobil menü
  const nav = document.querySelector('.site-nav');
  const burger = nav.querySelector('.nav-burger');
  burger.addEventListener('click', () => {
    const acik = nav.classList.toggle('acik');
    burger.setAttribute('aria-expanded', String(acik));
  });

  // Yumuşak kaydırma + ScrollTrigger senkronu
  const azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!azHareket) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }

  // Tek sayfa bağlantılarında sabitlenen bölümleri de hesaba kat.
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    const section = document.getElementById(link.hash.slice(1));
    if (!section) return;
    e.preventDefault();
    nav.classList.remove('acik', 'gizli');
    burger.setAttribute('aria-expanded', 'false');
    const pin = ScrollTrigger.getAll().find(t => t.trigger === section && t.pin);
    const top = pin ? pin.start : section.getBoundingClientRect().top + scrollY;
    if (lenis) lenis.scrollTo(top);
    else window.scrollTo(0, top);
    section.setAttribute('tabindex', '-1');
    section.focus({ preventScroll: true });
  });

  // Aşağı kayarken menüyü gizle, yukarı kayınca göster
  let son = 0;
  addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('gizli', y > 300 && y > son && !nav.classList.contains('acik'));
    son = y;
  }, { passive: true });

  initReveal();
  initCounters();
}

export function initReveal(root = document) {
  const io = new IntersectionObserver((girdiler) => {
    for (const g of girdiler) if (g.isIntersecting) { g.target.classList.add('gorundu'); io.unobserve(g.target); }
  }, { rootMargin: '0px 0px -8% 0px' });
  root.querySelectorAll('[data-reveal]:not(.gorundu)').forEach((el) => io.observe(el));
}

// <span data-count="1223979" data-format="kisa|tam" data-suffix=""></span>
export function initCounters(root = document) {
  const bicim = (n, f) => {
    if (f === 'mn') return (n / 1e6).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (f === 'b') return (n / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
    return sayi(n);
  };
  const io = new IntersectionObserver((girdiler) => {
    for (const g of girdiler) {
      if (!g.isIntersecting) continue;
      const el = g.target; io.unobserve(el);
      const hedef = Number(el.dataset.count); const f = el.dataset.format || 'tam';
      const o = { v: 0 };
      gsap.to(o, { v: hedef, duration: 2.2, ease: 'power3.out', onUpdate: () => { el.textContent = bicim(o.v, f); } });
    }
  }, { threshold: 0.4 });
  root.querySelectorAll('[data-count]').forEach((el) => { el.textContent = '0'; io.observe(el); });
}

export { gsap, ScrollTrigger };
