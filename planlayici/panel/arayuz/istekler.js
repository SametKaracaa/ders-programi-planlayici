"use strict";
/* Sol sütun: istekler. Her istek bir satırdır; LLM okuyunca altına çıkan koşulları yazılır. Değişen, eklenen ya
   da silinen istek yalnızca kendi koşullarını etkiler: LLM öbürlerini yeniden okumaz.
     D.satirlar  {uid, metin, okunan}   okunan: LLM'in okuduğu metin; metin değişirse yeniden okunur
     D.kosullar  {…, satir}             koşulun geldiği isteğin uid'i; elle ya da etiketten gelende null
   Yazarken bölümdeki adlar önerilir ve tanınanlar gösterilir (/api/soz, LLM'siz). */

// ==================================================================== satırlar

let satirSayaci = 0;

function yeniSatir(metin, uid = null) {
  const no = uid ?? satirSayaci + 1;
  satirSayaci = Math.max(satirSayaci, no);
  return { uid: no, metin: metin.trim(), okunan: null };
}

const okunduMu = (s) => s.okunan === s.metin;
const okunmamislar = () => D.satirlar.filter((s) => !okunduMu(s));
const satirinKosullari = (uid) => D.kosullar.map((k, i) => ({ k, i })).filter((x) => x.k.satir === uid);
const satirsizKosullar = () => D.kosullar.map((k, i) => ({ k, i })).filter((x) => !D.satirlar.some((s) => s.uid === x.k.satir));

// Koşulun ekrandaki adı: isteğin sırası, birden çok koşul çıktıysa harfiyle (2a, 2b); elle eklenen E1
function kosulAdi(i) {
  const k = D.kosullar[i];
  if (!k) return "?";
  const no = D.satirlar.findIndex((s) => s.uid === k.satir);
  if (no < 0) return `E${satirsizKosullar().findIndex((x) => x.i === i) + 1}`;
  const ayni = satirinKosullari(k.satir);
  return ayni.length > 1 ? `${no + 1}${String.fromCharCode(97 + ayni.findIndex((x) => x.i === i))}` : String(no + 1);
}

// Her satır ayrı istektir. Yapıştırılan listenin imleri atılır; "1." yalnızca bütün satırlar sırayla numaralıysa
// liste numarasıdır ("2. sınıfların dersleri…" olduğu gibi kalır).
function isteklereBol(metin) {
  const satirlar = metin.split("\n").map((m) => m.replace(/^\s*[-•*]\s+/u, "").trim()).filter(Boolean);
  const numarali = satirlar.length > 1 && satirlar.every((m, i) => new RegExp(`^${i + 1}[.)]\\s+(?!sınıf)`, "iu").test(m));
  return numarali ? satirlar.map((m) => m.replace(/^\d+[.)]\s+/, "")) : satirlar;
}

// Yeni istekleri taslak olarak ekler
function satirEkle(metin) {
  const yeni = isteklereBol(metin);
  if (!yeni.length) return false;
  if (D.satirlar.length + yeni.length > EN_COK_ISTEK) {
    bildir(`En çok ${EN_COK_ISTEK} istek yazılabilir.`, "kotu");
    return false;
  }
  D.satirlar.push(...yeni.map((m) => yeniSatir(m)));
  satirlarDegisti();
  listeSonunaKaydir();
  return true;
}

const EN_COK_ISTEK = 20;

function listeSonunaKaydir() {
  const kap = $("#istek-kaydirma");
  kap.scrollTop = kap.scrollHeight;
}

function satirSil(uid) {
  D.satirlar = D.satirlar.filter((s) => s.uid !== uid);
  const vardi = D.kosullar.some((k) => k.satir === uid);
  D.kosullar = D.kosullar.filter((k) => k.satir !== uid);
  D.altin = null;
  D.kiyas = null;
  vurgula(null);
  istekMetinleriniYenile();
  satirlarDegisti();
  if (vardi && D.cozum) degisti();
}

