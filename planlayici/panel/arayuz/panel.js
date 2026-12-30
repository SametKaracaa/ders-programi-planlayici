"use strict";
/* Ders Programı Planlayıcı · Panel arayüzü.
   Ek kütüphane yok. Veri /api/* uç noktalarından gelir (planlayici/panel/sunucu.py).
   Betikler index.html'deki sırayla yüklenir ve üst düzey adları paylaşır:
     panel.js      yardımcılar, durum (D), LLM, işler, çözüm, çelişki, koşul formu
     istekler.js   sol sütun: istekler, altlarındaki koşullar, tamamlama, örnekler
     akis.js       akış şeridi, canlı okuma ve ajan kaydı
     program.js    program (pano, haftalık tablo, liste, ders kartı), analiz, kıyas, dışa aktarma
     baslangic.js  başlangıç ekranı, son çalıştırmalar, yenilenen sayfada kaldığı yerden devam
     deney.js      Deneyler sekmesi
     sistem.js     tema, kurulum denetimi, modeller, Nasıl çalışır sekmesi
   Dinamik metinler yalnızca textContent ile yazılır. */

// ==================================================================== yardımcılar

const $ = (s, k = document) => k.querySelector(s);
const $$ = (s, k = document) => Array.from(k.querySelectorAll(s));

function el(etiket, oz = {}, ...cocuklar) {
  const e = document.createElement(etiket);
  for (const [ad, deger] of Object.entries(oz || {})) {
    if (deger === undefined || deger === null || deger === false) continue;
    if (ad === "class") e.className = deger;
    else if (ad === "text") e.textContent = deger;
    else if (ad === "dataset") Object.assign(e.dataset, deger);
    else if (ad.startsWith("on") && typeof deger === "function") e.addEventListener(ad.slice(2), deger);
    else if (deger === true) e.setAttribute(ad, "");
    else e.setAttribute(ad, String(deger));
  }
  for (const c of cocuklar.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    e.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return e;
}

function doldur(kap, ...cocuklar) {
  kap.replaceChildren(...cocuklar.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
}

function sayi(x, basamak = 2) {
  if (x === null || x === undefined || Number.isNaN(x)) return "–";
  return Number(x).toLocaleString("tr-TR", { minimumFractionDigits: basamak, maximumFractionDigits: basamak });
}
const virgul = (s) => String(s).replace(/\./g, ",");
const sn = (x) => (x === null || x === undefined ? "" : `${sayi(x, 1)} sn`);
const iki = (n) => String(n).padStart(2, "0");
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const topla = (liste, f) => liste.reduce((t, x) => t + (f(x) || 0), 0);
const kisaHoca = (ad) => ad.replace(/^((Prof|Doç|Dr|Öğr|Arş|Gör)\.\s*|Üyesi\s+)+/u, "");

async function api(yol, govde) {
  const ayar = govde === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(govde),
  };
  let yanit;
  try {
    yanit = await fetch(yol, ayar);
  } catch (_) {
    throw new Error("Panel sunucusuna ulaşılamadı. Paneli başlatan komut penceresi kapandı mı?");
  }
  const tur = yanit.headers.get("Content-Type") || "";
  if (!yanit.ok) {
    let mesaj = `HTTP ${yanit.status}`;
    if (tur.includes("json")) {
      try { mesaj = (await yanit.json()).hata || mesaj; } catch (_) { /* gövde okunamadı */ }
    }
    const hata = new Error(mesaj);
    hata.durum = yanit.status;
    throw hata;
  }
  return tur.includes("json") ? yanit.json() : yanit;
}

function bildir(mesaj, tur = "bilgi", sure = 4500) {
  const b = el("div", { class: `bildirim ${tur}`, role: tur === "kotu" ? "alert" : "status" }, mesaj);
  $("#bildirimler").append(b);
  setTimeout(() => b.remove(), sure);
}

function dosyaIndir(icerik, ad, tur) {
  const url = URL.createObjectURL(icerik instanceof Blob ? icerik : new Blob([icerik], { type: tur }));
  const a = el("a", { href: url, download: ad });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function zamanDamgasi(t = new Date()) {
  return `${t.getFullYear()}${iki(t.getMonth() + 1)}${iki(t.getDate())}_${iki(t.getHours())}${iki(t.getMinutes())}`;
}

// role=tablist: tıklama ve ok tuşları. Dönen işlev bir sekmeyi seçer.
function sekmeGrubu(kap, secildi) {
  const dugmeler = $$("[role=tab]", kap);
  const sec = (d, odak = false) => {
    for (const x of dugmeler) {
      x.setAttribute("aria-selected", String(x === d));
      x.tabIndex = x === d ? 0 : -1;
    }
    if (odak) d.focus();
    secildi(d);
  };
  for (const d of dugmeler) {
    d.addEventListener("click", () => sec(d));
    d.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const acik = dugmeler.filter((x) => !x.hidden);
      const j = (acik.indexOf(d) + (e.key === "ArrowRight" ? 1 : -1) + acik.length) % acik.length;
      sec(acik[j], true);
    });
  }
  return sec;
}

// role=radiogroup: data-<anahtar> değerli düğmelerden biri seçilir
function secimIsaretle(kap, anahtar, deger) {
  for (const d of $$(`[data-${anahtar}]`, kap)) d.setAttribute("aria-checked", String(d.dataset[anahtar] === String(deger)));
}
function secimGrubu(kap, anahtar, secildi) {
  for (const d of $$(`[data-${anahtar}]`, kap)) {
    d.addEventListener("click", () => {
      secimIsaretle(kap, anahtar, d.dataset[anahtar]);
      secildi(d.dataset[anahtar]);
    });
  }
}

