# Söz denetimi: koşul isteğin sözcükleriyle tutuyor mu?

Şemaya uyan ama yanlış bir koşul çözücüden sorunsuz geçer: program kurulur, istek yanlış uygulanır. Örneğin
bölümde "Ahmet" adlı hoca yokken "Ahmet Hoca cuma günleri gelemiyor" yazınca gemma4:12b, hiçbir şey sormadan Ayhan
Erdem için koşul çıkardı. Söz denetimi (`planlayici/soz_denetimi.py`) bunu LLM kullanmadan yakalamaya çalışır:
koşulu isteğin sözcükleriyle karşılaştırır.

## Neye bakar

| Uyarı | Örnek |
|---|---|
| Hoca | Koşuldaki hocanın adı istekte geçmiyor; istekte bölümde olmayan bir hoca var |
| Gün, saat | Koşulda istekte geçmeyen bir gün var ya da tersi; saatlerin yönü ters |
| Sayı | "En fazla 4 saat" yazılmış, koşul 3 diyor |
| Zorunlu / tercih | "Mümkünse" yazılmış, koşul zorunlu çıkmış ya da tersi |
| Sınıf, ders, derslik | "2. sınıflar" yazılmış, yalnızca bir şube için koşul çıkmış |
| Eksik | İstekten hiç koşul çıkmamış ya da adı geçen hoca atlanmış |

Karar vermez, uyarır. Panelde uyarı koşulun yanında yazar. Tek istisna: koşuldaki hocanın adı istekte hiç
geçmiyorsa (**ağır** uyarı) koşul **kapalı** gelir; **Yine de uygula** ile açılır.

## Ölçüm

**Sonradan yapıldı.** Yeni LLM çağrısı yok: raporun koşularında (`faz3`, `faz4`) kayıtlı cevaplar yeniden okundu. Kurallar
yalnızca geliştirme setine bakılarak yazıldı, test setleri kurallar bittikten sonra hesaplandı. (Sonraki
tek değişiklik: [Sınırlar](#sınırlar).) Doğruluk anlamsal ölçütle belirlendi ([ANA_DENEY.md](ANA_DENEY.md)).

| Test seti | Model | Uyarı alan yanlış cevap | Boşuna uyarı alan doğru cevap |
|---|---|---|---|
| Bölüm 1 (40 istek) | gemma4:12b | 6/6 | 6/234 |
| | qwen3.5:9b | 6/12 | 7/228 |
| | qwen3.5:4b | 28/34 | 6/206 |
| | qwen3.5:2b | 90/132 | 6/108 |
| | **hepsi** | **130/184 (%71)** | **25/776 (%3)** |
| Bölüm 2 (20 istek) | gemma4:12b | 6/6 | 6/114 |
| | qwen3.5:9b | 50/50 | 0/70 |
| | qwen3.5:4b | 11/18 | 6/102 |
| | qwen3.5:2b | 84/90 | 6/30 |
| | **hepsi** | **151/164 (%92)** | **18/316 (%6)** |

Ağır uyarı 1.092 doğru cevabın hiçbirinde, 348 yanlış cevabın 15'inde çıktı. Geliştirme setinde yanlışların 15/15'i
yakalandı, 225 doğru cevaba boşuna uyarı çıkmadı; kurallar o sete göre yazıldığı için bu sayı başarı ölçüsü değildir.

```powershell
python -m planlayici.degerlendirme.soz_olcumu --etiket faz3,faz4
```

`--etiket` verilmezse istem geliştirme sırasındaki koşular da sayılır ve bölüm 1'in oranı %74 çıkar.

## Sınırlar

- **Sayılar bağımsız değil.** Aynı 40 + 20 istek altışar kez soruldu; bir model aynı yanlışı her koşuda yapabiliyor.
  gemma4:12b'nin 6/6'sı her bölümde **tek bir** isteğin altı koşusu.
- **Yanlışların çoğu en küçük modelden.** Toplam oranı büyük ölçüde qwen3.5:2b belirliyor.
- **Uyarı çıkmaması koşulun doğru olduğunu göstermez.** Bölüm 1'de yanlışların %29'u uyarısız geçti.
  Kaçanların çoğu blok ve sınır isteklerinde ("iki saat peş peşe").
- **Boşuna uyarıların hemen hepsi iki istekten:** "Fizik hocası" gibi hocayı dersiyle anan cümleler.
- **Gerçek bölümde (Gazi BM) oran ölçülmedi.** 30 Aralık 2026'da doğru olduğu bilinen koşullarla, hoca, ders, şube ve
  derslik adları tek tek denendi; boşuna çıkan uyarılar düzeltildi: "öğlene doğru" ve "Türkçe" hoca soyadı sayılıyordu,
  "ayrıca" sözcüğü tercih sanılıyordu, "2-A1" ve "2 ve 3. sınıflar" tanınmıyordu. Kurallar böylece ölçümden sonra bir kez
  değişti; yukarıdaki tablo yeni kurallarla yeniden hesaplandı ve aynı çıktı.
- **Deneylerin zinciri bunu kullanmaz.** Rapordaki bütün sayılar denetim olmadan ölçüldü; denetim yalnızca paneldedir.