function satirDegistir(uid, metin) {
  const s = D.satirlar.find((x) => x.uid === uid);
  duzenlenen = null;
  if (!s) return;
  if (!metin.trim()) { satirSil(uid); return; }
  s.metin = metin.trim().replace(/\s*\n\s*/g, " ");
  satirlarDegisti();
}

function istekMetinleriniYenile() {
  D.istekler = D.satirlar.filter(okunduMu).map((s) => s.metin);
}

function satirlarDegisti() {
  taslakKaydet();
  istekleriCiz();
  taninanlariAl();
}

// ==================================================================== çizim

let duzenlenen = null; // metni değiştirilen satırın uid'i
const acikJson = new Set(); // JSON'u açık koşullar (nesnenin kendisi)

function istekleriCiz() {
  const n = D.satirlar.length;
  $("#istek-ozeti").textContent = n ? `${n} istek${D.kosullar.length ? `, ${D.kosullar.length} koşul` : ""}` : "";
  doldur($("#istek-listesi"), n ? D.satirlar.map(satirKarti) : D.cozum || D.canli ? null : bosListe());
  ekKosullariCiz();
  $("#kosul-ekle-dugme").hidden = !D.cozum || !$("#kosul-formu").hidden;
  anaDugmeyiCiz();
}

function bosListe() {
  return el("li", { class: "bos-liste" },
    el("p", {}, "Hocaların ve sınıfların isteklerini kendi cümlelerinizle yazın. Her istek ayrı okunur."),
    el("div", { class: "ornekler" }, ornekIstekler(D.bolumNo).map((i) => el("button", {
      type: "button", title: "İsteklere ekle", onclick: () => satirEkle(i),
    }, i))));
}

// Süren işte bu satır ne durumda? {durum: bekliyor|okunuyor|bitti, metin, kosullar}
function canliSatir(s) {
  const is = D.canli;
  if (!is || !okumalar([is]).length) return null;
  const n = (is.girdi.satirlar || []).indexOf(s.uid);
  if (n < 0) return null;
  const adim = is.adimlar.filter((a) => a.tur === "istek")[n];
  if (!adim) return { durum: "bekliyor" };
  if (adim.durum !== "calisiyor") return { durum: "bitti", kosullar: adim.kosullar || [] };
  const cagri = is.cagrilar.filter((c) => c.istek_no === n).pop();
  return { durum: "okunuyor", ajan: cagri && cagri.ajan };
}

function satirKarti(s, sira) {
  const canli = canliSatir(s);
  const kosullar = satirinKosullari(s.uid);
  const okundu = okunduMu(s);
  const celisen = kosullar.some((x) => celisenler().has(x.i));
  const durum = canli ? canli.durum : okundu ? "okundu" : s.okunan === null ? "taslak" : "degisti";
  const metin = duzenlenen === s.uid ? duzenlemeAlani(s) : el("button", {
    type: "button", class: "istek-metni", disabled: D.mesgul, title: "Değiştirmek için tıklayın",
    onclick: () => { duzenlenen = s.uid; istekleriCiz(); const t = $(".istek-duzenle"); t.focus(); t.setSelectionRange(t.value.length, t.value.length); },
  }, s.metin);
  let alt = null;
  if (canli && canli.durum === "okunuyor") {
    alt = el("p", { class: "satir-notu calisiyor-notu" }, canli.ajan === "dogrulayici" ? "Doğrulayıcı kontrol ediyor" : "Ayrıştırıcı okuyor");
  } else if (canli && canli.durum === "bitti") {
    alt = el("ul", { class: "kosullar" }, canli.kosullar.map((k) => el("li", { class: "kosul yeni-kosul" },
      el("div", { class: "kosul-govde" }, kosulMetni(k)), el("span", { class: `tur ${k.zorunlu ? "zorunlu" : "tercih"}` }, k.zorunlu ? "zorunlu" : "tercih"))));
  } else if (okundu || kosullar.length) {
    const bilgi = D.istekBilgileri.find((b) => b.satir === s.uid);
    alt = [
      kosullar.length ? el("ul", { class: "kosullar" }, kosullar.map(({ k, i }) => kosulSatiri(k, i))) : null,
      ...((bilgi && bilgi.soz_uyarilari) || []).map((u) => el("p", { class: "soz-uyarisi" }, u)),
    ];
  }
  return el("li", { class: `istek ${durum}${celisen ? " celisen" : ""}`, dataset: { satir: s.uid } },
    el("span", { class: "istek-no", "aria-hidden": "true" }, sira + 1),
    el("div", { class: "istek-govde" },
      metin,
      durum === "degisti" ? el("p", { class: "satir-notu" }, "Değişti; aşağıdaki koşullar eski metinden.") : null,
      durum === "taslak" || durum === "degisti" ? taninanSatiri(s) : null,
      alt),
    el("button", { type: "button", class: "sil-dugme", title: "İsteği sil", "aria-label": `${sira + 1}. isteği sil`, disabled: D.mesgul, onclick: () => satirSil(s.uid) }, "×"));
}