let ipucuKutusu = null;
// Fareyle ya da odakla açılan ipucu. İlk satır açıklama, sonraki satırlar değer (kalın).
function ipucuBagla(hedef, metin) {
  const goster = (x, y) => {
    if (!ipucuKutusu) { ipucuKutusu = el("div", { class: "ipucu", role: "tooltip" }); document.body.append(ipucuKutusu); }
    const [ilk, ...kalan] = (typeof metin === "function" ? metin() : metin).split("\n");
    doldur(ipucuKutusu, el("div", {}, ilk), kalan.map((s) => el("b", {}, s)));
    ipucuKutusu.hidden = false;
    const { offsetWidth: w, offsetHeight: h } = ipucuKutusu;
    ipucuKutusu.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, x + 12))}px`;
    ipucuKutusu.style.top = `${y + 14 + h > window.innerHeight ? y - h - 10 : y + 14}px`;
  };
  const gizle = () => { if (ipucuKutusu) ipucuKutusu.hidden = true; };
  hedef.addEventListener("pointermove", (e) => goster(e.clientX, e.clientY));
  hedef.addEventListener("pointerleave", gizle);
  hedef.addEventListener("focus", () => {
    if (!hedef.matches(":focus-visible")) return;
    const r = hedef.getBoundingClientRect();
    goster(r.left, r.bottom - 10);
  });
  hedef.addEventListener("blur", gizle);
  return hedef;
}

// ==================================================================== durum

const D = {
  durum: null,
  llm: null,
  bolumler: {},
  senaryolar: [],
  bolumNo: 3,          // açılışta gerçek bölüm (Gazi BM)
  // --- gösterilen sonuç (baslangic.js SAKLANAN alanlarıyla geri yükler)
  satirlar: [],        // istekler: {uid, metin, okunan} (istekler.js)
  kosullar: [],        // {kosul, aciklama, ilgili_dersler, etkin, kaynak: llm|altin|elle, satir, etikette, soz_uyarilari}
  gonderilen: [],      // son çözüme giden koşulların D.kosullar içindeki sıraları
  cozum: null,
  uzlasma: null,
  uzlasmaImzasi: null,
  kiyas: null,
  altin: null,         // istekler bir senaryonunkiyse: altın etiketle karşılaştırma
  uyarilar: [],
  istekBilgileri: [],
  istekler: [],        // okunmuş isteklerin metinleri
  kip: "",
  duzenlendi: false,   // sonuç geldikten sonra koşullar elle değişti mi
  eklenen: 0,          // programa sonradan eklenen ya da yeniden okunan istek sayısı
  sonProgram: null,    // son kurulan programın atamaları; sonraki çözüm bunu korur (araya çelişki girse de)
  oncekiProgram: null, // gösterilen sonuç hangi programın üstüne kuruldu
  degisim: null,       // ona göre neler yer değiştirdi (planlayici/degerlendirme/degisim.py)
  kullanim: null,
  izler: [],           // bu sonucu üreten işlerin adımları ve LLM çağrıları (akis.js)
  // --- görünüm
  gevsetme: null,      // {imza, oneriler, hata}: çelişen koşulların en küçük gevşetmeleri
  cozumGuncel: false,
  cozSayaci: 0,
  cozHatasi: null,
  cozuluyor: false,    // gösterilecek sonuç yokken LLM'siz çözüm sürüyor
  uzunCozum: false,    // yeniden çözüm 3 saniyeyi geçti: bant nedenini yazar
  altSekme: "sonuc",
  duzen: "pano",
  gorunum: "grup",
  secili: "hepsi",
  kiyasGorunum: null,
  kiyasSecili: null,
  vurguKosul: null,
  form: null,
  // --- işler
  mesgul: false,
  canli: null,         // süren işin sunucudan gelen son hâli
  yarimIs: null,       // hata veren ya da durdurulan planlama
  ayar: {},
};

const AYAR_ANAHTARI = "planlayici-panel-2";
const ONAYLAR = [["#oz-kontrol", "ozKontrol"], ["#kalite", "kalite"], ["#on-hazirlik", "onHazirlik"], ["#kayit-hizi", "kayitHizi"]];

function ayarlariYukle() {
  try { D.ayar = JSON.parse(localStorage.getItem(AYAR_ANAHTARI) || "{}"); } catch (_) { D.ayar = {}; }
  if (Number.isInteger(D.ayar.bolumNo)) D.bolumNo = D.ayar.bolumNo;
  for (const [id, anahtar] of ONAYLAR) if (typeof D.ayar[anahtar] === "boolean") $(id).checked = D.ayar[anahtar];
}

function ayarKaydet() {
  D.ayar.bolumNo = D.bolumNo;
  if ($("#model").value) D.ayar.model = $("#model").value;
  for (const [id, anahtar] of ONAYLAR) D.ayar[anahtar] = $(id).checked;
  try { localStorage.setItem(AYAR_ANAHTARI, JSON.stringify(D.ayar)); } catch (_) { /* gizli kip */ }
  ayarOzeti();
}

// Henüz çalıştırılmamış istekler bölüm bölüm saklanır; sayfa yenilenince kaybolmasın
function taslakKaydet() {
  D.ayar.taslak = { ...(D.ayar.taslak || {}), [D.bolumNo]: D.satirlar.map((s) => s.metin) };
  ayarKaydet();
}

const bolum = (no = D.bolumNo) => D.bolumler[no];
// Saat diliminin gerçek başlangıcı ve bitişi (ör. 9 → 08:30, 09:20); öğle arası iki dilimi ayırır
const dilimBasi = (s) => bolum().dilimler[s][0];
const dilimSonu = (s) => bolum().dilimler[s][1];
const bitisik = (s) => bolum().dilimler[s][2];
const imza = () => JSON.stringify(D.gonderilen.map((i) => D.kosullar[i].kosul));
const etkinSiralar = () => D.kosullar.map((k, i) => (k.etkin ? i : -1)).filter((i) => i >= 0);
const llmHazir = () => Boolean(D.llm && D.llm.ulasilabilir && $("#model").value);
const kayittanMi = () => Boolean(D.llm && D.llm.kayit && D.llm.kayit.kip === "oynat");

// ==================================================================== açılış

async function basla() {
  ayarlariYukle();
  temayiKur();
  try {
    const [durum, senaryolar] = await Promise.all([api("/api/durum"), api("/api/senaryolar")]);
    const bolumler = await Promise.all(durum.bolumler.map((b) => api(`/api/bolum/${b.no}`)));
    D.durum = durum;
    D.senaryolar = senaryolar;
    D.bolumler = Object.fromEntries(bolumler.map((b) => [b.no, b]));
    if (!D.bolumler[D.bolumNo]) D.bolumNo = durum.bolumler[0].no;
  } catch (e) {
    $("#baslangic").prepend(el("div", { class: "kutu kotu" }, `Panel verisi yüklenemedi: ${e.message}`));
    return;
  }
  $("#surum-uyarisi").hidden = D.durum.guncel === true;
  bolumSecimleriniKur();
  olaylariBagla();
  bolumAyarla(D.bolumNo);
  llmGoster(D.durum.llm);
  sekmeleriKur();
  baslangicCiz();
  gorunumuAyarla();
  await kaldiginYerdenDevam();
  modeliHazirla();
}

document.addEventListener("DOMContentLoaded", basla);

function sekmeleriKur() {
  const kap = $(".sekmeler");
  const sec = sekmeGrubu(kap, (d) => {
    for (const x of $$("[role=tab]", kap)) $("#" + x.getAttribute("aria-controls")).hidden = x !== d;
    const ad = d.dataset.sekme;
    if (ad === "sonuclar") deneySekmesiAcildi();
    if (ad === "veri") veriGoster();
    if (ad === "nasil") nasilSekmesiAcildi();
    if (ad === "sistem") sistemSekmesiAcildi();
    history.replaceState(null, "", "#" + ad);
    window.scrollTo(0, 0);
  });
  const adresten = () => $$("[role=tab]", kap).find((d) => "#" + d.dataset.sekme === location.hash);
  if (adresten()) sec(adresten());
  window.addEventListener("hashchange", () => { if (adresten()) sec(adresten()); });
}

function olaylariBagla() {
  istekOlaylari();
  $("#bolum-secimi").addEventListener("change", (e) => bolumDegisti(Number(e.target.value)));
  $("#model").addEventListener("change", () => { ayarKaydet(); llmGoster(D.llm); modeliHazirla(true); });
  for (const id of ["#oz-kontrol", "#kayit-hizi"]) $(id).addEventListener("change", ayarKaydet);
  $("#on-hazirlik").addEventListener("change", () => { ayarKaydet(); modeliHazirla(); });
  // Eldeki program korunsaydı kalite aşamasının düzelteceği bir şey kalmazdı: baştan kurulur
  $("#kalite").addEventListener("change", () => { ayarKaydet(); if (D.cozum && !D.mesgul) cozYeniden({ bastan: true }); });
  $("#durdur-dugme").addEventListener("click", durdur);
  $("#geri-dugme").addEventListener("click", baslangicaDon);
  $("#kosul-ekle-dugme").addEventListener("click", formuAc);
  $("#json-dugme").addEventListener("click", jsonKopyala);
  $("#sayfa-dugme").addEventListener("click", sayfaIndir);
  $("#isit-dugme").addEventListener("click", () => modeliHazirla(true));
  $("#bosalt-dugme").addEventListener("click", digerleriniBosalt);
  $("#llm-yenile").addEventListener("click", llmYenile);
  acilirKur("#llm-cip", "#llm-kart", () => { if (!D.mesgul) llmYenile(); });
  acilirKur("#ornek-dugme", "#ornek-kutusu");
  acilirKur("#ayar-dugme", "#ayarlar");
  acilirKur("#aktar-dugme", "#aktar-menusu");
  $("#aktar-menusu").addEventListener("click", acilirlariKapat);
  D.altSec = sekmeGrubu($("#sonuc-sekmeleri"), (d) => { D.altSekme = d.dataset.alt; gorunumuAyarla(); });
  programOlaylari();
  deneyOlaylari();
  sistemOlaylari();
}

// Düğmeyle açılan kutular: dışarı tıklayınca ya da Esc ile kapanır, aynı anda biri açık kalır
const acilirlar = [];
function acilirKur(dugme, kutu, acilinca = null) {
  const [d, k] = [$(dugme), $(kutu)];
  const ac = (acik) => { k.hidden = !acik; d.setAttribute("aria-expanded", String(acik)); };
  acilirlar.push({ d, k, ac });
  d.addEventListener("click", () => {
    const acik = k.hidden;
    acilirlariKapat();
    ac(acik);
    if (acik && acilinca) acilinca();
  });
}
function acilirlariKapat() { for (const a of acilirlar) a.ac(false); }
document.addEventListener("click", (e) => {
  for (const a of acilirlar) if (!a.k.hidden && !a.k.contains(e.target) && !a.d.contains(e.target) && e.target.isConnected) a.ac(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  for (const a of acilirlar) if (!a.k.hidden) { a.ac(false); a.d.focus(); }
});

function altSekmeAc(ad) {
  D.altSec($(`#alt-${ad}`));
}

// Hangi parça görünür: başlangıç ekranı, süren (ya da yarım kalan) planlama, sonuç
function gorunumuAyarla() {
  const okuma = Boolean(D.canli && okumalar([D.canli]).length);
  const planlaniyor = okuma && D.canli.tur === "planla";
  const sonucVar = Boolean(D.cozum) && !planlaniyor;
  const yarim = Boolean(D.yarimIs) && !sonucVar && !planlaniyor;
  const cozuluyor = !sonucVar && !planlaniyor && (D.cozuluyor || Boolean(D.cozHatasi));
  const alt = D.altSekme;
  $("#baslangic").hidden = planlaniyor || sonucVar || yarim || cozuluyor;
  $("#serit-kart").hidden = !(planlaniyor || sonucVar || yarim || cozuluyor);
  $("#geri-dugme").hidden = planlaniyor;
  $("#canli").hidden = !(planlaniyor || cozuluyor);
  $("#sonuc").hidden = !sonucVar;
  $("#g-sonuc").hidden = !(sonucVar && alt === "sonuc");
  $("#g-analiz").hidden = !(sonucVar && alt === "analiz");
  $("#g-kiyas").hidden = !(sonucVar && alt === "kiyas");
  $("#g-ajan").hidden = !(sonucVar ? alt === "ajan" : yarim && D.yarimIs.cagrilar.length);
  $("#program-araclar").hidden = !(sonucVar && alt === "sonuc" && D.cozum.atamalar);
}

// ==================================================================== bölüm

const bolumAdi = (b) => b.dugme_adi;
// Gerçek bölümün adı veride açıklamasıyla durur (modele giden metin de odur, değişmez); ekranda ve çıktıda parantezi yazılmaz
const bolumTamAdi = (b) => (b.no === 3 ? b.ad.replace(/\s*\([^)]*\)$/, "") : b.ad);

function bolumSecimleriniKur() {
  const olculen = D.durum.bolumler.filter((b) => b.kurgusal);
  const secenek = (b) => el("option", { value: b.no, title: bolumTamAdi(b) }, b.secim_adi);
  doldur($("#bolum-secimi"),
    D.durum.bolumler.filter((b) => !b.kurgusal).map(secenek),
    el("optgroup", { label: "Ölçümlerin yapıldığı kurgusal bölümler" }, olculen.map(secenek)));
}

function bolumDegisti(no) {
  if (D.mesgul) { bildir("Bir LLM işi sürüyor; bitince bölüm değiştirebilirsiniz.", "kotu"); $("#bolum-secimi").value = D.bolumNo; return; }
  if (no === D.bolumNo) return;
  sonucuTemizle();
  bolumAyarla(no);
  baslangicCiz();
  gorunumuAyarla();
  if (!$("#panel-veri").hidden) veriGoster();
  if (!$("#panel-nasil").hidden) nasilSekmesiAcildi();
  modeliHazirla();
}

// Sol sütunu bölüme göre kurar; gösterilen sonuca dokunmaz
function bolumAyarla(no, taslak = true) {
  D.bolumNo = no;
  $("#bolum-secimi").value = no;
  ornekleriCiz();
  satirlariKur((taslak && (D.ayar.taslak || {})[no]) || []);
}

function ayarOzeti() {
  const p = [$("#model").value || "model yok"];
  if ($("#oz-kontrol").checked) p.push("öz-kontrol açık");
  if (!$("#kalite").checked) p.push("düzenleme kapalı");
  $("#ayar-ozeti").textContent = p.join(", ");
}

