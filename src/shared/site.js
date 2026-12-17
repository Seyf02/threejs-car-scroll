export const SITE = {
  ad: 'APEX',
  adKisa: 'APEX',
  plaka: 'APEX',
  boya: 0x6e0d05,
  slogan: 'Mekaniği görünür kılıyoruz',
  eposta: 'hello@example.com',
  sosyal: [],
};

export const MENU = [
  { key: 'home', ad: 'Ana Sayfa', url: '#ust' },
  { key: 'motor', ad: 'Motor', url: '#motor' },
  { key: 'kanallar', ad: 'Kanallar', url: '#kanallar' },
  { key: 'hikayeler', ad: 'Hikâyeler', url: '#hikayeler' },
  { key: 'atolye', ad: 'Atölye', url: '#araba-bul' },
];

export const sayi = (n) => new Intl.NumberFormat('tr-TR').format(Math.round(n));
export const kisaSayi = (n) => {
  if (n >= 1e6) return (n / 1e6).toLocaleString('tr-TR', { maximumFractionDigits: 2 }) + ' Mn';
  if (n >= 1e3) return (n / 1e3).toLocaleString('tr-TR', { maximumFractionDigits: 1 }) + ' B';
  return sayi(n);
};
export const tl = (n) => sayi(n) + ' TL';