function duzenlemeAlani(s) {
  const bitir = (e) => { if (duzenlenen === s.uid) satirDegistir(s.uid, e.target.value); };
  const t = el("textarea", { class: "istek-duzenle", rows: Math.max(2, Math.ceil(s.metin.length / 38)), spellcheck: "false", "aria-label": "İsteği değiştir",
    onblur: bitir,
    onkeydown: (e) => {
      if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); bitir(e); if (e.ctrlKey || e.metaKey) anaEylem(); }
      if (e.key === "Escape") { duzenlenen = null; istekleriCiz(); }
    } });
  t.value = s.metin;
  return t;
}

// Elle eklenen ya da senaryonun etiketinden gelen koşullar
function ekKosullariCiz() {
  const ek = satirsizKosullar();
  const altin = ek.some((x) => x.k.kaynak === "altin");
  doldur($("#ek-kosullar"), !ek.length && !(altin || (D.cozum && !D.satirlar.length)) ? null : el("section", { class: "ek-kosullar" },
    el("h3", {}, altin ? "Etiketli koşullar" : "Elle eklenen koşullar"),
    altin && D.istekler.length ? el("p", { class: "ikincil-metin kucuk" }, `LLM'siz: bu isteklerin elle yazılmış karşılığı. ${D.istekler.map((i) => `“${i}”`).join(" ")}`) : null,
    ek.length ? el("ul", { class: "kosullar" }, ek.map(({ k, i }) => kosulSatiri(k, i)))
      : el("p", { class: "ikincil-metin kucuk" }, "Koşul yok: program yalnızca temel kurallarla kuruldu.")));
}

const celisenler = () => new Set(D.cozumGuncel && D.cozum ? D.cozum.celisen_kosullar.map((j) => D.gonderilen[j]) : []);

// "Prof. Dr. Murat Dörterler (H10): Cuma, bütün gün ders olmasın" → kalın ad + kalan
function kosulMetni(k) {
  const m = (k.aciklama || k.kosul.tip).match(/^(.*?)(?: \([A-Z0-9-]+\))?: (.*)$/u);
  return m ? [el("b", {}, kisaHoca(m[1])), " ", m[2]] : [k.aciklama || k.kosul.tip];
}

const TURLER = [["zorunlu", "Zorunlu"], ["3", "Tercih, hafif"], ["5", "Tercih"], ["8", "Tercih, güçlü"]];

