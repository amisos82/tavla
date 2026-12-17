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
- **Zar atmak:** Sıra sendeyken tahtaya tıkla (ya da Boşluk). Üstteki **Otomatik at** açıksa zar kendiliğinden atılır.
- **Hamle:** Pula bir kez tıkla, pul zar kadar kendisi gider. Önce soldaki zar oynanır; o zarla gidemiyorsa diğer zar oynanır.
- **⇆** (zarların altında): Hangi zarın önce oynanacağını değiştirir. Klavye: S.
- **↶** (zarların yanında): O turdaki hamleleri geri alır. Klavye: Backspace.
- Oynanacak zar kalmayınca sıra kendiliğinden rakibe geçer (1 saniye içinde ↶ ile vazgeçebilirsin).
- Fareyle pulun üstüne gelince nereye gideceği görünür.
- 💬 düğmesi sohbeti ve puan durumunu açar (geniş ekranda sağda hep açık durur).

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
