# Kutsal Engel



"Kutsal Engel" eksisozluk.com sitesi için geliştirilmiş bir Chrome uzantısıdır. Bu uzantı, bir entry'deki favori veren tüm kullanıcıları tek tıkla engellemenizi sağlar.

# İndir

[link-chrome]: https://chromewebstore.google.com/detail/kutsal-engel/gbgmacijebjonjjhmmdmndiacjcdlhao
'Version published on Chrome Web Store'

[<img src="https://raw.githubusercontent.com/alrra/browser-logos/90fdf03c/src/chrome/chrome.svg" width="48" alt="Chrome" valign="middle">][link-chrome] [<img valign="middle" src="https://img.shields.io/chrome-web-store/v/hlepfoohegkhhmjieoechaddaejaokhf.svg?label=%20">][link-chrome] ve diger Chromium tarayicilar


## Özellikler
### Nasıl kullanılır
- Engelle seçeneğinin altında hepsini yok et (5) göreceksiniz. Bu, çaylak ve uçmuş yazarlar hariç engellemeye müsait yazar sayısını verir.
- https://eksisozluk.com/ayarlar/tercihler sayfasında kutsal engel sekmesinden kimi, hangi başlıktan ve hangi entry’den dolayı engellediğinizi görebilirsiniz.
- Veriler lokalde saklanır, dışa aktarım (export) ve içe aktarım (import) yapabilirsiniz.

### ⭐ Ana Özellikler
- **Toplu Engelleme**: Entry'deki favori veren tüm kullanıcıları tek tıkla engelleyin
- **Engellenen Kullanıcı Sayısı**: Engellenen kullanıcı sayısını entry'de gösterin
- **Engellenen Kullanıcı Yönetimi**: Engellenen kullanıcıları görüntüleyin ve istediğiniz zaman engeli kaldırın
- **İlerleme Göstergesi**: Toplu engelleme işlemi sırasında ilerlemeyi takip edin
- **Türkçe Karakter Desteği**: Türkçe karakterler (ç, ğ, ı, ö, ş, ü) içeren kullanıcı adlarını doğru şekilde işler