// İşi başlatan istekten sol sütunu geri kurar (süren işe ya da eski bir çalıştırmaya dönünce)
function formuDoldur(g) {
  if (g.bolum !== D.bolumNo) bolumAyarla(g.bolum, false);
  if (g.model && D.llm && D.llm.modeller.includes(g.model)) $("#model").value = g.model;
  for (const [id, alan] of [["#oz-kontrol", "llm_kontrol"], ["#kalite", "kalite"]]) {
    if (typeof g[alan] === "boolean") $(id).checked = g[alan];
  }
  satirlariKur(g.istekler || [], g.satirlar && g.satirlar.length === (g.istekler || []).length ? g.satirlar : null);
}

// ==================================================================== yerel LLM

function bellekAyrintisi(m) {
  const p = [];
  if (m.gpu_yuzde != null) p.push(`GPU %${m.gpu_yuzde}`);
  if (m.baglam) p.push(`bağlam ${m.baglam}`);
  return p.length ? ` (${p.join(", ")})` : "";
}

function llmGoster(llm) {
  D.llm = llm;
  const cip = $("#llm-cip");
  const metin = $("#llm-cip-metin");
  const sec = $("#model");
  const kayit = (llm && llm.kayit) || null;
  $("#kayit-hizi-alani").hidden = !(kayit && kayit.kip === "oynat");
  cip.classList.remove("hazir", "uyari", "kapali", "kayit", "hazirlaniyor");
  if (!llm || !llm.ulasilabilir) {
    cip.classList.add("kapali");
    metin.textContent = "Model kapalı";
    doldur(sec, el("option", { value: "" }, "LLM sunucusu kapalı"));
    sec.disabled = true;
    doldur($("#llm-ayrinti"),
      el("div", { class: "kutu uyari" }, (llm && llm.hata) || "LLM sunucusuna ulaşılamadı."),
      el("p", { class: "ikincil-metin kucuk" },
        "Ollama'yı başlatıp Yenile'ye basın. Etiketli senaryolar ve elle kurulan koşullar model olmadan çalışır. "
        + "Ollama'sız bilgisayarda paneli kayıttan oynatmayla açın: baslat --kayittan (docs/KURULUM.md)."),
    );
    $("#isit-dugme").disabled = true;
    $("#bosalt-dugme").hidden = true;
    llmDegisti();
    return;
  }
  const onceki = sec.value || D.ayar.model;
  sec.disabled = D.mesgul;
  doldur(sec, llm.modeller.map((m) => el("option", { value: m }, m + (m === "gemma4:12b" ? " (önerilen)" : ""))));
  sec.value = llm.modeller.includes(onceki) ? onceki : (llm.onerilen_model || llm.modeller[0] || "");
  const secili = sec.value;

  if (kayit && kayit.kip === "oynat") {
    cip.classList.add("kayit");
    metin.textContent = "Kayıttan oynatma";
    doldur($("#llm-ayrinti"),
      el("p", {}, "Model şimdi çalışmıyor: cevaplar daha önce canlı modelle kaydedildi. Çözücü, söz denetimi ve öneri denetimi şu an bu bilgisayarda çalışıyor."),
      el("div", {}, "Kayıt: ", el("code", {}, kayit.dosya), `, ${kayit.kayit_sayisi} cevap, ${kayit.modeller.join(", ")}`),
      kayit.guncelleme ? el("div", {}, `Kaydedildi: ${kayit.guncelleme.replace("T", " ")}`) : null,
      kayit.guncel ? null : el("div", { class: "kutu uyari" },
        "Kayıt istemlerin eski bir sürümüyle yapılmış; bazı akışlar kayıtta olmayabilir. Canlı modelle yeniden kaydedin: python -m planlayici.llm.kayit --kaydet"),
      el("p", { class: "ikincil-metin kucuk" },
        "Kayıtta GS1–GS5, S1–S8, ES1–ES6 senaryoları ve örnek istekler var. Kayıtta olmayan bir istek hata verir; "
        + "canlı model için paneli ", el("code", { class: "tek-parca" }, "--kayittan"), " olmadan açın."),
    );
    $("#isit-dugme").disabled = true;
    $("#bosalt-dugme").hidden = true;
    llmDegisti();
    return;
  }

  const yuklu = llm.yuklu || [];
  const baskalari = yuklu.filter((m) => m.ad !== secili);
  const esik = llm.onerilen_baglam || 8192;
  const kisa = yuklu.filter((m) => m.baglam && m.baglam < esik);
  const h = llm.hazirlik || {};
  if (h.durum === "suruyor") {
    cip.classList.add("hazirlaniyor");
    metin.textContent = `Model hazırlanıyor, ${sayi(h.sure_sn, 0)} sn`;
  } else if (kisa.length) {
    cip.classList.add("uyari");
    metin.textContent = `Bağlam penceresi kısa (${kisa[0].baglam})`;
  } else if (yuklu.length > 1) {
    cip.classList.add("uyari");
    metin.textContent = `Bellekte ${yuklu.length} model var, yavaşlatır`;
  } else if (yuklu.some((m) => m.ad === secili)) {
    cip.classList.add("hazir");
    metin.textContent = `${secili} hazır`;
  } else {
    metin.textContent = `${secili || "model"} bellekte değil`;
  }
  if (kayit && kayit.kip === "kaydet") metin.textContent += ", kaydediliyor";
  doldur($("#llm-ayrinti"),
    el("div", {}, "Sunucu: ", el("code", {}, llm.base_url)),
    el("div", {}, `Düşünme: ${llm.dusunme === "none" ? "kapalı" : llm.dusunme}, ${llm.modeller.length} model kurulu`),
    el("div", {}, "Bellekte: ", yuklu.length ? yuklu.map((m) => m.ad + bellekAyrintisi(m)).join(", ") : "model yok"),
    h.durum === "hazir" && h.model === secili ? el("div", {}, `Hazırlık ${sn(h.sure_sn)} sürdü; model son kullanımdan sonra bir saat bellekte kalır.`) : null,
    h.durum === "hata" ? el("div", { class: "kutu uyari" }, h.hata) : null,
    kisa.length ? el("div", { class: "kutu uyari" },
      `Bağlam penceresi ${esik} tokenden kısa (${kisa.map((m) => `${m.ad}: ${m.baglam}`).join(", ")}). `
      + `Uzun istemler sessizce kırpılır ve yorumlar bozulur. OLLAMA_CONTEXT_LENGTH=${esik} yapıp Ollama'yı yeniden başlatın (docs/KURULUM.md).`) : null,
    yuklu.length > 1 ? el("div", { class: "kutu uyari" }, "Birden çok model bellekte: adımlar 3–4 kat yavaşlar. Seçili model dışındakileri boşaltın.") : null,
    kayit && kayit.kip === "kaydet" ? el("div", { class: "kutu" },
      `Kayıt açık: canlı cevaplar ${kayit.dosya} dosyasına da yazılıyor (şu an ${kayit.kayit_sayisi} cevap).`) : null,
  );
  $("#isit-dugme").disabled = D.mesgul || !secili || h.durum === "suruyor";
  $("#bosalt-dugme").hidden = baskalari.length === 0;
  llmDegisti();
}

// LLM'in durumuna bağlı her şey: düğmeler, ayar özeti, başlangıç kartları, model tablosu
function llmDegisti() {
  $("#llm-cip").title = `${$("#llm-cip-metin").textContent}. Ayrıntı için tıklayın.`; // dar ekranda yazı kısalıyor
  ayarOzeti();
  anaDugmeyiCiz();
  baslangicCiz();
  if (!$("#panel-sistem").hidden) modelleriGoster();
}

async function llmYenile() {
  try { llmGoster(await api("/api/llm")); } catch (e) { bildir(e.message, "kotu"); }
}

let hazirlikIzleniyor = false;
let sonHazirlik = 0;

// Modeli belleğe aldırır ve istemi önceden okutur; iş başlatmayı engellemez. Zorlanmazsa, model bellekteyse
// ve yakında hazırlandıysa sunucuya gidilmez.
async function modeliHazirla(zorla = false) {
  if (!D.llm || !D.llm.ulasilabilir || kayittanMi() || D.mesgul || hazirlikIzleniyor || !$("#model").value) return;
  if (zorla !== true) {
    if (!$("#on-hazirlik").checked) return;
    const h = D.llm.hazirlik || {};
    const ayni = h.durum === "hazir" && h.model === $("#model").value && h.bolum === D.bolumNo;
    if (ayni && Date.now() - sonHazirlik < 20 * 60 * 1000) return;
  }
  hazirlikIzleniyor = true;
  sonHazirlik = Date.now();
  try {
    let h = await api("/api/llm/hazirla", { model: $("#model").value, bolum: D.bolumNo });
    while (h.durum === "suruyor") {
      D.llm.hazirlik = h;
      llmGoster(D.llm);
      await bekle(1000);
      const llm = await api("/api/llm");
      D.llm = llm;
      h = llm.hazirlik;
    }
    llmGoster(D.llm);
  } catch (_) { /* hazırlık olmazsa ilk istek yalnızca daha uzun sürer */ } finally { hazirlikIzleniyor = false; }
}

function modeliIsit(e, model = $("#model").value) {
  isBaslat("/api/llm/isit", { model });
}

function isitBitti(is) {
  bildir(`${is.sonuc.model} hazır.`, "iyi");
  llmYenile();
}

async function modelBosalt(ad) {
  try {
    await api("/api/llm/bosalt", { model: ad });
    bildir(`${ad} bellekten çıkarıldı.`, "iyi");
  } catch (e) { bildir(e.message, "kotu"); }
}

async function digerleriniBosalt() {
  const secili = $("#model").value;
  for (const m of ((D.llm && D.llm.yuklu) || []).filter((x) => x.ad !== secili)) await modelBosalt(m.ad);
  llmYenile();
}

// ==================================================================== arka plan işleri

