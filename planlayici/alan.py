"""Alan modeli: ders, hoca, derslik, öğrenci grubu, zaman dilimi ve program.

Zaman ızgarası: 5 gün × 8 saatlik dilim. Her dilim, başlangıç saatiyle gösterilir
(9 → 09:00–10:00, ..., 16 → 16:00–17:00). Bir dersin her haftalık saati ayrı bir
dilime atanır.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

# --- Zaman ---------------------------------------------------------------------

GUNLER: tuple[str, ...] = ("Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma")
SAATLER: tuple[int, ...] = tuple(range(9, 17))  # 9..16 → 8 dilim

Gun = Literal["Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma"]

# Türkçe ifadelerin kanonik karşılıkları (istemlerde ve test setinde aynı kullanılır)
SABAH: tuple[int, ...] = (9, 10, 11, 12)
OGLEDEN_SONRA: tuple[int, ...] = (13, 14, 15, 16)

DerslikTuru = Literal["sinif", "lab"]


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


# --- Varlıklar -----------------------------------------------------------------


class Hoca(_Model):
    id: str
    ad: str


class Derslik(_Model):
    id: str
    ad: str
    kapasite: int = Field(gt=0)
    tur: DerslikTuru = "sinif"


class Grup(_Model):
    """Aynı dersleri birlikte alan öğrenci grubu (ör. 2. sınıf)."""

    id: str
    ad: str
    ogrenci_sayisi: int = Field(gt=0)


class Ders(_Model):
    id: str  # ders kodu, ör. BMT201
    ad: str
    hoca_id: str
    grup_id: str
    haftalik_saat: int = Field(ge=1, le=8)
    derslik_turu: DerslikTuru = "sinif"
    # Ders yalnızca bu dersliklerde yapılabilir (ör. elektronik laboratuvarı); None: türü uyan her derslik
    derslik_idleri: list[str] | None = None


class Bolum(_Model):
    """Bir bölümün programlanacak tüm verisi."""

    ad: str
    hocalar: list[Hoca]
    derslikler: list[Derslik]
    gruplar: list[Grup]
    dersler: list[Ders]
    # Dilimlerin gerçek başlangıç ve bitişi, ör. {9: ("08:30", "09:20"), ...}; None: 9 → 09:00–10:00
    dilimler: dict[int, tuple[str, str]] | None = None
    # Haftalık saat → alışılmış blok, ör. {2: 2, 3: 3, 4: 2}. Kural değildir: kalite aşaması önce böyle bir
    # program arar (cozucu/cpsat.py), koşullar elvermezse ya da kullanıcı başka blok isterse uygulanmaz
    tipik_blok: dict[int, int] | None = None
    # Verinin okunuşuna dair notlar (ör. şubeler); LLM istemindeki özetin sonuna eklenir
    notlar: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _referanslar(self) -> "Bolum":
        for ad, liste in (
            ("hoca", self.hocalar),
            ("derslik", self.derslikler),
            ("grup", self.gruplar),
            ("ders", self.dersler),
        ):
            idler = [x.id for x in liste]
            if len(idler) != len(set(idler)):
                raise ValueError(f"Tekrarlanan {ad} id'si var: {idler}")
        hoca_idleri = {h.id for h in self.hocalar}
        grup_idleri = {g.id for g in self.gruplar}
        for d in self.dersler:
            if d.hoca_id not in hoca_idleri:
                raise ValueError(f"{d.id}: bilinmeyen hoca {d.hoca_id}")
            if d.grup_id not in grup_idleri:
                raise ValueError(f"{d.id}: bilinmeyen grup {d.grup_id}")
            yabanci = set(d.derslik_idleri or ()) - {r.id for r in self.derslikler}
            if yabanci:
                raise ValueError(f"{d.id}: bilinmeyen derslik {sorted(yabanci)}")
        if self.dilimler is not None and tuple(sorted(self.dilimler)) != SAATLER:
            raise ValueError(f"dilimler {SAATLER[0]}–{SAATLER[-1]} arasındaki her saati içermeli")
        if any(blok < 2 or saat % blok for saat, blok in (self.tipik_blok or {}).items()):
            raise ValueError("tipik_blok en az 2 olmalı ve haftalık saati tam bölmeli")
        return self

    # --- Saat dilimleri ---
    def dilim(self, saat: int) -> tuple[str, str]:
        """Dilimin gerçek başlangıcı ve bitişi: 9 → ("09:00", "10:00") ya da bölümünki."""
        if self.dilimler is None:
            return f"{saat:02d}:00", f"{saat + 1:02d}:00"
        return self.dilimler[saat]

    def bitisik_mi(self, saat: int) -> bool:
        """Dilimden hemen sonraki ona bitişik mi? Araya öğle arası giriyorsa değil (teneffüs sayılmaz)."""
        if self.dilimler is None:
            return True
        if saat not in self.dilimler or saat + 1 not in self.dilimler:
            return False
        dakika = lambda m: int(m[:2]) * 60 + int(m[3:])  # noqa: E731
        return dakika(self.dilimler[saat + 1][0]) - dakika(self.dilimler[saat][1]) <= 20

    # --- Erişim yardımcıları (id yoksa StopIteration yerine KeyError) ---
    def _bul(self, liste, id: str, ad: str):
        for x in liste:
            if x.id == id:
                return x
        raise KeyError(f"Bilinmeyen {ad}: {id}")

    def hoca(self, id: str) -> Hoca:
        return self._bul(self.hocalar, id, "hoca")

    def derslik(self, id: str) -> Derslik:
        return self._bul(self.derslikler, id, "derslik")

    def grup(self, id: str) -> Grup:
        return self._bul(self.gruplar, id, "grup")

    def ders(self, id: str) -> Ders:
        return self._bul(self.dersler, id, "ders")

    def hoca_dersleri(self, hoca_id: str) -> list[Ders]:
        return [d for d in self.dersler if d.hoca_id == hoca_id]

    def grup_dersleri(self, grup_id: str) -> list[Ders]:
        return [d for d in self.dersler if d.grup_id == grup_id]

    def uygun_derslikler(self, ders: Ders) -> list[Derslik]:
        """Türü ve kapasitesi derse uyan derslikler (temel kural)."""
        mevcut = self.grup(ders.grup_id).ogrenci_sayisi
        return [
            r
            for r in self.derslikler
            if r.tur == ders.derslik_turu
            and r.kapasite >= mevcut
            and (ders.derslik_idleri is None or r.id in ders.derslik_idleri)
        ]

    def ozet(self) -> str:
        """LLM istemlerine konacak kısa, okunur veri özeti (id ↔ ad eşlemesi)."""
        satirlar = [f"Bölüm: {self.ad}", "", "Hocalar:"]
        satirlar += [f"- {h.id}: {h.ad}" for h in self.hocalar]
        satirlar += ["", "Öğrenci grupları:"]
        satirlar += [f"- {g.id}: {g.ad} ({g.ogrenci_sayisi} öğrenci)" for g in self.gruplar]
        satirlar += ["", "Derslikler:"]
        satirlar += [f"- {r.id}: {r.ad} ({r.tur}, {r.kapasite} kişilik)" for r in self.derslikler]
        satirlar += ["", "Dersler:"]
        satirlar += [
            f"- {d.id}: {d.ad} | hoca {d.hoca_id} | grup {d.grup_id} | "
            f"haftada {d.haftalik_saat} saat | {d.derslik_turu}"
            for d in self.dersler
        ]
        if self.dilimler is not None:
            satirlar += ["", "Bu bölümün gerçek ders saatleri (saatler alanına yine dilim numarasını yaz):"]
            satirlar += [", ".join(f"{s} = {a}-{b}" for s, (a, b) in sorted(self.dilimler.items()))]
        if self.notlar:
            satirlar += ["", "Notlar:"] + [f"- {n}" for n in self.notlar]
        return "\n".join(satirlar)

    @classmethod
    def yukle(cls, yol: str | Path) -> "Bolum":
        return cls.model_validate(json.loads(Path(yol).read_text(encoding="utf-8")))


# --- Program (çözüm) -------------------------------------------------------------


class Atama(_Model):
    """Bir dersin bir saatlik diliminin gün, saat ve dersliğe yerleşimi."""

    ders_id: str
    gun: Gun
    saat: int = Field(ge=9, le=16)
    derslik_id: str


class Program(_Model):
    atamalar: list[Atama]

    def ders_atamalari(self, ders_id: str) -> list[Atama]:
        return [a for a in self.atamalar if a.ders_id == ders_id]

    def tablo(self, bolum: Bolum, grup_id: str) -> str:
        """Bir grubun haftalık programını düz metin tablo olarak verir."""
        grup_dersleri = {d.id for d in bolum.grup_dersleri(grup_id)}
        hucre: dict[tuple[str, int], str] = {}
        for a in self.atamalar:
            if a.ders_id in grup_dersleri:
                hucre[(a.gun, a.saat)] = f"{a.ders_id}@{a.derslik_id}"
        gen = 16
        satirlar = ["Saat   " + "".join(g.ljust(gen) for g in GUNLER)]
        for s in SAATLER:
            satirlar.append(
                f"{bolum.dilim(s)[0]}  " + "".join(hucre.get((g, s), "-").ljust(gen) for g in GUNLER)
            )
        return "\n".join(satirlar)
