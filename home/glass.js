// Raymarched liquid glass: one body that morphs between shapes, lit like studio glassware.
// Bright field (tone 0) gives dark edges, dark field (tone 1) gives glowing edges.

const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const FRAG = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 o;
uniform vec2 uRes, uTex, uWord;
uniform float uTime, uScale, uMix, uTone, uStroke, uBlob, uRipple, uOn;
const float uIor = 1.36;
uniform vec3 uPos, uBound, uBox;
uniform vec2 uPtr;
uniform vec3 uDrops[7];
uniform mat3 uRot;
uniform int uA, uB;
uniform sampler2D uSdf, uFront, uBack;
uniform vec4 uWinF, uWinB;
uniform vec2 uLod, uReady;
uniform float uImg;
uniform vec4 uSun; // band normal, shadow reach, band spacing

float smin(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
float ext(float d, float z, float h, float r){ vec2 q = vec2(d + r, abs(z) - h + r); return min(max(q.x, q.y), 0.) + length(max(q, 0.)) - r; }
float box2(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

float word(vec3 p){
  vec2 lim = uTex - .01, c = clamp(p.xy, -lim, lim);
  float d = texture(uSdf, c / uTex * .5 + .5).r + length(p.xy - c);
  return ext(d, p.z, uStroke * 1.1, uStroke * .8);
}
float browser(vec3 p){
  float f = abs(box2(p.xy, vec2(.6, .45), .15)) - .05;
  f = ext(f, p.z, .085, .05);
  float bar = ext(box2(p.xy - vec2(0., .2), vec2(.56, .035), .03), p.z, .06, .03);
  float d = smin(f, bar, .06);
  float line = ext(box2(p.xy - vec2(-.14, -.03), vec2(.25, .05), .05), p.z, .07, .045);
  float line2 = ext(box2(p.xy - vec2(-.22, -.21), vec2(.17, .05), .05), p.z, .07, .045);
  d = min(d, min(line, line2));
  return min(d, length(p - vec3(.27, -.12, 0.)) - .13);
}
float heart(vec3 p){
  vec2 q = vec2(sqrt(p.x * p.x + .003), p.y + .52) / 1.02;
  float d = q.y + q.x > 1.
    ? length(q - vec2(.25, .75)) - .35355
    : sqrt(min(dot(q - vec2(0., 1.), q - vec2(0., 1.)), dot(q - .5 * max(q.x + q.y, 0.), q - .5 * max(q.x + q.y, 0.)))) * sign(q.x - q.y);
  return ext(d * 1.02 - .03, p.z, .25, .24);
}
float lens(vec3 p){
  float r = length(p.xy);
  float a = length(vec2(r - .52, p.z)) - .115;
  float b = length(vec2(r - .31, p.z - .03)) - .05;
  vec3 q = p / vec3(1., 1., .55);
  return min(min(a, b), (length(q) - .2) * .6);
}
float play(vec3 p){
  vec2 q = vec2(p.y, -p.x - .02);
  const float k = 1.7320508;
  float r = .36;
  q.x = abs(q.x) - r; q.y += r / k;
  if (q.x + k * q.y > 0.) q = vec2(q.x - k * q.y, -k * q.x - q.y) / 2.;
  q.x -= clamp(q.x, -2. * r, 0.);
  return ext(-length(q) * sign(q.y) - .2, p.z, .2, .19);
}
float ring(vec3 p){ return length(vec2(length(p.xy) - 1.24, p.z)) - .13; }
float pill(vec3 p){ return ext(box2(p.xy, uBox.xy, uBox.y), p.z, uBox.z, uBox.z * .96); }

float slab(vec3 p){ return ext(box2(p.xy, uBox.xy, uBox.z * 1.7), p.z, uBox.z, uBox.z * .92); }

float shape(int i, vec3 p){
  if (i == 0) return word(p);
  if (i == 1) return browser(p);
  if (i == 2) return heart(p);
  if (i == 3) return lens(p);
  if (i == 4) return play(p);
  if (i == 5) return slab(p);
  if (i == 6) return ring(p);
  return pill(p);
}

float map(vec3 p){
  float m = uMix, k = 4. * m * (1. - m);
  float wob = sin(p.x * 5. + uTime * 1.1) * sin(p.y * 6. - uTime * .9) * sin(p.z * 5. + uTime);
  float d;
  if (uA == 0 && m > 0.) {
    d = word(p) + smoothstep(.04, .5, m) * uStroke * 2.6 + smoothstep(.24, .55, m) * .3;
    float g = smoothstep(0., .34, m), c = smoothstep(.3, .85, m);
    float r = mix(-.03, mix(.12, .27, c), g), b = 1e3;
    for (int i = 0; i < 7; i++) {
      vec3 q = uDrops[i] * (1. - c);
      q.y += sin(uTime * .9 + float(i) * 1.7) * .07 * g * (1. - c * .5);
      b = smin(b, length(p - q) - r * (.8 + .35 * uDrops[i].z), .16);
      }
    d = smin(d, b, .09);
    float t = smoothstep(.66, 1., m);
    if (t > 0.) d = mix(d, shape(uB, p), t);
  } else if (m <= 0.) d = shape(uA, p);
  else if (uA == 6 || uB == 6) {
    // a droplet opens into the ring and closes again; blending the two fields directly would leave nothing in between
    float t = uB == 6 ? smoothstep(.35, 1., m) : 1. - smoothstep(0., .6, m);
    float tor = length(vec2(length(p.xy) - 1.24 * t, p.z)) - mix(uBlob, .13, t);
    d = uB == 6 ? mix(shape(uA, p), tor, smoothstep(0., .4, m)) : mix(tor, shape(uB, p), smoothstep(.5, 1., m));
  }
  else {
    d = mix(shape(uA, p), shape(uB, p), smoothstep(.15, .85, m));
    d = mix(d, length(p) - uBlob, k * .8);
  }
  d += wob * .035 * k * (uA == 6 ? uBlob * 2. : 1.);
  if (uRipple > .001) {
    float r = length(p.xy - uPtr);
    d += uRipple * uStroke * .32 * exp(-r * r * 9.) * sin(r * 26. - uTime * 7.);
  }
  return d;
}
vec3 nrm(vec3 p){
  vec2 e = vec2(1., -1.) * .0065;
  return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx));
}