// İş bitince çalışan işlev işin türünden bulunur, girdisi sunucudan gelir: sayfa yenilense de iş kaldığı
// yerden izlenir (baslangic.js, kaldiginYerdenDevam)
const IS_TURLERI = {
  planla: { ad: "Planlama", bitti: (is) => planlaBitti(is) },
  ekle: { ad: "İsteğin okunması", bitti: (is) => ekleBitti(is) },
  uzlas: { ad: "Çelişkinin açıklanması", bitti: (is) => uzlasBitti(is) },
  kiyas: { ad: "Kıyas", bitti: (is) => kiyasBitti(is) },
  isit: { ad: "Model yükleme", bitti: (is) => isitBitti(is) },
};

function mesgulYap(mesgul) {
  D.mesgul = mesgul;
  const d = $("#durdur-dugme");
  d.hidden = !mesgul;
  d.disabled = false;
  d.textContent = "Durdur";
  for (const id of ["#ornek-dugme", "#kosul-ekle-dugme", "#sayfa-dugme", "#bolum-secimi"]) $(id).disabled = mesgul;
  llmGoster(D.llm);
  istekleriCiz();
  if (D.cozum) degisimKutusu();
  if (D.cozumGuncel) celiskiKarti();
}

// Tek sütunda sonuç isteklerin altındadır: iş başlayınca oraya kaydırılır
function sonucaKaydir() {
  const alan = $("#sonuc-alani");
  alan.scrollTop = 0;
  if (window.matchMedia("(max-width: 1000px)").matches) {
    const azHareket = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    alan.scrollIntoView({ behavior: azHareket ? "auto" : "smooth", block: "start" });
  }
}

async function isBaslat(yol, govde) {
  if (D.mesgul) { bildir("Bir LLM işi zaten sürüyor.", "kotu"); return; }
  const tur = yol.split("/").pop();
  D.canli = { tur, girdi: govde, durum: "calisiyor", adimlar: [], cagrilar: [], gecen_sn: 0 };
  mesgulYap(true);
  isGoster();
  if (tur === "planla") sonucaKaydir(); // öbür işler sonucun içinden başlar, yer değişmesin
  let isId;
  try {
    isId = (await api(yol, govde)).is;
  } catch (e) {
    await isKapandi({ ...D.canli, durum: "hata", hata: e.message });
    return;
  }
  await isIzle(isId);
}

async function isIzle(isId) {
  if (!D.mesgul) mesgulYap(true);
  for (;;) {
    let is;
    try {
      is = await api(`/api/is/${isId}`);
    } catch (e) {
      await isKapandi({ ...(D.canli || { tur: "planla", adimlar: [], cagrilar: [] }), durum: "hata", hata: e.message });
      return;
    }
    if (is.durum !== "calisiyor") { await isKapandi(is); return; }
    D.canli = is;
    isGoster();
    await bekle(200); // cevap yazılırken harf harf görünsün
  }
}

function isGoster() {
  const is = D.canli;
  $("#is-hata").hidden = true;
  if (is.tur === "isit") {
    $("#llm-cip-metin").textContent = `Model yükleniyor, ${sn(is.gecen_sn)}`;
    return;
  }
  gorunumuAyarla();
  seridiCiz();
  if (okumalar([is]).length) istekleriCiz();
  canliCiz();
  if (D.altSekme === "ajan" || !D.cozum) ajanKaydi();
  if (is.tur === "kiyas") kiyasSekmesi();
  if (is.tur === "uzlas") celiskiKarti();
}

async function isKapandi(is) {
  D.canli = null;
  mesgulYap(false);
  const tanim = IS_TURLERI[is.tur] || { ad: "İş" };
  if (is.durum === "bitti") {
    try { await tanim.bitti(is); } catch (e) { console.error(e); bildir(`Sonuç gösterilemedi: ${e.message}`, "kotu"); }
    istekleriCiz();
    return;
  }
  const durduruldu = is.durum === "durduruldu";
  const mesaj = durduruldu ? `${tanim.ad} durduruldu.` : is.hata || "Bilinmeyen hata";
  if (is.tur === "planla") {
    D.yarimIs = izOzeti(is);
    isHatasi(mesaj, !durduruldu);
  }
  gorunumuAyarla();
  seridiCiz();
  istekleriCiz();
  ajanKaydi();
  kiyasSekmesi();
  bildir(mesaj, durduruldu ? "bilgi" : "kotu", durduruldu ? 4500 : 8000);
}

function isHatasi(mesaj, hataMi) {
  const h = $("#is-hata");
  h.textContent = mesaj;
  h.className = `kutu ${hataMi ? "kotu" : "uyari"}`;
  h.hidden = false;
}

async function durdur() {
  if (!D.canli || !D.canli.id) return;
  const d = $("#durdur-dugme");
  d.disabled = true;
  d.textContent = "Durduruluyor…";
  try { await api(`/api/is/${D.canli.id}/durdur`, {}); } catch (e) { bildir(e.message, "kotu"); }
}

// ==================================================================== planlama kipleri

const llmAyari = () => ({ model: $("#model").value, llm_kontrol: $("#oz-kontrol").checked, kayit_hizinda: $("#kayit-hizi").checked });

// Bütün istekler okunur, program sıfırdan kurulur
function planla({ kiyas = false } = {}) {
  if (D.mesgul) return;
  if (!llmHazir()) { bildir("Model kapalı ya da seçilmedi.", "kotu"); return; }
  if (!D.satirlar.length) { bildir("Önce en az bir istek yazın.", "kotu"); $("#istek-yaz").focus(); return; }
  sonucuTemizle({ istekler: false });
  for (const s of D.satirlar) s.okunan = null;
  return isBaslat("/api/planla", {
    bolum: D.bolumNo, istekler: D.satirlar.map((s) => s.metin), satirlar: D.satirlar.map((s) => s.uid),
    ...llmAyari(), kalite: $("#kalite").checked, kiyas: kiyas === true,
  });
}

// Sunucudan gelen koşullar → D.kosullar öğeleri, geldikleri satıra bağlanmış
function okunanKosullar(s, uidler, altin = null) {
  return s.kosullar.map((k, i) => ({
    kosul: k.kosul, aciklama: k.aciklama, ilgili_dersler: k.ilgili_dersler, soz_uyarilari: k.soz_uyarilari || [],
    etkin: k.etkin !== false, kaynak: "llm", satir: k.istek_no == null ? null : uidler[k.istek_no],
    etikette: altin ? altin.eslesen[i] : null,
  }));
}

function planlaBitti(is) {
  const s = is.sonuc;
  const g = is.girdi;
  const kayittan = Boolean(s.llm && s.llm.kayit === "oynat");
  sonucuTemizle({ istekler: false });
  const uidler = g.satirlar || D.satirlar.map((x) => x.uid);
  uidler.forEach((uid, i) => { const x = D.satirlar.find((y) => y.uid === uid); if (x) x.okunan = s.istekler[i]; });
  D.kosullar = okunanKosullar(s, uidler, s.altin);
  D.altin = s.altin;
  D.uyarilar = s.uyarilar || [];
  D.istekBilgileri = (s.istek_bilgileri || []).map((b, i) => ({ ...b, satir: uidler[i] }));
  istekMetinleriniYenile();
  D.kip = `${g.model}${kayittan ? " (kayıttan)" : ""}${g.llm_kontrol ? ", öz-kontrol açık" : ""}`;
  D.kiyas = s.kiyas;
  D.kullanim = { ...(s.kullanim || {}), sure: s.sure_sn, kayittan };
  D.izler = [izOzeti(is, kayittan)];
  cozumuAl(s.cozum, s.gonderilen);
  D.uzlasma = s.uzlasma;
  D.uzlasmaImzasi = imza();
  D.yeniProgram = true;
  hepsiniGoster();
  gecmiseEkle(g);
  llmYenile();
}

// LLM yalnızca yeni ya da değişen istekleri okur; koşulları eskilerinin yerine geçer, program korunarak çözülür
function istekleriProgramaEkle() {
  const satirlar = okunmamislar();
  if (D.mesgul || !satirlar.length || !llmHazir()) return;
  return isBaslat("/api/ekle", { bolum: D.bolumNo, istekler: satirlar.map((s) => s.metin), satirlar: satirlar.map((s) => s.uid), ...llmAyari() });
}

async function ekleBitti(is) {
  const s = is.sonuc;
  const g = is.girdi;
  const uidler = g.satirlar || [];
  if (g.bolum !== D.bolumNo || !D.cozum || !uidler.every((uid) => D.satirlar.some((x) => x.uid === uid))) {
    // İş başka sekmede başlamış, sayfa o sürerken açılmış: bu sonuca eklenmez
    gorunumuAyarla();
    seridiCiz();
    return;
  }
  const kayittan = Boolean(s.llm && s.llm.kayit === "oynat");
  uidler.forEach((uid, i) => { D.satirlar.find((x) => x.uid === uid).okunan = s.istekler[i]; });
  const yeni = okunanKosullar(s, uidler);
  const sira = (k) => { const n = D.satirlar.findIndex((x) => x.uid === k.satir); return n < 0 ? D.satirlar.length : n; };
  D.kosullar = [...D.kosullar.filter((k) => !uidler.includes(k.satir)), ...yeni].map((k, i) => ({ k, i }))
    .sort((a, b) => sira(a.k) - sira(b.k) || a.i - b.i).map((x) => x.k);
  for (const k of D.kosullar) k.etikette = null; // istekler artık senaryonunkiler değil
  D.altin = null;
  D.kiyas = null;
  D.eklenen += uidler.length;
  D.uyarilar = [...D.uyarilar, ...(s.uyarilar || [])];
  D.istekBilgileri = [...D.istekBilgileri.filter((b) => !uidler.includes(b.satir)), ...(s.istek_bilgileri || []).map((b, i) => ({ ...b, satir: uidler[i] }))];
  istekMetinleriniYenile();
  const k = D.kullanim || {};
  D.kullanim = {
    ...k, kayittan: k.kayittan || kayittan, sure: (k.sure || 0) + s.sure_sn,
    cagri_sayisi: (k.cagri_sayisi || 0) + ((s.kullanim && s.kullanim.cagri_sayisi) || 0),
  };
  D.izler.push(izOzeti(is, kayittan));
  D.altSekme = "sonuc";
  altSekmeAc("sonuc");
  await cozYeniden();
  listeSonunaKaydir(); // yeni isteğin koşulu ve varsa uyarısı görünsün
  if (D.cozumGuncel) gecmiseEkle({ bolum: g.bolum, istekler: D.istekler, model: g.model, llm_kontrol: g.llm_kontrol });
}

