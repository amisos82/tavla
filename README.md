# Tavla — Arkadaşlarla Online

Linkle masaya oturulan, iki kişilik online tavla. Ahşap tahta, sohbet, puan durumu, 3 sayılık maç (mars 2 sayı).

## Render'a yükleme

1. **GitHub'da yeni repo aç:** github.com → sağ üst **+** → **New repository** → ad: `tavla` → **Create repository**.
2. **Dosyaları yükle:** Açılan sayfada **uploading an existing file** linkine tıkla. Zip'ten çıkan klasörün *içindeki* her şeyi (`public` klasörü dahil) sürükleyip bırak → **Commit changes**.
3. **Render'da servis oluştur:** dashboard.render.com → **New +** → **Web Service** → GitHub'ı bağla → `tavla` reposunu seç.
4. Ayarlar:
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance Type:** Free
5. **Create Web Service** → birkaç dakika sonra `https://tavla-xxxx.onrender.com` adresi hazır olur.

## Oynama

- Siteye gir → **Yeni Masa Aç** → **Linki kopyala** → arkadaşına gönder.
- İlk giren Beyaz, ikinci giren Siyah olur; sonra gelenler izleyici olarak katılır ve sohbete yazabilir.
- Pula tıkla → altın işaretli yere tıkla. Çift tıklama büyük zarı oynar.
- **Geri Al:** O turdaki hamleleri geri alır. **Onayla:** Sırayı rakibe verir.
- Klavye: Boşluk/Enter = zar at / onayla, Backspace = geri al.

## Bilinmesi gerekenler (ücretsiz Render)

- 15 dakika kimse girmezse sunucu uyur; ilk girişte ~1 dakika bekletir.
- Masalar ve skorlar sunucunun hafızasında tutulur. Sunucu uyursa ya da yeniden başlarsa masalar sıfırlanır.

## Geliştirme

```
npm install
npm start      # http://localhost:3000
npm test       # kural testleri
```

Maç uzunluğu `game.js` içindeki `MATCH_TARGET` değişkeninden değiştirilebilir.