// light falling through blinds: soft bands that give the glass something to bend
float bands(vec2 p){
  float t = uTime * .1;
  float x = dot(p, uSun.xy);
  x += .16 * sin(p.y * 1.1 - p.x * .5 + t) + .05 * sin(p.x * 2.4 + p.y * 1.7 - t * 1.6);
  float s = .5 + .5 * sin(x * uSun.w);
  return smoothstep(.22, .78, s);
}
float pool(vec2 p){ p -= vec2(.25 * sin(uTime * .07), .1); return exp(-dot(p * vec2(.55, .95), p * vec2(.55, .95)) * .9); }
float backdrop(vec2 p){
  float b = bands(p), w = pool(p);
  return mix(.825 + .05 * w + b * (.035 + .08 * w), .016 + .012 * w + b * .06 * w, uTone);
}
float rich(vec2 p){
  float b = bands(p), w = .45 + .55 * pool(p);
  return mix(mix(uA == 0 ? .6 : .74, 1.12, b), .02 + (uA == 0 ? .5 : .24) * b * w, uTone);
}
float env(vec3 d){
  float side = smoothstep(.3, .95, length(d.xy));
  float br = mix(1., .1, side) + .5 * smoothstep(.55, .8, d.y);
  float strip = smoothstep(.5, .62, abs(d.x)) * smoothstep(.98, .84, abs(d.x)) * smoothstep(.75, .3, abs(d.y));
  float dk = .02 + 1.25 * strip + .9 * smoothstep(.6, .85, d.y) + .1 * smoothstep(-.4, -.9, d.y);
  return mix(br, dk, uTone);
}
float spec(vec3 d){
  vec3 a = normalize(vec3(-uSun.y * .9, .75, .6)), b = normalize(vec3(.75, .25, .55));
  return smoothstep(.955, .985, dot(d, a)) * 1.1 + smoothstep(.978, .992, dot(d, b)) * .55;
}

// the work is a sheet cast into the middle of the slab, seen through the refracting face
vec4 sheet(vec3 p, vec3 ri){
  if (uImg < .01 || abs(ri.z) < .02) return vec4(0.);
  vec2 q = p.xy - ri.xy * p.z / ri.z, half_ = uBox.xy - uBox.z * .4;
  float m = 1. - smoothstep(-.004, .004, box2(q, half_, uBox.z * 1.5));
  if (m <= 0.) return vec4(0.);
  bool front = ri.z < 0.;
  vec2 u = q / half_ * vec2(front ? .5 : -.5, -.5) + .5;
  vec4 w = front ? uWinF : uWinB;
  u = w.xy + u * w.zw;
  vec3 c = front ? textureLod(uFront, u, uLod.x).rgb : textureLod(uBack, u, uLod.y).rgb;
  return vec4(c, m * uImg * (front ? uReady.x : uReady.y));
}

