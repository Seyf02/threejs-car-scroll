// Tamamı örnek içerik. Dizideki son eleman en yeni bölümdür.
const bolumler = [
  ['Debriyaj neden kayar?', 'Balata aşındığında motor devri artarken aynı hızlanmayı hissedemezsin.', 62000],
  ['Virajın içindeki tekerlek', 'Diferansiyel, virajın iç ve dış tarafındaki tekerleklerin farklı hızlarda dönmesini sağlar.', 174000],
  ['Motorun nefesi', 'Emme supabı açılınca hava silindire dolar. Supap kapanır ve sıkıştırma başlar.', 89000],
  ['Fren diski neden delikli?', 'Delikler diskin yüzeyinden su ve gazın uzaklaşmasına yardım eder.', 231000],
  ['Pistonun yolculuğu', 'Biyel kolu, pistonun ileri geri hareketini krank miline aktarır.', 136000],
  ['Kısa ve uzun oranlar', 'Kısa vites oranı tekerlekteki torku artırır. Uzun oran aynı hızda motor devrini düşürür.', 42000],
  ['Krankın dengesi', 'Krank milindeki karşı ağırlıklar dönen parçaların oluşturduğu kuvvetleri dengeler.', 119000],
  ['Virajda gövde hareketi', 'Denge çubuğu sağ ve sol süspansiyonu birbirine bağlar ve gövdenin yatmasını sınırlar.', 257000],
  ['Turbonun sesi', 'Egzoz gazı türbini döndürür. Aynı mildeki kompresör, emme havasını sıkıştırır.', 193000],
  ['V8 neden farklı duyulur?', 'Ateşleme sırası ve egzoz borularının düzeni, darbelerin kulağına hangi aralıklarla ulaştığını belirler.', 368000],
];

export const SERILER = ['Kaputun altında', 'Pist notları', 'Mekanik sesler', 'Kesit'].map(ad => ({ ad }));
export const TUM_REELS = bolumler.map(([baslik, ozet, views], i) => ({
  id: String(i + 1), baslik, ozet, views, seri: SERILER[i % SERILER.length].ad,
  tarih: new Date(Date.UTC(2026, 0, i + 1)).toISOString().slice(0, 10),
})).reverse();
export const instagram = {
  reels: TUM_REELS, gonderi: TUM_REELS.length, takipci: 8600,
  ilkPaylasim: TUM_REELS.at(-1).tarih, url: '',
};
export const youtube = { abone: 3250, video: 12, url: '' };
export const ozet = {
  igGun: TUM_REELS.length, igIzlenme: TUM_REELS.reduce((s, r) => s + r.views, 0),
  ytIzlenme: 97000, icerikSayisi: instagram.gonderi + youtube.video,
  enIyiReel: TUM_REELS.reduce((a, b) => a.views >= b.views ? a : b),
};
export const ARABA = {
  ad: 'Garaj', konu: 'Çalışan bir motorun içinde neler olur? Parçaları ayırıp işlevlerini gösteriyoruz.',
  instagram, youtube, seriler: SERILER, ozet,
};
export const KANALLAR = [ARABA, {
  ad: 'Açık Pist', konu: 'Viraj çizgisinden lastik seçimine, pist gününün kısa hikâyeleri.',
  instagram: { takipci: 1700, url: '' }, seriler: [{ad: 'Viraj çizgisi'}, {ad: 'Pist günü'}],
  ozet: { igIzlenme: 82500, icerikSayisi: 6 },
}];
export const yakindakiKanallar = [
  { ad: 'Ses Odası', konu: 'Aynı pistte farklı motorların seslerini dinliyoruz.', durum: 'Hazırlanıyor' },
];
export const sayiYazi = n => ['Sıfır', 'Bir', 'İki', 'Üç', 'Dört'][n] ?? String(n);
export const OLCUM_TARIHI = TUM_REELS[0].tarih.split('-').reverse().join('.');
export const SIRKET = { olcum: OLCUM_TARIHI };
