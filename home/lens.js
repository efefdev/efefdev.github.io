// Chromium can bend the backdrop through an SVG displacement map shaped like the pill's bevel; others keep the frosted pill.
export function bend(nav) {
  if (!navigator.userAgentData?.brands?.some((b) => b.brand === "Chromium")) return;
  const lensify = () => {
    const w = nav.offsetWidth, h = nav.offsetHeight, c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d"), im = x.createImageData(w, h), r = h / 2;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const X = i + 0.5, Y = j + 0.5, dx = X - Math.min(w - r, Math.max(r, X)), dy = Y - r, l = Math.hypot(dx, dy) || 1;
      const f = Math.min(1, Math.max(0, (l - r * 0.35) / (r * 0.65))) ** 2, o = (j * w + i) * 4;
      im.data[o] = 128 - dx / l * f * 127; im.data[o + 1] = 128 - dy / l * f * 127; im.data[o + 2] = 128; im.data[o + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    document.getElementById("lens-defs")?.remove();
    document.body.insertAdjacentHTML("beforeend", `<svg id="lens-defs" width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="lens" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feImage href="${c.toDataURL()}" width="${w}" height="${h}" result="m"/><feDisplacementMap in="b" in2="m" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`);
    nav.style.backdropFilter = "url(#lens)";
  };
  document.fonts.ready.then(lensify); addEventListener("resize", lensify);
}
