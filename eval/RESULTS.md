# Değerlendirme sonuçları

İlk ölçüm: 16 Aralık 2026 · Chromium 158 · axe-core 4.14.1 · HTML_CodeSniffer 2.5.1 · Denetçi `0a0dec9` (yapay zekâ kapalı)

Bu sayfa Denetçi'nin neyi yakaladığını, neyi kaçırdığını ve düzeltmelerinin gerçekten işe yarayıp yaramadığını üç etiketli sette ölçer. Tüm tablolar `results/tables.md`'de, ham veri `results/raw.json`'da.

## Kısa sonuç

- **axe-core'un göremediği yerde Denetçi önde.** Elle etiketlenmiş sette (odak görünürlüğü, klavye, 320 px yeniden akış, metin aralığı) Denetçi 12 engelin 9'unu yanlış alarm vermeden yakaladı. axe-core 1'ini, HTML_CodeSniffer hiçbirini yakalamadı.
- **Klasik denetimlerde Denetçi, içindeki axe-core kadar iyi değil.** W3C ACT örneklerinde axe-core tek başına engellerin %88'ini %2 yanlış alarmla yakaladı; Denetçi %83'ünü %11 yanlış alarmla. Fark Denetçi'nin kendi kural motorundan geliyor: erişilebilir ad hesaplaması ve kontrastta hatalar var (aşağıda).
- **Düzeltmeler tutuyor, ama yanlış alarmlar da düzeltmeye dönüşüyor.** Bağımsız yargıçların da engel gördüğü 28 sayfanın 27'sinde, otomatik düzeltmeden sonra engel kayboldu. Hiçbir düzeltme yeni bir WCAG ihlali doğurmadı. Öte yandan temiz 236 sayfanın 17'sinde de düzeltme önerildi; bunların 6'sı kontrastın yanlış alarmlarından geliyor ve gereksiz. Ücretsiz araçların hiçbiri kod düzeltmiyor; bu ölçüm yalnızca Denetçi için anlamlı.
- **GOV.UK setinde** Denetçi 142 test sayfasının 45'inde kontrol sayfasında olmayan bir bulgu çıkardı; axe-core 42'sinde, HTML_CodeSniffer 58'inde. Bulguların engelle ilgisine insan bakmadı. Yayımlanmış WAVE ve Lighthouse sonuçlarıyla aynı ölçekte değil (aşağıda).

## Setler

| Set | Sayfa | Etiketin kaynağı |
|---|---|---|
| Elle etiketlenmiş (`cases/`) | 24 (12 engel, 12 temiz) | Bu depoda yazıldı. Etiketler araçlar çalıştırılmadan önce ayrı bir commit'le donduruldu (`2959e8d`). |
| W3C ACT test örnekleri | 337 (113 engel, 224 temiz) | W3C ACT kurallarından 23'ü. Açıklayıcılık gibi insan yargısı isteyen kurallar alınmadı. Betikli (13), gömülü içerikli (5) ve indirilemeyen (5) örnekler atlandı. |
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
| Denetçi (tümü) | 94/113 (%83) | 24/224 (%11) | %80 |
| Denetçi, axe'siz | 33/113 (%29) | 20/224 (%9) | %62 |
| axe-core | 99/113 (%88) | 4/224 (%2) | %96 |
| HTML_CodeSniffer | 34/113 (%30) | 25/224 (%11) | %58 |

Kural kırılımı `results/tables.md`'de. Öne çıkanlar:

- **Odak görünürlüğü (oj04fd):** yalnızca Denetçi yakaladı (1/1).
- **Kontrast (afw4f7):** Denetçi 6/10 yakaladı ve 6 yanlış alarm verdi; axe-core 7/10, yanlış alarm yok. Denetçi, axe'nin kontrast kuralını kendi motoruyla değiştirdiği için burada geriye düşüyor.
- **Form alanı adı (e086e5):** Denetçi 4/9, axe-core 9/9. Denetçi engeli buluyor ama 1.3.1 olarak etiketliyor ve aynı öğedeki axe bulgusunu (4.1.2) tekrar sayılmasın diye eliyor.
- **Görsel adı (23a2a8, 59796f, c487ae):** Denetçi 14 yanlış alarm verdi, axe-core 1.

### Bulunan hatalar (düzeltilmedi; ölçüm donmuş hâliyle duruyor)

1. **Erişilebilir ad hesaplanmıyor.** Alternatif metin ve ad kuralları yalnızca `alt` özniteliğine ve görünür metne bakıyor. `title`, `aria-label`, `aria-labelledby`, `role="presentation"` ve `aria-hidden="true"` yok sayılıyor. ACT'deki yanlış alarmların çoğu buradan geliyor.
2. **Kontrastta istisnalar eksik.** `aria-hidden` metin, devre dışı bırakılmış alanın etiketi ve dil içermeyen metin (sembol dizisi) kapsam dışı olmalı. `text-shadow` hesaba katılmıyor.
3. **Opaklık düzeltilmiyor.** `opacity:.3` olan metinde Denetçi rengi koyulaştırıyor ama opaklık kaldığı için engel sürüyor. Düzeltmenin yargıçlarca tutmadığı tek sayfa bu.
4. **Eksik etiket 1.3.1 olarak işaretleniyor.** Etiketsiz form alanı 4.1.2'yi de ihlal ediyor; axe ve ACT bu ölçütü kullanıyor.

Bu hatalar düzeltildiğinde ACT seti artık "görülmüş" sayılır. Sonraki ölçümde iyileşmeyi göstermek için GOV.UK seti ve yeni yazılacak elle etiketli sayfalar ayrı tutulmalı.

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
| Otomatik düzeltme uygulanan engelli sayfa | 31 |
| Yargıçların da engel gördüğü (doğrulanabilir) | 28 |
| Düzeltmeden sonra engel tamamen kalkan | 27 (%96) |
| Düzeltmenin yeni bir ölçüt ihlali doğurduğu | 0 |
| Temiz sayfaya düzeltme önerilen | 17/236 |

| Ölçüt | Doğrulanabilir | Giderilen |
|---|---|---|
| 1.4.3 Kontrast | 12 | 11 |
| 2.4.7 Odak görünürlüğü | 5 | 5 |
| 1.4.10 Yeniden akış | 5 | 5 |
| 1.4.12 Metin aralığı | 3 | 3 |
| 2.1.1 Klavye (kaydırılabilir alan, tabindex) | 3 | 3 |

**Temiz sayfalara önerilen düzeltmeler (17 sayfa):**
- 6'sı kontrastta (1.4.3): `aria-hidden` metin, devre dışı alanın etiketi, `text-shadow` ve sembol dizisi. Aynı ölçütte oldukları için gereksiz değişiklik sayılmalı.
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

Yerelde sistem Chrome'u ile: `PLAYWRIGHT_CHANNEL=chrome node run.mjs`. Tek set için: `--sets el`. W3C sunucusu hızlı isteklerde 429 döndüğü için indirmeler tek tek yapılır.