// Senaryonun elle etiketlenmiş koşulları doğrudan çözücüye gider
async function altinCoz(s) {
  if (D.mesgul) return;
  sonucuTemizle();
  if (s.bolum !== D.bolumNo) bolumAyarla(s.bolum, false); else satirlariKur([]);
  D.kosullar = s.beklenen_kosullar.map((k) => ({ kosul: k, aciklama: "", ilgili_dersler: [], etkin: true, kaynak: "altin", satir: null }));
  D.istekler = s.istekler;
  D.kip = `modelsiz, ${s.id} senaryosunun etiketli koşulları`;
  await cozYeniden();
  if (D.cozum) gecmiseEkle({ bolum: D.bolumNo, istekler: [] });
}

async function elleKur() {
  if (D.mesgul) return;
  sonucuTemizle();
  satirlariKur([]);
  D.kip = "modelsiz, elle kurulan koşullar";
  await cozYeniden();
}

function kipMetni() {
  return D.kip + (D.eklenen ? `, sonradan ${D.eklenen} istek okundu` : "")
    + (D.duzenlendi && !D.kip.includes("elle kurulan") ? ", koşullar elle değiştirildi" : "");
}

function cozumuAl(cozum, gonderilen, degisim = null) {
  D.cozum = cozum;
  D.gonderilen = gonderilen;
  D.degisim = degisim;
  D.cozumGuncel = true;
  if (cozum.atamalar) D.sonProgram = cozum.atamalar;
}

let cozZamanlayici = null;

// Koşul değişince sonuç hemen "eski" diye işaretlenir; art arda tıklamalar bitince (300 ms) yeniden çözülür.
function degisti() {
  D.duzenlendi = true;
  D.cozSayaci++; // yoldaki eski yanıtlar yok sayılır
  D.cozumGuncel = false;
  D.cozHatasi = null;
  if (D.cozum) {
    durumBandi();
    istekleriCiz();
    seridiCiz();
    for (const b of $$("#celiski-kart button")) b.disabled = true;
  }
  clearTimeout(cozZamanlayici);
  cozZamanlayici = setTimeout(cozYeniden, 300);
}

// Eldeki program en az değişiklikle güncellenir; `bastan` ise sıfırdan kurulur. `temel` verilirse eldeki
// yerine o program esas alınır (aynı koşullarda "koru" ile "baştan kur" arasında gidip gelmek için).
async function cozYeniden({ bastan = false, temel = null } = {}) {
  clearTimeout(cozZamanlayici);
  const sira = ++D.cozSayaci;
  const gonderilen = etkinSiralar();
  const onceki = temel || D.sonProgram;
  D.cozumGuncel = false;
  D.cozHatasi = null;
  D.uzunCozum = false;
  if (D.cozum) { durumBandi(); istekleriCiz(); } else { D.cozuluyor = true; gorunumuAyarla(); canliCiz(); }
  seridiCiz();
  // Kalite cezası 0'a inemiyorsa çözücü, daha iyisi olmadığını kanıtlamak için süre sınırına kadar arar
  const uzunsa = setTimeout(() => {
    if (sira !== D.cozSayaci || D.cozumGuncel || !D.cozum) return;
    D.uzunCozum = $("#kalite").checked;
    durumBandi();
  }, 3500);
  let sonuc;
  try {
    sonuc = await api("/api/coz", {
      bolum: D.bolumNo,
      kosullar: gonderilen.map((i) => D.kosullar[i].kosul),
      kalite: $("#kalite").checked,
      onceki,
      koru: !bastan,
    });
    clearTimeout(uzunsa);
  } catch (e) {
    clearTimeout(uzunsa);
    if (sira !== D.cozSayaci) return;
    D.cozuluyor = false;
    D.cozHatasi = e.message;
    bildir(e.message, "kotu", 7000);
    if (D.cozum) durumBandi(); else { isHatasi(e.message, true); gorunumuAyarla(); }
    seridiCiz();
    return;
  }
  if (sira !== D.cozSayaci) return; // bu arada yeni bir değişiklik oldu
  D.yeniProgram = !D.cozum || !D.cozum.atamalar || bastan;
  D.cozuluyor = false;
  sonuc.kosullar.forEach((k, j) => Object.assign(D.kosullar[gonderilen[j]], {
    kosul: k.kosul, aciklama: k.aciklama, ilgili_dersler: k.ilgili_dersler,
  }));
  cozumuAl(sonuc.cozum, gonderilen, sonuc.degisim);
  D.oncekiProgram = onceki;
  const llmAciklamasiGecerli = D.uzlasma && D.uzlasma.kaynak === "llm" && D.uzlasmaImzasi === imza();
  if (!llmAciklamasiGecerli) D.uzlasma = sonuc.uzlasma;
  hepsiniGoster();
}

function kosulAcKapa(i) { D.kosullar[i].etkin = !D.kosullar[i].etkin; degisti(); }
function turDegistir(i) { const k = D.kosullar[i].kosul; k.zorunlu = !k.zorunlu; degisti(); }
function kosulSil(i) { D.kosullar.splice(i, 1); vurgula(null); degisti(); }

// `istekler: false`: sol sütundaki istekler kalır (yeniden okunacaklar), yalnızca sonuç silinir
function sonucuTemizle({ istekler = true } = {}) {
  clearTimeout(cozZamanlayici);
  Object.assign(D, {
    kosullar: [], gonderilen: [], cozum: null, cozumGuncel: false, cozHatasi: null, cozuluyor: false, uzlasma: null, uzlasmaImzasi: null,
    kiyas: null, kiyasGorunum: null, kiyasSecili: null, altin: null, uyarilar: [], istekBilgileri: [], istekler: [],
    kip: "", duzenlendi: false, kullanim: null, izler: [], yarimIs: null, vurguKosul: null, altSekme: "sonuc", secili: "hepsi",
    eklenen: 0, sonProgram: null, oncekiProgram: null, degisim: null, gevsetme: null,
  });
  if (istekler) D.satirlar = [];
  D.cozSayaci++;
  dersKartiniKapat();
  formuKapat();
  $("#is-hata").hidden = true;
  altSekmeAc("sonuc");
}

// ==================================================================== sonuç görünümü

function hepsiniGoster() {
  if (!D.cozum) return;
  gorunumuAyarla();
  seridiCiz();
  durumBandi();
  uyarilariGoster();
  istekleriCiz();
  altinNotu();
  celiskiKarti();
  programKarti();
  analizSekmesi();
  ajanKaydi();
  kiyasSekmesi();
  sonucuSakla();
}

function olcu(deger, ad, { sinif = "", baslik = null } = {}) {
  return el("span", { class: `olcu ${sinif}`.trim(), title: baslik }, el("b", {}, deger), " ", ad);
}

function durumBandi() {
  const b = $("#durum-bandi");
  const c = D.cozum;
  if (!c) { doldur(b); return; }
  const parcalar = [];
  if (c.durum === "cozuldu") {
    const sonuc = c.kosul_sonuclari || []; // denetleyicinin saydığı; istek satırlarındaki işaretle aynı
    const etkin = D.gonderilen.map((i, j) => ({ kosul: D.kosullar[i] && D.kosullar[i].kosul, saglandi: sonuc[j] })).filter((x) => x.kosul);
    const say = (zorunlu) => {
      const grup = etkin.filter((x) => x.kosul.zorunlu === zorunlu);
      return grup.length ? [grup.filter((x) => x.saglandi).length, grup.length] : null;
    };
    const [z, t] = [say(true), say(false)];
    parcalar.push(el("h2", { class: "baslik" }, "Program hazır"));
    parcalar.push(c.gecerli ? olcu(String(c.atamalar.length), "ders saati, çakışma yok", { baslik: "Çakışma, kapasite ve ders saati kuralları; çözücüden bağımsız denetleyici sayar" })
      : olcu("Kural ihlali var", "", { sinif: "kotu" }));
    if (z) parcalar.push(olcu(`${z[0]}/${z[1]}`, "zorunlu koşul"));
    if (t) parcalar.push(olcu(`${t[0]}/${t[1]}`, "tercih", { sinif: t[0] < t[1] ? "uyari" : "" }));
    if (c.kalite) {
      parcalar.push(olcu(String(c.kalite.grup_boslugu), "saat sınıf boşluğu", { baslik: "Bir sınıfın aynı gündeki iki dersi arasında kalan boş saatlerin haftalık toplamı" }));
      const parca = c.kalite.derslik_degisimi + c.kalite.parcali_gun + c.kalite.tek_saatlik_parca;
      if (parca) {
        parcalar.push(olcu(String(parca), "dağınıklık puanı", { baslik: `Derslik değişimi ${c.kalite.derslik_degisimi}, parçalı gün ${c.kalite.parcali_gun}, tek saatlik parça ${c.kalite.tek_saatlik_parca}. Düşük iyi.` }));
      }
    }
  } else {
    const adlar_ = c.celisen_kosullar.map((j) => kosulAdi(D.gonderilen[j]));
    parcalar.push(el("h2", { class: "baslik" },
      c.durum !== "cozumsuz" ? "Süre sınırında program bulunamadı"
        : c.temel_kurallar_cozumsuz ? "Bu bölüm verisiyle program kurulamıyor" : "Bu istekler birlikte olmuyor"));
    if (adlar_.length) parcalar.push(olcu(`İstek ${adlar_.join(" ve ")}`, adlar_.length > 1 ? "çelişiyor" : "tek başına sığmıyor", { sinif: "kotu" }));
  }
  if (D.altin && !D.duzenlendi) {
    const dogru = D.kosullar.filter((k) => k.etikette).length;
    parcalar.push(olcu(D.altin.tam_eslesme ? "Etiketle aynı" : D.altin.ayni_anlam ? "Etiketle aynı anlamda" : `${dogru}/${D.altin.altin_sayisi}`, D.altin.tam_eslesme || D.altin.ayni_anlam ? "" : "koşul etiketle aynı",
      { baslik: `İstekler ${D.altin.senaryo} senaryosununkiyle aynı; LLM'in çıkardığı koşullar elle etiketlenmiş olanlarla karşılaştırıldı.` }));
  }
  if (!D.cozumGuncel) {
    parcalar.push(D.cozHatasi
      ? el("span", { class: "cozuluyor hata", role: "alert" }, `Yeniden çözülemedi: ${D.cozHatasi}`)
      : el("span", { class: "cozuluyor", role: "status" }, D.uzunCozum ? "Yeniden çözülüyor, daha düzenli bir program arıyor…" : "Yeniden çözülüyor…"));
  }
  b.className = `durum-bandi ${c.durum === "cozuldu" ? "iyi" : "kotu"}${D.cozumGuncel ? "" : " bayat"}`;
  doldur(b, parcalar);
}

