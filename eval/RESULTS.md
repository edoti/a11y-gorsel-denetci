# Değerlendirme sonuçları

Güncel ölçüm: 16 Aralık 2026, kural motoru düzeltmelerinden sonra · Chromium 158 · axe-core 4.14.1 · HTML_CodeSniffer 2.5.1 · yapay zekâ kapalı
İlk ölçüm: aynı gün, Denetçi `0a0dec9`. Özeti `results/ilk-olcum-summary.json`'da; farklar aşağıdaki "Kural motoru düzeltmeleri" bölümünde.

Bu sayfa Denetçi'nin neyi yakaladığını, neyi kaçırdığını ve düzeltmelerinin gerçekten işe yarayıp yaramadığını dört etiketli sette ölçer. Tüm tablolar `results/tables.md`'de, ham veri `results/raw.json`'da.

## Kısa sonuç

- **axe-core'un göremediği yerde Denetçi önde.** Elle etiketlenmiş sette (odak görünürlüğü, klavye, 320 px yeniden akış, metin aralığı) Denetçi 12 engelin 9'unu yanlış alarm vermeden yakaladı. axe-core 1'ini, HTML_CodeSniffer hiçbirini yakalamadı.
- **Klasik denetimlerde Denetçi artık axe-core düzeyinde.** W3C ACT örneklerinde ikisi de 113 engelin 99'unu yakaladı, ikisi de temiz sayfalarda 4 yanlış alarm verdi. Bu 4 alarm axe'nin kendi bulguları; Denetçi'nin kural motoru ACT'de hiç yanlış alarm vermedi. İlk ölçümde Denetçi 94 engel yakalıyor ve 24 yanlış alarm veriyordu; aradaki fark, ölçümün bulduğu dört kural motoru hatasının düzeltilmesinden geliyor. ACT bu düzeltmelerde kullanıldığı için artık "görülmüş" bir set. Düzeltmelerden sonra yazılan 18 sayfalık ayrılmış sette Denetçi 10 engelin 10'unu yanlış alarmsız yakaladı (eski motor 9/10, 4 yanlış alarm); axe-core 9/10.
- **Düzeltmeler tutuyor.** Bağımsız yargıçların da engel gördüğü 32 sayfanın hepsinde otomatik düzeltmeden sonra engel kayboldu. Hiçbir düzeltme yeni bir WCAG ihlali doğurmadı. Temiz 247 sayfanın 12'sine düzeltme önerildi; hepsi yeniden akış, metin aralığı ya da klavyede ve gereksiz oldukları bu veriyle gösterilemiyor (aşağıda). Kontrasttaki gereksiz düzeltmeler (ilk ölçümde 6) kalmadı. Ücretsiz araçların hiçbiri kod düzeltmiyor; bu ölçüm yalnızca Denetçi için anlamlı.
- **GOV.UK setinde** Denetçi 142 test sayfasının 45'inde kontrol sayfasında olmayan bir bulgu çıkardı; axe-core 42'sinde, HTML_CodeSniffer 58'inde. Bu set düzeltmelerde kullanılmadı; sonuç ilk ölçümle aynı. Bulguların engelle ilgisine insan bakmadı. Yayımlanmış WAVE ve Lighthouse sonuçlarıyla aynı ölçekte değil (aşağıda).

## Setler

| Set | Sayfa | Etiketin kaynağı |
|---|---|---|
| Elle etiketlenmiş (`cases/`) | 24 (12 engel, 12 temiz) | Bu depoda yazıldı. Etiketler araçlar çalıştırılmadan önce ayrı bir commit'le donduruldu (`2959e8d`). |
| W3C ACT test örnekleri | 340 (113 engel, 227 temiz) | W3C ACT kurallarından 23'ü. Açıklayıcılık gibi insan yargısı isteyen kurallar alınmadı. Betikli (15) ve gömülü içerikli (5) örnekler atlandı. İlk ölçümde indirilemeyen 5 örnek bu kez indi; 3'ü eklendi, 2'si betikli. |
| Ayrılmış set (`cases-heldout/`) | 18 (10 engel, 8 temiz) | Kural motoru düzeltmelerinden sonra yazıldı, etiketler çalıştırmadan önce donduruldu (`e83d318`). Düzeltilen dört hatanın ACT'de olmayan çeşitlemeleri; aşırı muafiyeti yakalamak için "hâlâ engel" örnekleri de var. |
| GOV.UK accessibility-tool-audit | 142 engel | GDS erişilebilirlik ekibi, MIT lisanslı. Yayımlanmış WAVE, Lighthouse, Siteimprove sonuçları 2017–2018 tarihli. |

