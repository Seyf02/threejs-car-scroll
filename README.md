# Three.js Car Scroll

**[Canlı demoyu aç ↗](https://seyf02.github.io/threejs-car-scroll/)** · [3D otomobil](https://seyf02.github.io/threejs-car-scroll/models.html?model=car) · [V8 motor](https://seyf02.github.io/threejs-car-scroll/models.html?model=engine)

Kurulum gerekmez. Tam demoda aşağı kaydırarak otomobilden motora geçin.

Kaydırdıkça otomobilin etrafında dönen kamera, altı aşamada açılan V8 ve devir göstergesi. Otomobil ve motor JavaScript ile oluşturulur. Harici model dosyası veya API anahtarı gerekmez.

[![Otomobilin açılış sahnesi](docs/hero.jpg)](https://seyf02.github.io/threejs-car-scroll/)

## Çalıştırma

Node.js 24 ve npm ile kurulumu yapın.

```sh
git clone https://github.com/Seyf02/threejs-car-scroll.git
cd threejs-car-scroll
npm ci
npm run dev
```

Terminaldeki yerel adresi açın. Ana sayfada kaydırarak ilerleyin. Aynı adreste `/models.html?model=car` veya `/models.html?model=engine` yolunu açarak tek bir modeli görebilirsiniz.

## Kendi sitenize ekleme

```sh
npm run build
npm run preview
```

Önizlemede hem ana sayfayı hem de model sayfalarını kontrol edin. `dist/` klasörünün içindekileri, `assets/` klasörünü ve `LICENSES.txt` dosyasını bir arada tutarak sitenizin `/garaj/` dizinine yükleyin. Dosyalar göreli yollarla yüklenir. Sunucuda Node.js gerekmez. Tam sayfa için `/garaj/` adresine bağlantı verebilirsiniz.

### Sadece araba veya motor

![Tek başına otomobil](docs/car.jpg)
![Tek başına V8](docs/engine.jpg)

Mevcut bir sayfada aşağıdaki HTML örneğini kullanın. Motor için `model=car` kısmını `model=engine` olarak değiştirin.

```html
<iframe
  src="/garaj/models.html?model=car"
  title="Üç boyutlu otomobil"
  loading="lazy"
  style="display:block;width:100%;height:clamp(280px,55vw,650px);border:0"
></iframe>
```

[Model örneği](src/models.js) kendi kamerasını ve ışığını kurar. Model ekran dışında kaldığında veya ziyaretçi azaltılmış hareketi tercih ettiğinde dönüş durur. 3D görüntü için WebGL 2 gerekir. Ana sayfa WebGL olmadan da metin ve bağlantıları gösterir.

### Mevcut Three.js sahnesinde kullanma

Bu depodaki `src/home` ve `src/shared` klasörlerinin göreli yapısını koruyun. Aşağıdaki örnekte `scene` sizin sahnenizdir. Metalik yüzeyler için bir ortam haritası ekleyin. Kamera ve ortam örneği [src/models.js](src/models.js) içinde.

```js
import { createEngine } from './src/home/engine.js';

const motor = createEngine();
scene.add(motor.group);
motor.setRPM(1400);
motor.setExplode(0.35); // 0 birleşik, 1 tamamen ayrılmış

// Kendi çizim döngünüzde geçen süreyi saniye olarak verin.
// motor.update(deltaSeconds);

// Bölüm kapanırken önce sahneden çıkarın, sonra kaynakları bırakın.
// scene.remove(motor.group);
// motor.dispose();
```

Otomobil için [createCar](src/home/car.js) aynı şekilde bir `group` döndürür. Farlar için `setLights(1)`, tekerlek dönüşü için `setWheelSpin(5)` kullanın. Her karede `update(deltaSeconds)` çağırın.

## Özelleştirme

| Ne değişecek? | Dosya |
| --- | --- |
| Örnek marka, e-posta, menü, kaporta rengi ve motor plakası | [src/shared/site.js](src/shared/site.js) |
| Sayfa başlığı ve açıklaması | [index.html](index.html) |
| Açılış metni, kartlar ve düğmeler | [src/home/content.js](src/home/content.js) |
| Temsili kanal istatistikleri ve bölüm özetleri | [src/data/kanallar.js](src/data/kanallar.js) |
| Arayüz renkleri ve yazı tipleri | [src/shared/base.css](src/shared/base.css) |
| Kamera hareketi ve bölüm geçişleri | [src/home/story.js](src/home/story.js) |
| Altı motor etiketi | [src/home/engine.js](src/home/engine.js) |

Örneğin kaportayı koyu mavi yapmak için `boya: 0x123c78`, motor kapağı için `plaka: 'V8'` yazın. Değişiklikten sonra yeniden derleyin. Metin ve istatistikler örnektir. Yayımdan önce kendi içeriklerinizi, e-posta adresinizi ve sayfa başlığınızı girin. Şablon yerel ve güvenilir içerik içindir. Kullanıcı girdilerini doğrudan HTML içine yerleştirmeyin.

## Kendi GitHub Pages demonuzu yayımlama

Kendi deponuzun `origin` olarak ayarlandığını `git remote -v` ile kontrol edin. `npm run deploy` komutu projeyi derler ve yalnızca `dist/` içeriğini `origin` üzerindeki `gh-pages` dalına gönderir. Kaynak dalını değiştirmez. İlk yayında GitHub Pages ayarlarında dal üzerinden yayını seçin ve `gh-pages` dalının kök klasörünü kullanın. Sonraki güncellemelerde aynı komutu yeniden çalıştırın.

## Lisans

Projenin özgün kodu [MIT lisansıyla](LICENSE) sunulur. Ticari projelere uyarlayabilirsiniz. Kopyalarınızda telif ve izin bildirimini koruyun. Üçüncü taraf bağımlılıklar kendi lisanslarına tabidir. Bunlar arasında [GSAP](https://gsap.com/standard-license), Three.js, Lenis ve Fontsource yazı tipleri bulunur. Derleme bu bildirimleri `dist/LICENSES.txt` içinde toplar.
