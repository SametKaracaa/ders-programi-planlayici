"""Gerçek bölüm (Gazi BM, 2026-2027 Güz): veri, 08:30'da başlayan dilimler, öğle arası ve laboratuvarlar."""

import json

import pytest
from pydantic import ValidationError

from planlayici.alan import Atama, Bolum, Program
from planlayici.cozucu import coz
from planlayici.cozucu_onerileri import cozucu_onerileri
from planlayici.degerlendirme.degisim import _yer
from planlayici.degerlendirme.denetleyici import denetle, kosul_saglaniyor_mu
from planlayici.degerlendirme.kalite import program_kalitesi
from planlayici.demo import KOK, kosul_aciklamasi
from planlayici.kosullar import kosullari_ayristir, referans_hatalari
from planlayici.panel import islemler

VERI = KOK / "veriler" / "gazi_bilgisayar.json"
SENARYOLAR = json.loads((KOK / "deneyler" / "gazi_bilgisayar" / "senaryolar.json").read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def gazi() -> Bolum:
    return Bolum.yukle(VERI)


def test_veri_programdakiyle_ayni(gazi):
    """Hoca, ders ve saat sayıları fakültenin yayımladığı güz programından (docs/GAZI_BOLUMU.md)."""
    assert len(gazi.hocalar) == 20 and sum(d.haftalik_saat for d in gazi.dersler) == 117
    yuk = {h.ad.split()[-1]: sum(d.haftalik_saat for d in gazi.hoca_dersleri(h.id)) for h in gazi.hocalar}
    assert yuk["Dörterler"] == yuk["Topaloğlu"] == 8 and yuk["Atacak"] == 9 and yuk["Erdem"] == 3
    assert yuk["Arıkan"] == 4 and min(yuk.values()) > 0  # dersi olmayan hoca yok


def test_ayni_anda_gelen_dersler_kendi_laboratuvarinda(gazi):
    assert [r.id for r in gazi.uygun_derslikler(gazi.ders("BMT201-A1U"))] == ["ELAB"]
    assert [r.id for r in gazi.uygun_derslikler(gazi.ders("BMT205-A2U"))] == ["MLAB"]
    bilgisayar = {r.id for r in gazi.uygun_derslikler(gazi.ders("BMT436"))}
    assert bilgisayar == {"LAB2", "LAB3", "LAB5", "LAB6", "SLAB"}


def test_dilimler_ve_ogle_arasi(gazi):
    assert gazi.dilim(9) == ("08:30", "09:20") and gazi.dilim(13) == ("13:30", "14:20")
    assert gazi.bitisik_mi(9) and not gazi.bitisik_mi(12) and not gazi.bitisik_mi(16)
    kurgusal = Bolum.yukle(KOK / "veriler" / "ornek_bolum.json")
    assert kurgusal.dilim(9) == ("09:00", "10:00") and kurgusal.bitisik_mi(12)


def test_istem_ozeti_yalniz_gercek_bolumde_degisir(gazi):
    assert "9 = 08:30-09:20" in gazi.ozet() and "her şubesi için ayrı bir koşul" in gazi.ozet()
    kurgusal = Bolum.yukle(KOK / "veriler" / "ornek_bolum.json").ozet()  # demo kaydı bu metne bağlı
    assert "Notlar" not in kurgusal and "ders saatleri" not in kurgusal


def test_bozuk_ek_alanlar_reddedilir():
    ham = json.loads(VERI.read_text(encoding="utf-8"))
    ham["dersler"][0]["derslik_idleri"] = ["YOK"]
    with pytest.raises(ValidationError, match="bilinmeyen derslik"):
        Bolum.model_validate(ham)
    ham = json.loads(VERI.read_text(encoding="utf-8"))
    del ham["dilimler"]["12"]
    with pytest.raises(ValidationError, match="dilimler"):
        Bolum.model_validate(ham)


@pytest.mark.parametrize("s", SENARYOLAR, ids=lambda s: s["id"])
def test_senaryo_etiketleri_cozucuyle_tutarli(gazi, s):
    kosullar = kosullari_ayristir(s["beklenen_kosullar"])
    assert not [h for k in kosullar for h in referans_hatalari(k, gazi)]
    cozum = coz(gazi, kosullar)
    assert (cozum.durum == "cozuldu") == s["cozulebilir"]
    if s["cozulebilir"]:
        rapor = denetle(gazi, cozum.program, kosullar)
        assert not rapor.temel_ihlaller
        assert all(kosul_saglaniyor_mu(k, gazi, cozum.program) for k in kosullar if k.zorunlu)
    else:
        assert cozum.celisen_kosullar == s["beklenen_celiski"]


def test_blok_ogle_arasina_yayilmaz(gazi):
    [blok] = kosullari_ayristir([{"tip": "ders_blok", "ders_id": "BMT436", "blok_uzunlugu": 4}])
    cozum = coz(gazi, [blok])
    saatler = sorted(a.saat for a in cozum.program.atamalar if a.ders_id == "BMT436")
    assert saatler in ([9, 10, 11, 12], [13, 14, 15, 16])
    # Denetleyici de aynısını bilir: 11:30 ile 13:30 art arda sayılmaz
    bolunmus = Program(atamalar=[Atama(ders_id="BMT436", gun="Salı", saat=s, derslik_id="LAB2") for s in (11, 12, 13, 14)])
    assert not kosul_saglaniyor_mu(blok, gazi, bolunmus)
    assert program_kalitesi(gazi, bolunmus)["parcali_gun"] == 1


def test_saatler_gercek_haliyle_yazilir(gazi):
    [k] = kosullari_ayristir([{"tip": "zaman_zorunlu", "hedef_turu": "hoca", "hedef_id": "H20", "gunler": None,
                               "saatler": [13, 14, 15, 16]}])
    assert kosul_aciklamasi(k, gazi) == "S. M. Arıkan (H20): dersler yalnızca 13:30–17:20 arası"
    yer = [{"gun": "Salı", "saat": s, "derslik_id": "LAB2"} for s in (11, 12, 13)]
    assert _yer(yer, gazi) == "Salı 10:30–12:20, Salı 13:30–14:20"
    celisen = kosullari_ayristir(SENARYOLAR[2]["beklenen_kosullar"])
    metinler = [o.metin for o in cozucu_onerileri(gazi, celisen, [0, 1])]
    assert metinler[1] == "Günlük sınır 4 yerine 5 saat olsun"


def test_panel_gercek_bolumle_acilir():
    assert list(islemler.BOLUMLER)[0] == 3 and islemler.OLCULEN_BOLUMLER == (1, 2)
    b = islemler.bolum_sozlugu(3)
    assert b["dilimler"][12] == ["11:30", "12:20", False] and b["dugme_adi"] == "Gazi BM"
    assert "gerçek" in b["ad"] and "yaklaşık" in b["ad"]  # neyin gerçek, neyin tahmin olduğu ekranda yazar


def test_alisilmis_bloklar_kaliteyi_toplar(gazi):
    """Kalite aşaması dersleri 2–3 saatlik bloklarla işler; kullanıcının başka blok isteği yine geçerlidir."""
    kosullar = kosullari_ayristir([{"tip": "ders_blok", "ders_id": "BMT436", "blok_uzunlugu": 4}])
    cozum = coz(gazi, kosullar, kalite=True, kalite_siniri_sn=1.0)
    olcu = program_kalitesi(gazi, cozum.program)
    assert olcu["parcali_gun"] == olcu["tek_saatlik_parca"] == 0 and olcu["kalite_cezasi"] == cozum.kalite_cezasi
    assert kosul_saglaniyor_mu(kosullar[0], gazi, cozum.program)
    assert not denetle(gazi, cozum.program, kosullar).temel_ihlaller


def test_alisilmis_blok_kural_degildir(gazi):
    """Koşullar bloklara izin vermezse program yine kurulur (hoca her gün yalnızca bir saat gelebiliyor)."""
    kosullar = kosullari_ayristir([{"tip": "zaman_zorunlu", "hedef_turu": "hoca", "hedef_id": "H8", "gunler": None, "saatler": [9]}])
    cozum = coz(gazi, kosullar, kalite=True, kalite_siniri_sn=0.5)
    assert cozum.durum == "cozuldu" and kosul_saglaniyor_mu(kosullar[0], gazi, cozum.program)


def test_ilk_program_duzenli_kurulur(gazi):
    """Her ders tek derslikte ve sınıfların günü toplu; koşullar yine sağlanır."""
    kosullar = kosullari_ayristir(SENARYOLAR[0]["beklenen_kosullar"])
    cozum = coz(gazi, kosullar, kalite=True, zorunlu_ipucu=True, kalite_siniri_sn=1.0)
    olcu = program_kalitesi(gazi, cozum.program)
    assert olcu["derslik_degisimi"] == olcu["parcali_gun"] == olcu["tek_saatlik_parca"] == 0
    assert olcu["grup_boslugu"] <= 10  # bu aşamadan önce 33'tü; tam değer işletim sistemine göre değişebilir
    assert all(kosul_saglaniyor_mu(k, gazi, cozum.program) for k in kosullar)
    assert not denetle(gazi, cozum.program, kosullar).temel_ihlaller


def test_blogunu_bozan_tek_istek_programi_dagitmaz(gazi):
    """3 saatlik dersi olan hocaya "günde en fazla 2 saat": yalnız o ders bölünür, sınıfların günü toplu kalır."""
    kosullar = kosullari_ayristir([{"tip": "gunluk_max_saat", "hedef_turu": "hoca", "hedef_id": "H14", "max_saat": 2}])
    cozum = coz(gazi, kosullar, kalite=True, zorunlu_ipucu=True)
    assert kosul_saglaniyor_mu(kosullar[0], gazi, cozum.program)
    assert not denetle(gazi, cozum.program, kosullar).temel_ihlaller
    assert program_kalitesi(gazi, cozum.program)["grup_boslugu"] <= 10  # düzeltmeden önce 30'du
