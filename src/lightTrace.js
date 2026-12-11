// The pin of light, set free. When the 3D build ends, the crimson pin through its plates keeps going: a line of
// characters printed down the page through the gaps between things, its head riding along with the scroll.
// It reads each project as it passes, wires in every service and plan, and ends in the closing eye.
// The line is printed on the page, so it scrolls exactly with it; only the head is drawn on the screen.
// Homepage only (Home.jsx).
import { light } from "./light";
import { place } from "./closingEye";
import { RAMP, GLYPHS, DOT, DASH, EQUALS, PLUS, STAR, cells as trace, find, along } from "./lightPath";
const AT = 0.6; // the head rides this far down the screen
const BEND = 3; // corners are cut at 45°, this many cells long
const PAD = 6; // css px of glow around each printed glyph
const GROW = 3; // branches grow this many times faster than the head travels
const AHEAD = 640; // px of route printed faintly ahead of the head

// Ink: crimson in six strengths, white-hot twice, then two faint ash for the route ahead
const CRIMSON = 0;
const HOT = 6;
const GHOST = 8;
const INK = [
  ...[0.2, 0.34, 0.48, 0.64, 0.8, 1].map((a) => [`rgba(236,36,64,${a})`, `rgba(236,36,64,${0.8 * a})`]),
  ["rgba(255,214,206,0.85)", "rgba(236,36,64,0.9)"],
  ["#fff", "#ec2440"],
  ["rgba(169,166,170,0.16)"],
  ["rgba(169,166,170,0.34)"],
];
// Reprinting the work: opaque cells, bone in four strengths, then crimson where the scan has just been
const PRINT = [0.3, 0.5, 0.72, 0.95].map((a) => [`rgba(238,237,232,${a})`]).concat([["rgba(236,36,64,0.85)"], ["#ff5a6e"]]);

const hash = (i, j, t) => {
  const s = Math.sin(i * 12.9898 + j * 78.233 + t * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

// Every glyph in every style, drawn once, each in a whole number of device pixels so cells never seam
function sheet(styles, cw, ch, dpr, pad, ground) {
  const w = Math.ceil((cw + pad * 2) * dpr);
  const h = Math.ceil((ch + pad * 2) * dpr);
  const canvas = document.createElement("canvas");
  canvas.width = GLYPHS.length * w;
  canvas.height = styles.length * h;
  const a = canvas.getContext("2d");
  a.font = `${ground ? ch - 2 : ch + 1}px ui-monospace, Menlo, Consolas, monospace`; // the line's bars just touch
  a.textBaseline = "top";
  styles.forEach(([fill, glow], k) => {
    for (let g = 0; g < GLYPHS.length; g++) {
      a.setTransform(1, 0, 0, 1, 0, 0);
      a.shadowColor = "transparent";
      if (ground) {
        a.fillStyle = "#000";
        a.fillRect(g * w, k * h, w, h);
      }
      a.setTransform(dpr, 0, 0, dpr, g * w, k * h);
      a.shadowColor = glow || "transparent";
      a.shadowBlur = glow ? 6 * dpr : 0;
      a.fillStyle = fill;
      a.fillText(GLYPHS[g], pad, pad);
    }
  });
  return { canvas, w, h };
}

function haloSprite() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const a = c.getContext("2d");
  const g = a.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(236,36,64,0.6)");
  g.addColorStop(0.25, "rgba(236,36,64,0.2)");
  g.addColorStop(1, "rgba(236,36,64,0)");
  a.fillStyle = g;
  a.fillRect(0, 0, 128, 128);
  return c;
}

// How bright each cell of a picture is, on the same character grid, as the picture is shown on screen.
// The picture is shrunk to that grid off the main thread, so reading it never stalls a scroll.
async function sample(img, cw, ch) {
  try {
    await img.decode();
    const box = img.getBoundingClientRect();
    const sw = Math.ceil(box.width / cw);
    const sh = Math.ceil(box.height / ch);
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    // a cover-fitted picture (the phone) shows only its top middle
    const k = getComputedStyle(img).objectFit === "cover" ? Math.max(box.width / nw, box.height / nh) : box.width / nw;
    const bitmap = await createImageBitmap(img, (nw - box.width / k) / 2, 0, box.width / k, box.height / k, { resizeWidth: sw, resizeHeight: sh, resizeQuality: "high" });
    const c = document.createElement("canvas");
    c.width = sw;
    c.height = sh;
    const a = c.getContext("2d", { willReadFrequently: true });
    a.drawImage(bitmap, 0, 0, sw, sh);
    bitmap.close();
    const d = a.getImageData(0, 0, sw, sh).data;
    const lum = new Float32Array(sw * sh);
    for (let i = 0; i < lum.length; i++) lum[i] = Math.sqrt((0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255);
    return { lum, sw, sh };
  } catch {
    return null; // not loaded, or from another origin: that picture just isn't reprinted
  }
}

const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 3000 }) : setTimeout(fn, 300));

