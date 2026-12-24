import { createGlass } from "./glass.js";
import { createSound } from "./sound.js";
import { sun, clock } from "./sun.js";
import { guess, locate, allowed } from "./place.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const params = new URLSearchParams(location.search);
// ?still and ?nogl preview the two fallbacks
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("still");
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);

const canvas = $("#glass"), services = $(".services"), works = $(".works"), dusk = $(".dusk"), about = $(".about"), contact = $(".contact");
const kitten = $(".kitten"), mail = $(".mail"), steps = $$(".services li"), projects = $$(".works li");

/* ---------- glass body ---------- */
const glass = params.has("nogl") ? null : createGlass(canvas);
if (glass) {
  root.classList.add(reduce ? "still" : "live");
  // the page has just grown, so a link like /#isler has to land again; reloads keep their own scroll
  const landing = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
  if (landing && performance.getEntriesByType("navigation")[0]?.type === "navigate") {
    const jump = () => landing.scrollIntoView({ behavior: "instant" });
    jump();
    if (document.readyState !== "complete") addEventListener("load", jump, { once: true });
  }
  const S = { time: 0, tone: 0, on: true, scale: 1, mix: 0, blob: 0.4, x: 0, y: 0, a: 0, b: 1, yaw: 0, pitch: 0, bound: [1, 1, 1], box: [1, 0.2, 0.2], ptr: [0, 0], ripple: 0, img: 0, sun: [0.85, 0.52, 0.05, 13], front: null, back: null };
  let W = 1, H = 1, view = 1, aspect = 1, q = 1, cap = 1;

  const measure = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; view = innerHeight; aspect = W / H;
    cap = Math.min(devicePixelRatio || 1, 1.5);
    glass.resize(Math.round(W * cap * q), Math.round(H * cap * q));
    const stacked = W / view < 0.85;
    if (!glass.word || glass.word.stacked !== stacked) glass.setWord(stacked);
    layout();
  };
  const wx = (px) => (px / W * 2 - 1) * aspect, wy = (py) => 1 - 2 * py / H, wl = (px) => 2 * px / H;

  /* one slab, turned half way round for every work; even ones sit on its front, odd ones on its back */
  const weight = [1.1, 1.2, 1.1, 1.8, 1.6], total = weight.reduce((a, b) => a + b);
  const sheets = projects.map((li) => ({ li, post: "post" in li.dataset, t: null, fade: 0, at: 0, goal: 0, win: [0, 0, 1, 1], lod: 0 }));
  let turn = 0, work = 0, loading = false;
  const midY = () => (W > 760 ? 0.475 : 0.44);
  const sizeOf = (s) => {
    if (W > 760) { const h = s.post ? Math.min(view * 0.68, W * 0.5) : Math.min(view * 0.62, W * 0.4); return { w: s.post ? h * 0.8 : h * 1.6, h }; }
    const h = Math.min(view * 0.47, W * (s.post ? 1.05 : 1.02)); return { w: s.post ? h * 0.8 : Math.min(W * 0.86, h), h };
  };
  const slabSize = () => { const a = Math.floor(turn), k = ease(turn - a), p = sizeOf(sheets[a]), n = sizeOf(sheets[Math.min(a + 1, sheets.length - 1)]); return { w: lerp(p.w, n.w, k), h: lerp(p.h, n.h, k) }; };
  const layout = () => sheets.forEach((s) => { const d = sizeOf(s); s.li.style.cssText = `--w:${d.w}px;--h:${d.h}px;--cy:${midY() * 100}%`; });
  const load = async () => {
    loading = true;
    for (const s of sheets) {
      try {
        let imgs = $$("img", s.li);
        if (!s.post) { const im = new Image(); im.src = s.li.dataset.tall; imgs = [im]; } else imgs.forEach((im) => { im.loading = "eager"; });
        s.t = await glass.image(imgs, s.li.dataset.cut?.split(" ").map(Number));
      } catch { /* the slab stays clear, caption and link still work */ }
    }
  };
  const updateWorks = (dt) => {
    const r = works.getBoundingClientRect();
    if (!loading && r.top < view * 3) load();
    let p = clamp(-r.top / (r.height - view)) * total, i = 0;
    while (i < weight.length - 1 && p >= weight[i]) p -= weight[i++];
    if (work !== i && sounding && shape > 4.5 && shape < 5.5) sound.step(i + 2);
    work = i;
    projects.forEach((li, k) => li.classList.toggle("on", k === i && r.top < view * 0.35));
    works.style.setProperty("--out", clamp(1 - r.bottom / view).toFixed(3));
    const gap = i - turn;
    turn += clamp(gap * (1 - Math.exp(-dt * 6)), -dt * Math.max(1.6, Math.abs(gap) * 1.6), dt * Math.max(1.6, Math.abs(gap) * 1.6));
    if (Math.abs(i - turn) < 0.002) turn = i;
    sheets.forEach((s, k) => {
      if (!s.t) return;
      s.fade = Math.min(1, s.fade + dt * 2);
      let inner = k < i ? 1 : k > i ? 0 : clamp((p / weight[i] - 0.14) / 0.72);
      if (s.post) inner = Math.min(s.t.n - 1, Math.floor(clamp(p / weight[i] - 0.04) * (k < i ? 0 : s.t.n) + (k < i ? s.t.n : 0))) / (s.t.n - 1) * (k > i ? 0 : 1);
      s.at += (inner - s.at) * (1 - Math.exp(-dt * 7));
      const d = sizeOf(s);
      if (s.post) {
        const f = s.at * (s.t.n - 1);
        s.win = [f / s.t.n, 0, 1 / s.t.n, 1];
        s.pane ??= $(".pane", s.li); s.pane.dataset.at = Math.round(f);
        s.lod = Math.max(0, Math.log2(s.t.w / (d.w * cap * q)));
      } else {
        const sy = Math.min(1, d.h / d.w * s.t.w / s.t.h);
        s.win = [0, s.at * (1 - sy), 1, sy];
        s.lod = Math.max(0, Math.log2(s.t.w / (d.w * cap * q)));
      }
    });
    const a = Math.min(Math.floor(turn), sheets.length - 2), even = a % 2 ? a + 1 : a, odd = a % 2 ? a : a + 1;
    S.front = sheets[even]; S.back = sheets[odd];
  };
  // tabbing into a work turns the slab to it; moving inside one, or coming back to it, stays put
  if (!reduce) projects.forEach((li, i) => li.addEventListener("focusin", (e) => {
    const from = e.relatedTarget, open = li.classList.contains("on") && works.getBoundingClientRect().bottom >= view - 1;
    if (!e.target.matches(":focus-visible") || li.contains(from) || (open && !works.contains(from))) return;
    goWork(i);
  }));
  const goWork = (i) => scrollTo({ top: works.offsetTop + (works.offsetHeight - innerHeight) * (weight.slice(0, i).reduce((a, b) => a + b, 0) + 0.05) / total, behavior: "smooth" });

  // pose of each shape in screen space: 0 word, 1-4 services, 5 slab, 6 ring, 7 pill
  const pose = (i) => {
    if (i === 0) {
      const { half, stacked } = glass.word, s = Math.min(wl(W * (stacked ? 0.415 : 0.43)), wl(view * 0.33) / half[1]);
      return { x: 0, y: wy(view * (stacked ? 0.43 : 0.49)), s, b: [half[0], half[1], glass.word.stroke * 1.15], blob: 0.3 };
    }
    if (i < 5) {
      const exit = clamp(services.getBoundingClientRect().bottom - view, -view * 0.9, 0), wide = W > 760;
      return wide
        ? { x: wx(W * 0.715), y: wy(view * 0.52 + exit), s: Math.min(wl(view * 0.5), wl(W * 0.29)), b: [0.72, 0.72, 0.3], blob: 0.4 }
        : { x: 0, y: wy(view * 0.33 + exit), s: Math.min(wl(W * 0.52), wl(view * 0.25)), b: [0.72, 0.72, 0.3], blob: 0.4 };
    }
    if (i === 5) {
      const d = slabSize(), exit = clamp(works.getBoundingClientRect().bottom - view, -view, 0), s = wl(d.w / 2);
      const depth = Math.min(0.055, wl(d.w) * 0.05) / s;
      S.box = [1, d.h / d.w, depth];
      return { x: 0, y: wy(view * midY() + exit * 0.2), s, b: [1, d.h / d.w, depth], blob: 0.42 };
    }
    const r = (i === 6 ? kitten : mail).getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (i === 6) return { x: wx(cx), y: wy(shape < 6 ? Math.min(cy, view * 0.6) : cy), s: wl(r.width / 2), b: [1.42, 1.42, 0.2], blob: 0.5 };
    const k = r.height / r.width;
    if (shape > 6) S.box = [1, k, k * 0.8];
    return { x: wx(cx), y: wy(cy), s: wl(r.width / 2), b: [1, k, k * 0.8], blob: k * 1.3 };
  };

  /* light: real sun over the visitor; pressing the clock runs a whole day past */
  const sky = $(".sky-day"), spot = $(".sky-place"), spotName = $("span", spot), skyTime = $(".sky-time"), skyNote = $(".sky-note");
  const shift = params.has("saat") ? (() => { const [h, m = 0] = params.get("saat").split(":").map(Number), n = new Date(); return ((h * 60 + m) - (n.getHours() * 60 + n.getMinutes())) * 6e4 || 0; })() : 0;
  let here = guess(), lapse = -1, nextSky = 0, dark = 0, darkGoal = 0, label = "";
  const updateSky = (dt, first) => {
    let ms = Date.now() + shift;
    if (lapse >= 0) { const k = (performance.now() - lapse) / 9000; if (k >= 1) lapse = -1; else ms += ease(k) * 864e5; }
    else if (S.time < nextSky && !first) { dark += clamp(darkGoal - dark, -dt * 1.4, dt * 1.4); return; }
    nextSky = S.time + 15;
    const { up, hour } = sun(ms, here.lat, here.lon), lean = -Math.sin(hour) * 0.8, low = 1 - clamp(up / 45);
    S.sun = [Math.sqrt(1 - lean * lean), lean, up > 0 ? 0.035 + low * 0.05 : 0.05, 15 - low * 3.5];
    darkGoal = up < -0.8 ? 1 : 0;
    dark = first ? darkGoal : dark + clamp(darkGoal - dark, -dt * 1.4, dt * 1.4);
    const text = clock(ms);
    if (text !== label) { label = text; skyTime.textContent = text; skyNote.textContent = up < -0.8 ? (hour < 0 ? "güneş doğmadı" : "güneş battı") : `güneş ${Math.max(0, Math.round(up))}° yukarıda`; }
  };
  const stand = (p) => { here = p; nextSky = 0; label = ""; spotName.textContent = p.name; };
  const find = async () => {
    spot.disabled = true; spotName.textContent = "bulunuyor";
    try { stand(await locate()); spot.classList.add("exact"); spot.setAttribute("aria-label", `Konum: ${here.name}`); }
    catch { spotName.textContent = "konum alınamadı"; setTimeout(() => { spotName.textContent = here.name; }, 2200); }
    spot.disabled = false;
  };
  stand(here);
  if (isSecureContext && navigator.geolocation) { spot.addEventListener("click", find); allowed().then((yes) => { if (yes) find(); }); }
  else spot.disabled = true;
  sky.addEventListener("click", () => { if (lapse < 0) lapse = performance.now(); });

  /* sound: off until asked for; then the name plays itself once and every letter can be struck */
  const sndButton = $(".snd button");
  let sound = null, sounding = false, strike = null, tune = [], lastKey = -1;
  const letterAt = (x, y) => glass.word.keys.findIndex((k) => x >= k.x0 && x < k.x1 && y >= k.y0 && y <= k.y1);
  const hit = (i, level = 1, silent = false) => {
    const k = glass.word.keys[i];
    strike = [(k.x0 + k.x1) / 2, (k.y0 + k.y1) / 2]; energy = 1.6;
    if (sounding && !silent) sound.letter(i, level, strike[0] * 0.8);
  };
  sndButton.addEventListener("click", () => {
    sounding = !sounding;
    sndButton.setAttribute("aria-pressed", sounding);
    if (!sounding) { tune = []; sound.ctx.suspend(); return; }
    sound ??= createSound(); sound.ctx.resume();
    // notes are booked on the audio clock so slow frames cannot bend the rhythm; the glass follows by eye
    if (shape < 0.05) tune = [0, 0.26, 0.52, 0.78, 1.04, 1.4, 1.76].map((t, i) => { sound.letter(i, 1, (i - 3) * 0.2, sound.ctx.currentTime + 0.15 + t); return [performance.now() + 150 + t * 1000, i]; });
    else sound.step(0);
  });
  document.addEventListener("visibilitychange", () => { if (sounding) document.hidden ? sound.ctx.suspend() : sound.ctx.resume(); });

  /* touch: grab the glass, throw it, it settles facing you again */
  const spin = { x: 0, y: 0, vx: 0, vy: 0, held: false, gx: 0 };
  let press = null, thrown = false;
  const within = (x, y) => S.on && Math.abs((wx(x) - S.x) / S.scale) < S.bound[0] + 0.05 && Math.abs((wy(y) - S.y) / S.scale) < S.bound[1] + 0.05;
  const updateSpin = (dt) => {
    if (spin.held) { spin.vx *= Math.exp(-dt * 10); spin.vy *= Math.exp(-dt * 10); return; }
    spin.vx += (-16 * (spin.x - spin.gx) - 4.2 * spin.vx) * dt; spin.vy += (-22 * spin.y - 5 * spin.vy) * dt;
    spin.x += spin.vx * dt; spin.y += spin.vy * dt;
    if (Math.abs(spin.x - spin.gx) + Math.abs(spin.vx) < 0.002) { spin.x = spin.gx = spin.vx = 0; }
  };

  let shape = 0, active = -1, px = 0, py = 0, tx = 0, ty = 0, ptr = [0, 0], energy = 0;
  const step = (i) => { if (i !== active) { if (active >= 0 && sounding && shape > 0.6 && shape < 4.6) sound.step(i); active = i; steps.forEach((li, k) => { li.classList.toggle("on", k === i); $("button", li).setAttribute("aria-expanded", k === i); }); } };

  const target = () => {
    const y = scrollY, r = services.getBoundingClientRect();
    const p = clamp(-r.top / (r.height - view));
    step(clamp(Math.floor(p * 4.0001), 0, 3));
    const end = works.getBoundingClientRect();
    if (end.bottom < view) {
      const a = kitten.getBoundingClientRect(), m = mail.getBoundingClientRect();
      const mid = view * 0.5, ka = a.top + a.height / 2, ma = m.top + m.height / 2;
      const from = ka + view * 0.95 - end.bottom, rest = view * 0.6;
      if (ka > rest) return 5 + clamp((from - ka) / (from - rest));
      return 6 + clamp(((mid - ka) / (ma - ka) - 0.3) / 0.45);
    }
    if (end.top < view * 0.45) return 5;
    if (r.top > 0) return clamp((y / view - 0.06) / 0.9);
    return 1 + active;
  };

  const update = (dt, snap, first = false) => {
    updateSky(dt, first); updateSpin(dt); updateWorks(dt);
    while (tune.length && performance.now() >= tune[0][0]) hit(tune.shift()[1], 1, true);
    const dr = dusk.getBoundingClientRect(), tone = Math.max(dark, ease(clamp((view - dr.top) / dr.height))), night = tone > 0.5;
    if (night !== root.classList.contains("night") || first) {
      root.classList.toggle("night", night); $(".nav").classList.toggle("on-dark", night);
      $("meta[name=theme-color]").content = night ? "#060708" : "#e3e5e8";
    }
    S.tone = tone;
    const t = target();
    if (snap) shape = t;
    else {
      if (Math.abs(t - shape) > 1.6) shape = t - Math.sign(t - shape) * 1.6;
      const gap = t - shape, max = dt * Math.max(1.15, Math.abs(gap) * 2.4);
      const rate = t < 1 || t > 5 ? 1 - Math.exp(-dt * 9) : 1;
      shape += clamp(gap * rate, -max, max);
    }
    const a = Math.min(6, Math.floor(shape + 1e-4)), m = clamp(shape - a), e = m < 0.004 ? 0 : m > 0.996 ? 1 : m;
    const A = pose(a), B = pose(a + 1), k = ease(e);
    S.a = e === 1 ? a + 1 : a; S.b = a + 1; S.mix = e === 1 ? 0 : a > 0 ? ease(e) : e;
    S.x = lerp(A.x, B.x, k); S.y = lerp(A.y, B.y, k); S.scale = lerp(A.s, B.s, k);
    S.blob = lerp(A.blob, B.blob, k);
    const moving = S.mix > 0, grow = moving ? 0.12 : 0.03;
    S.bound = A.b.map((v, i) => Math.max(e === 1 ? 0 : v, e === 0 ? 0 : B.b[i], moving ? S.blob + 0.05 : 0) + grow);

    px += (tx - px) * (1 - Math.exp(-dt * 4)); py += (ty - py) * (1 - Math.exp(-dt * 4));
    const T = S.time, isWord = clamp(1 - shape), isPill = clamp(shape - 6), isSlab = clamp(1 - Math.abs(shape - 5)), icon = 1 - Math.max(isWord, isPill, isSlab);
    S.img = clamp(1 - Math.abs(shape - 5) * 4);
    const sway = lerp(isPill ? 0.05 : 0.16, 0.32, icon) * (shape > 5.5 ? 0.45 : 1);
    S.yaw = Math.sin(T * 0.55) * sway + px * lerp(0.2, 0.35, icon) * (isPill ? 0.3 : 1) + (a > 0 && a < 5 ? k * Math.PI * 2 : 0) + (shape > 4 && shape < 6 ? ease(turn % 1) * Math.PI + Math.floor(turn) * Math.PI : 0);
    S.yaw += spin.x;
    S.pitch = Math.sin(T * 0.43 + 1) * sway * 0.45 + py * 0.16 + spin.y;
    energy *= Math.exp(-dt * 1.6);
    S.ripple = energy < 0.01 ? 0 : energy;
    if (shape > 0.3) strike = null;
    S.ptr = strike ?? [(wx(ptr[0]) - S.x) / S.scale, (wy(ptr[1]) - S.y) / S.scale];

    const top = S.y + S.bound[1] * S.scale * 1.1, bot = S.y - S.bound[1] * S.scale * 1.1;
    S.on = bot < 1 && top > -1;
  };

  measure();
  if (reduce) {
    const still = () => { measure(); S.time = 2.2; const p = pose(0); Object.assign(S, { x: p.x, y: p.y, scale: p.s, a: 0, mix: 0, yaw: 0.12, pitch: 0.1, bound: p.b.map((v) => v + 0.03) }); glass.draw(S); };
    still(); addEventListener("resize", still);
  } else {
    addEventListener("resize", measure);
    addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch") return;
      energy = Math.min(1, energy + Math.hypot(e.movementX, e.movementY) * 0.004);
      if (!tune.length && energy < 1.1) strike = null;
      ptr = [e.clientX, e.clientY]; tx = e.clientX / W * 2 - 1; ty = e.clientY / view * 2 - 1;
    }, { passive: true });
    addEventListener("pointerdown", (e) => {
      if (e.button) return;
      ptr = [e.clientX, e.clientY]; strike = null; energy = 1; thrown = false;
      const free = !e.target.closest("a, button, .cap, dialog") || e.target.closest(".pane");
      if (!free || !within(e.clientX, e.clientY)) return;
      if (shape < 0.05) { const i = letterAt((wx(e.clientX) - S.x) / S.scale, (wy(e.clientY) - S.y) / S.scale); if (i >= 0) hit(i); }
      press = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0 };
    }, { passive: true });
    addEventListener("pointermove", (e) => {
      if (!press || e.pointerId !== press.id) {
        if (e.pointerType === "touch") return;
        const lx = (wx(e.clientX) - S.x) / S.scale, ly = (wy(e.clientY) - S.y) / S.scale, key = sounding && shape < 0.05 && !tune.length ? letterAt(lx, ly) : -1;
        if (key !== lastKey && key >= 0) hit(key, 0.55);
        lastKey = key;
        root.classList.toggle("can-grab", within(e.clientX, e.clientY));
        return;
      }
      const dx = e.clientX - press.x, dy = e.clientY - press.y, dt = Math.max(8, e.timeStamp - press.t) / 1000, k = 5.2 / Math.min(W, 1100);
      press.x = e.clientX; press.y = e.clientY; press.t = e.timeStamp; press.moved += Math.abs(dx) + Math.abs(dy);
      if (press.moved < 6) return;
      if (!spin.held) { spin.held = true; thrown = true; root.classList.add("grabbing"); }
      spin.x += dx * k; spin.y = clamp(spin.y + dy * k * 0.5, -0.7, 0.7);
      spin.vx = lerp(spin.vx, dx * k / dt, 0.4); spin.vy = lerp(spin.vy, dy * k * 0.5 / dt, 0.4);
    }, { passive: true });
    const release = () => {
      press = null;
      if (!spin.held) return;
      setTimeout(() => { thrown = false; }, 0);
      spin.held = false; root.classList.remove("grabbing");
      spin.vx = clamp(spin.vx, -14, 14);
      spin.gx = Math.round((spin.x + spin.vx * 0.32) / (Math.PI * 2)) * Math.PI * 2;
    };
    addEventListener("pointerup", release); addEventListener("pointercancel", release);
    addEventListener("click", (e) => { if (thrown) { thrown = false; e.preventDefault(); e.stopPropagation(); } }, true);
    addEventListener("dragstart", (e) => { if (e.target.closest?.(".pane")) e.preventDefault(); });

    // resolution follows measured frame time; a drop that does not help (Low Power Mode) is undone
    let last = 0, acc = 0, n = 0, locked = false, before = 0, lost = false;
    const tune = (ms) => {
      if (locked || ms > 200) return;
      acc += ms; if (++n < 45) return;
      const avg = acc / n; acc = n = 0;
      if (before && avg > before * 0.9) { q = Math.min(1, q / 0.8); locked = true; measure(); return; }
      if (avg > 21 && q > 0.55) { before = avg; q *= 0.8; measure(); } else before = 0;
    };
    const frame = (now) => {
      if (lost) return;
      requestAnimationFrame(frame);
      const ms = last ? now - last : 16; last = now;
      const dt = Math.min(ms / 1000, 0.05);
      S.time += dt;
      update(dt, false);
      if ($("#lb").open) { acc = n = 0; return; }
      glass.draw(S);
      if (S.on) tune(ms);
    };
    canvas.addEventListener("webglcontextlost", () => { lost = true; root.classList.remove("live"); });
    update(0.016, true, true);
    requestAnimationFrame(frame);
    setTimeout(() => root.classList.add("ready"), 120);
    window.__glass = { S, glass, spin, get tune() { return tune.length; }, get lapse() { return lapse; }, get q() { return q; } };
  }

  steps.forEach((li, i) => $("button", li).addEventListener("click", () => {
    if (reduce) return;
    scrollTo({ top: services.offsetTop + (services.offsetHeight - innerHeight) * (i + 0.5) / 4, behavior: "smooth" });
  }));
}