## Araçlar

- **Denetçi (tümü):** kural motoru + axe-core katmanı + tarayıcı testleri. Yapay zekâ kapalı; o adım yavaş ve deterministik değil, ayrı ölçülmeli.
- **Denetçi, axe'siz:** axe-core katmanının bulguları çıkarılmış hâli; Denetçi'nin kendi katmanlarının katkısını gösterir.
- **axe-core 4.14.1:** varsayılan ayarlar. Bu, gerçek ücretsiz rakip.
- **HTML_CodeSniffer 2.5.1:** WCAG2AA; yalnızca hata ve uyarılar sayıldı, "notice" (elle bakın) sayılmadı. axe'den bağımsız ikinci motor.
- **Lighthouse:** ayrıca çalıştırılmadı. Erişilebilirlik denetimi axe-core kurallarının bir alt kümesi, dolayısıyla axe'nin yakalamadığını yakalayamaz.
- **WAVE:** ücretsiz otomatik bir yolu yok (API ücretli). Yalnızca GOV.UK'nin yayımlanmış sonuçları gösterildi; bu çalıştırmada ölçülmedi.

## 1. Elle etiketlenmiş set

| Araç | Yakalanan engel | Temiz sayfada yanlış alarm |
|---|---|---|
| Denetçi | 9/12 (%75) | 0/12 |
| axe-core | 1/12 (%8) | 0/12 |
| HTML_CodeSniffer | 0/12 (%0; uyarılar dahil %25) | 0/12 |

| Ölçüt | Engel | Denetçi | axe-core | HTML_CodeSniffer |
|---|---|---|---|---|
| 2.4.7 Odak görünürlüğü | 3 | 3 | 0 | 0 |
| 2.1.1 Klavye | 2 | 2 | 0 | 0 |
| 1.4.10 Yeniden akış | 2 | 2 | 0 | 0 |
| 1.4.12 Metin aralığı | 2 | 1 | 0 | 0 |
| 1.4.3 Kontrast (yarı saydam katman) | 1 | 1 | 1 | 0 |
| 1.4.11 Bileşen kontrastı | 1 | 0 | 0 | 0 |
| 2.4.11 Odağın örtülmemesi | 1 | 0 | 0 | 0 |

Temiz kontrollerdeki zor örnekler (gölgeyle odak, arka plan rengiyle odak, kaydırmalı veri tablosu, klavyeyle çalışan özel düğme) yanlış alarm üretmedi.