export default function lightTrace() {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const layer = document.createElement("div");
  const head = document.createElement("canvas");
  layer.className = "light-layer";
  head.className = "light-head";
  layer.setAttribute("aria-hidden", "true");
  head.setAttribute("aria-hidden", "true");
  document.body.append(layer, head);
  const hx = head.getContext("2d");
  const halo = haloSprite();
  const sparks = [];
  let cw = 5;
  let ch = 9;
  let dpr = 1;
  let ink = null;
  let print = null;
  let route = null;
  let stale = true;
  let drawnFor; // the light.pin the route was drawn from
  let s = 0; // how far the head is along the route, in px
  let v = 0; // how fast it's travelling, px/s
  let fade = 1; // falls to 0 once the eye has it
  let spawn = 0;
  let last = 0;
  let raf = 0;
  let dead = false;
  let wide = true; // side-by-side layout; narrow screens run the line down the margin
  let home = -1e9; // when the light reached the eye

  const C = (x) => Math.floor(x / cw);
  const R = (y) => Math.floor(y / ch);
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { l: r.left + scrollX, t: r.top + scrollY, r: r.right + scrollX, b: r.bottom + scrollY };
  };
  const put = (g, sh, gi, k, x, y) => g.drawImage(sh.canvas, gi * sh.w, k * sh.h, sh.w, sh.h, Math.round(x * dpr), Math.round(y * dpr), sh.w, sh.h);

  function point(d) {
    const { main } = route;
    const i = find(main, Math.max(d, 0));
    const a = main[i];
    const b = main[Math.min(i + 1, main.length - 1)];
    const f = b.s > a.s ? Math.min((d - a.s) / (b.s - a.s), 1) : 0;
    return [(a.c + (b.c - a.c) * f + 0.5) * cw, (a.r + (b.r - a.r) * f + 0.5) * ch];
  }

  // The route, from the model's pin to the eye, through the gaps in this page's layout
  function plot() {
    const q = (sel) => document.querySelector(sel);
    const build = q(".build");
    const stage = q(".build-stage");
    const work = q("#work .heading");
    const list = q(".service-list");
    const prices = q("#investment .heading");
    const billing = q("#investment .billing");
    const panel = q("#investment .pricing-panel:not([hidden])");
    const faq = q("#questions .faq-list");
    const contact = q("#contact");
    if (!build || !stage || !work || !list || !prices || !billing || !panel || !faq || !contact) return null;
    const mid = (a, b) => (a + b) / 2;
    const gapOf = (el) => parseFloat(getComputedStyle(el).columnGap) || 0;
    const gate = box(build).b - innerHeight; // the stage lets go of the model here
    const pin = light.pin || { x: stage.clientWidth * (wide ? 0.72 : 0.5), y: stage.clientHeight * (wide ? 0.62 : 0.4) };
    const ct = box(contact);
    const [ex, ey] = place(contact.clientWidth, contact.clientHeight);

    const pts = [[C(pin.x), R(gate + pin.y)]];
    const cur = () => pts[pts.length - 1];
    const down = (y) => {
      const [c, r] = cur();
      if (R(y) > r) pts.push([c, R(y)]);
    };
    // Down to row y, across to column x, then on down; both corners cut at 45°
    const jog = (x, y) => {
      const [c, r] = cur();
      const dc = C(x) - c;
      if (!dc) return down(y);
      const k = Math.min(BEND, Math.floor(Math.abs(dc) / 2));
      const row = Math.max(R(y), r + k);
      const sg = Math.sign(dc);
      pts.push([c, row - k], [c + sg * k, row], [C(x) - sg * k, row], [C(x), row + k]);
    };
    // A branch from here to a plan's top-left crop mark
    const branch = (el) => {
      const [c, r] = cur();
      const b = box(el);
      const x = C(b.l + 17);
      const sg = Math.sign(x - c) || 1;
      const k = Math.min(BEND, Math.abs(x - c));
      return { r, el, pts: [[c, r], [x - sg * k, r], [x, r + k], [x, Math.max(R(b.t + 10), r + k)]] };
    };

    const cards = [...panel.querySelectorAll(".plan, .partner-lead")];
    const forks = [];
    if (wide) {
      // first across, between the model and the chapter links at the foot of the stage
      const nav = q(".build-timeline");
      const navTop = nav?.offsetParent ? gate + nav.getBoundingClientRect().top - stage.getBoundingClientRect().top : box(build).b;
      jog(box(work.querySelector("p")).l - gapOf(work) / 2, Math.max(gate + pin.y + 4 * ch, navTop - 4 * ch));
      let above = box(work).b;
      for (const f of document.querySelectorAll("#work .feature")) {
        const m = box(f.querySelector(".feature-media"));
        const c = box(f.querySelector(".feature-copy"));
        jog(m.l < c.l ? mid(m.r, c.l) : mid(c.r, m.l), mid(above, box(f).t));
        above = box(f).b;
      }
      const lb = box(list);
      jog(lb.l - gapOf(list.parentElement) / 2, mid(above, box(list.closest("section")).t));
      jog(box(prices.querySelector("p")).l - gapOf(prices) / 2, mid(lb.b, box(prices.closest("section")).t));
      // down between the plans, in the gap nearest the eye, branching out to every plan on the way
      const cols = [...panel.firstElementChild.children].map(box);
      const gaps = cols.slice(1).map((b, i) => mid(cols[i].r, b.l));
      const eyeX = ct.l + ex;
      jog(gaps.reduce((a, x) => (Math.abs(x - eyeX) < Math.abs(a - eyeX) ? x : a), gaps[0] ?? eyeX), mid(box(prices).b, box(billing).t));
      down(mid(box(billing).b, cols[0].t));
      for (const el of cards) forks.push(branch(el));
      // down the gutter beside the questions
      jog(box(faq).l - gapOf(faq.parentElement) / 2, mid(box(panel).b, box(faq.closest("section")).t));
    } else {
      // narrow: down the left margin, clear of the copy
      const finale = q(".build-finale .container");
      jog(parseFloat(getComputedStyle(work.parentElement).paddingLeft) / 2, Math.min(gate + pin.y + 4 * ch, finale ? box(finale).t - 2 * ch : Infinity));
      for (const el of cards) {
        down(box(el).t - 3 * ch);
        forks.push(branch(el));
      }
    }
    // out under the questions and into the eye; on narrow screens the eye is behind the heading, so stop above it
    jog(ct.l + ex, mid(box(faq).b, ct.t));
    down(wide ? ct.t + ey : mid(ct.t, box(contact.querySelector("h2")).t));

    const main = trace(pts, cw, ch);
    const line = { main, ys: Float64Array.from(main, (c) => (c.r + 0.5) * ch) };
    // Where something branches off, the line gets a knot
    const knot = (at) => {
      const cell = main[find(main, at)];
      cell.g = PLUS;
      return (cell.c + 0.5) * cw;
    };
    const marks = [...list.children, ...faq.children].map((el) => {
      const y = box(el).t;
      const at = along(line, y);
      return { at, el, x: knot(at), y, on: false };
    });
    const branches = forks.map(({ r, el, pts: bp }) => {
      const at = along(line, (r + 0.5) * ch);
      knot(at);
      const cs = trace(bp, cw, ch).slice(1); // its first cell is the junction, already on the line
      const end = bp[bp.length - 1];
      return { at, el, cells: cs, len: cs.length ? cs[cs.length - 1].s : 0, x: (end[0] + 0.5) * cw, y: (end[1] + 0.5) * ch, on: false };
    });
    const scans = [...document.querySelectorAll("#work .device-screen img")].map((img) => ({
      img,
      clip: img.parentElement,
      avoid: (img.closest(".device--desktop") && img.closest(".devices")?.querySelector(".device--phone")) || null,
      data: null,
      drawn: false,
    }));
    return { ...line, len: main[main.length - 1].s, gate, marks, branches, scans, contact };
  }

  // One canvas per straight run, placed on the page, so the line scrolls exactly with everything else
  function strips(line, at, grow) {
    const out = [];
    let run = [];
    const flush = () => {
      let [c0, r0, c1, r1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const { c, r } of run) [c0, r0, c1, r1] = [Math.min(c0, c), Math.min(r0, r), Math.max(c1, c), Math.max(r1, r)];
      const w = (c1 - c0 + 1) * cw + PAD * 2;
      const h = (r1 - r0 + 1) * ch + PAD * 2;
      const el = document.createElement("canvas");
      el.width = Math.ceil(w * dpr);
      el.height = Math.ceil(h * dpr);
      el.style.cssText = `left:${c0 * cw - PAD}px;top:${r0 * ch - PAD}px;width:${w}px;height:${h}px`;
      layer.append(el);
      out.push({ el, ctx: el.getContext("2d"), cells: run, c0, r0, top: r0 * ch - PAD, bottom: r0 * ch - PAD + h, at, grow });
      run = [];
    };
    for (const cell of line) {
      const prev = run[run.length - 1];
      if (prev && (run.length >= 80 || (cell.g !== prev.g && cell.g !== PLUS && prev.g !== PLUS))) flush();
      run.push(cell);
    }
    if (run.length) flush();
    return out;
  }

  function relay() {
    stale = false;
    drawnFor = light.pin;
    wide = innerWidth > 960;
    cw = innerWidth < 700 ? 4 : 5;
    ch = Math.round(cw * 1.75);
    dpr = Math.min(2, devicePixelRatio || 1);
    ink = sheet(INK, cw, ch, dpr, PAD, false);
    print = sheet(PRINT, cw, ch, dpr, 0, true);
    head.width = Math.round(innerWidth * dpr);
    head.height = Math.round(innerHeight * dpr);
    for (const x of route ? [...route.marks, ...route.branches] : []) x.el.classList.remove("is-lit");
    route?.contact.removeAttribute("data-lit");
    light.arrived = false;
    layer.replaceChildren();
    route = plot();
    if (!route) return;
    route.strips = [...strips(route.main, 0, 1), ...route.branches.flatMap((b) => strips(b.cells, b.at, GROW))];
    for (const sc of route.scans) {
      sc.el = document.createElement("canvas");
      sc.ctx = sc.el.getContext("2d");
      sc.el.style.borderRadius = getComputedStyle(sc.clip).borderRadius;
      layer.append(sc.el);
      idle(() => sample(sc.img, cw, ch).then((data) => (sc.data = data)));
    }
  }

  function paint(st, t) {
    const reach = (s - st.at) * st.grow;
    const ghost = !st.at && s > 0.5 && !still;
    const g = st.ctx;
    g.clearRect(0, 0, st.el.width, st.el.height);
    if (reach <= 0 && !ghost) return;
    const tq = Math.floor(t / 80);
    for (const cell of st.cells) {
      const age = reach - cell.s;
      let k;
      if (age >= 0) {
        if (!st.at && age < 36 && fade > 0.5) k = age < 14 ? HOT + 1 : HOT; // white-hot just behind the head
        else {
          const ph = (((cell.s - t * 0.9) % 640) + 640) % 640; // current running down the line toward the head
          const back = Math.abs(cell.s - (route.len - (t - home) * 2.4)); // once the eye has it, a surge runs back up
          const pulse = still ? 0 : (ph < 56 ? 0.5 - ph / 112 : 0) + (!st.at && back < 90 ? 0.7 - back / 130 : 0);
          const b = 0.42 + 0.6 * Math.exp(-age / 700) + pulse + (hash(cell.c, cell.r, tq) - 0.5) * 0.14;
          k = CRIMSON + Math.max(0, Math.min(5, Math.floor(b * 6)));
        }
      } else if (ghost && -age < AHEAD && cell.i % 2 === 0) k = -age < AHEAD / 3 ? GHOST + 1 : GHOST;
      else continue;
      put(g, ink, cell.g, k, (cell.c - st.c0) * cw, (cell.r - st.r0) * ch);
    }
  }

  // The project beside the head is reprinted in characters, in a band trailing the scan line
  function scan(sc, y) {
    const clip = sc.clip.getBoundingClientRect();
    const band = Math.min(200, clip.height * 0.42);
    const on = !still && s > 0.5 && fade > 0.5 && y > clip.top - ch && y - band < clip.bottom && clip.bottom > 0 && clip.top < innerHeight;
    if (!on || !sc.data) {
      if (sc.drawn) sc.ctx.clearRect(0, 0, sc.el.width, sc.el.height);
      sc.drawn = false;
      return null;
    }
    const w = Math.ceil(clip.width * dpr);
    const h = Math.ceil(clip.height * dpr);
    if (sc.el.width !== w || sc.el.height !== h) {
      sc.el.width = w;
      sc.el.height = h;
      sc.el.style.width = clip.width + "px";
      sc.el.style.height = clip.height + "px";
    }
    sc.el.style.transform = `translate(${clip.left + scrollX}px, ${clip.top + scrollY}px)`; // the phone drifts as you scroll
    const g = sc.ctx;
    g.clearRect(0, 0, w, h);
    const img = sc.img.getBoundingClientRect();
    const av = sc.avoid?.getBoundingClientRect();
    const { lum, sw, sh } = sc.data;
    const i0 = Math.max(0, Math.floor((clip.left - img.left) / cw));
    const i1 = Math.min(sw - 1, Math.ceil((clip.right - img.left) / cw));
    const j0 = Math.max(0, Math.floor((Math.max(clip.top, y - band) - img.top) / ch));
    const j1 = Math.min(sh - 1, Math.floor((Math.min(clip.bottom, y) - img.top) / ch));
    for (let j = j0; j <= j1; j++) {
      const cy = img.top + j * ch;
      const age = (y - cy - ch / 2) / band;
      for (let i = i0; i <= i1; i++) {
        const cx = img.left + i * cw;
        if (av && cx + cw / 2 > av.left && cx + cw / 2 < av.right && cy + ch / 2 > av.top && cy + ch / 2 < av.bottom) continue;
        if (age > 0.25 && hash(Math.floor(i / 6), j, 0.5) < (age - 0.25) * 1.5) continue; // tearing back into the picture
        const L = lum[j * sw + i];
        put(g, print, Math.round(L * (RAMP.length - 1)), age < 0.12 ? (L > 0.5 ? 5 : 4) : Math.min(3, Math.floor(L * 4)), cx - clip.left, cy - clip.top);
      }
    }
    sc.drawn = true;
    if (y > clip.bottom) return null;
    const row = R(y + scrollY) * ch - scrollY; // the scan line, level with the head
    for (let x = 0; x < clip.width; x += cw) put(g, ink, EQUALS, HOT, x - PAD, row - clip.top - PAD);
    return { left: clip.left, right: clip.right, row };
  }

  function burst(x, y, n, power) {
    if (still) return;
    for (let i = 0; i < n && sparks.length < 240; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (50 + Math.random() * 240) * power;
      sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 140 * power, t: 0, life: 0.3 + Math.random() * 0.6 });
    }
  }

  function drawHead(px, py, dir, now, dt, link) {
    hx.setTransform(1, 0, 0, 1, 0, 0);
    hx.clearRect(0, 0, head.width, head.height);
    const flare = Math.min(1, Math.abs(v) / 2400);
    if (s > 0.5 && fade > 0.02) {
      const x = px - scrollX;
      const y = py - scrollY;
      const r = (wide ? 150 + 70 * flare : 70 + 40 * flare) * (1 + 0.06 * Math.sin(now / 160));
      hx.globalAlpha = fade * (0.85 + 0.15 * flare);
      hx.drawImage(halo, (x - r) * dpr, (y - r) * dpr, 2 * r * dpr, 2 * r * dpr);
      hx.globalAlpha = 1;
      // a flare across it, like light through a lens (not in a narrow margin, where it would cross the copy)
      const reach = wide ? (44 + 140 * flare) * fade : 0;
      for (let col = C(px - reach); col <= C(px + reach); col++) {
        const f = 1 - Math.abs((col + 0.5) * cw - px) / reach;
        if (f > 0) put(hx, ink, f > 0.6 ? EQUALS : DASH, f > 0.85 ? HOT : CRIMSON + Math.min(5, Math.floor(f * 6)), col * cw - scrollX - PAD, R(py) * ch - scrollY - PAD);
      }
      // a knot of characters, stretched along its travel when it moves fast
      let rx = cw * (wide ? 5 : 2.5) * (1 + 0.08 * Math.sin(now / 130)) * fade;
      let ry = ch * (wide ? 2.8 : 2) * (1 + 0.08 * Math.cos(now / 150)) * fade;
      if (Math.abs(dir[0]) > Math.abs(dir[1])) rx *= 1 + 1.6 * flare;
      else ry *= 1 + 1.6 * flare;
      const tq = Math.floor(now / 70);
      for (let row = R(py - ry); row <= R(py + ry); row++) {
        for (let col = C(px - rx); col <= C(px + rx); col++) {
          const d = Math.hypot(((col + 0.5) * cw - px) / rx, ((row + 0.5) * ch - py) / ry);
          if (d >= 1) continue;
          const b = (1 - d) ** 0.6 * (0.7 + 0.6 * hash(col, row, tq));
          const gi = Math.min(RAMP.length - 1, Math.round(b * (RAMP.length - 1)));
          if (gi) put(hx, ink, gi, d < 0.3 ? HOT + 1 : d < 0.55 ? HOT : CRIMSON + Math.min(5, Math.floor(b * 7)), col * cw - scrollX - PAD, row * ch - scrollY - PAD);
        }
      }
      // reaching across to the screen it's reading
      if (link && (x < link.left || x > link.right)) {
        const [from, to] = x < link.left ? [x + rx, link.left] : [link.right, x - rx];
        for (let col = C(from + scrollX) + 1; col * cw - scrollX < to; col++) put(hx, ink, DASH, HOT, col * cw - scrollX - PAD, link.row - PAD);
      }
    }
    spawn += (s > 0.5 && fade > 0.5 ? 7 + 120 * flare : 0) * dt;
    for (; spawn >= 1; spawn--) burst(px, py, 1, 0.6 + flare);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.t += dt;
      if (p.t > p.life) {
        sparks.splice(i, 1);
        continue;
      }
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const f = 1 - p.t / p.life;
      put(hx, ink, f > 0.66 ? STAR : f > 0.33 ? PLUS : DOT, f > 0.75 ? HOT : CRIMSON + Math.min(5, Math.floor(f * 6)), C(p.x) * cw - scrollX - PAD, R(p.y) * ch - scrollY - PAD);
    }
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min((now - last) / 1000, 0.05) || 1 / 60;
    last = now;
    if (stale || drawnFor !== light.pin) relay();
    if (!route) return;
    const target = scrollY >= route.gate - 1 ? along(route, scrollY + innerHeight * AT) : 0;
    const was = s;
    s = still ? target : s + (target - s) * (1 - Math.exp(-dt / 0.07));
    if (Math.abs(target - s) < 0.3) s = target;
    v = still ? 0 : v + ((s - was) / dt - v) * 0.25;
    const [px, py] = point(s);
    const [qx, qy] = point(s - 12);
    if (was <= 0.5 && s > 0.5) burst(px, py, 40, 1.3); // the release
    const arrived = s >= route.len - 0.5;
    fade += ((arrived ? 0 : 1) - fade) * (still ? 1 : 1 - Math.exp(-dt / 0.25));
    light.on = s > 0.5;
    light.x = px - scrollX;
    light.y = py - scrollY;
    if (arrived !== light.arrived) {
      light.arrived = arrived;
      route.contact.toggleAttribute("data-lit", arrived);
      if (arrived) {
        burst(px, py, 90, 1.8);
        home = now;
      }
    }
    for (const m of route.marks) {
      const on = s >= m.at;
      if (on === m.on) continue;
      m.on = on;
      m.el.classList.toggle("is-lit", m.on);
      if (m.on) burst(m.x, m.y, 16, 0.8);
    }
    for (const b of route.branches) {
      const on = (s - b.at) * GROW >= b.len;
      if (on === b.on) continue;
      b.on = on;
      b.el.classList.toggle("is-lit", b.on);
      if (b.on) burst(b.x, b.y, 22, 1);
    }
    const t = still ? 0 : now;
    for (const st of route.strips) if (st.bottom > scrollY - 100 && st.top < scrollY + innerHeight + 100) paint(st, t);
    let link = null;
    for (const sc of route.scans) link = scan(sc, py - scrollY) || link;
    drawHead(px, py, [px - qx, py - qy], t, dt, link);
    if (!still && (s > 0.5 || sparks.length || target !== s)) raf = requestAnimationFrame(frame);
  }

  const wake = () => {
    if (!raf && !dead) raf = requestAnimationFrame(frame);
  };
  const restale = () => {
    stale = true;
    wake();
  };
  const sizes = new ResizeObserver(restale);
  sizes.observe(document.querySelector("main"));
  addEventListener("resize", restale);
  addEventListener("scroll", wake, { passive: true });
  document.fonts?.ready.then(restale);
  wake();

  return () => {
    dead = true;
    cancelAnimationFrame(raf);
    sizes.disconnect();
    removeEventListener("resize", restale);
    removeEventListener("scroll", wake);
    for (const x of route ? [...route.marks, ...route.branches] : []) x.el.classList.remove("is-lit");
    route?.contact.removeAttribute("data-lit");
    layer.remove();
    head.remove();
    Object.assign(light, { on: false, arrived: false });
  };
}