### 🔧 Teknik Özellikler
- Manifest V3 uyumlu
- Chrome Storage API kullanarak yerel veri saklama
- Eksisozluk.com API'si ile entegrasyon
- Hızlı ve hafif performans (10MB'den az bellek kullanımı)
- Otomatik hata yönetimi ve yeniden deneme mekanizmaları

## Yerel Ortamda Çalıştırma

### Gereksinimler
- **Node.js**: v18+
- **Chrome Tarayıcı**: v88+ (Manifest V3 desteği için)
- **Git**: Versiyon kontrolü için
- **Eksisozluk.com Hesabı**: Manuel test için

### Kurulum Adımları

1. **Depoyu Klonlayın**:
   ```bash
   git clone <depo-url>
   cd like-blocker
   ```

2. **Bağımlılıkları Yükleyin**:
   ```bash
   npm install
   ```

3. **Chrome'da Uzantıyı Yükleyin**:
   - Chrome'u açın ve `chrome://extensions/` adresine gidin
   - Sağ üst köşeden **Geliştirici modu**'nu etkinleştirin
   - **Paketlenmemiş öğe yükle** butonuna tıklayın
   - `like-blocker/` klasörünü (içinde `manifest.json` olan) seçin
   - Uzantı, uzantılar listesinde görünecektir

4. **Test İçin Kullanım**:
   - Eksisozluk.com'a gidin (örneğin: https://eksisozluk.com/macos--55199?a=nice)
   - Entry'de favori veren kullanıcılar varsa, engelleme butonu görünecektir

### Geliştirme Komutları

```bash
# Testleri çalıştırın
npm test

# Testleri izleme modunda çalıştırın
npm test -- --watch

# Kapsam raporu oluşturun
npm test -- --coverage

# Linter'ı çalıştırın
npm run lint

# Linter hatalarını otomatik düzeltin
npm run lint -- --fix
```

### Kod Değişikliklerinden Sonra
- Kodda değişiklik yaptıktan sonra `chrome://extensions/` sayfasına gidin
- "Kutsal Engel" uzantısını bulun
- **Yeniden yükle** butonuna tıklayın
- Eksisozluk.com sekmelerini yenileyin

## Kullanım Kılavuzu

### 1. Toplu Engelleme
- Favori verilen bir entry'ye gidin
- Entry'nin altında, favori sayısının yanında engelleme butonu görünecektir
- Butona tıkladığınızda, tüm favori veren kullanıcılar otomatik olarak engellenecektir

### 2. İlerleme Takibi
- Engelleme işlemi sırasında, kaç kullanıcının engellendiği gösterilir
- "X/Y kullanıcı engelleniyor..." şeklinde ilerleme bilgisi alırsınız

### 3. Engellenen Kullanıcı Sayısı
- Engellenen kullanıcı sayısı, entry'de rozet şeklinde gösterilir
- Bu sayede hangi entry'lerden kaç kullanıcı engellediğinizi görebilirsiniz

### 4. Engellenen Kullanıcıları Yönetme
- Chrome araç çubuğundaki uzantı ikonuna tıklayın
- Açılan popup'ta tüm engellenen kullanıcıları görebilirsiniz
- İstediğiniz kullanıcının yanındaki "Engeli Kaldır" butonuna tıklayarak engeli kaldırabilirsiniz

### 5. Manuel Test Kontrol Listesi
- [ ] Uzantı Chrome'da yüklendi
- [ ] Eksisozluk.com'a giriş yapıldı
- [ ] Favorili entry'de engelleme butonu görünüyor
- [ ] 10 kullanıcıyı toplu engelleme çalışıyor
- [ ] İlerleme göstergesi doğru çalışıyor
- [ ] Engellenen kullanıcı sayısı doğru gösteriliyor
- [ ] Popup'tan engelli kaldırma çalışıyor
- [ ] Türkçe karakterli kullanıcı adları doğru işleniyor

## Teknik Detaylar

### API Entegrasyonu
- Engelleme işlemi için `https://eksisozluk.com/userrelation/addrelation/[userid]?r=m` endpoint'i kullanılır
- Kullanıcı ID'leri `/biri/[username]` sayfasından alınır
- Oturum çerezleri ve gerekli başlıklar otomatik olarak eklenir

### Veri Saklama
- Engellenen kullanıcılar `chrome.storage.local` ile saklanır
- Veri yapısı: `username`, `userId`, `blockedAt`, `source` bilgileri içerir
- İstatistikler (toplam engellenen, son engelleme tarihi) de saklanır

### Hata Yönetimi
- Ağ hatalarında otomatik yeniden deneme
- Eksik oturum durumunda uyarı gösterimi
- Rate limiting durumunda bekleme mekanizması

### Performans Kriterleri
- Buton enjeksiyonu: 100ms'den az
- 20 kullanıcı engelleme: 5 saniyeden az
- Bellek kullanımı: 10MB'den az

## Sorun Giderme

### Uzantı Yüklenmiyor
- `manifest.json` sözdizimini kontrol edin
- Manifest versiyonunun 3 olduğundan emin olun
- Konsol hatalarını kontrol edin

### Engelleme Butonu Görünmüyor
- Eksisozluk.com'da olduğunuzdan emin olun
- Sayfayı yenileyin
- Uzantıyı yeniden yükleyin

### API İstekleri Başarısız (401/403)
- Eksisozluk.com'a giriş yaptığınızdan emin olun
- Çerezlerin doğru olduğunu kontrol edin
- `host_permissions`'ın doğru ayarlandığını kontrol edin

### Veri Saklanmıyor
- `chrome.storage.local` kullandığınızdan emin olun
- Kota sınırlarını kontrol edin
- JS hatalarını kontrol edin

## Katkıda Bulunma

1. Bu depoyu fork edin
2. Feature branch oluşturun (`git checkout -b feature/amazing-feature`)
3. Değişikliklerinizi commit edin (`git commit -m 'Add amazing feature'`)
4. Branch'inizi push edin (`git push origin feature/amazing-feature`)
5. Pull Request oluşturun

## Lisans

Bu proje MIT lisansı altında lisanslanmıştır.

## İletişim

Sorularınız için issue açabilir veya pull request gönderebilirsiniz.