/* ---------- navigation ---------- */
const nav = $(".nav"), bead = document.createElement("span"), links = $$(".nav a");
bead.className = "bead"; bead.setAttribute("aria-hidden", "true"); $("ul", nav).prepend(bead);
bead.setAttribute("role", "presentation");
const secs = [services, works, about, contact];
let cur = -2, tick = false;
const spy = () => {
  tick = false;
  const n = nav.getBoundingClientRect(), y = n.top + n.height / 2;
  if (!root.classList.contains("live")) nav.classList.toggle("on-dark", $(".dark").getBoundingClientRect().top < y);
  let i = -1; secs.forEach((s, k) => { if (s.getBoundingClientRect().top < innerHeight * 0.5) i = k; });
  if (i === cur) return; cur = i;
  links.forEach((a, k) => (k === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
  const a = links[i];
  bead.style.opacity = a ? 1 : 0;
  if (a) { bead.style.width = a.offsetWidth + "px"; bead.style.transform = `translateX(${a.parentElement.offsetLeft}px)`; }
};
addEventListener("scroll", () => { if (!tick) { tick = true; requestAnimationFrame(spy); } }, { passive: true });
addEventListener("resize", () => { cur = -2; spy(); });
document.fonts?.ready.then(() => { cur = -2; spy(); });
spy();

// Chromium can bend the backdrop through an SVG displacement map shaped like the pill's bevel
if (navigator.userAgentData?.brands?.some((b) => b.brand === "Chromium")) {
  const lensify = () => {
    const w = nav.offsetWidth, h = nav.offsetHeight, c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"), im = x.createImageData(w, h), r = h / 2;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = i + 0.5, Y = j + 0.5, dx = X - clamp(X, r, w - r), dy = Y - r, l = Math.hypot(dx, dy) || 1;
      const f = clamp((l - r * 0.35) / (r * 0.65)) ** 2, o = (j * w + i) * 4;
      im.data[o] = 128 - dx / l * f * 127; im.data[o + 1] = 128 - dy / l * f * 127; im.data[o + 2] = 128; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    $("#lens-defs")?.remove();
    document.body.insertAdjacentHTML("beforeend", `<svg id="lens-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="lens" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feImage href="${c.toDataURL()}" width="${w}" height="${h}" result="m"/><feDisplacementMap in="b" in2="m" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
    nav.style.backdropFilter = "url(#lens)";
  };
  document.fonts.ready.then(lensify); addEventListener("resize", lensify);
}

/* ---------- lightbox ---------- */
{
  const lb = $("#lb"), track = $(".lb-track", lb), num = $(".lb-n", lb), prev = $(".lb-prev", lb), next = $(".lb-next", lb);
  const at = () => Math.round(track.scrollLeft / track.clientWidth);
  const go = (i, smooth = !reduce) => track.scrollTo({ left: i * track.clientWidth, behavior: smooth ? "smooth" : "instant" });
  const sync = () => { const i = at(), n = track.children.length; num.textContent = `${i + 1} / ${n}`; prev.disabled = i === 0; next.disabled = i === n - 1; };
  const open = (imgs, i) => {
    track.replaceChildren(...imgs.map((im) => { const f = document.createElement("figure"), b = new Image(im.width, im.height); b.src = im.dataset.full || im.src; b.alt = im.alt; f.append(b); return f; }));
    lb.showModal(); go(i, false); sync();
  };
  $$("[data-post] .pane").forEach((b) => b.addEventListener("click", () => open($$("img", b), Number(b.dataset.at || 0))));
  track.addEventListener("scroll", sync, { passive: true });
  prev.addEventListener("click", () => go(at() - 1)); next.addEventListener("click", () => go(at() + 1));
  $(".lb-x", lb).addEventListener("click", () => lb.close());
  track.addEventListener("click", (e) => { if (e.target.tagName !== "IMG") lb.close(); });
  lb.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go(at() + d); } });
  lb.addEventListener("close", () => track.replaceChildren());
}

/* ---------- kitten: plays once in colour, then only crown and scarf keep it ---------- */
{
  const v = $("video", kitten), c = kitten.classList;
  if (reduce) c.add("still", "to-grey", "glow");
  else {
    let playing = false, timers = [];
    const later = (f, ms) => timers.push(setTimeout(f, ms));
    const settle = () => { playing = false; c.add("still"); later(() => c.add("to-grey"), 350); later(() => c.add("glow"), 1500); };
    const play = () => {
      if (playing) return; playing = true;
      timers.forEach(clearTimeout); timers = [];
      const wait = c.contains("to-grey") ? 450 : 0;
      c.add("recolour"); c.remove("glow");
      later(() => { c.remove("to-grey", "recolour", "still"); v.currentTime = 0; v.play().catch(settle); }, wait);
    };
    v.addEventListener("ended", settle);
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); v.preload = "auto"; v.load(); } }, { rootMargin: "600px 0px" });
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); play(); } }, { threshold: 0.6 });
    near.observe(kitten); seen.observe(kitten);
    kitten.addEventListener("mouseenter", play); kitten.addEventListener("click", play);
  }
}
