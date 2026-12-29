"""Söz denetiminin ölçümü: kayıtlı LLM cevaplarındaki yanlışların kaçını yakalıyor, doğruların kaçına uyarı veriyor?

    python -m planlayici.degerlendirme.soz_olcumu                       # bütün yorumlama koşuları
    python -m planlayici.degerlendirme.soz_olcumu --etiket faz3,faz4

LLM çağrılmaz; sonuclar/ klasöründeki yorumlama dosyaları yeniden okunur. Bir cevabın doğruluğu anlamsal
eşleşmeyle belirlenir (anlamsal.py): aynı anlamın başka yazılışı yanlış sayılmaz.

  yakalanan     yanlış cevaplardan en az bir uyarı alanlar
  boşuna uyarı  doğru cevaplardan uyarı alanlar

Denetim ölçümlerden sonra yazıldı ve kuralları geliştirme setine bakılarak ayarlandı: gelistirme satırları bu
yüzden iyimserdir. Test setlerinin satırları kurallar bittikten sonra bir kez hesaplandı.
"""

from __future__ import annotations

import argparse
from collections import defaultdict
from pathlib import Path

from planlayici.degerlendirme.anlamsal import anlamsal_karsilastir, sonuc_bolumu
from planlayici.kosullar import kosullari_ayristir
from planlayici.soz_denetimi import denetle

SETLER = ("gelistirme", "yorumlama", "yorumlama2")


def olc(sonuclar: list[dict]) -> dict[tuple[str, str], dict]:
    """(set, model) → sayılar ve kaçan / boşuna uyarılan örneklerin kimlikleri."""
    tablo: dict[tuple[str, str], dict] = {}
    bolumler: dict = {}
    for s in sonuclar:
        a = s["ayarlar"]
        if a.get("set") not in SETLER or a.get("yontem") != "zincir" or a.get("sinir"):
            continue
        bolum = bolumler.setdefault(a["set"], None) or sonuc_bolumu(s)
        bolumler[a["set"]] = bolum
        model = ((s.get("ortam") or {}).get("llm") or {}).get("model") or "?"
        t = tablo.setdefault((a["set"], model), {
            "kosu": 0, "yanlis": 0, "yakalanan": 0, "dogru": 0, "bosuna": 0,
            "kacan_ornek": defaultdict(int), "bosuna_ornek": defaultdict(int),
        })
        t["kosu"] += 1
        for o in s["ornekler"]:
            if o.get("hata"):
                continue
            kosullar = kosullari_ayristir(o["tahmin"] or [])
            dogru = anlamsal_karsilastir(kosullar, kosullari_ayristir(o["altin"]), bolum)["anlamsal_tam_eslesme"]
            uyari = bool(denetle(o["istek"], kosullar, bolum))
            t["dogru" if dogru else "yanlis"] += 1
            if uyari:
                t["bosuna" if dogru else "yakalanan"] += 1
            if uyari == dogru:
                t["bosuna_ornek" if dogru else "kacan_ornek"][o["id"]] += 1
    return tablo


def _oran(pay: int, payda: int) -> str:
    return f"{pay}/{payda}" + (f" (%{100 * pay / payda:.0f})" if payda else "")


def _ornekler(d: dict) -> str:
    return ", ".join(f"{i} ×{n}" if n > 1 else i for i, n in sorted(d.items())) or "–"


def tabloya(tablo: dict) -> str:
    satirlar = [
        "| Set | Model | Koşu | Yakalanan yanlış | Boşuna uyarı | Kaçan örnekler | Boşuna uyarılan örnekler |",
        "|---|---|---|---|---|---|---|",
    ]
    toplam: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for (set_adi, model), t in sorted(tablo.items()):
        satirlar.append(
            f"| {set_adi} | {model} | {t['kosu']} | {_oran(t['yakalanan'], t['yanlis'])} | {_oran(t['bosuna'], t['dogru'])} "
            f"| {_ornekler(t['kacan_ornek'])} | {_ornekler(t['bosuna_ornek'])} |"
        )
        for i, alan in enumerate(("yakalanan", "yanlis", "bosuna", "dogru")):
            toplam[set_adi][i] += t[alan]
    for set_adi, (yakalanan, yanlis, bosuna, dogru) in sorted(toplam.items()):
        satirlar.append(f"| **{set_adi}** | hepsi | | {_oran(yakalanan, yanlis)} | {_oran(bosuna, dogru)} | | |")
    return "\n".join(satirlar)


def main() -> None:
    from planlayici.degerlendirme.calistir import SONUC_KLASORU
    from planlayici.degerlendirme.rapor import _etiket_uyar, sonuclari_yukle

    ap = argparse.ArgumentParser(prog="python -m planlayici.degerlendirme.soz_olcumu", description=__doc__.splitlines()[0])
    ap.add_argument("--klasor", default=str(SONUC_KLASORU), help="sonuç klasörü")
    ap.add_argument("--etiket", help="yalnızca bu etiketli sonuçlar; virgülle birden çok")
    ap.add_argument("--set", choices=SETLER, help="yalnızca bu set")
    ap.add_argument("--cikti", help="tabloyu bu dosyaya da yaz (UTF-8)")
    args = ap.parse_args()
    sonuclar = [
        s for s in sonuclari_yukle(args.klasor)
        if _etiket_uyar(s, args.etiket) and (args.set is None or s["ayarlar"].get("set") == args.set)
    ]
    tablo = olc(sonuclar)
    metin = tabloya(tablo) if tablo else "Bu klasörde yorumlama sonucu yok."
    print(metin)
    if args.cikti:
        Path(args.cikti).write_text(metin + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
