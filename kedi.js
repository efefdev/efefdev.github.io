// efef.dev — "hakkımda"daki taçlı kedi. Bölüm ilk göründüğünde renkli video oynar: kedi kalkıp gezinir, yerine oturur.
// Video bitince son kare fotoğrafla aynıdır; fotoğraf taçtan yayılan bir dalgayla siyah beyaza döner ve taç parlamaya başlar.
// Üstüne gelince (dokunmatikte dokununca) yeniden renklenip gezinir. Sayfa yenilenene kadar başka bir şey olmaz.
(() => {
  const kap = document.querySelector(".about-kedi");
  if (!kap) return;
  const v = kap.querySelector("video");
  const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (azHareket || !v) { kap.classList.add("durgun", "gri-ol", "bitti", "parla"); return; }

  let oynuyor = false, zaman = [];
  const temizle = () => { zaman.forEach(clearTimeout); zaman = []; };

  function oynat() {
    if (oynuyor) return;
    oynuyor = true; temizle();
    kap.classList.add("renklen"); kap.classList.remove("parla");
    // gri katman söndükten sonra video öne gelir
    zaman.push(setTimeout(() => {
      kap.classList.remove("gri-ol", "bitti", "renklen", "durgun");
      v.currentTime = 0;
      v.play().catch(() => otur());
    }, kap.classList.contains("gri-ol") ? 450 : 0));
  }

  function otur() {
    oynuyor = false;
    kap.classList.add("durgun");                        // fotoğraf (videonun son karesiyle aynı) görünür
    zaman.push(setTimeout(() => kap.classList.add("gri-ol"), 350));
    zaman.push(setTimeout(() => kap.classList.add("parla"), 1500));
    zaman.push(setTimeout(() => kap.classList.add("bitti"), 2000));
  }
  v.addEventListener("ended", otur);

  // ilk görünüş: yaklaşınca yükle, yarısı görününce oynat (bir kez)
  if (window.IntersectionObserver) {
    const yukle = new IntersectionObserver(([g]) => { if (g.isIntersecting) { v.preload = "auto"; v.load(); yukle.disconnect(); } }, { rootMargin: "600px 0px" });
    yukle.observe(kap);
    const ilk = new IntersectionObserver(([g]) => { if (g.isIntersecting) { ilk.disconnect(); oynat(); } }, { threshold: 0.6 });
    ilk.observe(kap);
  } else { otur(); }

  kap.addEventListener("mouseenter", oynat);
  kap.addEventListener("click", oynat);
})();
