// An eye drawn in text characters: crimson iris, bone white, black. It follows a point, wanders when left
// alone, and blinks now and then. Used by the homepage intro (eyeIntro.js) and the closing sections (closingEye.js).

const RAMP = " .,:;-=+*x#%@";
const GLYPHS = RAMP + "\\/|";
const PALETTES = ["238,237,232", "236,36,64", "128,124,136"]; // bone, crimson (--halo), ash
const LEVELS = 4;
const STYLES = PALETTES.flatMap((p) => Array.from({ length: LEVELS }, (_, k) => `rgba(${p},${0.3 + (0.7 * k) / (LEVELS - 1)})`));
const BONE = 0;
const CRIMSON = 1;
const ASH = 2;

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const hash = (i, j, t) => {
  const s = Math.sin(i * 12.9898 + j * 78.233 + t * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

// Lid edges at horizontal position u (eye spans u = -1..1); closed lids meet on a slight downward curve.
export function lids(u, open) {
  const f = Math.max(0, 1 - u * u) ** 0.85;
  return [(-0.56 * open + 0.1 * (1 - open)) * f, (0.44 * open + 0.1 * (1 - open)) * f, f];
}

// One cell: [brightness 0..1, palette, character?] — or null where whatever is behind shows through.
function shade(u, v, s, n) {
  if (0.5625 * u * u + 1.69 * v * v > 3.8) return null; // far skin always rounds to a blank glyph; skip the maths
  // The light arriving (closingEye.js): a ring of crimson runs out from the iris across the skin
  const w = s.t - s.waveAt;
  if (w < 1.3 && Math.abs(Math.hypot(u, v * 1.7) - 0.35 - w * 1.6) < 0.05) return [1.2 - w, CRIMSON];
  const [top, bot, f] = lids(u, s.open);
  const inside = Math.abs(u) < 1 && v > top && v < bot;

  if (inside) {
    if (s.revealing) return null;
    const edge = smooth(0, 0.22, Math.min(v - top, bot - v) / (0.5 * f + 0.001));
    const dx = u - s.gx * 0.3;
    const dy = v - s.gy * 0.16;
    const d = Math.hypot(dx, dy);
    const rp = 0.16 * s.pupil;
    const ri = 0.4;
    if (Math.hypot(dx + 0.1, dy + 0.12) < 0.055) return [1, BONE];
    if (d < rp) return s.flare > 0.05 ? [s.flare * (0.25 + 0.45 * n), CRIMSON] : [0, ASH]; // embers once it has the light
    if (d < ri) {
      const a = Math.atan2(dy, dx);
      const r = (d - rp) / (ri - rp);
      const fibre = 0.6 * (0.5 + 0.5 * Math.sin(a * 29 + 3 * Math.sin(a * 5 + s.t * 0.4))) + 0.4 * (0.5 + 0.5 * Math.sin(a * 61 + r * 4));
      if (fibre > 0.86 && r > 0.15 && r < 0.85) return [0.6 + 0.4 * n, BONE];
      const ring = r > 0.86 ? 0.35 : r < 0.18 ? 0.7 : 1;
      return [((0.45 + 0.55 * fibre) * ring * edge + n * 0.1) * (1 + 0.5 * s.flare), CRIMSON];
    }
    const corner = Math.atan2(v, u - Math.sign(u) * 0.95);
    if (Math.abs(u) > 0.5 && Math.abs(Math.sin(corner * 11 + d * 9 + Math.sin(v * 20))) < 0.07) return [0.55, CRIMSON];
    return [(0.62 + 0.38 * (1 - u * u)) * edge * (0.8 + 0.2 * n), BONE];
  }

  // Lashes on the upper lid, crease above it, then skin fading into black.
  if (v < top && v > top - 0.07 * f && f > 0.2 && n > 0.45) return [0.75, ASH, u < -0.25 ? "\\" : u > 0.25 ? "/" : "|"];
  if (Math.abs(v - (top - 0.2 * f * (0.6 + 0.4 * s.open))) < 0.018 && f > 0.1) return [0.4, ASH];
  const fall = Math.exp(-((u * 0.75) ** 2 + (v * 1.3) ** 2));
  const skin = 0.5 + 0.5 * Math.sin(u * 7 + Math.sin(v * 9)) * Math.sin(v * 11 - u * 3);
  return [(0.03 + 0.2 * fall) * (0.4 + 0.4 * skin + 0.4 * n), fall > 0.55 ? CRIMSON : ASH];
}

export function createEye(canvas, cell = 8) {
  const ctx = canvas.getContext("2d");
  const cw = cell;
  const ch = Math.round(cell * 1.75);
  const shift = [];
  const s = { open: 1, gx: 0, gy: 0, pupil: 1, t: 0, revealing: false, flare: 0, waveAt: -9 };
  const aim = { gx: 0, gy: 0, near: false, at: -1e9 };
  let W = 0;
  let H = 0;
  let cols = 0;
  let rows = 0;
  let dpr = 1;
  let lastR = 1;
  let nextBlink = 2500;
  let nextLook = 0;
  let atlas = null;

  function size(w, h) {
    dpr = Math.min(2, devicePixelRatio || 1);
    W = w;
    H = h;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    cols = Math.ceil(W / cw);
    rows = Math.ceil(H / ch);
    shift.length = rows;
    shift.fill(0);
    // Every glyph in every colour, drawn once; frames copy from here, which is far cheaper than fillText.
    atlas = document.createElement("canvas");
    atlas.width = Math.ceil(GLYPHS.length * cw * dpr);
    atlas.height = Math.ceil(STYLES.length * ch * dpr);
    const a = atlas.getContext("2d");
    a.scale(dpr, dpr);
    a.font = `${ch - 2}px ui-monospace, Menlo, Consolas, monospace`;
    a.textBaseline = "top";
    STYLES.forEach((st, k) => {
      a.fillStyle = st;
      for (let g = 0; g < GLYPHS.length; g++) a.fillText(GLYPHS[g], g * cw, k * ch);
    });
  }

  // Point the eye at (x, y), in pixels from the eye's centre.
  function look(x, y, now) {
    aim.gx = clamp(x / (W * 0.45), -1, 1);
    aim.gy = clamp(y / (H * 0.45), -1, 1);
    aim.near = Math.hypot(x, y) < lastR * 0.6;
    aim.at = now;
  }

  // Gaze, pupil, wandering and (unless the caller is moving the lids) idle blinks.
  function live(now, ownLids = false) {
    s.t = now / 1000;
    if (now - aim.at > 2500 && now > nextLook) {
      aim.gx = Math.random() * 1.6 - 0.8;
      aim.gy = Math.random() * 1.2 - 0.6;
      aim.near = false;
      nextLook = now + 900 + Math.random() * 1800;
    }
    if (!ownLids && now > nextBlink) {
      const b = (now - nextBlink) / 240;
      s.open = b < 1 ? 1 - Math.sin(Math.PI * b) : 1;
      if (b >= 1) nextBlink = now + 3000 + Math.random() * 3500;
    }
    s.gx += (aim.gx - s.gx) * 0.12;
    s.gy += (aim.gy - s.gy) * 0.12;
    s.pupil += ((aim.near || ownLids ? 1.3 : 1) + 0.4 * s.flare - s.pupil) * 0.08;
  }

  function draw(R, cx = W / 2, cy = H / 2, glitch = 0.015) {
    lastR = R;
    const tq = Math.floor(s.t * 12); // grain changes 12 times a second, like a photocopier, not every frame
    for (let j = 0; j < rows; j++) {
      shift[j] = Math.random() < glitch ? Math.round((Math.random() - 0.5) * 10) : Math.round(shift[j] * 0.7);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    if (s.revealing) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      for (let k = 0; k <= 60; k++) ctx.lineTo(cx + (k / 30 - 1) * R, cy + lids(k / 30 - 1, s.open)[0] * R);
      for (let k = 60; k >= 0; k--) ctx.lineTo(cx + (k / 30 - 1) * R, cy + lids(k / 30 - 1, s.open)[1] * R);
      ctx.fill();
      ctx.globalCompositeOperation = "source-over";
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const gw = cw * dpr;
    const gh = ch * dpr;
    for (let j = 0; j < rows; j++) {
      const y = j * ch;
      const v = (y + ch / 2 - cy) / R;
      for (let i = 0; i < cols; i++) {
        const x = (i + shift[j]) * cw;
        const cell = shade((x + cw / 2 - cx) / R, v, s, hash(i, j, tq));
        if (!cell) continue;
        const lum = clamp(cell[0], 0, 1);
        const g = cell[2] ? GLYPHS.indexOf(cell[2]) : Math.round(lum * (RAMP.length - 1));
        if (g === 0) continue;
        const k = cell[1] * LEVELS + Math.min(LEVELS - 1, Math.floor(lum * LEVELS));
        ctx.drawImage(atlas, g * gw, k * gh, gw, gh, i * gw, j * gh, gw, gh);
      }
    }
  }

  return { s, size, look, live, draw };
}
