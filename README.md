# A11y Görsel Denetçi

Web sayfalarındaki erişilebilirlik ihlallerini hem kodu okuyarak hem de sayfanın görüntüsüne bakarak bulan, WCAG 2.1 AA'ya göre düzelten ve düzeltmeyi yeniden tarayarak doğrulayan ajan.

> **Proje #25:** Erişilebilirlik (a11y) ihlallerini görsel analiz eden kod düzenleyici

## Sorun

Görme engelli ve az gören kullanıcılar, düşük kontrastlı butonlar, alt metni olmayan görseller ve etiketsiz form alanları yüzünden birçok sayfayı kullanamıyor. Gri üzeri beyaz metinli bir "Sepete ekle" butonu tasarımda şık görünse de 2.16:1 kontrastla WCAG'ın istediği 4.5:1'in çok altında kalır.

## Çözüm: hibrit doğrulama

| Katman | Görevi | Neden |
|---|---|---|
| **Kural motoru** (deterministik) | Her metin öğesinin gerçek ön plan ve arka plan rengini tarayıcıda ölçer, WCAG kontrast formülünü uygular. Eksik `alt`, isimsiz buton, etiketsiz alan ve eksik `lang` gibi kontrolleri yapar. | Kontrast oranı kesin bir hesaptır; tahmin edilmemelidir. |
| **Görsel analiz** (VLM, Claude) | Ekran görüntüsünde kuralların göremediği sorunları bulur: gradyan üstü metin, yalnızca renkle verilen bilgi, görünmeyen odak. Görselin gerçekte ne gösterdiğine bakarak alt metin yazar. Oranı kendisi tahmin etmez, kural motorunun araçlarını (`compute_contrast`, `suggest_color`) çağırır. | Bazı ihlaller yalnızca görüntüde anlaşılır. |
| **İnsan onayı** | Her düzeltme önerisi onaylanır, düzenlenir ya da reddedilir. | Otomatik düzeltme marka ve içerik kararlarını tek başına vermemeli. |

## Süreç

1. **Hedef:** Canlı adres (URL) ya da kaynak kod (HTML)
2. **Yakalama:** Ekran görüntüleri, erişilebilirlik ağacı, görünür metin
3. **Tespit:** Kural motoru, ardından Claude görsel analizi
4. **Düzeltme planı:** Onay kutulu, düzenlenebilir öneriler
5. **Doğrulama ve rapor:** Düzeltmeler uygulanır, sonuç yeniden taranır; önce/sonra karşılaştırması, kod farkı, CSS yaması ve Markdown rapor üretilir

Kontrast düzeltmeleri rengin tonunu korur, yalnızca açıklığı değiştirir. Örnek: buton arka planı `#B0B0B0` → `#757575`, oran 2.16:1 → 4.60:1.

## İki katmanlı yayın (API anahtarı yok)

