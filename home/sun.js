// Where the sun stands over a place: elevation in degrees and hour angle in radians (0 at solar noon).
export function sun(ms, lat, lon) {
  const rad = Math.PI / 180, LAT = lat * rad, n = ms / 864e5 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * n) * rad, q = 280.459 + 0.98564736 * n;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
  const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L));
  const sidereal = (280.46061837 + 360.98564736629 * n + lon) * rad, H = Math.atan2(Math.sin(sidereal - ra), Math.cos(sidereal - ra));
  return { up: Math.asin(Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H)) / rad, hour: H };
}
export const clock = (ms) => { const d = new Date(ms); return [d.getHours(), d.getMinutes()].map((n) => String(n).padStart(2, "0")).join(":"); };
