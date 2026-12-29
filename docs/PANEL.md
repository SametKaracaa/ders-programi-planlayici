# Etkileşimli panel

Tarayıcıda çalışan, projenin tamamını deneyip görmek için bir panel: Türkçe istekleri yazıp programı
kurdurmak, her ajana ne sorulduğunu ve ne cevap geldiğini izlemek, koşulları açıp kapatarak "ya şöyle
olsaydı?" diye denemek, hazır programa sonradan istek eklemek, çelişkileri incelemek ve deney
sonuçlarına örnek örnek bakmak. Bilgisayarınızda çalışır; ek kurulum istemez (yalnızca Python'un standart
kütüphanesi ve projenin kendi kodu).

```powershell
python -m planlayici.panel
```

Kurulum betiğiyle kurduysanız `.\baslat.cmd` (macOS / Linux: `./baslat.sh`) aynı işi yapar; sanal
ortamı etkinleştirmek gerekmez ve seçenekleri aynen geçirir. Komut tarayıcıda `http://127.0.0.1:8765`
adresini açar. Komut penceresi açık kaldığı sürece panel çalışır; kapatmak için o pencerede **Ctrl+C**.

**İlk kez açanlar:** başlangıç ekranındaki **Sırayla deneyin** adımlarından birine tıklayın. İstekler kendiliğinden
yazılır, çalıştırma başlar ve program aynı sayfada açılır.

Panel zaten açıksa komut (ya da kısayol) yenisini başlatmaz, açık olanı tarayıcıda gösterir. Açık olan eski
sürümse yeni bir portta yenisi açılır, eskisinde de sayfanın üstünde yeniden başlatmanız gerektiği yazar.

| Seçenek | Anlamı |
|---|---|
| `--port 9000` | Başka port. Varsayılan 8765; doluysa sonraki 9 port denenir |
| `--acma` | Tarayıcıyı kendiliğinden açma (adresi kendiniz açarsınız) |
| `--yeni` | Aynı panel açık olsa da yenisini başlat |
| `--sonuclar KLASOR` | Deney sonuçlarının okunacağı klasör. Varsayılan `sonuclar/` |
| `--kayittan` | Ollama'sız: LLM'in cevapları kayıttan gelir (aşağıda, "Kayıttan oynatma") |
| `--kaydet` | Canlı modelin her cevabını kayda da yazar; kendi demonuzu kayıttan oynatmak için |
| `--host 0.0.0.0` | Aynı ağdaki başka bilgisayarlar da tarayıcıdan açabilir; verilecek adresi yazar. Parola yok (aşağıda, "Güvenlik ve gizlilik") |

## Ne gerekir