| Katman | Adres | Çalışan özellikler |
|---|---|---|
| Herkese açık site | [a11y.eduoti.com](https://a11y.eduoti.com) (Cloudflare Pages) | Kural motoru, kaynak kod denetimi, düzeltme, doğrulama, rapor indirme |
| Yapay zeka katmanı | [claude.ai artifact](https://claude.ai/artifact/CoTyjW7QARSLmbXhdd2vm2) | Claude görsel analizi, canlı URL taraması, tarama geçmişi |

Claude, Anthropic API ya da anahtar kullanılmadan, sayfayı açan kişinin claude.ai hesabı üzerinden çalışır. Herkese açık sitede Claude gerektiren adımlarda "Claude ile aç" bağlantısı görünür.

## Üçüncü katman: kendi sunucunuz (Coolify, ücretli API yok)

Aynı uygulama kendi sunucunuzda tüm özellikleriyle çalışır. Yapay zekâ olarak sunucuda [Ollama](https://ollama.com) ile açık kaynak bir görsel model çalışır. Anthropic ya da başka bir ücretli API kullanılmaz, denetlenen sayfalar sunucudan dışarı çıkmaz.

| Özellik | Nasıl çalışır |
|---|---|
| Canlı adres taraması | Sayfa sunucudaki Chromium'da (Playwright) açılır. JavaScript çalıştıktan sonraki HTML ve ekran görüntüleri alınır. Kontrast bu gerçek DOM üzerinde **kesin** ölçülür, düzeltmeler bu koda uygulanıp yeniden taranarak doğrulanır. |
| Yapay zekâ analizi | Ekran görüntüleri ve HTML yerel modele gönderilir. Model alt metin, görsel sorun ve düzeltme önerir. Öneriler aynı güvenlik filtresinden geçer. |
| Kod düzeltme | Onaylanan düzeltmeler HTML'e uygulanır. Düzeltilmiş HTML, CSS yaması, rapor ve JSON indirilebilir. |
| Güvenlik | Yerel ağ ve sunucu adresleri taranamaz (SSRF koruması). Ollama dışarıya açılmaz. IP başına saatlik sınır vardır. |

### Coolify ile kurulum

1. Coolify'da **New Resource → Docker Compose** yolunu izleyip bu depoyu seçin. Coolify `docker-compose.yml` dosyasını kendisi bulur.
2. `web` servisine alan adını verin (ör. `https://a11y.eduoti.com`). Port: `3000`.
3. İsteğe bağlı ortam değişkenleri:

   | Değişken | Varsayılan | Açıklama |
   |---|---|---|
   | `OLLAMA_MODEL` | `gemma3:4b` | Görsel destekli model. 8 GB RAM için `gemma3:4b`, 16 GB ve üzeri için `qwen2.5vl:7b` ya da `gemma3:12b` |
   | `OLLAMA_TOOLS` | `0` | Model araç çağrısını destekliyorsa `1`: kontrastı model değil kural motorunun aracı ölçer |
   | `MAX_IMAGES` | `2` | Modele gönderilen ekran görüntüsü sayısı |
   | `RATE_CHAT_PER_HOUR` / `RATE_CAPTURE_PER_HOUR` | `60` / `30` | IP başına saatlik sınır |

4. **Deploy.** İlk açılışta `ollama-pull` servisi modeli bir kez indirir (gemma3:4b için yaklaşık 3,3 GB). Üst köşedeki rozet "Yapay zekâ hazır" olduğunda kullanıma hazırdır.

GPU yoksa model işlemcide çalışır ve bir analiz birkaç dakika sürebilir. NVIDIA GPU varsa `docker-compose.yml` içindeki `deploy` bloğunu açın.

Coolify olmadan da çalışır:

```bash
docker compose up -d --build
```

Yerelde geliştirme (Docker'sız, sistemdeki Chrome ile):

```bash
cd server && npm install
PLAYWRIGHT_CHANNEL=chrome OLLAMA_URL=http://localhost:11434 node server.mjs
```

Aynı `public/index.html` üç yerde de çalışır. Sayfa açıldığında önce Claude'un içinde olup olmadığına, sonra `/api/health` ile kendi sunucusunda olup olmadığına bakar. İkisi de yoksa Cloudflare Pages'teki gibi yalnızca kural motoruyla çalışır.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `a11y-denetci.html` | Tek kaynak dosya. claude.ai artifact'ı olarak yayınlanır. |
| `scripts/build.mjs` | Kaynağı Cloudflare için tam bir HTML belgesine çevirir (`public/index.html`). |
| `public/vendor/axe.min.js` | axe-core (MPL-2.0). Derleme sırasında `server/node_modules` içinden kopyalanır; Cloudflare Pages derleme yapmadığı için depoda da durur. Kural motorunun yanında, yalıtılmış bir çerçevede (`sandbox="allow-scripts"`, aynı köken yok) çalışır. Kontrastı kural motoru ölçtüğü için axe'ın kontrast kuralı kapalıdır; iki motorun aynı öğe için bulduğu sorunlar bir kez sayılır. |
| Katman 2 (tarayıcı testleri) | Kaynak kodun işlendiği çerçevede ölçülür: klavye odağının görünürlüğü (2.4.7; `:focus` kuralları sınıfa çevrilerek taklit edilir, odak taşınmaz), odağın sabit öğelerin altında kalması (2.4.11), fareyle çalışıp klavyeyle ulaşılamayan öğeler (2.1.1), 320 px'te yatay kaydırma (1.4.10) ve WCAG metin aralığında kırpılan metin (1.4.12). Odak, yeniden akış ve metin aralığı için CSS düzeltmesi önerilir; doğrulama aynı testleri yeniden çalıştırır. |
| `public/` | Cloudflare Pages'in yayınladığı klasör: `index.html`, `_headers` (güvenlik başlıkları), `favicon.svg`. |
| `eval/` | Değerlendirme: elle etiketlenmiş 24 sayfa, W3C ACT test örnekleri ve GOV.UK araç denetimi üzerinde Denetçi'yi axe-core ve HTML_CodeSniffer ile karşılaştırır; düzeltmelerin tutup tutmadığını bağımsız ölçümlerle sınar. Sonuçlar: [`eval/RESULTS.md`](eval/RESULTS.md). |
| `server/server.mjs` | Kendi sunucunuz için arka uç: statik site, `/api/capture` (Playwright), `/api/chat` (Ollama), `/api/health`. |
| `Dockerfile`, `docker-compose.yml` | Coolify ya da Docker ile kurulum: uygulama + Ollama + modeli indiren tek seferlik servis. |

Kaynakta değişiklik yaptıktan sonra:

```bash
node scripts/build.mjs
```

## Cloudflare Pages'e yayın

1. Cloudflare panelinde **Workers & Pages → Create → Pages → Connect to Git** yolunu izleyin.
2. GitHub hesabınızı bağlayıp bu depoyu seçin.
3. Ayarlar:
   - **Framework preset:** None
   - **Build command:** boş bırakın
   - **Build output directory:** `public`
4. **Save and Deploy.** Site `https://<proje-adı>.pages.dev` adresinde yayına girer.
5. Bundan sonra `main` dalına yapılan her push otomatik olarak yeniden yayınlanır.

### Özel alan adı: a11y.eduoti.com

`eduoti.com` aynı Cloudflare hesabında olduğu için DNS kaydı elle girilmez:

1. Pages projesinde **Custom domains → Set up a custom domain** yolunu izleyin.
2. `a11y.eduoti.com` yazıp **Continue → Activate domain** düğmelerine basın. Cloudflare, `a11y` için `a11y-gorsel-denetci.pages.dev` adresine giden CNAME kaydını kendisi ekler ve SSL sertifikasını verir.
3. Durum **Active** olunca site `https://a11y.eduoti.com` adresinde açılır.

CNAME kaydını Pages'e eklemeden önce elle girmeyin; aksi halde site 522 hatası verir.

## Standartlar

- **W3C WCAG 2.1 AA:** 1.1.1 metin dışı içerik, 1.3.1 bilgi ve ilişkiler, 1.4.3 kontrast (minimum), 1.4.11 metin dışı kontrast, 2.4.4 bağlantı amacı, 3.1.1 sayfa dili, 4.1.2 ad, rol, değer
- **ADA Title III:** ABD'de kamuya açık işletmelerin siteleri; fiili ölçüt WCAG 2.1 AA
- **AB Web Erişilebilirlik Direktifi 2016/2102:** EN 301 549 üzerinden WCAG 2.1 AA

Kontrast formülü: `(L1 + 0.05) / (L2 + 0.05)`, burada `L = 0.2126 R + 0.7152 G + 0.0722 B` (doğrusallaştırılmış sRGB).

## Akademik kaynaklar

- W3C, *Web Content Accessibility Guidelines (WCAG) 2.1*, Technical Specifications
- Rothman et al. (2024), *Transformers for NLP*
