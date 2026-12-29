"use strict";
/* Başlangıç ekranı: sırayla gösterilecek dört deneme, öbür denemeler ve son çalıştırmalar. Sayfa yenilenince (F5)
   gösterilen sonuç ve süren iş kaldığı yerden gelir. Kayıtlar yalnızca bu tarayıcıda tutulur. */

// `senaryo` ya da `ornek` (bölümün örnek istekleri) çalıştırılır. LLM kapalıysa senaryolar altın koşullarla açılır
// (`llmsiz`: o zamanki açıklama); örnek istekler ve kıyas LLM'siz olmaz, kapanır. `sonra`: program kurulunca
// ona eklenecek istek, [senaryo, sıra] (senaryoların bütün istekleri demo kaydında var). `ana`: sunum sırası.
const DEMOLAR = [
  {
    ad: "Türkçe istekten programa", ana: true, ornek: 3,
    aciklama: "Serbest yazılmış üç cümle koşula çevrilir, çözücü programı kurar.",
  },
  {
    ad: "Program hazır, yeni istek geldi", ana: true, ornek: 3, sonra: ["GS1", 0],
    aciklama: "Program baştan kurulmaz; olabildiğince az ders yer değiştirir.",
  },
  {
    ad: "Birlikte sağlanamayan istekler", ana: true, senaryo: "GS3",
    aciklama: "Çözücü çelişen isteklerle yeten en küçük gevşetmeyi bulur; uzlaştırıcı ajan öneri yazar, çözücü onları dener.",
    llmsiz: "Çözücü çelişen isteklerle yeten en küçük gevşetmeyi bulur.",
  },
  {
    ad: "Sadece LLM yazsaydı?", ana: true, senaryo: "GS2", kiyas: true,
    aciklama: "Aynı model aynı isteklerin programını bir de çözücüsüz yazar; kural ihlalleri sayılır.",
  },
  {
    ad: "Modelsiz: yalnızca çözücü", senaryo: "GS5", altin: true,
    aciklama: "Elle etiketlenmiş koşullar doğrudan çözücüye verilir.",
  },
  {
    ad: "Boş programla başla", elle: true,
    aciklama: "Koşulları formdan ya da derslere tıklayarak ekleyin.",
  },
  {
    ad: "Başka bölüm, aynı sistem", senaryo: "ES4",
    aciklama: "Ölçümlerde kullanılan kurgusal Elektrik-Elektronik bölümü; istemler değişmeden.",
    llmsiz: "Ölçümlerde kullanılan kurgusal Elektrik-Elektronik bölümü.",
  },
];

function baslangicCiz() {
  if (!D.durum) return;
  const hazir = llmHazir();
  const kap = $("#baslangic");
  if (kap.hidden && kap.children.length) return;
  const b = bolum();
  const gercek = b.no === 3;
  doldur(kap,
    el("div", { class: "baslangic-ust" },
      el("h2", {}, "Sırayla deneyin"),
      el("p", { class: "ikincil-metin" }, !hazir
        ? "Model kapalı: çelişki adımı ve modelsiz denemeler etiketli koşullarla çalışır. İsteklerin okunmasını görmek için Ollama'yı açın ya da paneli baslat --kayittan ile başlatın."
        : `Bir adıma tıklayın ya da soldan kendi isteğinizi yazın.${kayittanMi() ? " Modelin cevapları kayıttan gelir; çözücü şu an bu bilgisayarda çalışır." : ""}`)),
    el("div", { class: "baslangic-izgara" },
      el("ol", { class: "demolar", id: "demolar" }, DEMOLAR.filter((d) => d.ana).map((d) => el("li", {}, demoDugmesi(d, hazir)))),
      el("div", { class: "baslangic-yan" },
        gecmisBolumu(),
        el("section", {}, el("h3", {}, "Başka denemeler"),
          el("div", { class: "demo-diger" }, DEMOLAR.filter((d) => !d.ana).map((d) => demoDugmesi(d, hazir)))),
        el("section", { class: "bolum-ozeti" },
          el("h3", {}, bolumAdi(b)),
          el("p", {}, `${b.dersler.length} ders, ${b.toplam_saat} ders saati, ${b.hocalar.length} hoca, ${b.gruplar.length} sınıf, ${b.derslikler.length} derslik.`),
          el("p", { class: "ikincil-metin" }, gercek ? "Dersler ve hocalar gerçek; öğrenci sayıları ve kapasiteler yaklaşık. Örnek istekler uydurmadır, hocaların gerçek istekleri değildir."
            : "Bölüm ve kişileri kurgusaldır; rapordaki ölçümler bu bölümlerle yapıldı.")))));
}