- Kurulum: [KURULUM.md](KURULUM.md) (tek komut: `kurulum.cmd`, macOS / Linux'ta `./kurulum.sh`).
  Panel için başka paket gerekmez.
- **Modelsiz denemeler** (hazır senaryoların etiketli koşulları, elle eklenen koşullar) model olmadan çalışır.
- **İstek yazıp program kurmak** için Ollama açık olmalı. Panel `.env`'deki `LLM_BASE_URL` adresine bakar
  (varsayılan `http://localhost:11434/v1`) ve kurulu modelleri listeler; model panelden seçilir.
  `LLM_SAGLAYICI=mock` olsa bile panel Ollama'yı bulur. Düşünme `LLM_DUSUNME` belirtilmemişse kapalı
  (`none`) çalışır; qwen3.5'te açık bırakmak her adımı çok yavaşlatır.
- Önerilen model **gemma4:12b**: Faz 4'te en doğru model ve demoda en hızlısı. `.env`'de
  `LLM_MODEL=gemma4:12b` yazarsanız panel onu seçili açar.
- **Model kendiliğinden hazırlanır.** Panel açılınca modeli belleğe yükler ve bölüm verisini okutur; siz istek yazarken
  ilk istek beklemez. Son kullanımdan sonra model 60 dakika bellekte kalır. İstemezseniz ayarlardan **Modeli önceden
  hazırla**'yı kapatın.
- Sağ üstteki **model göstergesi** durumu söyler ("Model hazırlanıyor, 12 sn", "gemma4:12b hazır"). Tıklayınca ayrıntısı
  açılır: modelin ne kadarı ekran kartında, bağlam penceresi kaç token; **Modeli hazırla**, **Diğer modelleri boşalt**,
  **Yenile**. Bağlam 8192'den kısaysa gösterge sararır: Ollama uzun istemi hata vermeden kırpar ve sonuçlar bozulur
  ([YEREL_LLM.md](YEREL_LLM.md)).
- **Ollama yoksa** panel, gerçek modelin kaydedilmiş cevaplarıyla da çalışabilir (aşağıda).
- **Deneyler** sekmesi `sonuclar/` klasöründeki JSON dosyalarını okur. Dosyalar repoya girmez:
  ekipte paylaşılan `sonuclar_yedek_2026-12-08.zip`'i açın (EKIP_REHBERI.md, bölüm 4).

## Kayıttan oynatma (Ollama'sız)

```powershell
python -m planlayici.panel --kayittan
```

LLM'e gidecek her soru `veriler/demo_kaydi.json`'dan cevaplanır. Bu kayıt gemma4:12b ile, düşünme
kapalıyken yapıldı. Kayıtta GS1–GS5, S1–S8 ve ES1–ES6'nın istekleri ile paneldeki örnek istekler var.
Öz-kontrol her bileşimde oynar; kıyas kurgusal bölümlerde her zaman, Gazi BM'de yalnızca GS2'de. Çelişkili senaryolarda etiketli koşullarla **Dil modeline
açıklat** da kayıtta. Hazır programa aynı bölümün kayıttaki herhangi bir isteği eklenebilir: her istek LLM'e
ayrı gittiği için cevabı aynıdır.

- Çözücü, doğrulama, çelişki tespiti ve önerilerin denenmesi her seferinde yeniden çalışır.
- Üst barda "Kayıttan oynatma" yazar.
- Her cevap, kaydedilirken sürdüğü kadar bekletilir; akış canlıdaki gibi izlenir. Beklemek istemezseniz
  ayarlardan (sol altta, modelin yanındaki **değiştir**) **Kayıttaki hızda oynat**'ı kapatın, cevaplar anında gelir. Gösterilen LLM süreleri iki
  durumda da kaydın yapıldığı bilgisayarınkidir: kurgusal bölümler RTX 5070 Ti'de, Gazi BM RTX 4070
  laptopta kaydedildi. GS2'nin kıyası kayıttaki hızda yaklaşık 4 dakika sürer; beklememek için hızı kapatın.
- Kayıtta olmayan bir istek açık bir hatayla durur (*"Bu istek kayıtta yok"*); uydurma cevap yok.
- Model belleğe yüklenmez.
- Deney komutları kaydı hiç okumaz; raporun sayıları canlı modelle ölçüldü.

`.env`'de `LLM_KAYIT=oynat` yazılıysa (`kurulum.cmd --kayittan` öyle kurar) panel `--kayittan`'sız
da kayıttan açılır. Kaydı yenilemek, kendi akışlarınızı kaydetmek ve kurulum:
[KURULUM.md](KURULUM.md).

## Sekmeler

Üstte bölüm seçimi durur. Panel Gazi Bilgisayar Mühendisliği ile açılır; ölçümlerin yapıldığı iki kurgusal bölüm
listede ayrı başlık altındadır. Yer tutucular, örnekler ve öneriler seçili bölümün verisinden gelir.

### Planla

Solda istekler, sağda program. İkisi hep birlikte görünür.

**Başlangıç ekranı.** "Sırayla deneyin" altında dört adım, yanında üç başka deneme:

| Deneme | Ne gösterir | Model |
|---|---|---|
| 1. Türkçe istekten programa | üç serbest cümle, koşullar, program | gerekir |
| 2. Program hazır, yeni istek geldi | aynı üç cümleyle program kurulur, sonra dördüncü istek eklenir; hangi derslerin yer değiştirdiği | gerekir |
| 3. Birlikte sağlanamayan istekler | GS3: çelişen çift, çözücünün bulduğu en küçük gevşetmeler, uzlaştırıcının önerileri ve denemesi | gerekir |
| 4. Sadece LLM yazsaydı? | GS2: aynı model programı bir de tek başına yazar, ihlalleri sayılır | gerekir |
| Modelsiz: yalnızca çözücü | GS5'in elle etiketlenmiş koşulları doğrudan çözücüye | gerekmez |
| Boş programla başla | koşulları formdan ya da derslere tıklayarak siz eklersiniz | gerekmez |
| Başka bölüm, aynı sistem | ES4: kurgusal Elektrik-Elektronik bölümü | gerekir |

Model kapalıysa senaryolu olanlar etiketli koşullarla çalışır, öbürleri kapalı görünür. Yanda **Son çalıştırmalar** durur (en
çok 15; yalnızca bu tarayıcıda saklanır): tıklayınca sonuç yeniden hesaplanmadan açılır. Kıyası olan satırın sağında
"kıyasta 10 ihlal" gibi bir not, çözümsüz olanda "çelişki" yazar. Sayfa yenilenirse (F5) yazılan
istekler, gösterilen sonuç ve süren iş kaldığı yerden gelir.

**İstek yazmak.** Soldaki kutuya bir cümle yazıp Enter'a basın; her istek ayrı satır olur. Yapıştırılan çok satırlı metin
ayrı isteklere bölünür. Yazarken hoca, ders ve derslik adları tamamlanır; bölümde olmayan bir ad varsa kutunun altında
hemen söylenir. **Programı kur** (Ctrl+Enter) istekleri modele okutur ve programı kurar. **Örnekler** düğmesinde hazır
istekler ve senaryolar durur; senaryolar modele sorulmadan, etiketli koşullarıyla da çözülebilir.

**Her isteğin koşulu kendi altında.** Modelin çıkardığı koşul Türkçe yazar, programda sağlanıp sağlanmadığı yanındadır:

- anahtarla koşulu kapatıp açın; türünü **Zorunlu** / **Tercih** (hafif, güçlü) diye değiştirin; **sil**,
- **JSON**: modelin yazdığı koşulun kendisi,
- **+ Koşulu elle ekle**: model kullanmadan, formdan.

**Söz denetimi.** Koşul isteğin sözcükleriyle tutmuyorsa yanında uyarı çıkar. Koşuldaki hocanın adı istekte hiç
geçmiyorsa koşul kapalı gelir: bölümde "Ahmet" yokken "Ahmet Hoca" yazınca model başka bir hocayı seçebiliyor. **Yine
de uygula** ile açılır. Nasıl çalıştığı ve ölçümü: [SOZ_DENETIMI.md](SOZ_DENETIMI.md).

**Sonradan istek eklemek, değiştirmek.** Ana düğme yapılacak işi yazar: **Yeni isteği programa ekle**, **1 isteği oku ve
güncelle**, **Program güncel**. Model yalnızca yeni ya da metni değişen isteği okur. Program baştan kurulmaz: yeni koşullara
uyan programlardan ekrandakine en yakını gelir. Her şeyi yeniden okutmak için **hepsini baştan oku**.

**Durdur** hemen etki eder: modelin yazmakta olduğu cevap yarıda kesilir.

**Ayarlar** (sol altta, **değiştir**): **model**; **öz-kontrol** (doğrulayıcı her koşulu modele yeniden sordurur; daha yavaş,
deneylerdeki "öz-kontrol açık" ayarı); **programı düzenle** (kalite aşaması: aynı derslik, toplu saatler); **modeli önceden
hazırla**; kayıttan oynatmada **kayıttaki hızda oynat**.

**Akış şeridi.** Sonucun üstünde zincirin adımları: İstekler → Ayrıştırıcı → Doğrulayıcı → Çözücü → Uzlaştırıcı →
Program. Çalışırken canlı ilerler ve modelin o an yazdığı JSON görünür; bitince her adımın çağrı sayısı ve süresi kalır.

**Durum satırı.** "Program hazır" ya da "Bu istekler birlikte olmuyor"; yerleşen ders saati, sağlanan zorunlu koşul ve
tercih, sınıf boşluğu. Sayıları çözücü değil, ondan bağımsız denetleyici verir. İstekler bir senaryonunkilerle birebir
aynıysa çıkan koşullar elle etiketlenmiş olanlarla da karşılaştırılır: "Etiketle aynı", "Etiketle aynı anlamda" (yazılışı
farklı, izin verdiği programlar aynı) ya da kaçının aynı olduğu.

Altında dört görünüm var.

#### Program

- **Pano**: bütün hafta tek bakışta; renkler sınıfı gösterir, kutuda dersin kodu ve dersliği yazar. Dar kutuya sığsın diye
  uygulama saati kodun sonundaki U ile, adı uzun lab baş harfiyle (S. Lab: Samsung) yazılır; açılımı panonun altındadır.
  **Haftalık**: her sınıf,
  hoca ya da derslik için ayrı tablo. **Liste**: gün ve saat sırasıyla bütün dersler. Üçü de sınıflara, hocalara ya da
  dersliklere göre gösterilir.
- **Derse tıklayınca** ayrıntısı ve hızlı koşullar açılır: bu saatte olmasın, o gün olmasın, hocası o gün ders vermesin, hep bu
  derslikte olsun. Seçilen koşul modele sorulmadan eklenir.
- **Ne değişti?** (bir değişiklikten sonra): kaç ders yer değiştirdi, hangisi nereden nereye geçti, daha azıyla olur muydu.
  O dersler programda işaretlidir. **Baştan kur** önceki programa bakmadan sıfırdan çözer, **Öncekini koru** geri getirir.
  Nasıl çalıştığı ve ölçümü: [YENIDEN_PLANLAMA.md](YENIDEN_PLANLAMA.md).
- **Çelişki** (çözüm yoksa): birlikte sağlanamayan en küçük koşul kümesi yan yana kartlarda; hocanın ya da sınıfın haftalık
  yükü (bölüm verisinden), çözücünün bulduğu **en küçük gevşetme** ve **Uygula** (ör. "Günlük sınır 4 yerine 5 saat
  olsun"), **Tercihe çevir**, **Kapat**. Altında uzlaştırıcının açıklaması ve önerileri; çözücü her öneriyi dener:
  - **✓ çözüyor**: bu değişiklikle program kuruluyor; **Uygula** koşula işler.
  - **✗ çözmüyor**: değişiklik geçerli ama zorunlu koşullar yine birlikte sağlanamıyor.
  - **geçersiz**: değişiklik okunamadı, bölüm verisine uymuyor ya da koşulu değiştirmiyor; nedeni altında yazar.
  - **karar verilemedi**: çözücü 10 sn'de karar veremedi.

  Tercihe çevirme önerisi çözse bile altında bir not çıkar: çelişkinin öbür koşulları yerinde kaldıkça bu koşul tercih
  olarak da sağlanamaz. Açıklama metninin doğruluğu ölçülmedi ve yanılabiliyor: GS3'te İsmail Hoca'nın 9 saatini 5
  sayıyor. Önerilerin ölçümü: [UZLASMA_DENETIMI.md](UZLASMA_DENETIMI.md). Modelsiz kipte kural tabanlı açıklama görünür;
  **Dil modeline açıklat** uzlaştırıcıyı çalıştırır.
- **Dışa aktar**: **Excel tablosu (CSV)**; **Yazdır ya da PDF** (seçili görünümün haftalık tabloları); **Tek sayfa HTML**
  (`python -m planlayici.demo` çıktısıyla aynı biçimde, internetsiz açılır, sunumda yedek olur); **Koşulları JSON
  olarak kopyala**: dosyaya kaydedip komut satırında aynı koşullarla çözebilirsiniz, `python -m planlayici --kosullar
  dosya.json --kalite` (kurgusal bölümler için `--veri veriler/ornek_bolum.json` ya da `veriler/ikinci_bolum.json`).

#### Analiz

Kalite ölçütleri (derslik değişimi, parçalı gün, tek saatlik parça, sınıf boşluğu, en yoğun gün) ve dört yoğunluk
tablosu: sınıfların günlük yükü, haftanın yoğunluğu, hocaların günlük yükü, dersliklerin doluluğu. Ölçütlerin anlamı:
[PROGRAM_KALITESI.md](PROGRAM_KALITESI.md).

#### Ajan kaydı

Çalıştırmadaki her LLM çağrısı ve çözücü adımı, zaman çizelgesinde. Hangi istekten hangi koşulun çıktığı, doğrulayıcının
neye itiraz ettiği ve kaçıncı denemede düzeldiği buradan görülür. Bir çağrıya tıklayınca **modele gönderilen istemin ve
ham cevabın tamamı** açılır. Tam metinler panel açık kaldığı sürece ve son 30 iş için saklanır.

#### Kıyas

**Kıyası şimdi çalıştır**: aynı isteklerin programını aynı model çözücüsüz, tek başına yazar. Yan yana sonuç, yerleşen ders
saati, temel kural ihlali, sağlanan koşul, çağrı sayısı ve süre; altında sadece LLM'in programı ve ihlal listesi
(hoca, sınıf ve ders adlarıyla). ⚠ işaretli satırlarda aynı saate birden çok ders konmuştur. Tek bir çalıştırmadır, ölçüm değildir; ölçüm Deneyler'de.

### Dersler ve hocalar

Seçili bölümün dersleri, hocaları ve haftalık yükleri, sınıfların doluluğu ve derslikler.

### Nasıl çalışır

Zincirin adımları, söz denetimi, koşul tipleri ve çelişki tespiti; sunumda izleyiciye göstermek için kısa anlatım. Yanında
**Ajanlara ne söyleniyor?**: dört ajanın seçili bölüm için gerçekten kullanılan sistem istemi ve JSON şeması.

### Deneyler

`sonuclar/` klasöründeki ölçümler, üç görünümde. Hepsi kurgusal bölümlerle yapıldı:

- **Özet**: zincirin, sadece LLM'in ve altın koşulların verdiği programların kaçının geçerli olduğu ve
  iki bölümde modellerin yan yana sonuçları (ölçüt seçilebilir). Sayılar
  `python -m planlayici.degerlendirme.rapor --etiket faz3,faz4 --model-kiyasi` ile aynı hesaptan ve
  aynı yuvarlamayla gelir; varsayılan etiket raporun kullandığı `faz3,faz4`.
- **Örnek örnek**: yorumlama setlerinde her istek için hangi modelin kaç koşuda doğru yaptığı. Satır
  açılınca doğru cevap, modellerin yanlış cevapları ve hatanın türü görünür. Zorluğa göre ve "yalnızca
  yanlış yapılanlar" diye süzülür.
- **Senaryo senaryo**: S1–S8 ve ES1–ES6'da her yöntemin her koşudaki sonucu ve ihlalleri.

İki ayrıntılı görünümde de **Planla sekmesinde dene** isteği listeye koyar. Geliştirme seti de seçilebilir;
istemler ona bakılarak düzeltildiği için oradaki oran başarı ölçüsü değildir. Test setindeki yanlışlara
bakıp istem değiştirmeyin.

### Sistem

- **Kurulum denetimi**: `python -m planlayici.kontrol`'ün aynısı; bir şey çalışmıyorsa önce buraya
  bakın. Bilgisayarın klasör yollarını gösterdiği için ağdan bağlananlara kapalıdır.
- **Yerel modeller**: kurulu modeller, 8192 token bağlamla kapladıkları ekran kartı belleği, **Yükle** /
  **Boşalt**.
- **Başka bilgisayarda çalıştırmak**: kurulum yollarının özeti.

Üst bardaki düğme temayı değiştirir (sistemle aynı, açık, koyu).

## Ölçülen süreler

### Gazi BM, sunum laptopu

29 Aralık 2026, RTX 4070 (8 GB), gemma4:12b, öz-kontrol kapalı, bir ya da iki koşu. Ölçüm değil, prova süresidir:

| Adım | Süre | Çözücünün payı |
|---|---|---|
| Panel açılınca modelin hazırlanması (bellekte değilken) | 21 sn | |
| Üç istekten program | 20–21 sn | ~3 sn |
| Hazır programa yeni istek | 7 sn | 1–4 sn |
| Çelişki (GS3): açıklama ve denenmiş önerilerle | 54 sn | en küçük gevşetmelerle 58 sn; çözücü 11 sn |
| Gevşetmeyi **Uygula** | 4 sn | hepsi |
| **Baştan kur** | 3 sn | hepsi |
| Sadece LLM ile kıyas | ~4,5 dk (bu sürümden önce ölçüldü; modele giden soru değişmedi) | |

### Kurgusal bölümler, masaüstü

8 Aralık 2026'da Samet'in bilgisayarında (RTX 5070 Ti 16 GB) panelin API'siyle, gemma4:12b ısınmış ve
tek başına yüklüyken, kalite aşaması açık:

| Senaryo | Ayar | Toplam | Adımlar |
|---|---|---|---|
| S7 (4 istek, çözülebilir) | öz-kontrol açık | 6,7 sn | yorumlama 6,1 · çözücü 0,4 |
| S7 | öz-kontrol kapalı | 4,1 sn | yorumlama 3,3 · çözücü 0,4 |
| S4 (3 istek, çözülemez) | öz-kontrol açık | 8,7 sn | yorumlama 5,1 · çözücü 0,2 · uzlaştırıcı 3,2 · öneri denetimi 0,1 (3 öneri: 2 ✓, 1 geçersiz) |
| ES4 (ikinci bölüm, 4 istek) | öz-kontrol açık | 8,2 sn | yorumlama 6,8 · çözücü 0,9 |
| S7 | öz-kontrol açık, kıyas açık | 13,8 sn | yorumlama 4,9 · çözücü 0,4 · sadece LLM 8,3 (3 ihlal) |
| S5 (3 istek) | öz-kontrol açık, kıyas açık | 13,3 sn | yorumlama 3,7 · çözücü 0,6 · sadece LLM 8,9 (8 ihlal) |

- Bunlar demo denemeleri, ölçüm değil. Altısında da çıkan koşullar altın etiketlerle aynıydı; doğruluk
  ölçümleri [ANA_DENEY.md](ANA_DENEY.md) ve [GENELLEME.md](GENELLEME.md)'de.
- Hazır programa istek eklemek (25 Aralık 2026, öz-kontrol açık, beş istek): LLM istek başına 1,5–1,7 sn,
  çözücü 0,3–0,4 sn; çelişkide en küçük gevşetmeler 0,2 sn.
- En küçük gevşetmeyi uygulamak: 12 çelişkili senaryodaki 25 gevşetmenin 24'ünde 0,5–2,1 sn. Biri 10,6 sn:
  S4'te Matematik I'in 2 saatlik bloklara dönmesi. Orada kalite cezası 0'a inemiyor (en iyisi 2) ve çözücü
  daha iyisi olmadığını kanıtlamak için süre sınırına kadar arıyor. S4'ün öbür gevşetmesi (günlük sınır 4
  saat) 0,9 sn.
- S4 satırı öneri denetimi eklendikten sonra yeniden ölçüldü: uzlaştırıcı önerileri artık yapısal
  olarak da yazdığı için 2,1 sn'den 3,2 sn'ye çıktı; çözücünün önerileri denemesi 0,1 sn sürdü.
- Model bellekte değilken ilk istek modeli yükler: bu makinede ilk istek 7 sn sürdü; yavaş diskte
  yarım dakikayı bulabilir. Panel açılınca modeli kendisi hazırlar; göstergede "hazır" yazmasını bekleyin.
- İki model birden bellekteyse adımlar 3–4 kat yavaşlar. Panel bunu göstergede sarıyla belirtir;
  **Diğer modelleri boşalt** seçili model dışındakileri bellekten çıkarır.
- LLM'siz çözüm: altın koşullarla 0,4–1,8 sn (kalite aşaması dahil). Elle değişiklikten sonraki
  yeniden çözüm koşullara göre değişir: S4'te Matematik I'in bloğu tercihe çevrilince 5,6 sn sürdü
  (kalite aşaması kapalıyken 0,1 sn); S1'de Ayşe Hoca'nın günlük sınırı tercihe çevrilince 1,1 sn.
  Önerideki **Uygula** S4'te: günlük sınırı 4 saate çıkarmak 0,7 sn, tercihe çevirmek 1,8 sn.
- Çelişen bir koşul tercihe çevrilince arama, sağlanamayacak tercihi sağlamaya uğraşırken 30 sn'yi
  doldurabiliyordu (önceden S1'de zaman aşımı, S4'te 8 sn). Panel artık önce yalnız zorunlularla bir
  program bulup aramaya ipucu olarak veriyor ve tek başına bile sağlanamayan tercihi baştan
  "sağlanmadı" sayıyor (`zorunlu_ipucu`); en iyi tercih cezası değişmiyor.

## Demo akışı (panelle, ~5 dk)

Ayrıntılı plan, süreler ve ne söyleneceği: [SUNUM_TASLAGI.md](SUNUM_TASLAGI.md), "Demo akışı". Kısaca:

1. Hazırlık: paneli açın, göstergede "gemma4:12b hazır" yazmasını bekleyin. Projeksiyonda açık tema daha okunaklıdır.
2. **1. adım**, istekten programa. Modelin JSON'u yazılırken görünür; koşullar isteklerin altına gelir.
3. **2. adım** ya da kutuya yeni bir istek yazmak: 39 ders satırından biri yer değiştirir.
4. **3. adım**, çelişki: iki kart yan yana, "Günlük sınır 4 yerine 5 saat olsun" gevşetmesinde **Uygula**.
5. **4. adım**, kıyas: laptopta ~4,5 dk sürer, önceden çalıştırıp **Son çalıştırmalar**'dan açın; **Kıyas** görünümü.
6. **Deneyler**: 205/205 ve 0/141; soru gelirse **Örnek örnek**'ten gerçek bir yanlış.

Bir şey ters giderse önceki sonuçlar **Son çalıştırmalar**'dan tek tıkla açılır. Model çalışmazsa **Örnekler**'deki hazır
senaryolar modele sorulmadan çözülür. Ollama'sız bir bilgisayarda aynı akış `--kayittan` ile yürür; üst barda "Kayıttan
oynatma" yazar, izleyiciye söyleyin.

## Güvenlik ve gizlilik

- Panel varsayılan olarak yalnızca `127.0.0.1` adresinde dinler; başka bilgisayardan açılamaz. Başka
  bir adla gelen istekler de reddedilir (tarayıcı üzerinden yerel sunuculara yapılan DNS rebinding
  saldırısına karşı).
- İnternete bağlanmaz. LLM çağrıları yalnızca `.env`'deki LLM sunucusuna (varsayılan yerel Ollama)
  gider. Gazi BM'nin dersleri ve hocaları gerçek, örnek istekler uydurma; öteki iki bölüm kurgusal
  ([GAZI_BOLUMU.md](GAZI_BOLUMU.md)).
- `--host 0.0.0.0` ağdaki başka cihazlara açar; panelde kimlik doğrulama olmadığı için yalnızca
  güvendiğiniz ağda kullanın ([KURULUM.md](KURULUM.md), "Aynı ağdaki başka bilgisayardan açmak").
- Son çalıştırmalar, tema ve ayarlar yalnızca o tarayıcıda saklanır; liste **temizle** ile silinir.
  Panel hiçbir çalıştırmayı dosyaya yazmaz; yalnızca `--kaydet` kipinde kayıt dosyasına ekler.

## Sorun giderme

| Belirti | Neden ve çözüm |
|---|---|
| Tarayıcı açılmadı | Komut penceresindeki adresi (`http://127.0.0.1:8765`) tarayıcıya yapıştırın |
| "portlarının hepsi dolu" | Başka bir panel açık olabilir; o pencereyi kapatın ya da `--port 9000` |
| Göstergede model kapalı yazıyor | Ollama açık mı (`ollama list`)? Sonra göstergeye tıklayıp **Yenile**. Modelsiz denemeler yine çalışır; Ollama'sız demo için `--kayittan` |
| Göstergede "bağlam penceresi kısa" | Ollama 8192'den kısa bağlamla çalışıyor. Windows: `setx OLLAMA_CONTEXT_LENGTH 8192`, Ollama'yı kapatıp açın, **Yenile** ([YEREL_LLM.md](YEREL_LLM.md)) |
| "Bu istek kayıtta yok" | Kayıttan oynatma açık; istek kayıtta değil. Kayıtlı senaryolardan ya da örnek isteklerden birini seçin, ya da canlı modele dönün: `.\kurulum.cmd --canli` |
| "Başka bir LLM işi sürüyor" | Aynı anda tek LLM işi çalışır (yerel model ikinciyi sırayla yapar); bitmesini bekleyin ya da **Durdur** |
| "istem ve cevapları artık sunucuda değil" | Panel yeniden başlatılmış ya da arada çok iş çalışmış; aynı isteği yeniden çalıştırın |
| Adımlar çok yavaş | Gösterge sarıysa birden çok model bellekte: tıklayıp **Diğer modelleri boşalt**. **Sistem** sekmesinde "GPU %100" yazmıyorsa model karta sığmıyor; daha küçük model seçin. `.env`'de `LLM_DUSUNME=none` olmalı |
| Koşul kapalı geldi, "adında bir hoca bölümde yok" yazıyor | Yazdığınız ad seçili bölümde yok. İsteği düzeltin ya da doğru kişi seçildiyse **Yine de uygula** |
| Deneyler boş | `sonuclar/` boş: zip'i açın (EKIP_REHBERI.md, bölüm 4), sonra **Yenile** |
| Sayfanın üstünde "yeniden başlatın" yazıyor ya da sayfa eski görünüyor | Kod güncellendi, açık panel eski sürüm. Komut penceresinde Ctrl+C ile kapatıp yeniden başlatın, tarayıcıda F5 |
| Komut penceresinde `[panel] ...` hatası | Beklenmeyen bir hata; mesajı ve ne yaptığınızı ekiple paylaşın |

## Kod

| Dosya | İçerik |
|---|---|
| `planlayici/panel/__main__.py` | Komut: portu açar, tarayıcıyı başlatır |
| `planlayici/panel/sunucu.py` | HTTP sunucusu (standart kütüphane), uç noktalar |
| `planlayici/panel/islemler.py` | HTTP'den bağımsız işlemler: çözüm, koşul doğrulama, LLM işleri, altın kıyası, sonuç özeti |
| `planlayici/panel/izleme.py` | LLM istemcisini saran izleyici: her çağrının ajanı, metni, süresi; durdurma |
| `planlayici/panel/deneyler.py` | Deney sonuçlarının örnek ve senaryo dökümü |
| `planlayici/panel/arayuz/` | Kütüphanesiz arayüz: `index.html`, `panel.css` ve yedi betik: `panel.js` (durum, işler, çelişki), `istekler.js` (istek listesi, tamamlama), `akis.js` (şerit, ajan kaydı), `program.js` (program, analiz, kıyas), `baslangic.js` (adımlar, geçmiş), `deney.js`, `sistem.js` |
| `planlayici/soz_denetimi.py` | Söz denetimi ([SOZ_DENETIMI.md](SOZ_DENETIMI.md)) |
| `planlayici/llm/kayit.py` | Kayıttan oynatma ve kaydetme; demo akışlarının listesi (`python -m planlayici.llm.kayit`) |
| `tests/test_panel.py` | İşlemler, arka plan işleri, deney dökümü ve sunucu testleri (LLM yerine mock) |
| `tests/test_panel_izleme.py` | Çağrı kaydı, durdurma, kayıttaki hız, altın kıyası, kayıttan istek ekleme; arayüz dosyalarının tutarlılığı |
| `tests/test_kayit.py` | Kaydetme / oynatma ve repodaki kaydın bütün demo akışlarını eksiksiz oynadığı |

Panel zinciri yeniden yazmaz: `planlayici.boru_hatti`, çözücü, ajanlar, `planlayici.demo` ve
`planlayici.degerlendirme.rapor` neyse onu çağırır. Bu yüzden paneldeki sonuçlar komut satırındakilerle
aynıdır. Zincire yalnızca isteğe bağlı bir ilerleme bildirimi eklendi (`isteklerden_kosullar(...,
ilerleme=...)`); varsayılan davranış değişmedi. Ajan kaydı da zincire dokunmaz: izleyici, LLM
istemcisinin dışına sarılır, soruyu ve cevabı değiştirmeden not eder.

Uç noktalar (`sunucu.py`'nin başında da yazılı):

| Uç nokta | İş |
|---|---|
| `GET /api/durum`, `GET /api/llm` | LLM sunucusu, modeller, bellekteki modeller (GPU payı, bağlam), kayıttan oynatma; bölümler, örnek istekler, süren iş |
| `GET /api/bolum/<no>`, `GET /api/senaryolar` | Bölüm verisi (3: Gazi BM, 1 ve 2: kurgusal); GS1–GS5, S1–S8, ES1–ES6 |
| `GET /api/sonuclar?etiket=faz3,faz4` | Deney sonuçlarının özeti |
| `GET /api/deney?set=yorumlama&etiket=faz3,faz4` | Bir setin örnek ya da senaryo dökümü (`yorumlama`, `yorumlama2`, `gelistirme`, `senaryo`, `senaryo2`) |
| `GET /api/istemler/<no>` | Ajanların o bölüm için kurulan istemleri ve şemaları |
| `GET /api/kontrol` | Kurulum denetimi; yalnızca panelin çalıştığı bilgisayardan |
| `POST /api/soz` | Yazılan isteklerde bölümden hangi adların ve günlerin geçtiği (LLM'siz) |
| `POST /api/coz`, `POST /api/kosul` | LLM'siz çözüm (`onceki` verilirse o program korunur, `koru: false` ile yalnızca kıyaslanır); tek koşulun doğrulanması |
| `POST /api/gevset` | Çelişen koşulların en küçük gevşetmeleri (LLM'siz) |
| `POST /api/planla`, `/api/ekle`, `/api/uzlas`, `/api/kiyas`, `/api/llm/isit` | LLM işleri: arka planda çalışır, `GET /api/is/<id>` ile izlenir |
| `GET /api/is/<id>/cagri/<no>`, `POST /api/is/<id>/durdur` | Bir LLM çağrısının tam metni; işi durdurma |
| `POST /api/llm/hazirla`, `POST /api/llm/bosalt` | Modeli arka planda hazırlar; modeli Ollama'nın belleğinden çıkarır |
| `POST /api/sayfa` | O anki durumu tek sayfalık HTML olarak verir |