**Kaçırılanlar:** `white-space:nowrap; overflow:hidden` olan düğmede metin aralığı; form alanının soluk kenarlığı (1.4.11); yapışkan başlığın altında kalan odak (2.4.11; yalnızca geri Tab'la ortaya çıkıyor).

Bu set küçük ve Denetçi'nin güçlü olduğu alanlara göre yazıldı. Yakalanan 9 engelin 5'i (`outline:none` bağlantı, tıklanan `div`, sabit yükseklikli kutu, 600 px kutu, uzun adres) Katman 2 geliştirilirken kullanılan test sayfasındakilere çok benziyor; etiketler önceden dondurulmuş olsa da bu bir örtüşme. Bağımsız kanıt: ACT'nin odak görünürlüğü örneği (oj04fd) ve GOV.UK'nin odak ve sahte düğme sayfaları; üçünü de yalnızca Denetçi yakaladı. Sonuç "Denetçi bu ölçütleri test ediyor, diğerleri etmiyor" olarak okunmalı, genel bir başarı oranı olarak değil.

## 2. W3C ACT test örnekleri

| Araç | Yakalanan engel | Temiz sayfada yanlış alarm | Kesinlik |
|---|---|---|---|
| Denetçi (tümü) | 99/113 (%88) | 4/227 (%2) | %96 |
| Denetçi, axe'siz | 38/113 (%34) | 0/227 (%0) | %100 |
| axe-core | 99/113 (%88) | 4/227 (%2) | %96 |
| HTML_CodeSniffer | 34/113 (%30) | 25/227 (%11) | %58 |

Kural kırılımı `results/tables.md`'de. Öne çıkanlar:

- **Odak görünürlüğü (oj04fd):** yalnızca Denetçi yakaladı (1/1).
- **Kontrast (afw4f7):** Denetçi 6/10, yanlış alarm yok; axe-core 7/10. Denetçi'nin kaçırdığı 4 örneğin 3'ü metnin arka plan görselinin üstünde olduğu örnekler; Denetçi bunları "elle bakın" olarak işaretliyor, hata saymıyor.
- **Form alanı adı (e086e5):** Denetçi de axe-core da 9/9. İkisinin de 2 yanlış alarmı axe'nin `aria-required-attr` kuralından.

## Kural motoru düzeltmeleri (ikinci ölçüm)

İlk ölçüm kural motorunda dört hata buldu. Hepsi düzeltildi, ardından dört set yeniden ölçüldü.

1. **Erişilebilir ad hesaplanmıyordu.** Alternatif metin ve ad kuralları yalnızca `alt`'a ve görünür metne bakıyordu. Artık sadeleştirilmiş bir accname hesabı var: `aria-labelledby`, `aria-label`, `alt`, içerik ve `title` sırayla deneniyor. `aria-hidden` ya da görünmeyen alt öğeler ada katılmıyor. `role="none|presentation"` öğe odaklanamıyorsa geçerli sayılıyor, gizli görseller atlanıyor.
2. **Kontrastta muafiyetler eksikti.** Artık kapsam dışı olanlar:
   - zeminle neredeyse aynı renkte ve `aria-hidden` olan metin (görünür ama soluk `aria-hidden` metin hâlâ hata),
   - devre dışı alanın etiketi (`label` içinde, `for` ya da `aria-labelledby` ile bağlı),
   - harf ya da rakam içermeyen diziler.

   Metnin çevresini saran yumuşak gölge (hale) zemin olarak hesaba katılıyor; sert alt gölge katılmıyor. Adı `aria-label` ile verilmiş bir düğmedeki 1–2 karakterlik işaret ("X") simge sayılıp 3:1 ile ölçülüyor (1.4.11).
3. **Opaklık düzeltilmiyordu.** Eski düzeltme, saydam metnin ekranda görünen rengini koyulaştırmaya çalışıyordu; siyah metin için önerdiği renk (#757575) aslında daha açıktı ve engel sürüyordu. Artık önce `opacity` değeri düşük olan öğe (metnin kendisi ya da bir atası) `opacity:1` yapılıyor, yetmezse renk de ayarlanıyor.
4. **Eksik etiket 1.3.1 olarak işaretleniyordu.** Artık 4.1.2. Eski etiket, aynı öğedeki axe bulgusunu da eliyordu. Ölçüt düzelince başka iki yanlış alarm görünür oldu, onlar da düzeltildi: gizli ya da `role="none"` alanlar atlanıyor. Yalnızca placeholder'ı olan alan artık 4.1.2 değil, 3.3.2 hatası: placeholder erişilebilir ad veriyor (axe ve ACT de böyle sayıyor), ama yazmaya başlayınca kaybolduğu için etiket yerine geçmiyor. Bu alanlara artık otomatik düzeltme önerilmiyor. Eskiden placeholder metni `aria-label`'a kopyalanıyordu; adı zaten olan alanda bu hiçbir şeyi değiştirmiyordu. Görünür etiket eklemek tasarım kararı.

| | İlk ölçüm | Düzeltmelerden sonra |
|---|---|---|
| ACT: yakalanan engel (Denetçi) | 94/113 | 99/113 |
| ACT: temiz sayfada yanlış alarm (Denetçi) | 24/224 | 4/227 (hepsi axe'nin) |
| ACT: kural motorunun kendi yanlış alarmı | 20/224 | 0/227 |
| Ayrılmış set: yakalanan / yanlış alarm | 9/10 · 4/8 | 10/10 · 0/8 |
| Elle etiketlenmiş set | 9/12 · 0/12 | 9/12 · 0/12 |
| GOV.UK: hata / hata ya da uyarı | 33 · 45 | 33 · 45 |
| Düzeltme oranı | 27/28 | 32/32 |
| Temiz sayfaya önerilen düzeltme | 17/236 | 12/247 |

İki set arasında yalnızca ortak olan 337 ACT örneği karşılaştırıldığında da sonuç aynı: yakalanan 94 → 99, yanlış alarm 24 → 4.

**Bunu nasıl okumalı:**
- ACT'deki iyileşme iyimser bir tahmin; düzeltmeler doğrudan ACT örneklerine bakılarak yazıldı.
- Ayrılmış set bağımsız kanıt, ama küçük (18 sayfa) ve düzeltmeleri yazan kişi tarafından hazırlandı. Kuralı aşırı geniş yazmayı yakalamak için "hâlâ engel" örnekleri içeriyor: sert gölge, görünen `aria-hidden` metin, rakamlı dizi, odaklanabilir `role="none"` görsel. Bunların hepsi hâlâ yakalanıyor.
- Ayrılmış set yazılıp çalıştırıldıktan sonra ACT'deki yanlış alarmlara bakılarak üç değişiklik daha yapıldı: düğmedeki 1–2 karakterlik işaretin 3:1 ile ölçülmesi, placeholder'lı alanın 3.3.2'ye taşınması, gizli ve `role="none"` alanların atlanması. Ayrılmış sette bunlara ait örnek yok, bağımsız olarak doğrulanmadılar. İşaret kuralı tek bir ACT örneğinden çıkarıldı ve "hâlâ engel" karşılığı yok.
- GOV.UK düzeltmelerde hiç kullanılmadı; sonuçları değişmedi.

Eski motorun ayrılmış setteki sonucu `results/held-eski-motor-*.json` dosyalarında; `node run.mjs --sets held --public <eski derleme>/public --out held-eski-motor-raw.json` ile üretildi.

## 3. GOV.UK araç denetimi

| Araç | Hata olarak buldu | Hata ya da uyarı olarak buldu | Kaynak |
|---|---|---|---|
| Denetçi (tümü) | 33 (%23) | 45 (%32) | bu çalıştırma |
| Denetçi, axe'siz | 21 (%15) | 25 (%18) | bu çalıştırma |
| axe-core 4.14.1 | 25 (%18) | 42 (%30) | bu çalıştırma |
| HTML_CodeSniffer 2.5.1 | 38 (%27) | 58 (%41) | bu çalıştırma |
| WAVE | 25 (%18) | 45 (%32) | yayımlanmış, 2017–18 |
| Lighthouse | 23 (%16) | 24 (%17) | yayımlanmış, 2017–18 |
| Siteimprove | 41 (%29) | 41 (%29) | yayımlanmış, 2017–18 |
| Tenon | 46 (%32) | 48 (%34) | yayımlanmış, 2017–18 |

**Yöntem farkı:**
- **Bu çalıştırmada:** her test sayfası, aynı şablondaki boş bir kontrol sayfasıyla karşılaştırıldı. Kontrolde olmayan herhangi bir bulgu "buldu" sayıldı; bulgunun engelle ilgili olup olmadığına insan bakmadı. Bu yöntem bulunan sayısını şişirebilir; en çok HTML_CodeSniffer'ı şişirir, çünkü her sayfada çok sayıda genel uyarı veriyor.
- **Betikler kaldırıldı:** araçlar aynı HTML'i görsün diye test sayfalarındaki betikler çıkarıldı. Akordeon, lightbox, araç ipucu ve ESC tuşu gibi JavaScript'e bağlı engeller bu çalıştırmada hiç yok.
- **GOV.UK'nin yayımlanmış sonuçlarında:** her bulguyu bir insan değerlendirmiş ve sayfalar betikleriyle birlikte test edilmiş.

Bu yüzden ölçülen ve yayımlanmış satırlar aynı ölçekte değil. Ölçülen dört satır ise kendi aralarında karşılaştırılabilir.

**Yalnızca Denetçi'nin bulduğu GOV.UK engelleri** (axe-core ve HTML_CodeSniffer hiçbir şey bulmadı). Bulgular tek tek elle kontrol edildi:
- *Klavye odağı görsel olarak belirtilmiyor:* doğru; `a.no-outline` için 2.4.7.
- *Sahte düğmeye klavyeyle ulaşılamıyor:* doğru; `div#webchat` için 2.1.1 uyarısı.
- *Metin büyütülünce içerik okunamıyor:* ilgili; aynı paragrafta metin aralığı testi kırpılma buldu (1.4.12). Engelin asıl ölçütü 1.4.4.
- *Görselin metin alternatifi kısmi:* şans eseri; bulgu alternatif metinle değil, geniş görselin 320 px'te taşmasıyla (1.4.10) ilgili. Gerçek bir yakalama sayılmamalı.

## 4. Düzeltme oranı

Denetçi'nin otomatik düzeltmelerini uygulayıp sonucu Denetçi'nin kendisiyle değil, bağımsız yargıçlarla yeniden ölçtük:
- axe-core
- HTML_CodeSniffer
- `run.mjs` içindeki ayrı tarayıcı ölçümleri: gerçek Tab ve ekran görüntüsü karşılaştırmasıyla odak, 320 px'de sayfa genişliği, WCAG metin aralığında kırpılma, form alanı kenarlık kontrastı

| | Sayı |
|---|---|
| Otomatik düzeltme uygulanan engelli sayfa | 35 |
| Yargıçların da engel gördüğü (doğrulanabilir) | 32 |
| Düzeltmeden sonra engel tamamen kalkan | 32 (%100) |
| Düzeltmenin yeni bir ölçüt ihlali doğurduğu | 0 |
| Temiz sayfaya düzeltme önerilen | 12/247 |

| Ölçüt | Doğrulanabilir | Giderilen |
|---|---|---|
| 1.4.3 Kontrast (4'ü ayrılmış setten) | 16 | 16 |
| 2.4.7 Odak görünürlüğü | 5 | 5 |
| 1.4.10 Yeniden akış | 5 | 5 |
| 1.4.12 Metin aralığı | 3 | 3 |
| 2.1.1 Klavye (kaydırılabilir alan, tabindex) | 3 | 3 |

**Temiz sayfalara önerilen düzeltmeler (12 sayfa):**
- İlk ölçümdeki 6 gereksiz kontrast düzeltmesi kalmadı.
- 12'si yeniden akışta (1.4.10), çoğu ACT 0ssw9k'nin sabit genişlikli kaydırma bölümlerinde. Bu sayfalar yalnızca ACT kuralının ölçütü (2.1.1) için temiz; 320 px'te gerçekten taşıyor olabilirler. Gereksiz olduklarını bu veriyle söyleyemeyiz.

**Yargıçların kendi doğruluğu:** elle etiketli 24 sayfanın 20'sinde etiketle uyuştu. Kaçırdıkları:
- 2.1.1'in iki sayfası: klavye için yargıç yazılmadı; o düzeltmeler axe'ye dayanıyor.
- `nowrap` düğme.
- Yapışkan başlık.

Yargıçların kaçırdığı engeller doğrulanabilir sayılmadığı için düzeltme oranını şişirmez.

**Sınırlar:**
- Klavye bulguları (tıklanan `div`) otomatik düzeltilmiyor; JavaScript gerekiyor.
- 2.4.11 için Denetçi'de de yargıçta da geri Tab yürüyüşü yok.
- Yapay zekânın yazdığı alternatif metinlerin kalitesi burada ölçülmedi; bunun için insan puanlaması gerekir.

## Yeniden çalıştırma

```
cd eval
npm install
node run.mjs            # yaklaşık 15 dakika; ilk çalıştırmada setleri indirir (.cache/)
node score.mjs          # results/summary.json ve results/tables.md
```

Yerelde sistem Chrome'u ile: `PLAYWRIGHT_CHANNEL=chrome node run.mjs`. Tek set için: `--sets el` (setler: `el`, `act`, `govuk`, `held`). Başka bir derlemeyi ölçmek için `--public <dizin> --out <dosya>.json`, puanlamak için `node score.mjs --in <dosya>.json --prefix <ön-ek>`. W3C sunucusu hızlı isteklerde 429 döndüğü için indirmeler tek tek yapılır.
