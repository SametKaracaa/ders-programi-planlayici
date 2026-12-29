"""Söz denetimi: LLM'siz kurallar isteğin sözcükleriyle koşulu karşılaştırır (planlayici/soz_denetimi.py)."""

import json

import pytest

from planlayici.alan import Bolum
from planlayici.degerlendirme.soz_olcumu import olc, tabloya
from planlayici.demo import KOK
from planlayici.kosullar import kosullari_ayristir
from planlayici.soz_denetimi import denetle, tani

GELISTIRME = [
    json.loads(s) for s in (KOK / "deneyler" / "gelistirme_seti.jsonl").read_text(encoding="utf-8").splitlines() if s.strip()
]
GAZI_SENARYOLARI = json.loads((KOK / "deneyler" / "gazi_bilgisayar" / "senaryolar.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def gazi() -> Bolum:
    return Bolum.yukle(KOK / "veriler" / "gazi_bilgisayar.json")


@pytest.fixture(scope="module")
def kurgusal() -> Bolum:
    return Bolum.yukle(KOK / "veriler" / "ornek_bolum.json")


def _yasak(hoca: str, *gunler: str, **ek) -> list:
    return kosullari_ayristir([
        {"tip": "zaman_yasak", "hedef_turu": "hoca", "hedef_id": hoca, "gunler": list(gunler) or None, "saatler": None, **ek}
    ])


def test_tani_adlari_ve_gunleri_bulur(gazi):
    t = tani("Murat Hoca cuma günleri gelemiyor, 2. sınıfların Sayısal Tasarım dersi salı olsun", gazi)
    assert [gazi.hoca(h).ad for h in t.hocalar] == ["Prof. Dr. Murat Dörterler"]
    assert t.gruplar == ["G2A1", "G2A2"] and t.gunler == ["Salı", "Cuma"] and not t.bilinmeyen_hocalar
    assert {"BMT205-A1", "BMT205-A2"} <= set(t.dersler)
    assert tani("arikan hoca sali gelemez", gazi).hocalar  # küçük ve Türkçe harfsiz yazım


def test_bolumde_olmayan_hoca_kapali_gelecek_kadar_agir(gazi):
    """Canlı denemede gemma4:12b bölümde olmayan "Ahmet Hoca"yı sormadan Ayhan Erdem'e çevirdi."""
    istek = "Ahmet Hoca cuma günleri gelemiyor"
    assert tani(istek, gazi).bilinmeyen_hocalar == ["Ahmet"]
    (u,) = denetle(istek, _yasak("H1", "Cuma"), gazi)
    assert (u.tur, u.kosul, u.agir) == ("hoca", 0, True) and "Ahmet" in u.metin and "Ayhan Erdem" in u.metin


def test_yakin_ad_onerilir_uzak_ad_onerilmez(gazi):
    assert tani("Nuretin Hoca pazartesi gelemiyor", gazi).hocalar or tani("Nuretin Hoca pazartesi gelemiyor", gazi).oneriler["Nuretin"]
    assert tani("Ahmet Hoca cuma gelemiyor", gazi).oneriler["Ahmet"] == []


@pytest.mark.parametrize("istek, kosullar, tur", [
    ("Murat Hoca cuma günleri gelemiyor", _yasak("H10", "Perşembe"), "gun"),
    ("Murat Hoca cuma günleri gelemiyor", [], "eksik"),
    ("Murat Hoca mümkünse cuma gelmesin", _yasak("H10", "Cuma"), "tur"),
    ("Murat Hoca cuma günleri gelemiyor", _yasak("H10", "Cuma", zorunlu=False), "tur"),
    ("Murat Hoca günde en fazla 4 saat ders versin",
     kosullari_ayristir([{"tip": "gunluk_max_saat", "hedef_turu": "hoca", "hedef_id": "H10", "max_saat": 3}]), "sayi"),
    ("2. sınıfların dersleri sabah olsun",
     kosullari_ayristir([{"tip": "zaman_zorunlu", "hedef_turu": "grup", "hedef_id": "G2A1", "gunler": None, "saatler": [9, 10, 11, 12]}]), "eksik"),
])
def test_yanlis_kosul_uyarisi(gazi, istek, kosullar, tur):
    assert tur in {u.tur for u in denetle(istek, kosullar, gazi)}


def test_dogru_etiketlere_uyari_vermez(kurgusal, gazi):
    """Kurallar geliştirme setine bakılarak yazıldı; bu test o seti korur, başarı ölçüsü değildir."""
    for o in GELISTIRME:
        assert not denetle(o["istek"], kosullari_ayristir(o["beklenen"]), kurgusal), o["id"]
    for s in GAZI_SENARYOLARI:
        assert len(s["istekler"]) == len(s["beklenen_kosullar"])
        for istek, k in zip(s["istekler"], s["beklenen_kosullar"]):
            assert not any(u.agir for u in denetle(istek, kosullari_ayristir([k]), gazi)), istek


def test_olcum_yakalanani_ve_bosuna_uyariyi_sayar():
    altin = {"tip": "zaman_yasak", "hedef_turu": "hoca", "hedef_id": "H1", "gunler": ["Cuma"], "saatler": None, "zorunlu": True}
    ornek = {"istek": "Ahmet Hoca cuma günleri gelemiyor", "altin": [altin], "hata": None}
    sonuc = {
        "ayarlar": {"set": "yorumlama", "yontem": "zincir"}, "ortam": {"llm": {"model": "m"}},
        "ornekler": [
            {**ornek, "id": "a", "tahmin": [altin]},
            {**ornek, "id": "b", "tahmin": [{**altin, "gunler": ["Salı"]}]},
            {**ornek, "id": "c", "tahmin": [{**altin, "hedef_id": "H2"}]},
        ],
    }
    t = olc([sonuc])[("yorumlama", "m")]
    assert (t["dogru"], t["bosuna"], t["yanlis"], t["yakalanan"]) == (1, 0, 2, 2)
    assert "2/2 (%100)" in tabloya({("yorumlama", "m"): t})