function uyarilariGoster() {
  doldur($("#uyarilar"), D.uyarilar.map((u) => el("div", { class: "kutu uyari" }, u)));
}

// LLM'in çıkarmadığı altın koşullar: program geçerli olsa da o istek uygulanmamıştır
function altinNotu() {
  const eksik = D.altin && !D.duzenlendi && !D.altin.ayni_anlam ? D.altin.eksik : [];
  doldur($("#altin-notu"), eksik.length ? el("div", { class: "kutu uyari" },
    el("b", {}, `${D.altin.senaryo} senaryosunun etiketinde olup LLM'in böyle çıkarmadığı koşullar:`),
    el("ul", {}, eksik.map((m) => el("li", {}, m)))) : null);
}

// Çelişkinin nedeni çoğunlukla haftalık yüktür. Bölüm verisinden okunur: modelin açıklaması saatleri yanlış sayabiliyor
function haftalikYuk(k) {
  const hedef = k.hedef_turu === "hoca" ? bolum().hocalar.find((h) => h.id === k.hedef_id)
    : k.hedef_turu === "grup" ? bolum().gruplar.find((g) => g.id === k.hedef_id) : null;
  if (hedef) return `${kisaHoca(hedef.ad)} haftada ${hedef.saat} saat ders ${k.hedef_turu === "hoca" ? "veriyor" : "alıyor"}.`;
  const ders = k.ders_id && bolum().dersler.find((x) => x.id === k.ders_id);
  return ders ? `${ders.ad} haftada ${ders.haftalik_saat} saat.` : null;
}

function celiskiKarti() {
  const kart = $("#celiski-kart");
  const c = D.cozum;
  kart.hidden = !(c && c.durum !== "cozuldu");
  if (kart.hidden) { doldur(kart); return; }
  if (c.durum !== "cozumsuz") {
    doldur(kart, el("p", {}, "Çözücü süre sınırında ne bir program bulabildi ne de olmadığını kanıtladı. Bir koşulu kapatıp ya da tercihe çevirip yeniden deneyin."));
    return;
  }
  if (c.temel_kurallar_cozumsuz) {
    doldur(kart, el("p", {}, "Koşulların hepsi kapatılsa bile çözüm yok: bölüm verisi (kapasite, ders saatleri) programa sığmıyor."));
    return;
  }
  gevsetmeleriAl();
  const n = c.celisen_kosullar.length;
  const taraflar = c.celisen_kosullar.map((j) => {
    const i = D.gonderilen[j];
    const k = D.kosullar[i];
    if (!k) return null;
    const s = D.satirlar.find((x) => x.uid === k.satir);
    return el("section", { class: "celiski-tarafi" },
      el("div", { class: "celiski-no" }, kosulAdi(i)),
      s ? el("p", { class: "celiski-istek" }, `“${s.metin}”`) : null,
      el("p", { class: "celiski-kosul" }, kosulMetni(k)),
      haftalikYuk(k.kosul) ? el("p", { class: "celiski-kosul" }, haftalikYuk(k.kosul)) : null,
      gevsetmeSatiri(j),
      el("div", { class: "dugmeler satir" },
        el("button", { type: "button", class: "dugme kucuk", disabled: D.mesgul, onclick: () => turDegistir(i) }, "Tercihe çevir"),
        el("button", { type: "button", class: "dugme kucuk", disabled: D.mesgul, onclick: () => kosulAcKapa(i) }, "Kapat")));
  }).filter(Boolean);
  doldur(kart,
    el("p", { class: "celiski-metin" }, n > 1 ? `Bu ${n} koşul birlikte sağlanamıyor; birini gevşetmek yeter.` : "Bu koşul tek başına bile sağlanamıyor.",
      el("span", { class: "ikincil-metin" }, " Bunu dil modeli değil çözücü buldu, bu yüzden kesin.")),
    el("div", { class: `celiski-taraflari n${Math.min(n, 3)}` }, taraflar),
    uzlasmaBolumu());
}

function uzlasmaBolumu() {
  const u = D.uzlasma;
  const suren = D.canli && D.canli.tur === "uzlas" ? D.canli : null;
  const degisiklikler = u && u.degisiklikler && u.degisiklikler.length ? u.degisiklikler : null;
  const cozen = degisiklikler ? degisiklikler.filter((d) => d.durum === "cozuyor").length : 0;
  const llmden = Boolean(u && u.kaynak === "llm");
  if (!u && !suren) return null;
  return el("section", { class: "uzlasma" },
    el("h3", {}, el("i", { class: "renk", dataset: { ajan: llmden || suren ? "uzlastirici" : "cozucu" }, "aria-hidden": "true" }), llmden || suren ? "Uzlaştırıcı ajanın önerisi" : "Kısa açıklama"),
    suren ? el("p", { class: "calisiyor-notu", role: "status" }, `Uzlaştırıcı yazıyor, ${sn(suren.gecen_sn)}`) : el("p", {}, u.aciklama),
    !suren && degisiklikler ? [
      el("p", { class: "denetim-ozeti" }, `Çözücü ${degisiklikler.length} öneriyi tek tek denedi: ${cozen} tanesi çelişkiyi çözüyor.`),
      el("ul", { class: "oneri-listesi" }, degisiklikler.map(oneriSatiri))]
      : !suren && u.oneriler && u.oneriler.length ? el("ul", {}, u.oneriler.map((o) => el("li", {}, o))) : null,
    llmden ? el("p", { class: "ikincil-metin kucuk" }, "Açıklama metnini dil modeli yazdı, doğruluğu ölçülmedi. Önerilerin sonucunu çözücü denedi.") : null,
    !llmden && !suren && llmHazir() ? el("button", { type: "button", class: "dugme kucuk", disabled: D.mesgul, onclick: uzlastir }, "Dil modeline açıklat") : null);
}

// ------------------------------------------------------------------ en küçük gevşetme (planlayici/cozucu_onerileri.py)

const gevsetmeGuncel = () => Boolean(D.gevsetme && D.gevsetme.imza === imza());
const gevsetmeler = () => (gevsetmeGuncel() && D.gevsetme.oneriler) || [];

// Çözücü arar (LLM'siz); çelişki beklemeden gösterilir, satırlar cevap gelince dolar
async function gevsetmeleriAl() {
  if (gevsetmeGuncel()) return;
  const bu = { imza: imza(), oneriler: null, hata: null };
  D.gevsetme = bu;
  try {
    bu.oneriler = (await api("/api/gevset", {
      bolum: D.bolumNo, kosullar: D.gonderilen.map((i) => D.kosullar[i].kosul), celisen: D.cozum.celisen_kosullar,
    })).oneriler;
  } catch (e) { bu.hata = e.message; }
  if (D.gevsetme === bu && D.cozumGuncel) celiskiKarti(); // bu arada koşullar değişmediyse
}

function gevsetmeSatiri(j) {
  if (gevsetmeGuncel() && D.gevsetme.hata) return el("div", { class: "gevsetme" }, `En küçük gevşetme bulunamadı: ${D.gevsetme.hata}`);
  const o = gevsetmeler().find((x) => x.kosul === j);
  if (!o) return el("div", { class: "gevsetme" }, el("p", { class: "calisiyor-notu", role: "status" }, "En küçük gevşetme aranıyor"));
  if (!o.yeni_kosul) return el("div", { class: "gevsetme" }, o.metin);
  return el("div", { class: "gevsetme" },
    el("span", { class: "metin" }, el("span", { class: "etiket" }, o.kanitli ? "Yeten en küçük gevşetme" : "Yeten bir gevşetme"), `${o.metin}.`,
      o.durum === "kismi" ? " Bu çelişkiyi giderir; ama koşullarda başka bir çelişki daha var." : null),
    el("button", {
      type: "button", class: "dugme kucuk birincil", disabled: D.mesgul, title: `Koşul şöyle olur: ${o.yeni_kosul.aciklama}`,
      onclick: () => gevset(o),
    }, "Uygula"));
}

function gevset(o) {
  const k = D.kosullar[D.gonderilen[o.kosul]];
  if (!k) return;
  Object.assign(k, o.yeni_kosul, { gevsetildi: true });
  bildir(`Koşul gevşetildi: ${o.metin}`, "iyi");
  degisti();
}

// Uzlaştırıcının bir önerisi ve çözücünün denemesinin sonucu (planlayici/oneri_denetimi.py)
const ONERI_ROZETI = {
  cozuyor: ["iyi", "✓ çözüyor"],
  cozmuyor: ["kotu", "✗ çözmüyor"],
  belirsiz: ["uyari", "karar verilemedi"],
  gecersiz: ["uyari", "geçersiz öneri"],
  denetlenemez: ["notr", "denenemedi"],
  denenmedi: ["notr", "denenmedi"],
};

