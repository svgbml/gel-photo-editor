'use strict';
// Only for the tests, not part of the tool.
// A gel of which it is known what went wrong in each lane.
module.exports = function wrongGel(dark, seed = 5) {
  const w = 1000, h = 700, grey = new Float32Array(w * h), rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647, xs = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => (75 + k * 120) / w), soft = (d, r, s) => 1 / (1 + Math.exp((Math.abs(d) - r) / s));
  const put = (k, y, high, a) => { for (let j = 0; j < h; j++) for (let i = -60; i < 60; i++) grey[j * w + 75 + k * 120 + i] += a * soft(j - y, high, 2) * soft(i, 40, 2.5); };
  for (const y of [150, 220, 300, 400, 520]) put(0, y, 4, 0.4); // ladder
  for (let k = 0; k < 8; k++) put(k, 40, 9, 0.1); // the wells themselves shine a little
  put(1, 300, 5, 0.5); put(2, 300, 32, 0.6); put(3, 330, 180, 0.28); put(3, 300, 5, 0.3); // good, overloaded, smear
  put(4, 40, 8, 0.6); put(4, 300, 5, 0.25); put(6, 300, 5, 0.35); put(7, 260, 5, 0.45); put(7, 420, 5, 0.3); // stuck in the well, nothing, good, two bands
  for (let i = 0; i < grey.length; i++) { const v = 0.1 + 0.05 * (i % w) / w + grey[i] + (rnd() - 0.5) * 0.02; grey[i] = Math.min(1, dark ? 1 - v : v); }
  return { base: { w, h, grey, planes: [grey] }, xs, top: 40 / h };
};
