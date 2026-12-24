// Struck wine glasses. The name spells its own tune: e f e f d e are notes, v is the fifth degree of d (a).
const HZ = { d: 587.33, e: 659.25, f: 698.46, v: 880 };
export const NAME = [..."efefdev"];
// partials measured on a wine glass: ratio, level, ring time
const PARTIALS = [[1, 1, 2.6], [2.32, 0.34, 1.5], [4.25, 0.13, 0.8], [6.63, 0.05, 0.4]];

export function createSound(ctx = new AudioContext()) {
  const out = ctx.createGain(), limit = ctx.createDynamicsCompressor(), wet = ctx.createGain(), room = ctx.createConvolver();
  const n = Math.floor(ctx.sampleRate * 2.4), ir = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
  room.buffer = ir; wet.gain.value = 0.5; out.gain.value = 1.1;
  out.connect(limit); out.connect(room); room.connect(wet); wet.connect(limit); limit.connect(ctx.destination);
  const ring = (hz, level = 1, pan = 0, at = ctx.currentTime) => {
    const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.8, Math.min(0.8, pan)); p.connect(out);
    for (const [r, a, len] of PARTIALS) for (const beat of [-0.6, 0.6]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = hz * r + beat;
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(a * level * 0.09, at + 0.006); g.gain.exponentialRampToValueAtTime(1e-4, at + len);
      o.connect(g); g.connect(p); o.start(at); o.stop(at + len + 0.05);
    }
  };
  return {
    ctx,
    letter: (i, level, pan, at) => ring(HZ[NAME[i]], level, pan, at),
    // quieter, lower glasses for shapes that change further down the page
    step: (i) => ring(HZ[NAME[i % 7]] / 2, 0.55),
  };
}