function demoDugmesi(d, hazir) {
  const s = d.senaryo && D.senaryolar.find((x) => x.id === d.senaryo);
  const istekler = s ? s.istekler : d.ornek ? ornekIstekler(d.ornek) : [];
  const sonra = sonrakiIstek(d);
  const kapali = Boolean(d.ornek || d.kiyas) && !hazir;
  const ornek = sonra ? `Sonradan gelen: “${sonra}”` : istekler.map((i) => `“${i}”`).join(" ");
  return el("button", {
    type: "button", class: "demo", disabled: D.mesgul || kapali, title: kapali ? "Model açık olmalı" : null, onclick: () => demoCalistir(d),
  },
    el("b", {}, d.ad),
    el("span", { class: "demo-aciklama" }, (!hazir && d.llmsiz) || d.aciklama),
    d.ana ? el("span", { class: "demo-istekler" }, ornek) : null);
}

function baslangicaDon() {
  if (D.mesgul) { bildir("Bir LLM işi sürüyor; bitmesini bekleyin ya da durdurun.", "kotu"); return; }
  sonucuTemizle();
  try { sessionStorage.removeItem(SON_ANAHTARI); } catch (_) { /* gizli kip */ }
  satirlariKur([]);
  gorunumuAyarla();
  baslangicCiz();
}

function sonrakiIstek(d) {
  const s = d.sonra && D.senaryolar.find((x) => x.id === d.sonra[0]);
  return s ? s.istekler[d.sonra[1]] : null;
}

async function demoCalistir(d) {
  if (D.mesgul) return;
  if (d.elle) { elleKur(); return; }
  const s = d.senaryo && D.senaryolar.find((x) => x.id === d.senaryo);
  if (d.altin || !llmHazir()) { altinCoz(s); return; }
  sonucuTemizle();
  formuDoldur({ bolum: s ? s.bolum : d.ornek, istekler: s ? s.istekler : ornekIstekler(d.ornek) });
  await planla({ kiyas: Boolean(d.kiyas) });
  const sonra = sonrakiIstek(d);
  if (!sonra || !D.cozum || D.cozum.durum !== "cozuldu") return; // durduruldu ya da hata verdi
  const [sayac, satirlar] = [D.cozSayaci, JSON.stringify(D.satirlar)];
  await bekle(1800); // ilk program bir an görünsün
  if (D.mesgul || D.cozSayaci !== sayac || JSON.stringify(D.satirlar) !== satirlar) return; // bu arada kullanıcı araya girdi
  satirEkle(sonra);
  istekleriProgramaEkle();
}

// ==================================================================== son çalıştırmalar

const GECMIS_ANAHTARI = "planlayici-gecmis";
const SON_ANAHTARI = "planlayici-son";
const EN_COK_CALISMA = 15;
// Bir sonucu yeniden göstermeye yeten alanlar
const SAKLANAN = ["bolumNo", "satirlar", "kosullar", "gonderilen", "cozum", "uzlasma", "uzlasmaImzasi", "kiyas", "altin", "uyarilar",
  "istekBilgileri", "istekler", "kip", "duzenlendi", "kullanim", "izler", "eklenen", "sonProgram", "oncekiProgram", "degisim"];

function gecmisOku() {
  try {
    // Panelin başka bir sürümünden kalmış, eksik kayıtlar atlanır
    return JSON.parse(localStorage.getItem(GECMIS_ANAHTARI) || "[]")
      .filter((x) => x && x.girdi && x.sonuc && x.sonuc.cozum && Array.isArray(x.sonuc.istekler) && bolum(x.sonuc.bolumNo));
  } catch (_) { return []; }
}

function gecmisYaz(liste) {
  // Tarayıcının yeri dolarsa en eskiler atılır
  for (let n = liste.length; n >= 0; n--) {
    try { localStorage.setItem(GECMIS_ANAHTARI, JSON.stringify(liste.slice(0, n))); return; } catch (_) { /* daha az dene */ }
  }
}

const sonucSozlugu = () => Object.fromEntries(SAKLANAN.map((a) => [a, D[a]]));

function gecmiseEkle(girdi) {
  gecmisYaz([{ zaman: Date.now(), girdi, sonuc: sonucSozlugu() }, ...gecmisOku()].slice(0, EN_COK_CALISMA));
}