function kosulSatiri(k, i) {
  const j = D.gonderilen.indexOf(i);
  const celisiyor = celisenler().has(i);
  let durum = null;
  if (!k.etkin) durum = el("span", { class: "kosul-durumu bekliyor" }, "kapalı");
  else if (!D.cozumGuncel || j < 0) durum = el("span", { class: "kosul-durumu bekliyor", "aria-label": "yeniden çözülüyor" }, "…");
  else if (D.cozum.kosul_sonuclari) {
    durum = D.cozum.kosul_sonuclari[j] ? el("span", { class: "kosul-durumu saglandi", title: "Programda sağlandı" }, "✓")
      : el("span", { class: "kosul-durumu saglanmadi", title: "Programda sağlanmadı" }, "✗ olmadı");
  } else if (celisiyor) durum = el("span", { class: "kosul-durumu saglanmadi" }, "çelişiyor");
  const agirlik = String(k.kosul.agirlik);
  const turler = k.kosul.zorunlu || TURLER.some(([v]) => v === agirlik) ? TURLER : [...TURLER, [agirlik, `Tercih, ağırlık ${agirlik}`]];
  const json = acikJson.has(k);
  const satir = el("li", { class: `kosul${k.etkin ? "" : " kapali"}${celisiyor ? " celisen" : ""}` },
    el("input", { type: "checkbox", class: "anahtar", role: "switch", checked: k.etkin, disabled: D.mesgul, title: k.etkin ? "Koşulu kapat" : "Koşulu aç",
      "aria-label": `${kosulAdi(i)} koşulunu ${k.etkin ? "kapat" : "aç"}`, onchange: () => kosulAcKapa(i) }),
    el("div", { class: "kosul-govde" }, kosulMetni(k),
      k.etikette === false && !D.duzenlendi && !(D.altin && D.altin.ayni_anlam) ? el("span", { class: "rozet uyari", title: "Senaryonun elle yazılmış etiketindekilerle birebir aynı değil" }, "etiketten farklı") : null,
      k.gevsetildi ? el("span", { class: "rozet tercih" }, "gevşetildi") : k.uzlasmayla ? el("span", { class: "rozet tercih" }, "uzlaşmayla değişti") : null),
    durum,
    el("div", { class: "kosul-araclari" },
      el("select", { class: `tur ${k.kosul.zorunlu ? "zorunlu" : "tercih"}`, disabled: D.mesgul, "aria-label": "Zorunlu mu, tercih mi?",
        onchange: (e) => turSec(i, e.target.value) }, turler.map(([v, a]) => el("option", { value: v, selected: k.kosul.zorunlu ? v === "zorunlu" : v === agirlik }, a))),
      el("button", { type: "button", class: "mini-dugme", "aria-expanded": String(json), title: "Modelin yazdığı JSON koşul",
        onclick: () => { if (!acikJson.delete(k)) acikJson.add(k); istekleriCiz(); } }, "JSON"),
      el("button", { type: "button", class: "mini-dugme", disabled: D.mesgul, "aria-label": `${kosulAdi(i)} koşulunu sil`, onclick: () => kosulSil(i) }, "sil")),
    (k.soz_uyarilari || []).length ? el("div", { class: "soz-uyarisi" }, k.soz_uyarilari.join(" "),
      !k.etkin ? [" Bu yüzden kapalı. ", el("button", { type: "button", class: "baglanti", disabled: D.mesgul, onclick: () => { k.soz_uyarilari = []; kosulAcKapa(i); } }, "Yine de uygula")] : null) : null,
    json ? el("pre", { class: "json-gorunum", tabindex: "0" }, JSON.stringify(k.kosul, null, 1)) : null);
  satir.addEventListener("mouseenter", () => vurgula(k));
  satir.addEventListener("mouseleave", () => vurgula(null));
  return satir;
}

function turSec(i, deger) {
  const k = D.kosullar[i].kosul;
  k.zorunlu = deger === "zorunlu";
  if (!k.zorunlu) k.agirlik = Number(deger);
  degisti();
}

// ==================================================================== ana düğme

