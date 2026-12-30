# Sunum taslağı ve demo akışı

Slaytların içeriği ve demo akışı. Sayılar [RAPOR_TASLAGI.md](RAPOR_TASLAGI.md)'deki tablolardan; o belge değişirse
burası da güncellenir. **[EKİP]**: kimin hangi bölümü anlatacağı; dersin zorunlu bir slayt şablonu olup olmadığı.

Deste claude.ai'de; bağlantıyı Samet paylaşır. 15 slayt var, her slaytın konuşma notu destede. 29 Aralık 2026'da
baştan yazıldı: eski deste (17 ana, 6 yedek slayt) kalabalıktı ve projeyi bilmeyen birine anlaşılmıyordu. Aynı gün
üç yedek slayt ve slaytların altındaki dipnotlar da çıkarıldı (dipnotlardaki sınırlar konuşma notlarında); deste
"Sorularınızı alalım" ile biter.
Deste değişirse bu tabloyu da güncelleyin.

Yeni destenin kuralları: her slaytta tek fikir; "Faz 3", "altın koşul", "S7" gibi iç adlar yok; ayrıntı notlarda ve
raporda. Slaytlarda LLM yerine "dil modeli", zincir yerine "bizim sistem" yazıyor.

**Süre:** konuşma notları demo dışında ~710 kelime, yani ~6 dakika (dakikada 120 kelimeyle hesaplandı, provayla
ölçülmedi); demo 5 dakika. Eski destenin hedefi ~20 dakikaydı: ders daha uzun bir sunum istiyorsa slayt eklemek
gerekir.

## Slaytlar

| # | Başlık | İçerik | Not |
|---|---|---|---|
| 1 | Türkçe isteklerden ders programı | Göktuğ Gezer, Furkan İşeri, Samet Karaca, Deniz Şenol; Yapay Zekaya Giriş, 2026-2027 Güz | Danışman satırı yok; ad kesinleşince eklenir [EKİP] |
| 2 | İstekler düz Türkçe cümleler | Dört örnek istek; "gelemiyor" kesin, "mümkünse" rica | Hocalar ve dersler gerçek, cümleleri biz yazdık: slaytta yazmıyor, konuşurken söyleyin |
| 3 | Hepsi tek bir haftaya sığmalı | Bölümümüzün haftalık programı: 117 ders saati, 20 hoca, 12 derslik, 8 şube | Üç örnek istekle panelin kurduğu program. Başka bölümlerin verdiği dersler yok ([GAZI_BOLUMU.md](GAZI_BOLUMU.md)) |
| 4 | Dil modeli tek başına yazınca dersler çakıştı | Çarşamba 16:30: aynı hoca, aynı derslikte iki şubeye birden ders veriyor; aynı programda 10 kural ihlali | GS2'nin demo kaydındaki sadece LLM programı (gemma4:12b). Canlı kıyasta sayı farklı çıkabilir |
| 5 | Cümleyi dil modeli anlar. Programı çözücü kurar. | gemma4:12b ve OR-Tools; işbölümü | Projenin ana fikri |
| 6 | Model her cümleyi bir koşula çeviriyor | İki cümle parçalarına ayrılmış: kim, ne zaman, ne kadar kesin | Koşul türlerinin hepsi [KOSUL_SEMASI.md](KOSUL_SEMASI.md)'de |
| 7 | Üç ajan ve bir çözücü sırayla çalışıyor | Ayrıştırıcı → doğrulayıcı (en çok 3 deneme) → çözücü → uzlaştırıcı | Doğrulayıcının LLM öz-kontrolü isteğe bağlı; demoda kapalı |
| 8 | Dil modelini nerede, nasıl kullandık? | Üç iş: ayrıştırıcı (cümle → koşullar), uzlaştırıcı (çelişen istekler → açıklama ve öneriler), kıyas (dersler, kurallar, istekler → programın tamamı) | Model eğitilmedi, istem ve örnek verildi. Doğrulayıcının öz-kontrolü de modeli kullanabiliyor; demoda kapalı |
| 9 | Bazen istekler birlikte olmuyor | İsmail Hoca'nın 9 saati, iki gün × 4 saate sığmıyor; en küçük değişiklik: günlük sınır 5 saat | GS3. Çelişkiyi ve değişikliği çözücü buluyor, LLM değil |
| 10 | Canlı demo | Panelin ekran görüntüsü; aşağıdaki akış | 5 dk |
| 11 | Sistemi iki kurgusal bölümle ölçtük | 60 test cümlesi (40 + 20), 14 senaryo (8 + 6), 4 dil modeli, 3 tekrar | İstemler yalnızca geliştirme setinde ayarlandı |
| 12 | Bizim sistemin her programı kurallara uydu | 205 programın 205'i geçerli; sadece LLM'in 141 programının hiçbiri değil | Geçerli program, isteğin doğru anlaşıldığını göstermez: slaytta yazmıyor, konuşurken söyleyin |
| 13 | Model cümleyi ne kadar doğru anlıyor? | Tam eşleşme (bölüm 1 / 2): gemma4:12b 0,97 / 0,95; qwen3.5:9b 0,95 / 0,55; 4b 0,90 / 0,90; 2b 0,42 / 0,25 | Öz-kontrol kapalı. 9b'nin düşüşünün çoğu kimlik kırpma (EH7 yerine H7); bu analiz ölçümden sonra yapıldı |
| 14 | Henüz bilmediklerimiz | Gerçek bölümde ölçüm yok; test cümlelerini hocalar yazmadı (40'ını ekip, 20'sini yapay zekâ aracı); modelin açıklamaları ölçülmedi | Kısa ve açık söylemek güven verir |
| 15 | Cümleyi dil modeli anlıyor, programı çözücü kuruyor. | Tek cümlelik sonuç; sorular; depo adresi | |