function gecmisBolumu() {
  const liste = gecmisOku();
  if (!liste.length) return null;
  const bugun = new Date().toDateString();
  return el("section", {},
    el("div", { class: "baslik-satiri" }, el("h3", {}, "Son çalıştırmalar"),
      el("button", { type: "button", class: "mini-dugme", title: "Listeyi temizle", onclick: () => { gecmisYaz([]); baslangicCiz(); } }, "temizle")),
    el("ul", { class: "gecmis-listesi", id: "gecmis-listesi" }, liste.slice(0, 8).map((x) => {
      const t = new Date(x.zaman);
      const c = x.sonuc.cozum;
      const saat = `${iki(t.getHours())}:${iki(t.getMinutes())}`;
      const ihlal = x.sonuc.kiyas && x.sonuc.kiyas.atamalar ? x.sonuc.kiyas.temel_ihlaller.length : null;
      const oldu = c.durum === "cozuldu";
      const [istek, not] = gecmisYazisi(x.sonuc, ihlal);
      return el("li", {}, el("button", { type: "button", onclick: () => gecmistenAc(x), title: `${bolumAdi(bolum(x.sonuc.bolumNo))}, ${x.sonuc.kip}` },
        el("span", { class: "gecmis-zaman" }, t.toDateString() === bugun ? saat : `${iki(t.getDate())}.${iki(t.getMonth() + 1)}`),
        el("span", { class: oldu ? "saglandi" : "saglanmadi", role: "img", "aria-label": oldu ? "program kuruldu" : "çözüm yok" }, oldu ? "✓" : "✕"),
        el("span", { class: "gecmis-istek" }, istek), not ? el("span", { class: "gecmis-not" }, not) : null));
    })));
}

// Satırın yazısı ve sağındaki kısa not. Aynı isteklerle başlayan çalıştırmalar birbirinden ayrılsın: sonradan istek
// eklendiyse o istek yazılır
function gecmisYazisi(s, ihlal) {
  const n = s.istekler.length;
  const not = ihlal != null ? `kıyasta ${ihlal} ihlal` : s.cozum.durum === "cozumsuz" ? "çelişki" : n > 1 ? `${n} istek` : null;
  if (!n) return [s.kip, not];
  return s.eklenen && n > 1 ? [`Eklenen: ${s.istekler[n - 1]}`, not] : [s.istekler[0], not];
}

function gecmistenAc(x) {
  if (D.mesgul) return;
  sonucuTemizle();
  formuDoldur({ ...x.girdi, istekler: [], bolum: x.sonuc.bolumNo });
  sonucuYukle(x.sonuc);
}

function sonucuYukle(s) {
  // Kopyası alınır: sonuçta yapılan değişiklik listedeki kaydı değiştirmesin
  const kopya = JSON.parse(JSON.stringify(s));
  for (const a of SAKLANAN) if (kopya[a] !== undefined) D[a] = kopya[a];
  if (!kopya.satirlar) eskiKaydiCevir();
  satirSayaci = Math.max(satirSayaci, ...D.satirlar.map((x) => x.uid));
  D.sonProgram = D.sonProgram || D.cozum.atamalar; // panelin önceki sürümünden kalan kayıtta yok
  D.cozumGuncel = true;
  hepsiniGoster();
}

// Panelin önceki sürümünde koşullar isteğe satır kimliğiyle değil sırasıyla bağlıydı
function eskiKaydiCevir() {
  const altin = D.kosullar.some((k) => k.kaynak === "altin");
  D.satirlar = altin ? [] : D.istekler.map((m, i) => ({ uid: i + 1, metin: m, okunan: m }));
  for (const k of D.kosullar) k.satir = altin || k.istek_no == null ? null : k.istek_no + 1;
  D.istekBilgileri = [];
}

// ==================================================================== sayfa yenilenince

// Gösterilen sonuç (elle yapılan değişikliklerle) sekme kapanana kadar saklanır
function sonucuSakla() {
  try { sessionStorage.setItem(SON_ANAHTARI, JSON.stringify(sonucSozlugu())); } catch (_) { /* yer yok ya da gizli kip */ }
}

async function kaldiginYerdenDevam() {
  try {
    const son = JSON.parse(sessionStorage.getItem(SON_ANAHTARI) || "null");
    if (son && son.cozum) {
      if (son.bolumNo !== D.bolumNo) bolumAyarla(son.bolumNo, false);
      sonucuYukle(son);
    }
  } catch (_) { /* bozuk kayıt: başlangıç ekranı açılır */ }
  if (!D.durum.suren_is) return;
  try {
    const is = await api(`/api/is/${D.durum.suren_is}`);
    if (is.tur === "planla") { sonucuTemizle(); formuDoldur(is.girdi); }
    D.canli = is;
    await isIzle(is.id);
  } catch (e) { bildir(e.message, "kotu"); }
}
