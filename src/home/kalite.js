// Uyarlanabilir kalite: kare aralıklarını (ve varsa GPU süresini) izler; sahne ekranın yenileme hızına
// yetişemiyorsa kaliteyi kademe kademe düşürür. Yalnız aşağı iner (geri yükseltme yok), böylece titremez.
//
// Yenileme aralığı: her 1 sn'lik pencerenin 10. yüzdeliği; oturum boyunca görülen en küçüğü tutulur
// (48 Hz ekranda ~20,8 ms, 60 Hz'te ~16,7 ms). Kare hiç rahat çizilemezse bu değer şişer; o yüzden en çok
// 21 ms sayılır.
// Yavaş pencere: medyan kare aralığı ≥ max(1,25 × yenileme, 20 ms) VE (GPU süresi ölçülebiliyorsa) GPU
// medyanı ≥ 0,75 × yenileme. GPU koşulu, 30 Hz'e kısılmış (güç tasarrufu) ya da işlemci darboğazlı durumda
// boşuna kalite düşürmeyi önler. 3 yavaş pencere üst üste → bir kademe in; sonra 1,5 sn ölçüm sayılmaz.
//
// Hata ayıklama: window.__kalite (canlı nesne, her pencerede güncellenir).
// ?kalite=N adresi N. kademeyi sabitler (0 = tam kalite); ölçüm yine yazılır, kademe değişmez.

const PENCERE_MS = 1000;
const ESIK = 1.25;
const ESIK_ALT_MS = 20;      // yüksek yenilemeli ekranda 50 kare/sn üstünü yavaş sayma
const GPU_PAYI = 0.75;
const ART_ARDA = 3;
const ACILIS_MS = 2000;      // ilk saniyeler (açılış animasyonu) sayılmaz
const INIS_SONRASI_MS = 1500;
const YENILEME_UST = 21;     // 48 Hz (20,8 ms) ekranı yavaş saymamak için tavan
const YENILEME_ALT = 4;
const ATLA_MS = 250;         // daha uzun aralık sekme değişimi / askıya alma sayılır

const yuzdelik = (s, p) => s[Math.min(s.length - 1, Math.floor(s.length * p))];

export function createKalite(stage) {
  const p = new URLSearchParams(location.search).get('kalite');
  const zorla = p !== null && /^\d$/.test(p) ? Number(p) : null;

  const durum = {
    kademe: 0, pikselOrani: 0, yansima: 0, bloom: 0, msaa: 0,
    medyanMs: null, p95Ms: null, gpuMs: null, yenilemeMs: null, esikMs: null, yavasPencere: 0,
    sabit: zorla !== null, bitti: false, gecmis: [],
    isinma: stage.isinma ?? null, // ön hazırlık adım süreleri
  };
  const yaz = () => Object.assign(durum, stage.quality);
  if (zorla !== null) stage.setQuality(zorla);
  yaz();
  window.__kalite = durum;

  const t0 = performance.now();
  let son = 0, pencereBas = 0, bekle = t0 + ACILIS_MS, yenileme = Infinity;
  let araliklar = [];

  function sifirla() { son = 0; pencereBas = 0; araliklar = []; durum.yavasPencere = 0; stage.takeGpuTimes(); }

  function frame(now) {
    if (now < bekle) { son = 0; pencereBas = 0; araliklar = []; return; }
    if (son) { const d = now - son; if (d > 0 && d < ATLA_MS) araliklar.push(d); }
    son = now;
    if (!pencereBas) { pencereBas = now; stage.takeGpuTimes(); }
    if (now - pencereBas < PENCERE_MS) return;

    pencereBas = now;
    const s = araliklar.sort((a, b) => a - b);
    araliklar = [];
    const g = stage.takeGpuTimes();
    if (s.length < 15) return;
    const med = yuzdelik(s, 0.5);
    yenileme = Math.min(yenileme, Math.max(YENILEME_ALT, yuzdelik(s, 0.1)));
    const ref = Math.min(yenileme, YENILEME_UST);
    const esik = Math.max(ref * ESIK, ESIK_ALT_MS);
    const gpu = g && g.length >= 5 ? yuzdelik(g.sort((a, b) => a - b), 0.5) : null;
    durum.medyanMs = +med.toFixed(1);
    durum.p95Ms = +yuzdelik(s, 0.95).toFixed(1);
    durum.gpuMs = gpu === null ? null : +gpu.toFixed(1);
    durum.yenilemeMs = +ref.toFixed(1);
    durum.esikMs = +esik.toFixed(1);

    if (durum.sabit || durum.bitti) return;
    const yavas = med >= esik && (gpu === null || gpu >= ref * GPU_PAYI);
    durum.yavasPencere = yavas ? durum.yavasPencere + 1 : 0;
    if (durum.yavasPencere < ART_ARDA) return;

    const k = stage.lowerQuality();
    durum.yavasPencere = 0;
    if (k < 0) { durum.bitti = true; return; }
    yaz();
    durum.gecmis.push({ sn: +((now - t0) / 1000).toFixed(1), kademe: k, medyanMs: durum.medyanMs, gpuMs: durum.gpuMs, yenilemeMs: durum.yenilemeMs });
    bekle = now + INIS_SONRASI_MS;
  }

  return { frame, sifirla, durum };
}