float shade(vec3 p, vec3 rd, out vec4 im){
  vec3 n = nrm(p);
  float c = clamp(-dot(rd, n), 0., 1.);
  float fr = .035 + .965 * pow(1. - c, 5.);
  vec3 ri = refract(rd, n, 1. / uIor);
  im = sheet(p, ri);
  vec3 q = p - n * .012;
  for (int i = 0; i < 22; i++) {
    float d = -map(q);
    if (d < .0012) break;
    q += ri * max(d, .004);
  }
  vec3 n2 = -nrm(q);
  vec3 ro2 = refract(ri, n2, uIor);
  float tir = 0.;
  if (dot(ro2, ro2) < .5) { ro2 = reflect(ri, n2); tir = 1.; }
  vec3 w = uRot * ro2;
  vec3 wp = uRot * (q * uScale) + uPos;
  float behind = smoothstep(-.12, -.5, w.z);
  vec2 hit = wp.xy + w.xy * (wp.z + .55) / max(-w.z, .25);
  float thr = mix(mix(env(w), rich(wp.xy + w.xy), tir * .55), rich(hit), behind);
  thr *= mix(1., .8, tir);
  thr = mix(thr * mix(.06, 1., smoothstep(.02, .8, c)), thr + .55 * pow(1. - c, 2.5), uTone);
  thr *= exp(-length(q - p) * mix(.35, .15, uTone));
  vec3 rf = uRot * reflect(rd, n);
  float refl = mix(mix(.55, 1.05, smoothstep(-.3, .7, rf.y)), env(rf), uTone);
  im.rgb = mix(im.rgb, vec3(refl), fr) + spec(rf) * .8;
  float col = mix(thr, refl, fr) + spec(rf);
  // light gathered on the far wall reads as thickness
  col += pow(max(dot(n2, normalize(vec3(.3, .7, -.5))), 0.), 6.) * mix(.18, .32, uTone);
  return col;
}

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main(){
  vec2 uv = (gl_FragCoord.xy * 2. - uRes) / uRes.y;
  float col = backdrop(uv);
  vec4 im = vec4(0.);
  if (uOn > .5) {
    mat3 inv = transpose(uRot);
    // soft contact shadow with a caustic core
    vec2 sp = (uv - vec2(uSun.y * .7, -1.) * uSun.z - uPos.xy) / uScale;
    sp.x /= max(abs(uRot[0][0]), .12);
    if (all(lessThan(abs(sp.xy), uBound.xy + .42 / uScale))) {
      float sd = map(vec3(sp.xy, 0.)) * uScale;
      col -= (smoothstep(.13, -.04, sd) * .13 - smoothstep(.0, -.05, sd) * .19) * (1. - uTone);
      col += smoothstep(.34, -.02, sd) * .035 * uTone;
    }
    vec3 ro = inv * (vec3(0., 0., 5.) - uPos) / uScale;
    vec3 rd = inv * normalize(vec3(uv, -5.));
    vec3 ird = 1. / rd, a = (-uBound - ro) * ird, b = (uBound - ro) * ird;
    vec3 mn = min(a, b), mx = max(a, b);
    float t = max(max(mn.x, mn.y), mn.z), far = min(min(mx.x, mx.y), mx.z);
    if (t < far) {
      float px = 2. / uRes.y / uScale, best = 1e3, bt = t;
      float relax = uMix > 0. ? .75 : .92;
      bool hit = false;
      for (int i = 0; i < 64; i++) {
        float d = map(ro + rd * t);
        if (d < best) { best = d; bt = t; }
        if (d < .0009) { hit = true; break; }
        t += d * relax;
        if (t > far) break;
      }
      float cov = hit ? 1. : clamp(1. - best / px, 0., 1.);
      if (cov > .01) {
        float g = shade(ro + rd * bt, rd, im);
        im.a *= cov;
        col = mix(col, g, cov);
      }
    }
  }
  col = col > .8 ? .8 + (1. - exp(-(col - .8) * 3.2)) * .2 : col;
  col += (hash(gl_FragCoord.xy + fract(uTime)) - .5) * .012;
  o = vec4(mix(col * vec3(.985, .991, 1.), im.rgb, im.a), 1.);
}`;

// Exact stroke letterforms from the site's wordmark, split so phones can stack "efef / dev".
const LETTERS = [
  { row: 0, d: ["M27 108H164", "M108.5 108A41 41 0 1 0 98 137", "M140 158V66A24 24 0 0 1 176 45", "M188 108H325", "M269.5 108A41 41 0 1 0 259 137", "M301 158V66A24 24 0 0 1 337 45"] },
  { row: 1, d: ["M430.5 108A41 41 0 1 0 348.5 108A41 41 0 1 0 430.5 108", "M430.5 32.5V158", "M545.5 108A41 41 0 1 0 535 137"] },
  { row: 1, d: ["M464 108H555"], clip: (c) => c.arc(504.5, 108, 50.5, 0, 7) },
  { row: 1, d: ["M559 40L603 176L647 40"], clip: (c) => c.rect(523, 57.5, 160, 101) },
];
const SEEDS = [[67, 108, 0], [140, 100, 0], [228, 108, 0], [301, 100, 0], [390, 149, 1], [504, 108, 1], [603, 150, 1]];
// horizontal span and row of every letter, for playing them
const KEYS = [[17, 131, 0], [131, 182, 0], [182, 292, 0], [292, 343, 0], [337, 445, 1], [452, 556, 1], [556, 654, 1]];

function edt1d(f, d, v, z, n) {
  v[0] = 0; z[0] = -1e20; z[1] = 1e20;
  for (let q = 1, k = 0; q < n; q++) {
    let s;
    do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
    k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
  }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; d[q] = f[r] + (q - r) * (q - r); }
}
function edt(g, w, h) {
  const n = Math.max(w, h), f = new Float64Array(n), d = new Float64Array(n), v = new Uint16Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1d(f, d, v, z, h); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1d(f, d, v, z, w); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); }
}

// any other word, set in the site's own font (which has to be loaded by now)
function measure(text) {
  const c = document.createElement("canvas").getContext("2d");
  c.font = FONT;
  const m = c.measureText(text);
  return { left: m.actualBoundingBoxLeft, up: m.actualBoundingBoxAscent, W: m.actualBoundingBoxLeft + m.actualBoundingBoxRight, H: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
}
const FONT = '600 160px "ef cizgi"';

function wordField(stacked, text) {
  const own = text && measure(text), W = own ? own.W : stacked ? 324 : 634, H = own ? own.H : stacked ? 280 : 127, unit = 2 / W, pad = 0.14 / unit;
  const px = (stacked || H / W > 0.4 ? 760 : 1180) / (W + pad * 2);
  const w = Math.round((W + pad * 2) * px), h = Math.round((H + pad * 2) * px);
  const place = (row) => (stacked ? (row ? [-333, 121] : [-15, -32]) : [-17, -32]);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const c = cv.getContext("2d", { willReadFrequently: true });
  c.lineWidth = 19;
  if (own) { c.setTransform(px, 0, 0, px, pad * px, pad * px); c.font = FONT; c.fillText(text, own.left, own.up); }
  else for (const L of LETTERS) {
    const [ox, oy] = place(L.row);
    c.save();
    c.setTransform(px, 0, 0, px, (pad + ox) * px, (pad + oy) * px);
    if (L.clip) { c.beginPath(); L.clip(c); c.clip(); }
    L.d.forEach((d) => c.stroke(new Path2D(d)));
    c.restore();
  }
  const src = c.getImageData(0, 0, w, h).data, out = new Float64Array(w * h), inn = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = src[i * 4 + 3] / 255;
    out[i] = a === 1 ? 0 : a === 0 ? 1e20 : Math.max(0, 0.5 - a) ** 2;
    inn[i] = a === 0 ? 0 : a === 1 ? 1e20 : Math.max(0, a - 0.5) ** 2;
  }
  edt(out, w, h); edt(inn, w, h);
  // half the stroke width: known for the wordmark, read off the deepest point for the font
  const half = own ? inn.reduce((a, b) => Math.max(a, b), 0) / px * 0.86 : 9.5;
  const raw = new Float32Array(w * h), data = new Float32Array(w * h), k = unit / px;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw[(h - 1 - y) * w + x] = (out[y * w + x] - inn[y * w + x]) * k;
  // binomial passes round the butt ends enough for clean normals
  for (let n = 0, a = raw, b = data; n < 24; n++, [a, b] = [b, a]) {
    const o = n % 2 ? w : 1;
    for (let i = 0; i < w * h; i++) b[i] = a[i] * 0.5 + ((a[i - o] ?? a[i]) + (a[i + o] ?? a[i])) * 0.25;
    if (n === 23) data.set(b);
  }
  const drops = SEEDS.flatMap(([x, y, r], i) => { const [ox, oy] = place(r); return [(x + ox - W / 2) * unit, -(y + oy - H / 2) * unit, (i * 0.37) % 0.6 - 0.25]; });
  const keys = KEYS.map(([a, b, r]) => { const [ox, oy] = place(r); return { x0: (a + ox - W / 2) * unit, x1: (b + ox - W / 2) * unit, y0: -(162 + oy - H / 2) * unit, y1: -(28 + oy - H / 2) * unit }; });
  return { data, w, h, tex: [(w / px) * unit / 2, (h / px) * unit / 2], half: [1, H / W], stroke: half * unit, drops, keys };
}

export function createGlass(canvas) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; };
  const pr = gl.createProgram(), vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
  gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { console.warn("glass:", gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr)); return null; }
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (t[k] = gl.getUniformLocation(pr, k))) });

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

  const maxSize = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  const params = (min) => { for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); };
  gl.uniform1i(u.uFront, 1); gl.uniform1i(u.uBack, 2);
  for (const unit of [1, 2]) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); params(gl.LINEAR); }
  gl.activeTexture(gl.TEXTURE0);

  const api = {
    // one or more equally sized images, laid side by side in a single texture
    async image(imgs, cut) {
      await Promise.all(imgs.map((i) => i.decode()));
      const n = imgs.length, k = Math.min(1, maxSize / (imgs[0].naturalWidth * n)), w = Math.floor(imgs[0].naturalWidth * k), H = Math.floor(imgs[0].naturalHeight * k), [from, to] = cut ?? [0, 0], h = Math.min(H - (to - from), maxSize);
      let src = imgs[0];
      if (n > 1 || k < 1 || h < H) {
        src = document.createElement("canvas"); src.width = w * n; src.height = h;
        const c = src.getContext("2d"); imgs.forEach((im, i) => c.drawImage(im, i * w, 0, w, H));
        // drops a stretch of the capture that was recorded empty
        if (cut) c.drawImage(imgs[0], 0, to, w, H - to, 0, from, w, H - to);
      }
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D); params(gl.LINEAR_MIPMAP_LINEAR);
      gl.activeTexture(gl.TEXTURE0);
      return { tex, w, h, n };
    },
    word: null,
    setWord(stacked, text) {
      const f = wordField(stacked, text);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, f.w, f.h, 0, gl.RED, gl.FLOAT, f.data);
      gl.uniform2fv(u.uTex, f.tex);
      gl.uniform1f(u.uStroke, f.stroke);
      gl.uniform3fv(u["uDrops[0]"], f.drops);
      api.word = { keys: f.keys, half: f.half, stroke: f.stroke, stacked };
    },
    resize(w, h) {
      if (canvas.width === w && canvas.height === h) return;
      canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h);
    },
    draw(s) {
      gl.uniform2f(u.uRes, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, s.time); gl.uniform1f(u.uTone, s.tone); gl.uniform1f(u.uOn, s.on ? 1 : 0);
      gl.uniform1f(u.uScale, s.scale); gl.uniform1f(u.uMix, s.mix); gl.uniform1f(u.uBlob, s.blob);
      gl.uniform3f(u.uPos, s.x, s.y, 0); gl.uniform3fv(u.uBound, s.bound); gl.uniform3fv(u.uBox, s.box);
      gl.uniform1i(u.uA, s.a); gl.uniform1i(u.uB, s.b);
      gl.uniform2f(u.uPtr, s.ptr[0], s.ptr[1]); gl.uniform1f(u.uRipple, s.ripple);
      gl.uniform1f(u.uImg, s.img); gl.uniform4fv(u.uSun, s.sun);
      if (s.img > 0) {
        [s.front, s.back].forEach((f, i) => { if (f?.t) { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, f.t.tex); } });
        gl.activeTexture(gl.TEXTURE0);
        gl.uniform4fv(u.uWinF, s.front?.win ?? [0, 0, 1, 1]); gl.uniform4fv(u.uWinB, s.back?.win ?? [0, 0, 1, 1]);
        gl.uniform2f(u.uLod, s.front?.lod ?? 0, s.back?.lod ?? 0); gl.uniform2f(u.uReady, s.front?.fade ?? 0, s.back?.fade ?? 0);
      }
      const cy = Math.cos(s.yaw), sy = Math.sin(s.yaw), cx = Math.cos(s.pitch), sx = Math.sin(s.pitch);
      // column-major Ry * Rx
      gl.uniformMatrix3fv(u.uRot, false, [cy, 0, -sy, sy * sx, cx, cy * sx, sy * cx, -sx, cy * cx]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
  return api;
}
