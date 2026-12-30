"""Söz denetimi: LLM'in çıkardığı koşulu isteğin sözcükleriyle karşılaştırır (LLM'siz, kurallı).

    from planlayici.soz_denetimi import denetle, tani
    denetle("Ahmet Hoca cuma günleri gelemiyor", kosullar, bolum)
    # → [Uyari(tur="hoca", kosul=0, agir=True, metin="İstekte Prof. Dr. Ayhan Erdem'in adı geçmiyor; …")]

Neden: şemaya uyan ama yanlış bir koşul çözücüden sorunsuz geçer. Bölümde olmayan bir hoca yazılınca
model en yakın bulduğu hocayı seçebiliyor; program kurulur ama yanlış kişi için. Doğrulayıcının LLM
öz-kontrolü bunu aynı modele sorar, bu denetim ise yalnızca metne bakar: koşuldaki hoca, gün, sayı, sınıf
istekte geçiyor mu; istekte geçen gün ya da hoca koşulda var mı; "mümkünse" tercihe dönmüş mü?

Karar vermez, uyarır. `agir` uyarı (hocanın adı istekte hiç geçmiyor) panelde koşulu kapalı getirir;
kullanıcı isterse açar. Öbür uyarılar koşulun yanında yazar.

Kurallar geliştirme setine bakılarak yazıldı; test setlerindeki kayıtlı cevaplarla bir kez, sonradan ölçüldü
(python -m planlayici.degerlendirme.soz_olcumu, docs/SOZ_DENETIMI.md). Deneylerin zinciri bunu kullanmaz:
rapordaki sayılar denetim olmadan ölçüldü.
"""

from __future__ import annotations

import re
from dataclasses import asdict, dataclass, field
from difflib import SequenceMatcher

from planlayici.alan import GUNLER, SAATLER, Bolum
from planlayici.kosullar import Kosul

# --- Metin yardımcıları ----------------------------------------------------------------------------

_ASCII = str.maketrans("ıİIşŞğĞüÜöÖçÇâÂîÎûÛ", "iiissgguuooccaaiiuu")
_UNVAN = {"prof", "doc", "dr", "ogr", "uyesi", "gor", "ars"}
_KISA_AD_EKI = {"nin", "nun", "ye", "ya", "yi", "den", "dan"}
# Günlük dilde de geçen soyadlar: "öğlene doğru", "Türkçe", "ders alacak" hoca adı sayılmasın
_SIRADAN = {"dogru", "duran", "turk", "cetin", "atacak", "ari"}


def sade(metin: str) -> str:
    """Küçük harf, Türkçe harfler yalın: "Salı günü" → "sali gunu" (Türkçe harfsiz yazılan istek de tanınsın)."""
    return metin.translate(_ASCII).lower()