Çıkarılan üç yedek slaytın konuları sorulursa: koşul türleri [KOSUL_SEMASI.md](KOSUL_SEMASI.md)'de, güven aralıkları
[BELIRSIZLIK.md](BELIRSIZLIK.md)'de, yeni istek gelince programın korunması [YENIDEN_PLANLAMA.md](YENIDEN_PLANLAMA.md)'de.
Eski destedeki öteki konular (öz-kontrolün bedeli, anlamsal ölçüt, McNemar kıyasları, uzlaşma ölçümü, tekrarlanabilirlik)
da slaytlarda yok; onlar raporda.

## Demo akışı (5 dk)

### Panelle (önerilen)

`python -m planlayici.panel` ([PANEL.md](PANEL.md)). Solda istekler, sağda program; modelin yazdığı koşullar canlı görünür.
1–4. adımlar başlangıç ekranındaki **Sırayla deneyin** listesinden tek tıkla başlar.

Panel bölümümüzün gerçek dersleri ve hocalarıyla açılır ([GAZI_BOLUMU.md](GAZI_BOLUMU.md)). Kıyas uzun sürer: sunumdan önce
çalıştırılır, demoda **Son çalıştırmalar**'dan açılır (aynı tarayıcıda, en çok 15 sonuç). Çelişki canlı da gösterilebilir;
~1 dakikayı beklemek istemezseniz onu da önceden çalıştırın.

