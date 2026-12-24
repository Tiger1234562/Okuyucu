# Okuyucu

Kendi kitapların için e-kitap okuyucu. EPUB, PDF, TXT, MD ve HTML açar; PDF'i akan metne çevirir, dipnotları dokununca gösterir.

| | iPhone | Windows |
|---|---|---|
| Yapı | HTML, CSS, JavaScript (PWA) | Rust (Tauri 2), arayüz sistemdeki WebView2'de |
| Kurulum | GitHub Pages adresini Safari'de aç → Paylaş → **Ana Ekrana Ekle** | Releases → `windows` → `Okuyucu-Setup.exe` |
| Kitabı taşıma | Kitaplığın altında **İndir**: öbür cihazdan doğrudan gelir; ağ izin vermezse onayla şifreli olarak kendi Gist'inden geçer ve silinir | Aynısı |
| Güncelleme | Kendiliğinden; kitap açıksa kapanmasını bekler | Arkada iner, **Güncelle** düğmesi kurar ve yeniden açar |
| Kitaplar | Telefonda (IndexedDB), internetsiz çalışır | Diskte: `%LOCALAPPDATA%\com.tiger.okuyucu\kitaplik` |

**Eşitleme (isteğe bağlı):** Kaldığın yer ve notlar kendi GitHub hesabındaki gizli bir Gist'te birleşir (Ayarlar). Karakter defteri ve seriler aynı Gist'te `defter.json` dosyasındadır. Kitap dosyaları hiçbir yere gönderilmez ve bu depoya konmaz.

## Dosyalar

- `index.html` arayüz, `app.js` kitaplık ve okuma ekranı, `parse.js` dosya çeviricileri, `text.js` Kim bu ve yerinde düzeltme, `defter.js` isim bulma ve seri tanıma, `gonder.js` cihazdan cihaza aktarma, `store.js` saklama, `sync.js` Gist eşitlemesi
- `sw.js` internetsiz çalışma. Web dosyası değişince `node build.mjs` çalıştır, yoksa telefon yeni sürümü görmez.
- `desktop/src-tauri/src/library.rs` diskteki kitaplık, `main.rs` pencere, dosya açma, başlık çubuğu, `update.rs` kendini güncelleme
- `main` dalına her push'ta GitHub Actions Windows kurulumunu derler.

## Geliştirme

```
python3 -m http.server 8123          # web: http://127.0.0.1:8123
python3 tests/ekran.py               # telefon + masaüstü ekranları
python3 tests/esitleme.py            # iki cihaz, internetsiz açılış
python3 tests/yeni.py                # Kim bu, düzeltme, cetvel, harita
python3 tests/defter.py              # nerede kalmıştım, karakter defteri, seriler
python3 tests/saglamlik.py           # bir kez görülmüş hatalar
cd desktop && npm ci && npm run dev  # Windows uygulaması
```

Yazı tipleri SIL OFL (`fonts/LICENSE.txt`), pdf.js Apache 2.0, JSZip MIT.
