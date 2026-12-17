# A11y Görsel Denetçi

Web sayfalarındaki erişilebilirlik engellerini bulan, kaynak kodda düzelten ve düzeltmeyi yeniden tarayarak doğrulayan araç. Sayfa hem kodundan hem de tarayıcıda çizilmiş hâlinden incelenir. Ölçülebilen her şeyi kurallar ölçer; yapay zekâ yalnızca yazılması gereken metinlerde (alternatif metin, kontrol adı, alan etiketi) devreye girer. Her düzeltmeyi kullanıcı onaylar.

**Canlı sürüm:** [denetci.eduoti.com](https://denetci.eduoti.com)

> **Proje #25:** Erişilebilirlik (a11y) ihlallerini görsel analiz eden kod düzenleyici

![A11y Görsel Denetçi'nin çalışma yapısı](docs/sistem-yapisi.png)

## Sorun

Görme engelli ve az gören kullanıcılar düşük kontrastlı düğmeler, alt metni olmayan görseller, etiketsiz form alanları ve görünmeyen klavye odağı yüzünden birçok sayfayı kullanamıyor. Gri üzerine beyaz yazılmış bir "Sepete ekle" düğmesi tasarımda şık görünse de 2.16:1 kontrastla WCAG'nin istediği 4.5:1'in çok altında kalır. axe-core gibi ücretsiz araçlar bu engellerin bir kısmını bulur ama kodu düzeltmez; odak görünürlüğü, klavye erişimi ve dar ekranda yeniden akış gibi davranışa bağlı ölçütleri ise hiç test etmez.

## Nasıl çalışır

Araç beş aşamada ilerler:

1. **Hedef:** Sayfanın adresi (URL) ya da HTML kaynağı. İsteğe bağlı olarak ekran görüntüsü.
2. **Yakalama:** Adres verildiyse sunucu sayfayı Playwright ile Chromium'da 1280×800 piksellik pencerede açar, JavaScript çalıştıktan sonraki HTML'i ve kaydırarak 1-4 ekran görüntüsü alır. Kod, tarayıcıda betikleri kapalı bir çerçevede çizilir.
3. **Tespit:** Üç katman aynı çizilmiş sayfa üzerinde çalışır (aşağıdaki tablo).
4. **Düzeltme planı:** Kural tabanlı düzeltmeler ve yapay zekânın yazdığı metinler, gerekçesi ve güven düzeyiyle listelenir. Kullanıcı her birini tek tek onaylar.
5. **Doğrulama ve rapor:** Onaylanan düzeltmeler koda uygulanır, sayfa aynı üç katmanla yeniden taranır. Rapor ihlal sayısını önce ve sonra karşılaştırır, değişen satırları gösterir, düzeltilmiş HTML'i indirmeye sunar.

| Katman | Denetlediği ölçütler | Nasıl |
|---|---|---|
| **Kural motoru** | 1.4.3 metin kontrastı, 1.4.11 bileşen kontrastı, 1.1.1 metin alternatifi, 4.1.2 ve 2.4.4 erişilebilir ad, 3.3.2 etiket, 3.1.1 sayfa dili | Tarayıcının hesapladığı stillerden kesin ölçüm: saydamlık ve yarı saydam katmanlar hesaba katılır, erişilebilir ad ARIA kurallarına göre hesaplanır, WCAG muafiyetleri uygulanır. |
| **axe-core 4.14.1** | ARIA kullanımı, belge yapısı, listeler, başlıklar ve diğer axe kuralları | Ayrı ve yalıtılmış bir çerçevede çalışır. Kontrastı kural motoru ölçtüğü için axe'nin kontrast kuralı kapalıdır; aynı öğe için bulunan sorun bir kez sayılır. |
| **Tarayıcı testleri** | 2.4.7 odak görünürlüğü, 2.1.1 klavye erişimi, 1.4.10 yeniden akış, 1.4.12 metin aralığı, 2.4.11 odağın örtülmemesi | Davranış çizilmiş sayfada ölçülür: odaklı ve odaksız görünüm karşılaştırılır, çerçeve 320 piksele daraltılır, WCAG metin aralığı uygulanıp kırpılan metin aranır. |

**Düzeltmeler** yalnızca CSS özelliği ya da öznitelik değiştirir; öğe silinmez, sayfanın JavaScript'ine dokunulmaz. Kontrast düzeltmesi rengin tonunu korur, yalnızca açıklığını değiştirir (ör. düğme arka planı `#B0B0B0` → `#757575`, oran 2.16:1 → 4.60:1). Saydamlık yüzünden soluk görünen metinde önce `opacity` 1 yapılır. Bütün düzeltmeler bir izin listesinden geçer; tehlikeli değerler (`url(`, `@import`, `expression` vb.) reddedilir.

**Yapay zekâ** sunucuda [Ollama](https://ollama.com) ile çalışan açık bir modeldir (varsayılan `gemma3:4b`). Ücretli API kullanılmaz, denetlenen sayfalar sunucudan dışarı çıkmaz. Model ihlal aramaz ve saymaz; yalnızca kuralın yazamadığı metni yazar:

- **Alternatif metin:** Model görselin kendisini, yakındaki başlık ve çevre metinle birlikte görür.
- **İkonlu kontroller:** Model ikonun şeklini kapalı bir listeden seçer; ad sayfanın diline göre bir sözlükten gelir.
- **Alan etiketi:** Bağlamdan kısa bir ad yazılır.
- **Görsel inceleme:** Ekran görüntüsünde yalnızca renkle verilen bilgi (1.4.1) ve görsel içine gömülmüş metin (1.4.5) aranır. En fazla iki öneri verilir; bunlar ihlal sayısına katılmaz.

Bir görselin dekoratif olup olmadığına model değil kurallar karar verir; küçük model bu kararı tutarlı veremiyor.

## Değerlendirme

Araç dört etiketli sette axe-core ve HTML_CodeSniffer ile karşılaştırıldı. Ayrıntılar, yöntem ve sınırlar: [`eval/RESULTS.md`](eval/RESULTS.md).

| | A11y Görsel Denetçi | axe-core | HTML_CodeSniffer |
|---|---|---|---|
| Elle etiketlenmiş 24 sayfa (odak, klavye, yeniden akış, metin aralığı): yakalanan engel | **9/12** | 1/12 | 0/12 |
| W3C ACT test örnekleri: yakalanan engel | 99/113 | 99/113 | 34/113 |
| W3C ACT: temiz sayfada yanlış alarm | 4/227 | 4/227 | 25/227 |
| Ayrılmış 18 sayfa: yakalanan engel / yanlış alarm | **10/10 · 0/8** | 9/10 · 0/8 | 7/10 · 3/8 |

Otomatik düzeltmeler bağımsız yargıçlarla (axe-core, HTML_CodeSniffer ve ayrı tarayıcı ölçümleri) yeniden ölçüldü. Engel görülen 32 sayfanın 32'sinde düzeltmeden sonra engel kalktı; hiçbir düzeltme yeni bir WCAG ihlali doğurmadı. Ücretsiz araçların hiçbiri kod düzeltmediği için bu ölçüm yalnızca bu araç için anlamlı.

## Kurulum

### Coolify

1. Coolify'da **New Resource → Docker Compose** yolunu izleyip bu depoyu seçin. Coolify `docker-compose.yml` dosyasını kendisi bulur.
2. `web` servisine alan adını verin (ör. `https://denetci.eduoti.com`). Port: `3000`.
3. Dağıtımdan sonra **Logs** sekmesindeki `DAVET KODU:` satırını not edin; kullanıcılar bu kodla hesap açar (aşağıdaki [Kullanıcı girişi ve kayıt](#kullanıcı-girişi-ve-kayıt) bölümü).
4. İsteğe bağlı ortam değişkenleri:

   | Değişken | Varsayılan | Açıklama |
   |---|---|---|
   | `OLLAMA_MODEL` | `gemma3:4b` | Görsel destekli model. 8 GB RAM için `gemma3:4b`, 16 GB ve üzeri için `qwen2.5vl:7b` ya da `gemma3:12b` |
   | `OLLAMA_NUM_THREAD` | `6` | Modelin kullanacağı işlemci çekirdeği; sunucudaki vCPU sayısını yazın |
   | `MAX_IMAGES` | `2` | Bir istekte modele gönderilen en fazla görsel sayısı |
   | `RATE_CHAT_PER_HOUR` / `RATE_CAPTURE_PER_HOUR` | `300` / `30` | IP başına saatlik yapay zekâ ve sayfa yakalama sınırı |
   | `AUTH_INVITE_CODE` | otomatik | Kayıt için davet kodu. Boşsa üretilir ve günlüğe yazılır |
   | `AUTH_SESSION_HOURS` | `12` | Girişten sonra oturumun açık kalacağı süre (saat) |

5. **Deploy.** İlk açılışta `ollama-pull` servisi modeli bir kez indirir (gemma3:4b için yaklaşık 3,3 GB). Üst köşedeki rozet "Yapay zekâ hazır" olduğunda kullanıma hazırdır.

GPU yoksa model işlemcide çalışır; yapay zekâ adımı birkaç dakika sürebilir. NVIDIA GPU varsa `docker-compose.yml` içindeki `deploy` bloğunu açın.

### Kullanıcı girişi ve kayıt

Site her zaman giriş ister. Kullanıcılar `/kayit` sayfasında kendi hesaplarını açar; bunun için sizin verdiğiniz **davet kodunu** girmeleri gerekir. Kodu bilmeyen hesap açamaz.

1. Davet kodunu öğrenin. Coolify'da `web` servisinin **Logs** sekmesinde `DAVET KODU: xxxx-xxxx-xxxx` satırı görünür. Kod ilk açılışta otomatik üretilir ve kalıcı birimde saklanır. Kendi kodunuzu kullanmak isterseniz `AUTH_INVITE_CODE` değişkenine yazıp yeniden dağıtın.
2. Kodu hesap açmasını istediğiniz kişilere (öğrenciler, hakemler) verin. Siteye girip **Kayıt olun** bağlantısına tıklarlar; kullanıcı adı, şifre ve davet kodunu girince hesap açılır ve doğrudan içeri alınırlar.
3. Kodu değiştirdiğinizde eski kodla yeni hesap açılamaz; açılmış hesaplar çalışmaya devam eder.

Hesaplar `users.json` dosyasında, scrypt karması olarak tutulur (`denetci-data` birimi, `/app/data`). Yeniden dağıtımda silinmez. Oturum anahtarı da aynı yerde saklandığı için yeniden dağıtımdan sonra kimsenin oturumu kapanmaz.

İsteğe bağlı olarak `AUTH_USERS` ile ortamdan sabit hesap da verebilirsiniz: `node server/hash-password.mjs eda` komutu şifreyi gizli sorar ve `eda:scrypt.….…` satırını üretir; satırlar virgülle birleştirilir.

Acil durumda girişi tamamen kapatmak için `AUTH_DISABLED=1` verip yeniden dağıtın; site herkese açılır.

### Docker

```bash
docker compose up -d --build
```

### Yerel geliştirme (Docker'sız, sistemdeki Chrome ile)

```bash
cd server && npm install
PLAYWRIGHT_CHANNEL=chrome OLLAMA_URL=http://localhost:11434 node server.mjs
```

### Statik yayın (isteğe bağlı)

`public/` klasörü sunucu olmadan da yayınlanabilir (ör. Cloudflare Pages: build komutu boş, çıktı klasörü `public`). Sayfa açılınca `/api/health` ile sunucu arar; bulamazsa yalnızca kural motoruyla çalışır. Bu sürümde HTML yapıştırılarak denetim, düzeltme ve doğrulama yapılabilir; adresten yakalama ve yapay zekâ adımları sunucu ister.

## Güvenlik

- Sayfa ve bütün `/api/` uçları giriş ister. Hesap yalnızca davet koduyla açılır; yanlış davet kodu da hatalı giriş gibi sayılır ve bir bağlantıdan saatte en fazla 5 hesap açılabilir. Oturum, imzalı ve `HttpOnly` bir çerezde tutulur (HTTPS'te `Secure`, `SameSite=Lax`). Hatalı şifre denemeleri IP başına 15 dakikada 10, kullanıcı adı başına 20 ile sınırlıdır. Başka siteden gelen POST istekleri `Origin` başlığına bakılarak reddedilir. `/api/health` giriş istemez ama giriş yapılmamışsa yalnızca "ayakta" bilgisini döndürür.
- Denetlenen sayfanın betikleri hiçbir aşamada çalıştırılmaz.
- Yerel ağa, sunucunun kendisine ya da DNS'te özel IP adresine çıkan adresler taranmaz (SSRF koruması). Denetim sayfanın her alt isteğinde ve her yönlendirmeden sonra yinelenir.
- Ollama dışarıya açılmaz, yalnızca iç ağda çalışır.
- IP başına saatlik istek sınırı, yapay zekâ kuyruğu sınırı ve zaman aşımı vardır. Yakalanan HTML 3 MB, görseller 5 MB ile sınırlıdır.
- Bot korumasıyla karşılaşıldığında koruma aşılmaya çalışılmaz; kullanıcı kaynak kod moduna yönlendirilir.

## Dosyalar

| Dosya | Açıklama |
|---|---|
| `a11y-denetci.html` | Uygulamanın tek kaynak dosyası: arayüz, kural motoru, tarayıcı testleri, düzeltme ve doğrulama. |
| `scripts/build.mjs` | Kaynaktan yayınlanacak `public/index.html` dosyasını üretir, axe-core'u `public/vendor/` klasörüne kopyalar. |
| `public/` | Yayınlanan klasör: `index.html`, `vendor/axe.min.js` (axe-core, MPL-2.0), `_headers` (güvenlik başlıkları), `favicon.svg`. |
| `server/server.mjs` | Arka uç: statik site, `/api/capture` (Playwright ile sayfa yakalama), `/api/image` (görsel indirme), `/api/chat` (Ollama), `/api/health`. |
| `server/auth.mjs`, `server/hash-password.mjs` | Giriş ve davet kodlu kayıt (scrypt, imzalı oturum çerezi, deneme sınırı) ve ortam hesabı üreten komut. |
| `Dockerfile`, `docker-compose.yml` | Uygulama + Ollama + modeli indiren tek seferlik servis. |
| `eval/` | Değerlendirme: etiketli setler (`cases/`, `cases-heldout/`), çalıştırma ve puanlama betikleri, sonuçlar ([`RESULTS.md`](eval/RESULTS.md)). |
| `docs/` | Sistem yapısı şekli (SVG ve PNG). |

Kaynakta değişiklik yaptıktan sonra:

```bash
node scripts/build.mjs
```

Değerlendirmeyi yeniden çalıştırmak için (yaklaşık 15 dakika):

```bash
cd eval && npm install && node run.mjs && node score.mjs
```

## Standartlar

- **W3C WCAG 2.1 AA:** 1.1.1 metin dışı içerik, 1.3.1 bilgi ve ilişkiler, 1.4.3 kontrast (minimum), 1.4.10 yeniden akış, 1.4.11 metin dışı kontrast, 1.4.12 metin aralığı, 2.1.1 klavye, 2.4.4 bağlantı amacı, 2.4.7 odak görünürlüğü, 3.1.1 sayfa dili, 3.3.2 etiketler veya talimatlar, 4.1.2 ad, rol, değer
- **W3C WCAG 2.2 AA:** 2.4.11 odağın örtülmemesi (minimum)
- **ADA Title III:** ABD'de kamuya açık işletmelerin siteleri; fiili ölçüt WCAG 2.1 AA
- **AB Web Erişilebilirlik Direktifi 2016/2102:** EN 301 549 üzerinden WCAG 2.1 AA

Kontrast formülü: `(L1 + 0.05) / (L2 + 0.05)`, burada `L = 0.2126 R + 0.7152 G + 0.0722 B` (doğrusallaştırılmış sRGB).

## Akademik kaynaklar

- W3C, *Web Content Accessibility Guidelines (WCAG) 2.1*, Technical Specifications
- W3C, *Web Content Accessibility Guidelines (WCAG) 2.2*, Technical Specifications
- W3C, *Accessibility Conformance Testing (ACT) Rules*
- Rothman et al. (2024), *Transformers for NLP*