function oneriSatiri(d) {
  const [sinif, yazi] = ONERI_ROZETI[d.durum] || ONERI_ROZETI.denenmedi;
  const i = d.kosul != null ? D.gonderilen[d.kosul] : undefined;
  const hedef = i !== undefined ? `İstek ${kosulAdi(i)}` : "";
  const ayrinti = [];
  if (d.eylem === "degistir" && d.yeni_kosul) ayrinti.push(`${hedef} şöyle olur: ${d.yeni_kosul.aciklama}`);
  else if (d.eylem === "kapat" && hedef) ayrinti.push(`${hedef} kapatılır.`);
  else if (d.eylem === "tercihe_cevir" && hedef) ayrinti.push(`${hedef} tercihe çevrilir.`);
  if (d.neden && (d.durum !== "cozuyor" || d.eylem === "tercihe_cevir")) ayrinti.push(d.neden);
  const guncel = D.cozumGuncel && D.uzlasma && D.uzlasmaImzasi === imza();
  return el("li", { class: `oneri ${d.durum}` },
    el("span", { class: `rozet ${sinif}` }, yazi),
    el("span", { class: "metin" }, d.metin),
    d.durum === "cozuyor" && i !== undefined && D.kosullar[i] && guncel
      ? el("button", { type: "button", class: "dugme kucuk", disabled: D.mesgul, onclick: () => oneriyiUygula(d) }, "Uygula")
      : null,
    ayrinti.length ? el("div", { class: "ayrinti" }, ayrinti.join(" ")) : null);
}

function oneriyiUygula(d) {
  const i = D.gonderilen[d.kosul];
  const k = D.kosullar[i];
  if (!k) return;
  if (d.eylem === "kapat") k.etkin = false;
  else if (d.eylem === "tercihe_cevir") k.kosul.zorunlu = false;
  else if (d.eylem === "degistir" && d.yeni_kosul) {
    Object.assign(k, { kosul: d.yeni_kosul.kosul, aciklama: d.yeni_kosul.aciklama, ilgili_dersler: d.yeni_kosul.ilgili_dersler });
  } else return;
  k.uzlasmayla = true;
  bildir(`Öneri uygulandı: ${d.metin}`, "iyi");
  degisti();
}

function uzlastir() {
  isBaslat("/api/uzlas", {
    bolum: D.bolumNo, kosullar: D.gonderilen.map((i) => D.kosullar[i].kosul), model: $("#model").value,
    kayit_hizinda: $("#kayit-hizi").checked,
  });
}

function uzlasBitti(is) {
  if (!D.cozum) return;
  if (!is.sonuc.uzlasma) { bildir(is.sonuc.not || "Açıklanacak çelişki yok.", "bilgi"); return; }
  D.uzlasma = is.sonuc.uzlasma;
  D.uzlasmaImzasi = JSON.stringify(is.girdi.kosullar);
  D.izler.push(izOzeti(is, kayittanMi()));
  hepsiniGoster();
}

// ==================================================================== koşul formu

const TIPLER = [
  ["zaman_yasak", "Şu gün/saatlerde ders olmasın"],
  ["zaman_zorunlu", "Ders yalnızca şu gün/saatlerde olsun"],
  ["ders_blok", "Ders … saatlik bloklar halinde olsun"],
  ["ders_derslik", "Ders hep şu derslikte olsun"],
  ["gunluk_max_saat", "Günde en çok … saat ders olsun"],
  ["bos_gun", "Haftada en az bir gün boş kalsın"],
  ["ayni_gun_olmasin", "Şu dersler aynı gün olmasın"],
];

function yeniForm() {
  return {
    tip: "zaman_yasak", hedef_turu: "hoca", hedef_id: "", gunler: [], saatler: [],
    ders_id: "", blok_uzunlugu: 2, derslik_id: "", max_saat: 4, ders_idler: [], zorunlu: true, agirlik: 5,
  };
}

function formuAc() {
  if (!D.form) D.form = yeniForm();
  $("#kosul-formu").hidden = false;
  $("#kosul-ekle-dugme").hidden = true;
  formuCiz();
  $("#kosul-formu").scrollIntoView({ block: "nearest" });
  const ilk = $("#kosul-formu select");
  if (ilk) ilk.focus();
}

function formuKapat() {
  $("#kosul-formu").hidden = true;
  $("#kosul-ekle-dugme").hidden = !D.cozum;
}

function secimAlani(etiket, secenekler, deger, degisince) {
  const id = `f-${Math.random().toString(36).slice(2, 9)}`;
  return el("div", { class: "alan" },
    el("label", { class: "alan-ad", for: id }, etiket),
    el("select", { id, onchange: (e) => degisince(e.target.value) },
      secenekler.map(([v, a, kapali]) => el("option", { value: v, selected: String(v) === String(deger), disabled: kapali }, a))));
}

function ciplerAlani(etiket, ogeler, secili, degisince, kisayollar = []) {
  const kutu = el("div", { class: "cipler", role: "group", "aria-label": etiket });
  const ciz = () => {
    doldur(kutu,
      ogeler.map(([v, a]) => el("button", {
        type: "button", "aria-pressed": String(secili.includes(v)),
        onclick: () => {
          const i = secili.indexOf(v);
          if (i >= 0) secili.splice(i, 1); else secili.push(v);
          ciz();
          degisince();
        },
      }, a)),
      kisayollar.length ? el("span", { class: "ayrac", "aria-hidden": "true" }) : null,
      kisayollar.map(([a, degerler]) => el("button", {
        type: "button", class: "kisayol",
        onclick: () => { secili.splice(0, secili.length, ...degerler); ciz(); degisince(); },
      }, a)),
    );
  };
  ciz();
  return el("div", { class: "alan genis" }, el("span", { class: "alan-ad" }, etiket), kutu);
}

function formuCiz() {
  const f = D.form;
  const b = bolum();
  const alanlar = [secimAlani("Koşul tipi", TIPLER, f.tip, (v) => { f.tip = v; formuCiz(); })];
  const hedefli = ["zaman_yasak", "zaman_zorunlu", "gunluk_max_saat", "bos_gun"].includes(f.tip);
  if (hedefli) {
    const turler = f.tip.startsWith("zaman") ? [["hoca", "Hoca"], ["grup", "Sınıf"], ["ders", "Ders"]] : [["hoca", "Hoca"], ["grup", "Sınıf"]];
    if (!turler.some(([v]) => v === f.hedef_turu)) f.hedef_turu = "hoca";
    alanlar.push(secimAlani("Hedef türü", turler, f.hedef_turu, (v) => { f.hedef_turu = v; f.hedef_id = ""; formuCiz(); }));
    const secenekler = f.hedef_turu === "hoca" ? b.hocalar.map((h) => [h.id, `${h.ad} (${h.id})`])
      : f.hedef_turu === "grup" ? b.gruplar.map((g) => [g.id, `${g.ad} (${g.id})`])
        : b.dersler.map((d) => [d.id, `${d.id} ${d.ad}`]);
    if (!secenekler.some(([v]) => v === f.hedef_id)) f.hedef_id = secenekler[0][0];
    alanlar.push(secimAlani("Hedef", secenekler, f.hedef_id, (v) => { f.hedef_id = v; onizle(); }));
  }
  if (f.tip.startsWith("zaman")) {
    alanlar.push(ciplerAlani("Günler (hiçbiri seçilmezse her gün)", b.gunler.map((g) => [g, g]), f.gunler, onizle));
    alanlar.push(ciplerAlani("Saatler (hiçbiri seçilmezse bütün gün)", b.saatler.map((s) => [s, dilimBasi(s)]), f.saatler, onizle,
      [["Sabah", [9, 10, 11, 12]], ["Öğleden sonra", [13, 14, 15, 16]], ["Temizle", []]]));
  }
  if (f.tip === "ders_blok" || f.tip === "ders_derslik") {
    if (!b.dersler.some((d) => d.id === f.ders_id)) f.ders_id = b.dersler[0].id;
    alanlar.push(secimAlani("Ders", b.dersler.map((d) => [d.id, `${d.id} ${d.ad} (${d.haftalik_saat} saat)`]), f.ders_id,
      (v) => { f.ders_id = v; formuCiz(); }));
    const ders = b.dersler.find((d) => d.id === f.ders_id);
    if (f.tip === "ders_blok") {
      alanlar.push(secimAlani("Blok uzunluğu", [2, 3, 4, 5, 6, 7, 8].map((n) => [n, `${n} saat${ders.haftalik_saat % n ? " (haftalık saate bölünmüyor)" : ""}`, ders.haftalik_saat % n !== 0]),
        f.blok_uzunlugu, (v) => { f.blok_uzunlugu = Number(v); onizle(); }));
    } else {
      const uygun = new Set(ders.uygun_derslikler);
      if (!uygun.has(f.derslik_id)) f.derslik_id = ders.uygun_derslikler[0] || b.derslikler[0].id;
      alanlar.push(secimAlani("Derslik", b.derslikler.map((r) => [r.id, `${r.ad} (${r.kapasite} kişi, ${r.tur})${uygun.has(r.id) ? "" : ", uygun değil"}`, !uygun.has(r.id)]),
        f.derslik_id, (v) => { f.derslik_id = v; onizle(); }));
    }
  }
  if (f.tip === "gunluk_max_saat") {
    alanlar.push(secimAlani("Günde en çok", [1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, `${n} saat`]), f.max_saat,
      (v) => { f.max_saat = Number(v); onizle(); }));
  }
  if (f.tip === "ayni_gun_olmasin") {
    const liste = el("div", { class: "ders-listesi" }, b.dersler.map((d) => el("label", { class: "onay" },
      el("input", {
        type: "checkbox", checked: f.ders_idler.includes(d.id),
        onchange: (e) => {
          f.ders_idler = e.target.checked ? [...f.ders_idler, d.id] : f.ders_idler.filter((x) => x !== d.id);
          onizle();
        },
      }), el("span", {}, `${d.id} ${d.ad}`))));
    alanlar.push(el("div", { class: "alan genis" }, el("span", { class: "alan-ad" }, "Dersler (en az iki)"), liste));
  }
  alanlar.push(secimAlani("Tür", [["zorunlu", "Zorunlu (sağlanmazsa program yok)"], ["tercih", "Tercih (mümkünse)"]],
    f.zorunlu ? "zorunlu" : "tercih", (v) => { f.zorunlu = v === "zorunlu"; formuCiz(); }));
  if (!f.zorunlu) {
    alanlar.push(secimAlani("Ağırlık", [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => [n, `${n}${n === 5 ? " (varsayılan)" : ""}`]),
      f.agirlik, (v) => { f.agirlik = Number(v); onizle(); }));
  }
  doldur($("#kosul-formu"),
    el("h3", {}, "Koşulu elle ekle"),
    el("div", { class: "form-izgara" }, alanlar),
    el("div", { class: "onizleme", id: "onizleme", "aria-live": "polite" }),
    el("div", { class: "dugmeler satir" },
      el("button", { type: "button", class: "dugme birincil kucuk", onclick: formEkle }, "Ekle ve yeniden çöz"),
      el("button", { type: "button", class: "dugme hayalet kucuk", onclick: formuKapat }, "Kapat")),
  );
  onizle();
}