function anaDugmeyiCiz() {
  const d = $("#ana-dugme");
  const okunacak = okunmamislar();
  const hazir = llmHazir();
  const yazi = $("#istek-yaz").value.trim();
  let ad = "Programı kur";
  let not = "";
  if (D.cozum && D.satirlar.length + (yazi ? 1 : 0)) {
    const degisen = okunacak.filter((s) => s.okunan !== null).length;
    const n = okunacak.length + (yazi ? 1 : 0);
    ad = !n ? "Program güncel" : degisen ? `${n} isteği oku ve güncelle` : n > 1 ? `${n} yeni isteği programa ekle` : "Yeni isteği programa ekle";
    if (n) not = "Yalnızca bu istek okunur; program en az değişiklikle güncellenir.";
  }
  const isVar = Boolean(yazi) || (D.cozum ? okunacak.length > 0 : D.satirlar.length > 0);
  d.textContent = ad;
  d.hidden = D.mesgul;
  d.disabled = !hazir || !isVar;
  if (!hazir) not = "Model kapalı. Hazır senaryolar etiketli koşullarıyla, modelsiz çözülebilir.";
  else if (!isVar && !D.cozum) not = "";
  $("#ana-not").textContent = D.mesgul ? "" : not;
  $("#bastan-dugme").hidden = D.mesgul || !hazir || !D.cozum || !D.satirlar.length;
}

function anaEylem() {
  if (D.mesgul) return;
  const t = $("#istek-yaz");
  if (t.value.trim()) { if (!satirEkle(t.value)) return; yaziyiBosalt(); }
  if (!D.cozum) planla();
  else if (okunmamislar().length) istekleriProgramaEkle();
}

// ==================================================================== yazma kutusu ve tamamlama

function yaziyiBosalt() {
  $("#istek-yaz").value = "";
  yaziBoyu();
  tamamlamaKapat();
  doldur($("#taninan"));
  anaDugmeyiCiz();
}

function yaziBoyu() {
  const t = $("#istek-yaz");
  t.style.height = "auto";
  t.style.height = `${Math.min(t.scrollHeight + 2, 150)}px`;
}

const SADE_HARF = { ı: "i", ş: "s", ğ: "g", ü: "u", ö: "o", ç: "c", â: "a", î: "i", û: "u" };
const sadeMetin = (s) => s.toLocaleLowerCase("tr").replace(/[ışğüöçâîû]/g, (h) => SADE_HARF[h]);

let tamamlamaListesi = { no: null, ogeler: [] };

// Bölümdeki adlar: yazılacak metin, açıklaması ve aranacak sözcükleri
function adlar() {
  if (tamamlamaListesi.no === D.bolumNo) return tamamlamaListesi.ogeler;
  const b = bolum();
  const ogeler = [];
  const gorulen = new Set();
  const ekle = (metin, alt, ara) => {
    if (gorulen.has(metin)) return;
    gorulen.add(metin);
    ogeler.push({ metin, alt, ara: ara.map(sadeMetin) });
  };
  for (const h of b.hocalar) {
    const ad = kisaHoca(h.ad).split(" ");
    const cagri = /\.$/.test(ad[0]) ? ad[ad.length - 1] : ad[0]; // "S. M. Arıkan" → Arıkan Hoca
    ekle(`${cagri} Hoca`, `${h.ad}, haftada ${h.saat} saat`, ad.filter((x) => x.length > 2));
  }
  for (const d of b.dersler) {
    const ad = d.ad.replace(/ \([A-Z]\d\)$/u, "");
    ekle(ad, "ders", [ad, d.id, ...ad.split(" ").filter((x) => x.length > 3)]);
  }
  for (const g of b.gruplar) ekle(`${g.ad.match(/^\d/) ? g.ad[0] : ""}. sınıflar`, "sınıfın bütün şubeleri", [g.ad, "sınıf"]);
  for (const r of b.derslikler) ekle(r.ad, `${r.tur === "lab" ? "laboratuvar" : "derslik"}, ${r.kapasite} kişilik`, [r.ad, ...r.ad.split(" ")]);
  for (const g of b.gunler) ekle(g.toLocaleLowerCase("tr"), "gün", [g]);
  tamamlamaListesi = { no: D.bolumNo, ogeler };
  return ogeler;
}

let tamamlama = { ogeler: [], secili: -1, bas: 0 };

