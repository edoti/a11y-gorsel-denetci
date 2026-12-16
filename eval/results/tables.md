<!-- node score.mjs ile üretildi: 2026-12-16T20:08:26.225Z -->
## Elle etiketlenmiş set

| Araç | Yakalanan engel (duyarlılık) | Temiz sayfada yanlış alarm | Kesinlik | Uyarılar dahil duyarlılık |
|---|---|---|---|---|
| Denetçi (tümü) | 9/12 (75%) | 0/12 (0%) | 100% | 75% |
| Denetçi, axe’siz | 9/12 (75%) | 0/12 (0%) | 100% | 75% |
| axe-core | 1/12 (8%) | 0/12 (0%) | 100% | 8% |
| HTML_CodeSniffer | 0/12 (0%) | 0/12 (0%) | — | 25% |

| Ölçüt | Engel / temiz | Denetçi (tümü) | Denetçi, axe’siz | axe-core | HTML_CodeSniffer |
|---|---|---|---|---|---|
| 1.4.10 | 2 / 2 | 2/2 | 2/2 | 0/2 | 0/2 |
| 1.4.11 | 1 / 1 | 0/1 | 0/1 | 0/1 | 0/1 |
| 1.4.12 | 2 / 1 | 1/2 | 1/2 | 0/2 | 0/2 |
| 1.4.3 | 1 / 1 | 1/1 | 1/1 | 1/1 | 0/1 |
| 2.1.1 | 2 / 2 | 2/2 | 2/2 | 0/2 | 0/2 |
| 2.4.11 | 1 / 1 | 0/1 | 0/1 | 0/1 | 0/1 |
| 2.4.7 | 3 / 4 | 3/3 | 3/3 | 0/3 | 0/3 |

“3/5 · 1 YA”: 5 engelli sayfanın 3’ü yakalandı, temiz sayfalarda 1 yanlış alarm.

## Ayrılmış set (kural motoru düzeltmelerinden sonra yazıldı)

| Araç | Yakalanan engel (duyarlılık) | Temiz sayfada yanlış alarm | Kesinlik | Uyarılar dahil duyarlılık |
|---|---|---|---|---|
| Denetçi (tümü) | 10/10 (100%) | 0/8 (0%) | 100% | 100% |
| Denetçi, axe’siz | 10/10 (100%) | 0/8 (0%) | 100% | 100% |
| axe-core | 9/10 (90%) | 0/8 (0%) | 100% | 100% |
| HTML_CodeSniffer | 7/10 (70%) | 3/8 (38%) | 70% | 70% |

| Ölçüt | Engel / temiz | Denetçi (tümü) | Denetçi, axe’siz | axe-core | HTML_CodeSniffer |
|---|---|---|---|---|---|
| 1.1.1 | 3 / 2 | 3/3 | 3/3 | 3/3 | 3/3 · 1 YA |
| 1.4.3 | 4 / 2 | 4/4 | 4/4 | 3/4 | 3/4 · 2 YA |
| 2.4.4 | 1 / 2 | 1/1 | 1/1 | 1/1 | 0/1 |
| 4.1.2 | 2 / 2 | 2/2 | 2/2 | 2/2 | 1/2 |

“3/5 · 1 YA”: 5 engelli sayfanın 3’ü yakalandı, temiz sayfalarda 1 yanlış alarm.

## W3C ACT test örnekleri

| Araç | Yakalanan engel (duyarlılık) | Temiz sayfada yanlış alarm | Kesinlik | Uyarılar dahil duyarlılık |
|---|---|---|---|---|
| Denetçi (tümü) | 99/113 (88%) | 4/227 (2%) | 96% | 90% |
| Denetçi, axe’siz | 38/113 (34%) | 0/227 (0%) | 100% | 36% |
| axe-core | 99/113 (88%) | 4/227 (2%) | 96% | 90% |
| HTML_CodeSniffer | 34/113 (30%) | 25/227 (11%) | 58% | 37% |

