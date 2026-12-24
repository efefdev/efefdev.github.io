// Project pages and 404: the page's own name in the homepage's glass, lit by the same sun.
import { createGlass } from "./glass.js?v=9ba8ed9b";
import { sun } from "./sun.js?v=67b07cbb";
import { guess } from "./place.js?v=98536f1d";
import { bend } from "./lens.js?v=bb05f980";

const $ = (s) => document.querySelector(s), root = document.documentElement, params = new URLSearchParams(location.search);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || params.has("still");
const canvas = $("#glass"), nav = $(".nav"), text = $(".word").textContent.trim(), here = guess();
const S = { time: 2.2, tone: 0, on: true, scale: 1, mix: 0, blob: 0.4, x: 0, y: 0, a: 0, b: 0, yaw: 0.12, pitch: 0.1, bound: [1, 1, 1], box: [1, 0.2, 0.2], ptr: [0, 0], ripple: 0, img: 0, sun: [0.85, 0.52, 0.05, 13] };

// the pill also turns dark while dark screenshots pass under it
const shots = $(".shots");
const shade = () => {
  const n = nav.getBoundingClientRect(), y = n.top + n.height / 2, r = shots?.getBoundingClientRect();
  nav.classList.toggle("on-dark", root.classList.contains("night") || (!!r && r.top < y && r.bottom > y));
};
addEventListener("scroll", shade, { passive: true });
const light = () => {
  const now = new Date();
  // ?saat=HH:MM previews another hour, as on the homepage
  if (params.has("saat")) { const [h, m = 0] = params.get("saat").split(":").map(Number); now.setHours(h, m); }
  const { up, hour } = sun(+now, here.lat, here.lon), lean = -Math.sin(hour) * 0.8, low = 1 - Math.min(1, Math.max(0, up / 45)), night = up < -0.8;
  S.sun = [Math.sqrt(1 - lean * lean), lean, up > 0 ? 0.035 + low * 0.05 : 0.05, 15 - low * 3.5];
  S.tone = night ? 1 : 0;
  root.classList.toggle("night", night); shade();
  $("meta[name=theme-color]").content = night ? "#060708" : "#e3e5e8";
};
light();
setTimeout(() => root.classList.add("ready"), 200);
bend(nav);

const glass = params.has("nogl") ? null : createGlass(canvas);
if (glass) document.fonts.load('600 160px "ef cizgi"', text).then((faces) => {
  if (!faces.length) return;
  glass.setWord(false, text);
  root.classList.add("still");
  let W = 1, H = 1, q = 1, px = 0, py = 0, tx = 0, ty = 0;
  const measure = () => {
    W = canvas.clientWidth; H = canvas.clientHeight;
    const cap = Math.min(devicePixelRatio || 1, 1.5) * q, { half, stroke } = glass.word, lost = document.body.classList.contains("lost"), tall = lost ? 0.4 : W > 760 ? 0.52 : 0.42;
    glass.resize(Math.round(W * cap), Math.round(H * cap));
    S.scale = Math.min(0.84 * W / H, tall * innerHeight / H / half[1]);
    S.y = 1 - 2 * (lost && W <= 760 ? 84 + W * 0.21 : innerHeight * (lost ? 0.36 : W > 760 ? 0.45 : 0.4)) / H;
    S.bound = [half[0] + 0.03, half[1] + 0.03, stroke * 1.15 + 0.03];
  };
  const draw = () => { measure(); glass.draw(S); };
  draw();
  if (reduce) { addEventListener("resize", draw); setInterval(() => { light(); draw(); }, 6e4); return; }

  addEventListener("resize", measure);
  setInterval(light, 6e4);
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    tx = e.clientX / W * 2 - 1; ty = e.clientY / innerHeight * 2 - 1;
    S.ptr = [((e.clientX / W * 2 - 1) * W / H - S.x) / S.scale, (1 - 2 * (e.clientY + scrollY) / H - S.y) / S.scale];
    S.ripple = Math.min(1, S.ripple + Math.hypot(e.movementX, e.movementY) * 0.004);
  }, { passive: true });

  let last = 0, sum = 0, n = 0, id = 0, gone = false;
  const frame = (now) => {
    id = requestAnimationFrame(frame);
    const ms = last ? now - last : 16, dt = Math.min(ms / 1000, 0.05); last = now;
    S.time += dt; S.ripple *= Math.exp(-dt * 1.4);
    px += (tx - px) * (1 - Math.exp(-dt * 4)); py += (ty - py) * (1 - Math.exp(-dt * 4));
    S.yaw = Math.sin(S.time * 0.5) * 0.1 + px * 0.16; S.pitch = Math.sin(S.time * 0.37) * 0.05 + py * 0.1;
    glass.draw(S);
    // slow devices get fewer pixels, never fewer frames
    if (ms < 200) { sum += ms; if (++n === 45) { if (sum / n > 21 && q > 0.6) { q *= 0.8; measure(); } sum = n = 0; } }
  };
  canvas.addEventListener("webglcontextlost", () => { gone = true; cancelAnimationFrame(id); root.classList.remove("still"); });
  new IntersectionObserver(([e]) => { cancelAnimationFrame(id); last = 0; if (e.isIntersecting && !gone) id = requestAnimationFrame(frame); }).observe(canvas);
});
