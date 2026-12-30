# Gerçek bölüm: Gazi BM, 2026-2027 Güz

Panel artık bölümümüzün gerçek dersleri ve hocalarıyla açılır. Veri: `veriler/gazi_bilgisayar.json`,
örnek senaryolar: `deneyler/gazi_bilgisayar/senaryolar.json` (GS1–GS5). İlk iki, kurgusal bölüm
(`ornek_bolum.json`, `ikinci_bolum.json`) yerinde duruyor: rapordaki bütün ölçümler onlarla yapıldı.

## Neyin kaynağı ne

| Bilgi | Durum | Kaynak |
|---|---|---|
| Hoca, ders, şube, haftalık saat | Gerçek | [Fakültenin güz ders programı](https://tf.gazi.edu.tr/view/announcement/325275) (Excel, 28 Eylül 2026) |
| Ders adları, teori ve uygulama saatleri | Gerçek | [Bölümün müfredatı](https://tf-bm.gazi.edu.tr/view/page/296065/lisans-dersleri-2024-2025) |
| Unvanlar ve adların yazımı | Gerçek | [Akademik personel sayfası](https://tf-bm.gazi.edu.tr/akademik-personel) ve AVESİS |
| Ders saatleri (08:30–12:20, 13:30–17:20) | Gerçek | Aynı ders programı |
| **Derslik kapasiteleri (65) ve şube mevcutları (60)** | **Tahmin** | Yalnızca Bil. Lab-2'nin kapasitesi (65) biliniyor (OBS) |
| **Paneldeki örnek istekler** | **Uydurma** | Gösterim için yazıldı; hocaların gerçek istekleri değildir |

Kapsam: BMT kodlu dersler; 20 hoca, 8 şube, 39 ders satırı, haftada 117 saat. Personel sayfasındaki 18 öğretim
üyesine, dersleri programda olan Prof. Dr. Nurettin Topaloğlu (BMT313) ve S. M. Arıkan (BMT438) eklendi.
Adların kullanılması için hocadan izin alındı.

Dışarıda kalanlar: Matematik, Fizik, İngilizce gibi başka bölümlerin verdiği dersler, BMT440, işyeri
eğitimi ve mezuniyet projesi. **Bu yüzden kurulan program olduğu gibi kullanılamaz:** şubelerin o derslerdeki
saatleri dolu sayılmıyor, Matematik'le çakışabilir.

## Projede ne değişti

- **Şube = grup.** "2-A1" ayrı bir öğrenci grubu. İstek "2. sınıflar" derse LLM her şube için ayrı koşul yazar.
- **Teori ve uygulama ayrı satır.** Uygulama satırının kodu `U` ile biter (ör. `BMT201-A1U`) ve yalnızca
  kendi laboratuvarına konur (`derslik_idleri`).
- **Gerçek saatler (`dilimler`).** Dilim numaraları 9–16 kaldı, ekranda gerçek karşılıkları yazar. Öğle arası
  iki dilimi ayırır: 11:30 ile 13:30 dersleri tek blok sayılmaz.
- **Alışılmış bloklar (`tipik_blok`).** 4 saatlik ders 2 + 2, 3 saatlik ders tek blok. Kural değil: kalite aşaması
  önce böyle bir program arar, koşullar elvermezse vazgeçer. Onsuz çözücü dersleri tek saatlere bölüyordu.
- **Düzenli ilk program.** Yalnızca bu bölümde, çözücü önce her dersi tek derslikte ve sınıfların gününü boşluksuz kuran bir
  program arar (`_duzenli_program`). Laptopta, aynı üç istekle: sınıflardaki toplam boşluk 24 saatten 0'a, en yoğun gün
  8 saatten 7'ye indi. Koşulsuz programda boşluk 15'ten 0'a. Boşluk her istekte 0 olmaz; tek bir istekle 1 saat kaldığı da oldu.
  Bir dersin alışılmış bloğu koşullarla tutmuyorsa (3 saatlik dersi olan hocaya "günde en fazla 2 saat") yalnızca o ders
  bölünür. 30 Aralık 2026'ya kadar böyle tek bir istek bütün programı dağıtıyordu: denenen beş hocada boşluk 25–44 saatti,
  düzeltmeden sonra 0. Bu isteklerde çözüm birkaç saniye uzar.
- **Söz denetimi.** Bölümde olmayan bir hoca yazılınca model başkasını seçebiliyor; panel bunu yakalayıp koşulu kapalı
  getirir ([SOZ_DENETIMI.md](SOZ_DENETIMI.md)). Bütün bölümlerde çalışır.
- **`notlar`.** Şube ve uygulama satırlarını anlatan iki cümle, bölüm verisiyle birlikte LLM'e gider.

Bu alanların hepsi isteğe bağlı; kurgusal bölümlerde yok, onların istemi ve programları aynen kaldı. Koşul şeması
(`kosullar.py`) ve istemler (`istemler.py`) değişmedi.

## Sınırlar

- **Açıklama metni yanılabiliyor.** GS3'ün kaydında uzlaştırıcı, İsmail Hoca'nın 9 saat dersini 5 sayıyor. Çelişkiyi ve
  gevşetmeleri çözücü bulduğu için onlar doğru.
- **Ölçüm yok.** Bu bölümle yorumlama doğruluğu ölçülmedi. 16 istekle yapılan denemede (gemma4:12b, öz-kontrol
  kapalı) hepsi doğru çıktı, ama istekleri deneyen seçti; oran olarak kullanılmaz. Ölçmek için elle etiketlenmiş ayrı
  bir set gerekir.
- **Daha yavaş.** Bölüm verisi uzun olduğu için RTX 4070 laptopta üç istekten program 20–21 sn, hazır programa yeni
  istek 7 sn, çelişki 54 sn sürdü (model bellekte, bir iki koşu). Çözücünün payı ilk programda ~3 sn, çelişkiyi ve en küçük gevşetmeleri
  bulmakta 11 sn. Ayrıntı: [PANEL.md](PANEL.md), "Ölçülen süreler". Kalite aşaması bu bölümde 1 sn'lik sınırla çalışır.
- **Kıyas uzun sürer:** sadece LLM programın 117 saatini tek cevapta yazar (laptopta 227 sn). Yavaş
  bilgisayarda `.env`'deki `LLM_ZAMAN_ASIMI_SN` 300'den büyük olmalı. Demo kaydında yalnızca GS2'de var.

## Veriyi değiştirmek

Kapasite, mevcut ya da ders değişirse `veriler/gazi_bilgisayar.json` düzeltilir. LLM'e giden metin de değiştiği
için demo kaydı yenilenmeli: `python -m planlayici.llm.kayit --kaydet` (canlı model ister; kayıtta olanlar
yeniden sorulmaz), sonra `--denetle`.