| ACT kuralı | Engel / temiz | Denetçi (tümü) | Denetçi, axe’siz | axe-core | HTML_CodeSniffer |
|---|---|---|---|---|---|
| 0ssw9k Scrollable content can be reached with sequentia (2.1.1, 2.1.3) | 2 / 10 | 2/2 | 0/2 | 2/2 | 0/2 |
| 23a2a8 Image has non-empty accessible name (1.1.1) | 5 / 13 | 5/5 | 3/5 | 5/5 | 3/5 · 4 YA |
| 24afc2 Important letter spacing in style attributes is  (1.4.12) | 4 / 14 | 4/4 | 0/4 | 4/4 | 0/4 |
| 2779a5 HTML page has non-empty title (2.4.2) | 4 / 4 | 4/4 | 0/4 | 4/4 | 4/4 · 1 YA |
| 59796f Image button has non-empty accessible name (1.1.1, 4.1.2) | 3 / 9 | 3/3 | 2/3 | 3/3 | 3/3 · 4 YA |
| 59br37 Zoomed text node is not clipped with CSS overflo (1.4.4) | 5 / 9 | 0/5 | 0/5 | 0/5 | 0/5 |
| 6cfa84 Element with aria-hidden has no content in seque (4.1.2) | 5 / 8 | 5/5 · 1 YA | 0/5 | 5/5 · 1 YA | 0/5 |
| 78fd32 Important line height in style attributes is wid (1.4.12) | 6 / 17 | 6/6 | 0/6 | 6/6 | 0/6 |
| 7d6734 SVG element with explicit role has non-empty acc (1.1.1) | 4 / 6 | 4/4 | 0/4 | 4/4 | 0/4 |
| 97a4e1 Button has non-empty accessible name (4.1.2) | 5 / 12 | 5/5 | 5/5 | 5/5 | 5/5 · 3 YA |
| 9e45ec Important word spacing in style attributes is wi (1.4.12) | 4 / 14 | 4/4 | 0/4 | 4/4 | 0/4 |
| afw4f7 Text has minimum contrast (1.4.3) | 10 / 22 | 6/10 | 6/10 | 7/10 | 4/10 · 6 YA |
| akn7bn Iframe with interactive elements is not excluded (2.1.1) | 1 / 7 | 0/1 | 0/1 | 0/1 | 0/1 |
| b4f0c3 Meta viewport allows for zoom (1.4.4) | 7 / 9 | 7/7 | 0/7 | 7/7 | 0/7 |
| b5c3f8 HTML page has lang attribute (3.1.1) | 4 / 1 | 4/4 | 4/4 | 4/4 | 3/4 |
| bf051a HTML page `lang` attribute has valid language ta (3.1.1) | 4 / 2 | 4/4 | 0/4 | 4/4 | 1/4 · 1 YA |
| c487ae Link has non-empty accessible name (4.1.2, 2.4.4, 2.4.9) | 11 / 16 | 11/11 · 1 YA | 10/11 | 11/11 · 1 YA | 2/11 · 1 YA |
| cae760 Iframe element has non-empty accessible name (4.1.2) | 4 / 7 | 4/4 | 0/4 | 4/4 | 0/4 |
| de46e4 Element with lang attribute has valid language t (3.1.2) | 9 / 10 | 9/9 | 0/9 | 9/9 | 2/9 · 2 YA |
| e086e5 Form field has non-empty accessible name (4.1.2) | 9 / 13 | 9/9 · 2 YA | 5/9 | 9/9 · 2 YA | 5/9 · 2 YA |
| e88epe Image not in the accessibility tree is decorativ (1.1.1) | 4 / 13 | 0/4 | 0/4 | 0/4 | 0/4 |
| m6b1q3 Menuitem has non-empty accessible name (4.1.2) | 2 / 6 | 2/2 | 2/2 | 2/2 | 2/2 · 1 YA |
| oj04fd Element in sequential focus order has visible fo (2.4.7) | 1 / 5 | 1/1 | 1/1 | 0/1 | 0/1 |

“3/5 · 1 YA”: 5 engelli sayfanın 3’ü yakalandı, temiz sayfalarda 1 yanlış alarm.

## GOV.UK araç denetimi

| Araç | Hata olarak buldu | Hata ya da uyarı olarak buldu | Kaynak |
|---|---|---|---|
| Denetçi (tümü) | 32/142 (23%) | 45/142 (32%) | bu çalıştırma |
| Denetçi, axe’siz | 20/142 (14%) | 25/142 (18%) | bu çalıştırma |
| axe-core | 25/142 (18%) | 42/142 (30%) | bu çalıştırma |
| HTML_CodeSniffer | 38/142 (27%) | 58/142 (41%) | bu çalıştırma |
| WAVE | 25/142 (18%) | 45/142 (32%) | GOV.UK yayımlanmış sonuç |
| Lighthouse (Google) | 23/142 (16%) | 24/142 (17%) | GOV.UK yayımlanmış sonuç |
| axe (2017–18) | 41/142 (29%) | 41/142 (29%) | GOV.UK yayımlanmış sonuç |
| HTML_CodeSniffer (2017–18) | 29/142 (20%) | 30/142 (21%) | GOV.UK yayımlanmış sonuç |
| Siteimprove | 41/142 (29%) | 41/142 (29%) | GOV.UK yayımlanmış sonuç |
| Tenon | 46/142 (32%) | 48/142 (34%) | GOV.UK yayımlanmış sonuç |

