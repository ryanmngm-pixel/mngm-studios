// The light's line (lightTrace.js) as cells on the character grid. Plain geometry, no DOM: test/light.test.js.
export const RAMP = " .,:;-=+*x#%@";
export const GLYPHS = RAMP + "|\\/";
export const [DOT, DASH, EQUALS, PLUS, STAR, BAR, BACK, FORE] = [...".-=+*|\\/"].map((g) => GLYPHS.indexOf(g));

// Corner points to cells, each with its glyph and its distance along the line
export function cells(pts, cw, ch) {
  const out = [{ c: pts[0][0], r: pts[0][1], g: BAR, s: 0, i: 0 }];
  let d = 0;
  for (let k = 1; k < pts.length; k++) {
    const [c0, r0] = pts[k - 1];
    const [c1, r1] = pts[k];
    const n = Math.max(Math.abs(c1 - c0), Math.abs(r1 - r0));
    if (!n) continue;
    const g = c1 === c0 ? BAR : r1 === r0 ? DASH : c1 > c0 === r1 > r0 ? BACK : FORE;
    const step = Math.hypot((c1 - c0) * cw, (r1 - r0) * ch) / n;
    for (let j = 1; j <= n; j++) {
      d += step;
      out.push({ c: c0 + Math.round(((c1 - c0) * j) / n), r: r0 + Math.round(((r1 - r0) * j) / n), g, s: d, i: out.length });
    }
  }
  return out;
}

// Index of the last cell at or before distance d
export function find(line, d) {
  let lo = 0;
  let hi = line.length - 1;
  if (d >= line[hi].s) return hi;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (line[m].s <= d) lo = m;
    else hi = m;
  }
  return lo;
}

// How far along the line it reaches down to page height y (it only ever runs down or across)
export function along({ main, ys }, y) {
  let lo = 0;
  let hi = ys.length - 1;
  if (y < ys[0]) return 0;
  if (y >= ys[hi]) return main[hi].s;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (ys[m] <= y) lo = m;
    else hi = m;
  }
  return main[lo].s + ((main[hi].s - main[lo].s) * (y - ys[lo])) / (ys[hi] - ys[lo]);
}