def _sozcukler(metin: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", sade(metin))


def _ad_parcalari(ad: str) -> list[str]:
    """Hocanın unvansız ad ve soyad parçaları; tek harfli kısaltmalar atılır."""
    return [s for s in _sozcukler(ad) if s not in _UNVAN and len(s) >= 3]


def _ad_mi(sozcuk: str, ad: str) -> bool:
    """Sözcük bu ad mı? Kesmesiz yazılmış ek ("Muratın") ve küçük yazım hatası kabul edilir."""
    if sozcuk == ad:
        return True
    if len(ad) < 4:  # "Ali", "Arı": başka sözcüklerin başı olabilir; yalnızca adlara gelen ekler kabul edilir
        return sozcuk.startswith(ad) and sozcuk[len(ad):] in _KISA_AD_EKI
    if sozcuk.startswith(ad) and len(sozcuk) - len(ad) <= 4:
        return True
    return len(sozcuk) >= 5 and SequenceMatcher(None, sozcuk, ad).ratio() >= 0.83


def _adi_gecenler(istek: str, bolum: Bolum) -> tuple[list[str], list[str]]:
    """Adı geçen hocalar ve bunlardan yalnızca günlük dilde de kullanılan bir sözcükle eşleşenler.

    Soyadı _SIRADAN olan hoca, o sözcüğün yanında "Hoca", bir unvan ya da öbür adı varsa kesin geçmiştir.
    """
    sozcukler, kesin, belirsiz = _sozcukler(istek), [], []
    for h in bolum.hocalar:
        parcalar = _ad_parcalari(h.ad)
        yerler = [(i, p) for i, s in enumerate(sozcukler) for p in parcalar if _ad_mi(s, p)]
        if not yerler:
            continue

        def saglam(i: int, p: str) -> bool:
            yan = sozcukler[max(0, i - 1) : i] + sozcukler[i + 1 : i + 2]
            return p not in _SIRADAN or any(
                y in _UNVAN or _HITAP.match(y) or any(_ad_mi(y, q) for q in parcalar if q != p) for y in yan
            )

        (kesin if any(saglam(i, p) for i, p in yerler) else belirsiz).append(h.id)
    return kesin, belirsiz


# --- İstekte ne geçiyor? ----------------------------------------------------------------------------

_HITAP = re.compile(r"^(hoca|bey|hanim)")
# "Hoca"dan önce gelip ad olmayan sözcükler
_AD_DEGIL = {
    "bir", "hic", "hicbir", "her", "bu", "su", "o", "tum", "butun", "iki", "uc", "ayni", "diger", "oteki", "obur",
    "baska", "ilgili", "yeni", "sayin", "ve", "ile", "ders", "dersin", "dersini", "veren", "verecek", "bazi", "hangi",
    "cogu", "kadin", "erkek", "misafir", "sinifin", "bolum", "bolumdeki", "olan", "de", "da", "ki", "icin", "gun",
}
_GUN_KOKU = {sade(g): g for g in GUNLER}
_SAYILAR = {
    "bir": 1, "birer": 1, "iki": 2, "ikiser": 2, "ikili": 2, "uc": 3, "ucer": 3, "uclu": 3, "dort": 4, "dorder": 4,
    "bes": 5, "beser": 5, "alti": 6, "altisar": 6, "yedi": 7, "yediser": 7, "sekiz": 8, "sekizer": 8,
}
_SIRA = {"birinci": 1, "ikinci": 2, "ucuncu": 3, "dorduncu": 4}
_YUMUSAK = re.compile(
    r"mumkun|tercih|iyi olur|sart degil|zorunlu degil|olsa (guzel|iyi)|olursa(?! olsun)|kalirsa|yapilirsa|olabilirse|"
    r"\w+(abil|ebil)irse|fena olmaz|istiyor|ister|\brica|ideal|sicak bak"
)
# Günlerin tümleyenini söyleyen sözler: "yalnızca salı", "cuma dışında"
_TUMLEYEN = re.compile(r"sadece|yalniz|disinda|haric|tek\b|gelebil|uygun|musait|kalan gun")
_ARALIK = re.compile(r"arasi|kadar|itibaren|den sonra|dan sonra|den once|dan once|hafta (basi|sonu|ici|ortasi)|ilk|son")
_ZAMAN_SOZU = re.compile(r"sabah|ogle|aksam|ikindi|erken|gec\b|\d{1,2}[:.]\d{2}|saat|ilk|son|\d{1,2}\s*(den|dan|ten|tan|a|e)\b")
_GUN_PARCASI = re.compile(r"sabah|ogleden sonra|ogleden once|\d{1,2}[:.]\d{2}")
_SABAH, _OGLEDEN_SONRA = frozenset(s for s in SAATLER if s < 13), frozenset(s for s in SAATLER if s >= 13)
# Cümlenin yönü: "olmasın, gelemiyor, boş kalsın" yasaklar; "olsun, gelebiliyor" izin verir
_OLUMSUZ = re.compile(
    r"\w*(masin|mesin|mamali|memeli|mayalim|meyelim|mamak|memek|mamayi|memeyi|masa|mese)\b|gelem|gelmi|gelmez|olamaz|"
    r"yapamaz|veremez|giremez|istemi|bos (ol|kal|birak|gec)|disinda|haric|toplanti|mesgul|\bizin|ders yok|musait degil"
)
_OLUMLU = re.compile(
    r"\b(olsun|olmali|olabilir|yapilsin|islensin|konsun|konulsun|koyalim|alalim|verilsin|versin|yapilmali|islenmeli|"
    r"gelebil\w*|verebil\w*|girebil\w*|yapilabil\w*|sadece|yalnizca|istiyor|ister|olursa|yapilirsa|konursa|kalsin)\b"
)


@dataclass
class Taninan:
    """İstekte adı geçenler. `bilinmeyen_hocalar`: "Hoca" diye anılıp bölümde bulunmayanlar.

    `belirsiz_hocalar`: yalnızca günlük dilde de geçen soyadıyla eşleşenler ("öğlene doğru" ↔ Doğru).
    """

    hocalar: list[str]
    dersler: list[str]
    gruplar: list[str]
    derslikler: list[str]
    gunler: list[str]
    bilinmeyen_hocalar: list[str]
    oneriler: dict[str, list[str]]  # bilinmeyen ad → bölümden yakın adlar
    belirsiz_hocalar: list[str] = field(default_factory=list)


def _gunler(sozcukler: list[str]) -> list[str]:
    bulunan, metin = set(), " ".join(sozcukler)
    if re.search(r"\bhafta basi|\bhaftanin (basi|ilk gun)", metin):
        bulunan.add(GUNLER[0])
    if re.search(r"\bhaftanin son gun", metin):
        bulunan.add(GUNLER[-1])
    for s in sozcukler:
        for kok, gun in _GUN_KOKU.items():
            if s.startswith(kok) and not s.startswith(("cumartesi", "salih")):
                bulunan.add(gun)
    return [g for g in GUNLER if g in bulunan]


def _sayilar(sozcukler: list[str]) -> set[int]:
    return {int(s) for s in sozcukler if s.isdigit()} | {_SAYILAR[s] for s in sozcukler if s in _SAYILAR}


_ZAYIF = {
    "giris", "girise", "ders", "dersi", "uygulama", "uygulamalari", "laboratuvari", "laboratuvar", "sistemleri",
    "temelleri", "ve", "bilgisayar", "muhendisligi", "muhendisligine", "yonetim", "teknikleri", "ileri", "birinci",
}


def _ders_sozcukleri(ad: str) -> tuple[list[str], list[str]]:
    """Dersin ayırt edici ve genel sözcükleri; "(A1)" gibi şube ekleri atılır."""
    hepsi = [s for s in _sozcukler(re.sub(r"\([^)]*\)", " ", ad)) if len(s) >= 3]
    return [s for s in hepsi if s not in _ZAYIF], [s for s in hepsi if s in _ZAYIF]


def _sozcuk_gecer(aranan: str, sozcukler: list[str]) -> bool:
    kok = aranan[: max(4, len(aranan) - 2)]
    return any(s.startswith(kok) for s in sozcukler)


def _ders_gecer(ders, sozcukler: list[str]) -> bool:
    """Ders istekte geçiyor mu: kodu, adının bir ayırt edici sözcüğü ya da genel sözcüklerinin tamamı."""
    kod = re.match(r"([a-z]+)(\d+)", sade(ders.id))
    if kod and (kod[0] in sozcukler or (kod[1] in sozcukler and kod[2] in sozcukler) or kod[2] in sozcukler):
        return True
    ayirt, genel = _ders_sozcukleri(ders.ad)
    if any(_sozcuk_gecer(s, sozcukler) for s in ayirt):
        return True
    return not ayirt and bool(genel) and all(_sozcuk_gecer(s, sozcukler) for s in genel)


def _ders_adiyla_gecer(ders, sozcukler: list[str]) -> bool:
    """Daha sıkı: adının ayırt edici sözcüklerinin tamamı (öneri ve tanıma için)."""
    ayirt, genel = _ders_sozcukleri(ders.ad)
    if (kod := re.match(r"[a-z]+\d+", sade(ders.id))) and kod[0] in sozcukler:
        return True
    return all(_sozcuk_gecer(s, sozcukler) for s in (ayirt or genel)) and bool(ayirt or genel)


def _derslik_gecer(derslik, sozcukler: list[str]) -> bool:
    parcalar = _sozcukler(derslik.ad)
    sayilar = [p for p in parcalar if any(c.isdigit() for c in p)]
    if sayilar:
        bitisik = "".join(parcalar)
        return all(p in sozcukler for p in sayilar) or any(s.startswith(bitisik) for s in sozcukler)
    return any(_sozcuk_gecer(p, sozcukler) for p in parcalar if len(p) >= 4 and p not in ("laboratuvari",)) or (
        any(s.startswith("lab") for s in sozcukler)
    )


def _sinif_no(ad: str) -> int | None:
    m = re.match(r"\s*(\d)\s*\.", ad)
    return int(m[1]) if m else None


def _istekteki_siniflar(metin: str, sozcukler: list[str], en_buyuk: int | None) -> set[int]:
    if not any(s.startswith(("sinif", "sube", "grup")) for s in sozcukler):
        return set()
    siniflar = {int(x) for x in re.findall(r"\b([1-9])\s*(?:\.|inci|nci|uncu|unci|ncu|'?s?inif)", metin)}
    siniflar |= {int(x) for x in re.findall(r"\b([1-9])\s*\.?\s*(?:ve|ile|,)\s*[1-9]\s*\.?\s*sinif", metin)}  # "2 ve 3. sınıflar"
    siniflar |= {no for s, no in _SIRA.items() if any(x.startswith(s) for x in sozcukler)}
    if en_buyuk and "son sinif" in metin:
        siniflar.add(en_buyuk)
    return siniflar


def _sube(ad: str) -> str | None:
    m = re.search(r"\b([a-z]\d)\s+sube", sade(ad))
    return m[1] if m else None


def _sinif_sube_ciftleri(metin: str) -> set[tuple[int, str]]:
    """Şubesiyle anılan sınıflar: "2-A1", "2A1 ve A2", "3. sınıf A2 ve 2. sınıf A1" → {(sınıf, şube)}"""
    ciftler, no = set(), None
    for m in re.finditer(r"\b([1-9])(?=\s*[-/.]?\s*(?:sinif|[a-z]\d\b))|(?<![a-z])([a-z]\d)\b", metin):
        if m[1]:
            no = int(m[1])
        elif no is not None:
            ciftler.add((no, m[2]))
    return ciftler


def tani(istek: str, bolum: Bolum) -> Taninan:
    """İstekte bölümün hangi hocaları, dersleri, sınıfları, derslikleri ve günleri geçiyor?"""
    metin, sozcukler = sade(istek), _sozcukler(istek)
    parcalar = {h.id: _ad_parcalari(h.ad) for h in bolum.hocalar}
    hepsi = {p for liste in parcalar.values() for p in liste}
    hocalar, belirsiz = _adi_gecenler(istek, bolum)

    bilinmeyen, oneriler = [], {}
    asil = re.findall(r"\w+", istek)
    for i, s in enumerate(asil[1:], 1):
        onceki = sade(asil[i - 1])
        if not _HITAP.match(sade(s)) or onceki in _AD_DEGIL or len(onceki) < 3 or onceki in _UNVAN:
            continue
        # "Mehmet Demir Hoca": son iki sözcükten biri tanınıyorsa tanınmıştır
        if any(_ad_mi(sade(x), p) for x in asil[max(0, i - 2) : i] for p in hepsi):
            continue
        # Küçük harfle yazılmış genel bir söz ("laboratuvar hocası") ad sayılmaz
        if sade(s) != "hoca" and not asil[i - 1][0].isupper():
            continue
        ad = asil[i - 1]
        if ad not in bilinmeyen:
            bilinmeyen.append(ad)
            benzer = [
                (max(SequenceMatcher(None, onceki, p).ratio() for p in liste), h.ad)
                for h, liste in ((h, parcalar[h.id]) for h in bolum.hocalar) if liste
            ]
            oneriler[ad] = [a for o, a in sorted(benzer, reverse=True)[:3] if o >= 0.6]

    siniflar = {g.id: _sinif_no(g.ad) for g in bolum.gruplar}
    istenen = _istekteki_siniflar(metin, sozcukler, max((n for n in siniflar.values() if n), default=None))
    ciftler = _sinif_sube_ciftleri(metin)
    subeli = {n for n, _ in ciftler}
    # Hangi sınıfın olduğu yazılmayan şubeler: "A2 şubesi, 3. sınıf"
    subeler = {s for g in bolum.gruplar if (s := _sube(g.ad)) and s in sozcukler} - {s for _, s in ciftler}
    gruplar = [
        g.id for g in bolum.gruplar
        if ((siniflar[g.id], _sube(g.ad)) in ciftler if siniflar[g.id] in subeli
            else siniflar[g.id] in istenen and (not subeler or _sube(g.ad) in subeler))
    ]
    return Taninan(
        hocalar=hocalar,
        dersler=[d.id for d in bolum.dersler if _ders_adiyla_gecer(d, sozcukler)],
        gruplar=gruplar,
        derslikler=[r.id for r in bolum.derslikler if _derslik_gecer(r, sozcukler) and any(c.isdigit() for c in r.ad)],
        gunler=_gunler(sozcukler),
        bilinmeyen_hocalar=bilinmeyen,
        oneriler=oneriler,
        belirsiz_hocalar=belirsiz,
    )


# --- İstek hangi saatlere izin veriyor? --------------------------------------------------------------


def _dakika(m: str) -> int:
    return int(m[:2]) * 60 + int(m[3:])


def _yan_cumleler(metin: str) -> list[str]:
    return [y for y in re.split(r"[;,]|\. |\bayrica\b|\bbir de\b|\bama\b|\bfakat\b", metin) if y.strip()]


def _anilan_saatler(cumle: str, bolum: Bolum) -> frozenset[int] | None:
    """Yan cümlede anılan saat dilimleri; tek bir zaman sözü yoksa ya da dilimlere oturmuyorsa None."""
    baslar = {_dakika(bolum.dilim(s)[0]): s for s in SAATLER}
    bitisler = {_dakika(bolum.dilim(s)[1]): s + 1 for s in SAATLER}

    def sinir(saat: str, dk: str | None) -> int | None:
        t = int(saat) * 60 + int(dk or 0)
        return baslar.get(t, bitisler.get(t))

    aralik = re.search(r"(\d{1,2})(?:[:.](\d{2}))?\W*(?:ile|ve|den|dan|ten|tan|–|-)\W*(\d{1,2})(?:[:.](\d{2}))?\W*\w*\s*(?:saatleri )?aras", cumle)
    if aralik:
        a, b = sinir(aralik[1], aralik[2]), sinir(aralik[3], aralik[4])
        return frozenset(range(a, b)) if a and b and a < b else None
    yan = re.search(r"(\d{1,2})(?:[:.](\d{2}))?\W*(?:den|dan|ten|tan)\s+(once|sonra)", cumle)
    if yan:
        a = sinir(yan[1], yan[2])
        return None if a is None else frozenset(s for s in SAATLER if (s < a) == (yan[3] == "once"))
    if re.search(r"\d{1,2}[:.]\d{2}|\bilk\b|\bson\b", cumle):
        return None
    sabah = bool(re.search(r"sabah|ogleden once", cumle))
    sonra = "ogleden sonra" in cumle
    return (_SABAH if sabah else _OGLEDEN_SONRA) if sabah != sonra else None


def _izinli_saatler(k: Kosul) -> frozenset[int]:
    saatler = frozenset(k.saatler)
    return frozenset(SAATLER) - saatler if k.tip == "zaman_yasak" else saatler


def _yon_uyarilari(metin: str, kosullar: list[Kosul], bolum: Bolum) -> list[Uyari]:
    """Saatli koşulun yönü ve sınırları isteğinkiyle aynı mı? Tek bir zaman sözü varsa denetlenir."""
    zamanlar = [(i, k) for i, k in enumerate(kosullar) if k.tip in ("zaman_yasak", "zaman_zorunlu") and k.saatler]
    cumleler = [(c, a) for c in _yan_cumleler(metin) if (a := _anilan_saatler(c, bolum)) is not None]
    uyarilar = []
    if len(cumleler) == 1 and zamanlar:
        cumle, anilan = cumleler[0]
        olumsuz, olumlu = bool(_OLUMSUZ.search(cumle)), bool(_OLUMLU.search(cumle))
        for i, k in zamanlar:
            izinli = _izinli_saatler(k)
            if izinli not in (anilan, frozenset(SAATLER) - anilan):
                uyarilar.append(Uyari("saat", "Koşulun saatleri istekte yazan saatlerle aynı değil.", i))
            elif olumsuz != olumlu and izinli != (frozenset(SAATLER) - anilan if olumsuz else anilan):
                uyarilar.append(Uyari("saat", "Yön ters görünüyor: koşul, isteğin söylediğinin tersi saatlere izin veriyor.", i))
    # "Salı günleri yalnızca sabah gelebiliyor" yalnızca salıyı kısıtlar; zaman_zorunlu bütün dersleri salıya toplar
    if re.search(r"(pazartesi|sali|carsamba|persembe|cuma)\w*\s+(gun\w*\s+)?(yalniz\w*|sadece|ancak)\s+(sabah|ogle|\d)", metin):
        for i, k in zamanlar:
            if k.tip == "zaman_zorunlu" and k.gunler and len(k.gunler) == 1:
                uyarilar.append(Uyari("gun", f"Koşul bütün dersleri {k.gunler[0]} gününe topluyor; istek yalnızca o günü sınırlıyor olabilir.", i))
    return uyarilar


# --- Koşullar istekle tutuyor mu? -------------------------------------------------------------------


@dataclass
class Uyari:
    tur: str  # hoca | gun | sayi | tur | sinif | ders | derslik | saat | eksik
    metin: str
    kosul: int | None = None  # ilgili koşulun sırası; None: isteğin tamamı için
    agir: bool = False  # koşul büyük olasılıkla yanlış kişi için

    def sozluk(self) -> dict:
        return asdict(self)


def _kosul_dersleri(k: Kosul) -> list[str]:
    if getattr(k, "hedef_turu", None) == "ders":
        return [k.hedef_id]
    if hasattr(k, "ders_idler"):
        return list(k.ders_idler)
    return [k.ders_id] if hasattr(k, "ders_id") else []


def _birlestir(adlar) -> str:
    adlar = list(adlar)
    return adlar[0] if len(adlar) == 1 else ", ".join(adlar[:-1]) + " ve " + adlar[-1]


def denetle(istek: str, kosullar: list[Kosul], bolum: Bolum) -> list[Uyari]:
    """İstekle koşullar arasındaki tutarsızlıklar. Boş liste: denetimin gördüğü bir sorun yok (doğru demek değil)."""
    if not kosullar:
        return [Uyari("eksik", "Bu istekten koşul çıkmadı; program onu dikkate almıyor.")]
    metin, sozcukler = sade(istek), _sozcukler(istek)
    t = tani(istek, bolum)
    hocalar = {h.id: h for h in bolum.hocalar}
    dersler = {d.id: d for d in bolum.dersler}
    gruplar = {g.id: g for g in bolum.gruplar}
    gecen_dersler = [d for d in bolum.dersler if _ders_gecer(d, sozcukler)]
    uyarilar: list[Uyari] = []

    # Hoca: koşuldaki hocanın adı istekte geçiyor mu? ("hocası da gelemiyor": dersin hocası)
    ders_hocalari = {d.hoca_id for d in gecen_dersler} if re.search(r"hocasi|veren", metin) else set()
    for i, k in enumerate(kosullar):
        if getattr(k, "hedef_turu", None) != "hoca" or k.hedef_id not in hocalar:
            continue
        if k.hedef_id not in [*t.hocalar, *t.belirsiz_hocalar] and k.hedef_id not in ders_hocalari:
            neden = (f"“{t.bilinmeyen_hocalar[0]}” adında bir hoca bölümde yok; model {hocalar[k.hedef_id].ad} seçti."
                     if t.bilinmeyen_hocalar else f"İstekte {hocalar[k.hedef_id].ad} adı geçmiyor.")
            uyarilar.append(Uyari("hoca", neden, i, agir=True))
    if t.bilinmeyen_hocalar and not any(u.tur == "hoca" for u in uyarilar):
        uyarilar.append(Uyari("hoca", f"“{t.bilinmeyen_hocalar[0]}” adında bir hoca bölümde yok."))
    hedef_hocalar = {k.hedef_id for k in kosullar if getattr(k, "hedef_turu", None) == "hoca"}
    ders_hocasi = {dersler[d].hoca_id for k in kosullar for d in _kosul_dersleri(k) if d in dersler}
    ortak = {p for h in t.hocalar for p in _ad_parcalari(hocalar[h].ad) if h in hedef_hocalar | ders_hocasi}
    for h in t.hocalar:
        # Aynı adı taşıyan başka bir hoca hedefse bu hoca zaten kastedilmemiştir
        if h not in hedef_hocalar | ders_hocasi and not ortak & set(_ad_parcalari(hocalar[h].ad)):
            uyarilar.append(Uyari("eksik", f"İstekte adı geçen {hocalar[h].ad} için koşul çıkmadı."))

    # Gün: ikisi de aynı günlerden mi söz ediyor?
    kosul_gunleri = {g for k in kosullar for g in (getattr(k, "gunler", None) or [])}
    istek_gunleri = set(t.gunler)
    tumleyen = set(GUNLER) - istek_gunleri
    if kosul_gunleri != istek_gunleri and not (
        kosul_gunleri == tumleyen and (_TUMLEYEN.search(metin) or _OLUMLU.search(metin))
    ) and not (
        _ARALIK.search(metin) and istek_gunleri and kosul_gunleri - istek_gunleri
    ):
        fazla = [g for g in GUNLER if g in kosul_gunleri - istek_gunleri]
        eksik = [g for g in GUNLER if g in istek_gunleri - kosul_gunleri]
        if fazla:
            i = next(i for i, k in enumerate(kosullar) if set(getattr(k, "gunler", None) or []) & set(fazla))
            uyarilar.append(Uyari("gun", f"Koşulda {_birlestir(fazla)} var, istekte geçmiyor.", i))
        if eksik:
            uyarilar.append(Uyari("gun", f"İstekte geçen {_birlestir(eksik)} hiçbir koşula girmedi."))

    # Saat: koşul saat söylüyorsa istekte bir zaman sözü olmalı, tersi de
    zamanlar = [(i, k) for i, k in enumerate(kosullar) if k.tip in ("zaman_yasak", "zaman_zorunlu")]
    for i, k in zamanlar:
        if k.saatler and not _ZAMAN_SOZU.search(metin):
            uyarilar.append(Uyari("saat", "Koşul belli saatlere konmuş, istekte saat geçmiyor.", i))
    if _GUN_PARCASI.search(metin) and not any(k.saatler for _, k in zamanlar):
        uyarilar.append(Uyari("saat", "İstekte saat ya da “sabah / öğleden sonra” geçiyor, koşulda saat yok."))

    uyarilar += _yon_uyarilari(metin, kosullar, bolum)

    # Sayı: günlük sınır ve blok uzunluğu istekte geçiyor mu?
    sayilar = _sayilar(sozcukler)
    for i, k in enumerate(kosullar):
        if k.tip == "gunluk_max_saat" and k.max_saat not in sayilar and not (
            k.max_saat + 1 in sayilar and re.search(r"\baz\b|altinda|ulasma|den once", metin)
        ):
            uyarilar.append(Uyari("sayi", f"Koşul günde en çok {k.max_saat} saat diyor, istekte bu sayı geçmiyor.", i))
        if k.tip == "ders_blok" and k.blok_uzunlugu not in sayilar:
            tam = k.ders_id in dersler and dersler[k.ders_id].haftalik_saat == k.blok_uzunlugu
            if not (tam and re.search(r"\btek\b|bolunme|butun|tamam|bir arada|bir seferde|ust uste|pes pese", metin)):
                uyarilar.append(Uyari("sayi", f"Koşul {k.blok_uzunlugu} saatlik blok diyor, istekte bu sayı geçmiyor.", i))

    # Zorunlu / tercih
    yumusak = _YUMUSAK.search(metin)
    if yumusak and all(k.zorunlu for k in kosullar):
        uyarilar.append(Uyari("tur", "İstek tercih gibi yazılmış, koşulların hepsi zorunlu çıktı."))
    for i, k in enumerate(kosullar):
        if not k.zorunlu and not yumusak:
            uyarilar.append(Uyari("tur", "Koşul tercih çıktı, istekte “mümkünse” gibi bir söz yok.", i))

    # Sınıf ve şubeler
    siniflar = {i: _sinif_no(g.ad) for i, g in gruplar.items()}
    istenen = _istekteki_siniflar(metin, sozcukler, max((n for n in siniflar.values() if n), default=None))
    ders_gruplari = {d.grup_id for d in gecen_dersler}
    for i, k in enumerate(kosullar):
        if getattr(k, "hedef_turu", None) != "grup" or k.hedef_id not in gruplar:
            continue
        if siniflar[k.hedef_id] not in istenen and k.hedef_id not in {*ders_gruplari, *t.gruplar}:
            uyarilar.append(Uyari("sinif", f"Koşul {gruplar[k.hedef_id].ad} için, istekte bu sınıf geçmiyor.", i))
    hedef_gruplar = {k.hedef_id for k in kosullar if getattr(k, "hedef_turu", None) == "grup"}
    if hedef_gruplar:
        eksik = [gruplar[g].ad for g in t.gruplar if g not in hedef_gruplar]
        if eksik:
            uyarilar.append(Uyari("eksik", f"{_birlestir(eksik)} için koşul çıkmadı."))

    # Ders ve derslik
    lab = any(s.startswith("lab") for s in sozcukler)
    for i, k in enumerate(kosullar):
        yabanci = [
            dersler[d] for d in _kosul_dersleri(k)
            if d in dersler and dersler[d] not in gecen_dersler and not (lab and dersler[d].derslik_turu == "lab")
        ]
        if yabanci:
            uyarilar.append(Uyari("ders", f"Koşuldaki {yabanci[0].ad} dersi istekte geçmiyor.", i))
        if k.tip == "ders_derslik":
            derslik = next((r for r in bolum.derslikler if r.id == k.derslik_id), None)
            if derslik is not None and not _derslik_gecer(derslik, sozcukler):
                uyarilar.append(Uyari("derslik", f"Koşuldaki {derslik.ad} istekte geçmiyor.", i))
    return uyarilar