| Kategori | Engel | Denetçi | axe-core | HTML_CodeSniffer | WAVE (yayımlanmış) |
|---|---|---|---|---|---|
| Buttons | 4 | 3 | 3 | 3 | 3 |
| Colour and Contrast | 6 | 4 | 4 | 0 | 4 |
| Content | 5 | 1 | 1 | 1 | 0 |
| CSS | 5 | 2 | 0 | 1 | 0 |
| Forms | 19 | 9 | 9 | 19 | 11 |
| Frames | 2 | 1 | 2 | 1 | 0 |
| Headings | 4 | 2 | 2 | 2 | 3 |
| HTML | 11 | 2 | 2 | 8 | 1 |
| Images | 10 | 4 | 3 | 4 | 2 |
| Keyboard Access | 16 | 3 | 1 | 5 | 2 |
| Language of content | 9 | 1 | 1 | 0 | 1 |
| Links | 20 | 4 | 4 | 4 | 10 |
| Lists | 4 | 3 | 3 | 0 | 0 |
| Multimedia | 3 | 1 | 2 | 0 | 0 |
| Navigation | 1 | 0 | 0 | 0 | 0 |
| Page Layout | 1 | 1 | 1 | 0 | 0 |
| Page Title | 3 | 0 | 0 | 0 | 2 |
| Tables | 11 | 2 | 2 | 9 | 2 |
| Typography | 8 | 2 | 2 | 1 | 4 |

## Düzeltme oranı

| | Sayı |
|---|---|
| Denetçi’nin otomatik düzeltme uyguladığı engelli sayfa | 35 |
| Bağımsız yargıçların da engeli gördüğü (doğrulanabilir) | 32 |
| Düzeltmeden sonra yargıçlara göre engel tamamen giden | 32 (100%) |
| Kısmen giden | 0 |
| Düzeltmenin yeni bir ölçüt ihlali doğurduğu sayfa | 0 |
| Temiz sayfadan düzeltme önerilen (gereksiz değişiklik) | 12/247 · 1.4.10: 12, 1.4.12: 1, 2.1.1: 1 |

| Ölçüt | Doğrulanabilir | Giderilen |
|---|---|---|
| 1.4.10 | 5 | 5 (100%) |
| 1.4.12 | 3 | 3 (100%) |
| 1.4.3 | 16 | 16 (100%) |
| 2.1.1 | 3 | 3 (100%) |
| 2.4.7 | 5 | 5 (100%) |

## Bağımsız yargıçların doğruluğu

Yargıçlar 20/24 sayfada etiketle uyuştu.

| Sayfa | Beklenen | Yargıçlar |
|---|---|---|
| focus-outline-none-link | engel 2.4.7 | işaretledi |
| focus-outline-zero-button | engel 2.4.7 | işaretledi |
| focus-outline-none-input | engel 2.4.7 | işaretledi |
| focus-default | temiz 2.4.7 | işaretlemedi |
| focus-box-shadow | temiz 2.4.7 | işaretlemedi |
| focus-custom-outline | temiz 2.4.7 | işaretlemedi |
| focus-background | temiz 2.4.7 | işaretlemedi |
| mouse-onclick-div | engel 2.1.1 | işaretlemedi ✗ |
| mouse-onclick-span-button | engel 2.1.1 | işaretlemedi ✗ |
| mouse-div-keyboard-ok | temiz 2.1.1 | işaretlemedi |
| mouse-real-button | temiz 2.1.1 | işaretlemedi |
| reflow-fixed-width | engel 1.4.10 | işaretledi |
| reflow-long-url | engel 1.4.10 | işaretledi |
| reflow-responsive | temiz 1.4.10 | işaretlemedi |
| reflow-table-scroll | temiz 1.4.10 | işaretlemedi |
| spacing-fixed-height | engel 1.4.12 | işaretledi |
| spacing-nowrap-button | engel 1.4.12 | işaretlemedi ✗ |
| spacing-min-height | temiz 1.4.12 | işaretlemedi |
| obscured-sticky | engel 2.4.11 | işaretlemedi ✗ |
| obscured-scroll-padding | temiz 2.4.11 | işaretlemedi |
| contrast-overlay | engel 1.4.3 | işaretledi |
| contrast-ok | temiz 1.4.3 | işaretlemedi |
| nontext-input-border | engel 1.4.11 | işaretledi |
| nontext-input-ok | temiz 1.4.11 | işaretlemedi |