| Adım | Panelde | Gösterilecek | Süre (gemma4:12b, sunum laptopu) |
|---|---|---|---|
| 0. Hazırlık | Paneli açın, sağ üstte "gemma4:12b hazır" yazmasını bekleyin. "Sadece LLM yazsaydı?" ve "Birlikte sağlanamayan istekler" adımlarını birer kez çalıştırın | Son çalıştırmalar'da "kıyasta … ihlal" ve ✕ işaretli satırlar | hazırlanma ~21 sn, kıyas ~4,5 dk, çelişki ~1 dk |
| 1. İstek → program | 1. adım: "Türkçe istekten programa" | Modelin JSON'u yazılırken görünür; koşul isteğin altına gelir; "2. sınıflar" iki şube için iki koşul oldu; zorunlu / tercih; programda sağlandı ✓ | 20–21 sn |
| 2. Yeni istek | Kutuya "Hüseyin Hoca sadece salı ve çarşamba günleri gelebiliyor." yazıp **Yeni isteği programa ekle** | Model yalnız bu isteği okur; 39 ders satırının 1'i yer değiştirir, nereden nereye geçtiği yazar. Vakit varsa **Baştan kur** (~3 sn) ile farkı gösterin | ~7 sn |
| 2b. Yanlış ad (isteğe bağlı) | "Ahmet Hoca cuma günleri gelemiyor" yazıp ekleyin | Bölümde Ahmet yok; model yine de birini seçiyor (denemede Ayhan Erdem). Söz denetimi koşulu **kapalı** getirip uyarıyor. Sonra isteği silin | ~7 sn |
| 3. Çelişki | Son çalıştırmalar → ✕ işaretli satır (GS3) ya da 3. adım | Çelişen iki kart, haftalık yük (9 saat), en küçük gevşetmeler; "Günlük sınır 4 yerine 5 saat olsun"da **Uygula**. **LLM'in açıklaması burada yanlış:** 9 saati 5 sayıyor; çelişkiyi ve çözümü çözücü bulduğu için onlar doğru | Uygula ~4 sn |
| 4. Kıyas | Son çalıştırmalar → "kıyasta … ihlal" (GS2), sonra **Kıyas** görünümü | Zincirin programında ihlal yok; sadece LLM'inkinde var (kayıttaki koşuda 10) | önceden |
| 5. Sonuçlar (atlanabilir) | **Deneyler** sekmesi | Demodan sonra gelen 11–13. slaytlardaki sayıların kaynağı; bu ölçümler iki kurgusal bölümle yapıldı | anında |

Süreler 29 Aralık 2026'da sunum laptopunda (RTX 4070, 8 GB) yeni panelden ölçüldü; öz-kontrol kapalı, bir ya da iki koşu. Kıyas
yeni panelde yeniden ölçülmedi. Kurgusal bölümlerin masaüstü süreleri: PANEL.md, "Ölçülen süreler". Vakit darsa önce 5
ve 2b, sonra 2. adım atlanabilir. Model çalışmazsa **Örnekler**'deki senaryolar modele sorulmadan çözülür. Örnek istekler uydurmadır, hocaların
gerçek istekleri değildir: izleyiciye söyleyin.

**Sunum bilgisayarında Ollama yoksa** ya da model yavaşsa: `kurulum.cmd --kayittan` ile kurup
`baslat.cmd` ile açın. Proje zaten kuruluysa `baslat.cmd --kayittan` yeter.

- LLM'li adımlar (1–4) gemma4:12b'nin kaydedilmiş cevaplarıyla yürür. Kayıtta GS1–GS5, S1–S8, ES1–ES6
  ve örnek istekler var ([KURULUM.md](KURULUM.md)).
- 0. adım gerekmez. 5. adım için sonuç zip'i açılmış olmalı; kurulum betiği
  İndirilenler'de bulursa açar.
- Çözücü, çelişki tespiti ve önerilerin denenmesi o bilgisayarda canlı çalışır. LLM adımları kayıttaki
  hızda oynar; beklemeden göstermek için ayarlardan **Kayıttaki hızda oynat**'ı kapatın. 2b adımı kayıtta yok, canlı model ister.
- Üst barda "Kayıttan oynatma" yazar. **İzleyiciye söyleyin:** cevaplar önceden
  aynı modelle kaydedildi; tablodaki süreler canlı ölçüldü.

### Komut satırıyla (yedek)

Hazırlık (sunumdan önce, aynı makinede):

```bash
export LLM_MODEL=gemma4:12b LLM_DUSUNME=none   # PowerShell: $env:LLM_MODEL = "gemma4:12b"; $env:LLM_DUSUNME = "none"
ollama ps                                      # yalnızca demonun modeli yüklü olmalı
ollama stop qwen3.5:9b                         # başka model yüklüyse boşaltın
python -m planlayici.llm.dene                  # bağlantı testi; ilk çağrı modeli yükler (~30 sn)
# Yedek sayfalar: canlı çalışmazsa bunlar açılır
python -m planlayici.demo --senaryo S7 --kiyas --cikti sonuclar/yedek_s7.html
python -m planlayici.demo --senaryo S4 --cikti sonuclar/yedek_s4.html
python -m planlayici.demo --senaryo S4 --altin --cikti sonuclar/yedek_s4_llmsiz.html
```