function tamamlamaGuncelle() {
  const t = $("#istek-yaz");
  const once = t.value.slice(0, t.selectionStart);
  const soz = once.match(/[^\s,;.]+$/u);
  const ara = soz ? sadeMetin(soz[0]) : "";
  if (ara.length < 2) { tamamlamaKapat(); return; }
  const bulunan = adlar().filter((o) => o.ara.some((a) => a.startsWith(ara)) && sadeMetin(o.metin) !== ara).slice(0, 6);
  tamamlama = { ogeler: bulunan, secili: -1, bas: once.length - soz[0].length };
  tamamlamaCiz();
}

function tamamlamaCiz() {
  const kutu = $("#tamamlama");
  kutu.hidden = !tamamlama.ogeler.length;
  doldur(kutu, tamamlama.ogeler.map((o, i) => el("button", {
    type: "button", role: "option", tabindex: "-1", "aria-selected": String(i === tamamlama.secili),
    onmousedown: (e) => { e.preventDefault(); tamamla(i); }, // blur'dan önce
  }, el("b", {}, o.metin), el("span", {}, o.alt))));
}

function tamamlamaKapat() {
  tamamlama = { ogeler: [], secili: -1, bas: 0 };
  tamamlamaCiz();
}

function tamamla(i) {
  const t = $("#istek-yaz");
  const son = t.selectionStart;
  const metin = `${tamamlama.ogeler[i].metin} `;
  t.value = t.value.slice(0, tamamlama.bas) + metin + t.value.slice(son).replace(/^\s+/, "");
  t.selectionStart = t.selectionEnd = tamamlama.bas + metin.length;
  t.focus();
  tamamlamaKapat();
  yaziDegisti();
}

// ==================================================================== istekte ne tanındı? (LLM'siz)

const taninanlar = new Map(); // "bölüm|metin" → {taninan, bilinmeyen}
let taninanZamanlayici = null;
const taninanAnahtari = (metin) => `${D.bolumNo}|${metin}`;

function yaziDegisti() {
  yaziBoyu();
  anaDugmeyiCiz();
  if (D.ayar.onHazirlik !== false) modeliHazirla(); // panel uzun süre boş durduysa model bellekten düşmüş olabilir
  clearTimeout(taninanZamanlayici);
  taninanZamanlayici = setTimeout(taninanlariAl, 220);
}

async function taninanlariAl() {
  const yazi = $("#istek-yaz").value.trim();
  const istenen = [...new Set([yazi, ...okunmamislar().map((s) => s.metin)])].filter((m) => m && !taninanlar.has(taninanAnahtari(m)));
  const no = D.bolumNo;
  if (istenen.length) {
    try {
      const { istekler } = await api("/api/soz", { bolum: no, istekler: istenen });
      istekler.forEach((x, i) => taninanlar.set(`${no}|${istenen[i]}`, x));
    } catch (_) { return; } // yalnızca yardımcı bilgi
    if (okunmamislar().length && duzenlenen === null) istekleriCiz();
  }
  if (no === D.bolumNo && $("#istek-yaz").value.trim() === yazi) {
    doldur($("#taninan"), yazi ? taninanIcerigi(yazi, (yeni) => { $("#istek-yaz").value = yeni; yaziDegisti(); $("#istek-yaz").focus(); }) : null);
  }
}

function taninanSatiri(s) {
  const icerik = taninanIcerigi(s.metin, (yeni) => satirDegistir(s.uid, yeni));
  return icerik ? el("div", { class: "taninan" }, icerik) : null;
}

function taninanIcerigi(metin, degistir) {
  const t = taninanlar.get(taninanAnahtari(metin));
  if (!t) return null;
  const parcalar = [];
  for (const b of t.bilinmeyen) {
    parcalar.push(el("div", { class: "soz-uyarisi" }, `“${b.ad}” adında bir hoca bu bölümde yok. `,
      b.oneriler.length ? ["Şunu mu demek istediniz? ", b.oneriler.map((o) => {
        const ad = kisaHoca(o).split(" ").find((x) => x.length > 2) || o;
        return el("button", { type: "button", class: "baglanti", title: o, onclick: () => degistir(metin.replace(b.ad, ad)) }, ad);
      })] : el("button", { type: "button", class: "baglanti", onclick: () => $("#sekme-veri").click() }, "Hocaları göster")));
  }
  if (t.taninan.length) parcalar.push(el("div", { class: "taninan-adlar" }, t.taninan.slice(0, 6).map((a) => el("span", {}, a))));
  return parcalar.length ? parcalar : null;
}