function formKosulu() {
  const f = D.form;
  const k = { tip: f.tip, zorunlu: f.zorunlu, agirlik: f.agirlik, kaynak_metin: "" };
  if (f.tip.startsWith("zaman")) {
    Object.assign(k, {
      hedef_turu: f.hedef_turu, hedef_id: f.hedef_id,
      gunler: f.gunler.length ? bolum().gunler.filter((g) => f.gunler.includes(g)) : null,
      saatler: f.saatler.length ? [...f.saatler].sort((a, b) => a - b) : null,
    });
  } else if (f.tip === "gunluk_max_saat") Object.assign(k, { hedef_turu: f.hedef_turu, hedef_id: f.hedef_id, max_saat: f.max_saat });
  else if (f.tip === "bos_gun") Object.assign(k, { hedef_turu: f.hedef_turu, hedef_id: f.hedef_id });
  else if (f.tip === "ders_blok") Object.assign(k, { ders_id: f.ders_id, blok_uzunlugu: f.blok_uzunlugu });
  else if (f.tip === "ders_derslik") Object.assign(k, { ders_id: f.ders_id, derslik_id: f.derslik_id });
  else if (f.tip === "ayni_gun_olmasin") Object.assign(k, { ders_idler: f.ders_idler });
  return k;
}

function formEksigi(k) {
  if (k.tip.startsWith("zaman") && !k.gunler && !k.saatler) return "Gün ya da saat seçin.";
  if (k.tip === "ayni_gun_olmasin" && k.ders_idler.length < 2) return "En az iki ders seçin.";
  return null;
}

let onizlemeZamanlayici = null;
function onizle() {
  clearTimeout(onizlemeZamanlayici);
  onizlemeZamanlayici = setTimeout(async () => {
    const kutu = $("#onizleme");
    if (!kutu) return;
    const k = formKosulu();
    const eksik = formEksigi(k);
    if (eksik) { doldur(kutu, el("span", { class: "rozet uyari" }, "eksik"), " ", eksik); return; }
    try {
      const sonuc = await api("/api/kosul", { bolum: D.bolumNo, kosul: k });
      doldur(kutu, el("span", { class: "rozet iyi" }, "önizleme"), " ", sonuc.aciklama,
        `, ${k.zorunlu ? "zorunlu" : `tercih, ağırlık ${k.agirlik}`}`);
    } catch (e) {
      doldur(kutu, el("span", { class: "rozet kotu" }, "geçersiz"), " ", e.message);
    }
  }, 150);
}

async function formEkle() {
  const k = formKosulu();
  const eksik = formEksigi(k);
  if (eksik) { bildir(eksik, "kotu"); return; }
  if (await elleKosulEkle(k)) formuKapat();
}

// Formdan ya da programdaki bir derse tıklayarak eklenen koşul
async function elleKosulEkle(k) {
  try {
    const sonuc = await api("/api/kosul", { bolum: D.bolumNo, kosul: k });
    D.kosullar.push({ ...sonuc, etkin: true, kaynak: "elle", satir: null });
    D.duzenlendi = true;
    bildir(`Eklendi: ${sonuc.aciklama}`, "iyi");
    cozYeniden();
    return true;
  } catch (e) { bildir(e.message, "kotu", 7000); return false; }
}

// ==================================================================== JSON ve tek sayfalık HTML

async function jsonKopyala() {
  const metin = JSON.stringify(etkinSiralar().map((i) => D.kosullar[i].kosul), null, 2);
  try {
    await navigator.clipboard.writeText(metin);
    bildir("Etkin koşulların JSON'u panoya kopyalandı (python -m planlayici --kosullar dosya.json ile kullanılabilir).", "iyi", 6000);
  } catch (_) {
    dosyaIndir(metin, `kosullar_${zamanDamgasi()}.json`, "application/json"); // pano izni yok
  }
}

async function sayfaIndir() {
  if (!D.cozum) return;
  try {
    const yanit = await api("/api/sayfa", {
      bolum: D.bolumNo,
      istekler: D.istekler,
      kosullar: etkinSiralar().map((i) => D.kosullar[i].kosul),
      atamalar: D.cozum.atamalar, // ekrandaki programın aynısı yazılsın
      kalite: $("#kalite").checked,
      kip: kipMetni(),
      uyarilar: D.uyarilar,
      // LLM açıklaması yalnızca şu anki koşullar için yazıldıysa gider; yoksa sayfa kural tabanlısını kullanır
      uzlasma: D.cozumGuncel && D.uzlasma && D.uzlasma.kaynak === "llm" && D.uzlasmaImzasi === imza() ? D.uzlasma : null,
      kiyas: D.kiyas,
    });
    dosyaIndir(await yanit.blob(), `ders_programi_${zamanDamgasi()}.html`);
    bildir("Sayfa indirildi (İndirilenler klasörü). İnternetsiz açılır; sunumda yedek olarak kullanılabilir.", "iyi", 6000);
  } catch (e) { bildir(e.message, "kotu"); }
}

// ==================================================================== bölüm verisi sekmesi

function tabloKarti(baslik, aciklama, basliklar, satirlar, genis = false) {
  return el("div", { class: `kart${genis ? " genis" : ""}` },
    el("h2", { class: "kart-baslik" }, baslik),
    aciklama ? el("p", { class: "ikincil-metin kucuk" }, aciklama) : null,
    el("div", { class: "tablo-kap" }, el("table", { class: "tablo" },
      el("thead", {}, el("tr", {}, basliklar.map(([b, sayiMi]) => el("th", { class: sayiMi ? "sayi" : null }, b)))),
      el("tbody", {}, satirlar))));
}

function veriGoster() {
  const b = bolum();
  if (!b) return;
  $("#veri-baslik").textContent = bolumTamAdi(b);
  const dilim = b.gunler.length * b.saatler.length;
  $("#veri-ozet").textContent = `${b.dersler.length} ders, toplam ${b.toplam_saat} ders saati, ${b.hocalar.length} hoca, ${b.derslikler.length} derslik, ${b.gruplar.length} sınıf. Hafta ${b.gunler.length} gün × ${b.saatler.length} saat = ${dilim} dilim. İsteklerde hocaları adıyla, dersleri adıyla ya da koduyla yazabilirsiniz.`;
  const hoca = new Map(b.hocalar.map((h) => [h.id, h.ad]));
  const grup = new Map(b.gruplar.map((g) => [g.id, g.ad]));
  const derslik = new Map(b.derslikler.map((r) => [r.id, r.ad]));
  const ders = new Map(b.dersler.map((d) => [d.id, d.ad]));
  doldur($("#veri-icerik"),
    tabloKarti("Dersler", "Renk dersin sınıfını gösterir; Planla sekmesindeki programda da aynıdır.",
      [["Kod"], ["Ad"], ["Hoca"], ["Sınıf"], ["Saat", true], ["Tür"], ["Uygun derslikler"]],
      b.dersler.map((d) => el("tr", {},
        el("td", {}, el("span", { class: "renk-kare", style: `--h:${sinifRengi(grup.get(d.grup_id))}`, "aria-hidden": "true" }), d.id),
        el("td", {}, d.ad), el("td", {}, hoca.get(d.hoca_id) || d.hoca_id), el("td", {}, grup.get(d.grup_id) || d.grup_id),
        el("td", { class: "sayi" }, d.haftalik_saat), el("td", {}, d.derslik_turu === "lab" ? "laboratuvar" : "sınıf"),
        el("td", {}, d.uygun_derslikler.map((r) => derslik.get(r) || r).join(", ")))), true),
    tabloKarti("Hocalar", "Haftalık yük: hocanın derslerinin toplam saati.",
      [["Kimlik"], ["Ad"], ["Haftalık saat", true], ["Dersleri"]],
      b.hocalar.map((h) => el("tr", {}, el("td", {}, h.id), el("td", {}, h.ad), el("td", { class: "sayi" }, h.saat),
        el("td", {}, h.dersler.map((x) => `${x} ${ders.get(x) || ""}`.trim()).join(", "))))),
    tabloKarti("Sınıflar", `Doluluk: sınıfın ders saatinin ${dilim} dilime oranı.`,
      [["Kimlik"], ["Ad"], ["Öğrenci", true], ["Haftalık saat", true], ["Doluluk"]],
      b.gruplar.map((g) => el("tr", {}, el("td", {}, g.id), el("td", {}, g.ad), el("td", { class: "sayi" }, g.ogrenci_sayisi),
        el("td", { class: "sayi" }, g.saat),
        el("td", {}, el("div", { class: "doluluk" },
          el("div", { class: "cubuk", role: "img", "aria-label": `%${Math.round((100 * g.saat) / dilim)}` }, el("i", { style: `width:${(100 * g.saat) / dilim}%` })),
          el("span", { class: "ikincil-metin kucuk" }, `%${Math.round((100 * g.saat) / dilim)}`)))))),
    tabloKarti("Derslikler", "Bir ders yalnızca türü uyan ve sınıfı sığan dersliğe konabilir.",
      [["Kimlik"], ["Ad"], ["Tür"], ["Kapasite", true]],
      b.derslikler.map((r) => el("tr", {}, el("td", {}, r.id), el("td", {}, r.ad),
        el("td", {}, r.tur === "lab" ? "laboratuvar" : "sınıf"), el("td", { class: "sayi" }, r.kapasite)))),
  );
}