| Adım | Komut | Gösterilecek | Ölçülen süre: gemma4:12b / qwen3.5:9b |
|---|---|---|---|
| 1. İstek → program | `python -m planlayici.demo --veri veriler/ornek_bolum.json "Ahmet Hoca cuma günleri gelemiyor" "2. sınıfların dersleri mümkünse sabah olsun" "Algoritma Analizi ikişer saat blok halinde işlensin" --ac` | Koşullar tablosu (zorunlu / tercih, ✓), sınıfların haftalık programı | 8 sn / 12–15 sn |
| 2. Çelişki | `python -m planlayici.demo --senaryo S4 --ac` | "Çözüm yok", kırmızı satırlar (çelişen çift), uzlaştırıcının açıklaması ve çözücünün denediği öneriler (✓ / ✗) | 10 sn / 29–76 sn |
| 3. Kıyas | `python -m planlayici.demo --senaryo S7 --kiyas --ac` | Zincirin programı ✓; sadece LLM'in atama sayısı ve ihlal listesi | 18 sn / 50 sn |

Süreler 7 Aralık 2026'da bu makinede (RTX 5070 Ti 16 GB) ölçüldü: model ısınmış ve tek başına
yüklüyken, öz-kontrol ve kalite aşaması açık. Üç adımda da iki model aynı koşulları çıkardı; S4'te
ikisi de çelişen çifti (#0, #1) buldu. S4'ün gemma4:12b süresi öneri denetimi eklendikten sonra
(8 Aralık) yeniden ölçüldü: 10,4 sn, değişmedi; qwen3.5:9b'ninki yeniden ölçülmedi.

- **[EKİP] Demo modeli: gemma4:12b öneriliyor.** Faz 4'te en doğru model; demoda adımlar 1,5–7 kat kısa
  sürdü ve sayfada gereksiz uyarı çıkmadı. qwen3.5:9b'de öz-kontrol iki doğru koşula "tam
  doğrulanamadı" uyarısı bıraktı (Algoritma Analizi'nin bloğu, Matematik I'in Amfi'si). Uyarı sayfada
  sarı kutu olarak görünüyor; izleyiciye açıklamak gerekir. 9b'nin süresi de öz-kontrolün tekrar
  denemeleri yüzünden koşudan koşuya değişiyor (S4: 29 ve 76 sn).
- **Tek model yüklü olsun.** Ölçerken qwen3.5:9b de yüklüyken gemma4:12b'nin adımları 24 / 37 / 53 sn
  sürdü (tek başınayken 8 / 10 / 18).
- **Kıyas adımında sadece LLM'in sayıları modele ve koşuya göre değişiyor.** S7'de gemma4:12b 40 atama
  ve 3 temel kural ihlali, qwen3.5:9b 127 atama ve 136 ihlal verdi; Faz 3 ölçümünde (qwen3.5:9b) 65
  atama ve 53 ihlaldi. gemma4:12b'nin programı neredeyse tam olduğu için fark daha az çarpıcı, ama
  program yine geçersiz.
- `--llm-kontrol-yok` süreyi kısaltır ama 9b'de yorumlama hatası kaçabilir: S4 9 sn sürdü ama "Elif
  Hoca perşembe günleri gelemiyor" yalnızca sabah saatleri diye çıktı (Faz 3'teki S5 hatasının
  benzeri). gemma4:12b'de öz-kontrol Faz 4'te sonucu değiştirmedi.
- Program kalitesi aşaması demoda varsayılan olarak açık (+1–2 sn); `--kalite-yok` kapatır.
- LLM yoksa ya da yavaşsa: yedek sayfalar. `--altin` LLM'siz çalışır; uzlaştırıcının yerine kural
  tabanlı yedek açıklama görünür (sayfada belirtiliyor).
- Sayfalar `sonuclar/` altına yazılır ve repoya girmez.
- [EKİP] Demo, sunum yapılacak makinede en az bir kez provadan geçmeli; süreler o makineye göre değişir.