// ==================================================================== örnekler ve senaryolar

function ornekleriCiz() {
  const gorulen = new Set();
  const liste = [];
  const ekle = (i) => {
    const anahtar = i.toLocaleLowerCase("tr").replace(/[.!?\s]+$/u, "");
    if (!gorulen.has(anahtar) && liste.length < 10) { gorulen.add(anahtar); liste.push(i); }
  };
  // Örnek istekler sunucudan gelir (islemler.ORNEK_ISTEKLER; kayıttan oynatma da bunları kaydeder)
  ornekIstekler(D.bolumNo).forEach(ekle);
  const senaryolar = D.senaryolar.filter((s) => s.bolum === D.bolumNo);
  for (const s of senaryolar) if (s.cozulebilir) s.istekler.forEach(ekle);
  doldur($("#ornekler"), liste.map((i) => el("button", { type: "button", title: "İsteklere ekle", onclick: () => satirEkle(i) }, i)));
  doldur($("#senaryolar"), senaryolar.map((s) => el("li", {},
    el("button", { type: "button", class: "senaryo", onclick: () => { acilirlariKapat(); senaryoYukle(s); } },
      el("span", { class: `rozet ${s.cozulebilir ? "iyi" : "kotu"}` }, s.cozulebilir ? "çözülebilir" : "çelişkili"),
      el("span", { class: "senaryo-istekleri" }, s.istekler.join(" "))),
    el("button", { type: "button", class: "mini-dugme", title: "Elle etiketlenmiş koşullarıyla, modele sormadan çöz", onclick: () => { acilirlariKapat(); altinCoz(s); } }, "modelsiz çöz"))));
  $("#istek-yaz").placeholder = ornekIstekler(D.bolumNo)[0] || (senaryolar[0] ? senaryolar[0].istekler[0] : "Bir istek yazın");
}

const ornekIstekler = (no) => ((D.durum && D.durum.ornek_istekler) || {})[no] || [];

function satirlariKur(istekler, uidler = null) {
  D.satirlar = istekler.map((m, i) => yeniSatir(m, uidler ? uidler[i] : null));
  yaziyiBosalt();
  satirlarDegisti();
}

function senaryoYukle(s) {
  if (D.mesgul) { bildir("Bir iş sürüyor; bitince senaryo açabilirsiniz.", "kotu"); return; }
  sonucuTemizle();
  satirlariKur(s.istekler);
  baslangicCiz();
  gorunumuAyarla();
}

// ==================================================================== olaylar

function istekOlaylari() {
  const t = $("#istek-yaz");
  const ekle = () => { if (satirEkle(t.value)) yaziyiBosalt(); };
  t.addEventListener("input", () => { tamamlamaGuncelle(); yaziDegisti(); });
  t.addEventListener("blur", tamamlamaKapat);
  t.addEventListener("keydown", (e) => {
    const n = tamamlama.ogeler.length;
    if (n && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      e.preventDefault();
      tamamlama.secili = (tamamlama.secili + (e.key === "ArrowDown" ? 1 : -1) + n + (tamamlama.secili < 0 && e.key === "ArrowUp" ? 1 : 0)) % n;
      tamamlamaCiz();
    } else if (n && e.key === "Tab") {
      e.preventDefault();
      tamamla(Math.max(0, tamamlama.secili));
    } else if (e.key === "Escape") tamamlamaKapat();
    else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (n && tamamlama.secili >= 0) tamamla(tamamlama.secili);
      else if (e.ctrlKey || e.metaKey) anaEylem();
      else ekle();
    }
  });
  $("#satir-ekle").addEventListener("click", () => { ekle(); t.focus(); });
  $("#ana-dugme").addEventListener("click", anaEylem);
  $("#bastan-dugme").addEventListener("click", planla);
}
