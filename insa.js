// efef.dev — "nasıl yapıldı?": sayfa bir ajan sürüsü tarafından baştan inşa edilir.
// Düğmeye basınca sayfadaki katmanlar gizlenir; her ajan sıradaki katmanın köşesine uçar, etrafına plan çizer, katmanı
// yerine koyar (metin karışık harflerle oturur, ef çizgi başlıklar yeniden çizilir). Sayfa inşaatı aşağı doğru izler;
// kullanıcı kaydırırsa izleme bırakılır. Altta sayaç ve "atla" var; Esc de bitirir. Hareket azaltılmışsa düğme yok (site.css).
(() => {
  const dugmeler = document.querySelectorAll(".insa-dugme");
  if (!dugmeler.length) return;

  const SECICI = [".nav-logo", ".nav ul li", ".hero .word", ".hero-sub", ".hero-url", ".sec-title", ".services li",
    ".services .no", ".services h3", ".services p", ".group", ".work", ".work-meta", ".post", ".about-text p", ".mail",
    ".links li", ".foot > span"].join(",");
  const AJANLAR = [["tasarım", "#a78bfa"], ["ef çizgi", "#e8e8e8"], ["kod", "#60a5fa"], ["kurgu", "#f472b6"],
    ["fotoğraf", "#fbbf24"], ["renk", "#34d399"], ["tipografi", "#c4b5fd"], ["düzen", "#93c5fd"], ["metin", "#fca5a5"],
    ["hareket", "#5eead4"], ["erişim", "#fde68a"], ["hız", "#86efac"]];
  const HARFLER = "abcçdefgğhıijklmnoöprsştuüvyz0123456789#/<>_";
  const CIZIM = 600, YERLESME = 650;            // ms: plan çizgisi, katmanın belirmesi
  const NS = "http://www.w3.org/2000/svg";
  let calisiyor = false;
  dugmeler.forEach((d) => d.addEventListener("click", baslat));

  function baslat() {
    if (calisiyor) return;
    calisiyor = true;
    const html = document.documentElement;
    scrollTo({ top: 0, behavior: "instant" });
    const katmanlar = [...document.querySelectorAll(SECICI)].filter((el) => el.getClientRects().length && !el.closest(".insa"));
    // yalnız en içteki katmanlar gizlenip yerine konur; içinde katman olan kapsayıcıların (hizmet satırı, iş kartı)
    // yalnız planı çizilir. Yoksa içteki eleman, henüz görünmeyen kapsayıcısının içinde belirir ve görünmez kalır.
    const yaprak = new Set(katmanlar.filter((el) => !katmanlar.some((o) => o !== el && el.contains(o))));
    const eski = new Map(katmanlar.map((el) => [el, el.style.opacity]));
    // metinlerin aslı baştan bir kez alınır: karıştırma ne olursa olsun bitince hep buradan geri yazılır
    const asillar = new Map();
    yaprak.forEach((el) => {
      const gez = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (gez.nextNode()) if (gez.currentNode.nodeValue.trim()) asillar.set(gez.currentNode, gez.currentNode.nodeValue);
      el.style.transition = `opacity ${YERLESME}ms ease`;
      el.style.opacity = 0;
      if (el.classList.contains("baslik")) el.classList.remove("yazildi");
    });

    // tüm sayfayı kaplayan katman: plan ızgarası, çizgiler ve ajanlar sayfayla birlikte kayar
    const kat = document.createElement("div");
    kat.className = "insa";
    kat.style.width = document.documentElement.scrollWidth + "px";
    kat.style.height = document.documentElement.scrollHeight + "px";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("width", "100%"); svg.setAttribute("height", "100%");
    kat.append(svg);
    const ajanlar = AJANLAR.map(([ad, renk], i) => {
      const el = document.createElement("div");
      el.className = "ajan";
      el.style.setProperty("--r", renk);
      el.innerHTML = `<svg viewBox="0 0 12 16" aria-hidden="true"><path d="M1 1L11 9.5H6L3.5 15Z"/></svg><span>${ad}</span>`;
      kat.append(el);
      const x = innerWidth / 2 + Math.cos(i) * 60, y = innerHeight / 2 + Math.sin(i) * 60;
      return { el, renk, x, y, is: null };
    });
    document.body.append(kat);
    html.classList.add("insa-var");

    const hud = document.createElement("div");
    hud.className = "insa-hud";
    hud.innerHTML = `<span class="noktalar">${AJANLAR.map(([, r]) => `<i style="background:${r}"></i>`).join("")}</span>
      <span class="sayac">${AJANLAR.length} ajan · <b>0</b>/${katmanlar.length} katman</span><button type="button">atla</button>`;
    document.body.append(hud);
    const sayac = hud.querySelector("b");

    let sira = 0, biten = 0, takip = true, bitti = false;
    const t0 = performance.now();
    const birak = () => { takip = false; };
    addEventListener("wheel", birak, { passive: true });
    addEventListener("touchmove", birak, { passive: true });
    const tus = (e) => { if (e.key === "Escape") bitir(); };
    addEventListener("keydown", tus);
    hud.querySelector("button").addEventListener("click", bitir);

    const sayfaKutusu = (el) => {
      const r = el.getBoundingClientRect();
      const sabit = el.closest(".nav");               // menü sabit: çizgisi sayfanın en üstünde kalır
      return { x: r.left + scrollX, y: r.top + (sabit ? 0 : scrollY), w: r.width, h: r.height };
    };

    function karistir(el) {
      const yazilar = [...asillar].filter(([n]) => el.contains(n));
      if (!yazilar.length) return;
      const bas = performance.now();
      (function adim(t) {
        const p = Math.min(1, (t - bas) / YERLESME);
        yazilar.forEach(([n, asil]) => {
          n.nodeValue = [...asil].map((c, i) => (c === " " || i / asil.length < p ? c : HARFLER[(Math.random() * HARFLER.length) | 0])).join("");
        });
        if (p < 1 && !bitti) requestAnimationFrame(adim); else yazilar.forEach(([n, asil]) => { n.nodeValue = asil; });
      })(bas);
    }

    let sonYer = 0;                                    // yerine oturan en alttaki katmanın altı: sayfa bunu izler
    function yerlestir(el) {
      sayac.textContent = ++biten;
      const r = el.getBoundingClientRect();
      if (!el.closest(".nav")) sonYer = Math.max(sonYer, r.bottom + scrollY);
      if (!yaprak.has(el)) return;
      el.style.opacity = eski.get(el) || "";
      if (el.classList.contains("rv")) el.classList.add("in");
      if (el.classList.contains("baslik")) requestAnimationFrame(() => el.classList.add("yazildi"));
      else karistir(el);
    }

    function isAl(a) {
      if (sira >= katmanlar.length) { a.is = null; return; }
      const el = katmanlar[sira++], k = sayfaKutusu(el);
      a.is = { el, k, faz: "uc" };
    }
    ajanlar.forEach(isAl);

    function kare(t) {
      if (bitti) return;
      ajanlar.forEach((a) => {
        const is = a.is;
        if (!is) { a.x += (innerWidth - 40 - a.x) * 0.05; a.y += (scrollY + innerHeight - 90 - a.y) * 0.05; }
        else if (is.faz === "uc") {
          a.x += (is.k.x - a.x) * 0.09; a.y += (is.k.y - a.y) * 0.09;
          if (Math.hypot(is.k.x - a.x, is.k.y - a.y) < 6) {
            is.faz = "ciz"; is.bas = t;
            const { x, y, w, h } = is.k;
            const yol = document.createElementNS(NS, "path");
            yol.setAttribute("d", `M${x} ${y}h${w}v${h}h${-w}Z`);
            yol.setAttribute("pathLength", "1");
            yol.style.stroke = a.renk;
            svg.append(yol);
            const olcu = document.createElementNS(NS, "text");
            olcu.setAttribute("x", x + 4); olcu.setAttribute("y", y - 6);
            olcu.textContent = `${Math.round(w)}×${Math.round(h)}`;
            olcu.style.fill = a.renk;
            svg.append(olcu);
            is.yol = yol; is.olcu = olcu;
            requestAnimationFrame(() => yol.classList.add("cizildi"));
          }
        } else {                                       // ciz: imleç çizginin ucunu (sağ alt köşeye doğru) izler
          const p = Math.min(1, (t - is.bas) / CIZIM);
          a.x = is.k.x + is.k.w * Math.min(1, p * 2); a.y = is.k.y + is.k.h * Math.max(0, p * 2 - 1);
          if (p >= 1) {
            yerlestir(is.el);
            const { yol, olcu } = is;
            setTimeout(() => { yol.classList.add("soluk"); olcu.remove(); }, 500);
            isAl(a);
          }
        }
        a.el.style.transform = `translate(${a.x}px, ${a.y}px)`;
      });
      // sayfadaki yumuşak kaydırma her karede baştan başlamasın: anlık kaydırılır, yumuşaklığı buradaki oran verir
      // sayfa yerine oturan katmanları izler: ekran, içi dolan kısımdan önce ilerlemez
      if (takip && sonYer > scrollY + innerHeight * 0.7) scrollTo({ top: scrollY + (sonYer - innerHeight * 0.7 - scrollY) * 0.05, behavior: "instant" });
      if (biten >= katmanlar.length) return bitir();
      requestAnimationFrame(kare);
    }
    requestAnimationFrame(kare);

    function bitir() {
      if (bitti) return;
      bitti = true;
      yaprak.forEach((el) => {
        if (el.style.opacity === "0") yerlestir(el);
        setTimeout(() => { el.style.transition = ""; }, YERLESME + 50);
      });
      asillar.forEach((asil, n) => { n.nodeValue = asil; });
      removeEventListener("wheel", birak); removeEventListener("touchmove", birak); removeEventListener("keydown", tus);
      const sn = ((performance.now() - t0) / 1000).toFixed(1).replace(".", ",");
      hud.querySelector(".sayac").innerHTML = `bitti · ${katmanlar.length} katman · ${AJANLAR.length} ajan · ${sn} sn`;
      hud.querySelector("button").remove();
      kat.classList.add("kapan"); hud.classList.add("kapan");
      setTimeout(() => { kat.remove(); hud.remove(); html.classList.remove("insa-var"); calisiyor = false; }, 2600);
    }
  }
})();
