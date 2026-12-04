// Homepage intro: the eye. Click or tap it, it blinks, and opens onto the site.
// index.html decides whether to show it (see the inline script there); main.jsx loads this file only then.
import { createEye, smooth } from "./asciiEye";

const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);

export default function eyeIntro() {
  const html = document.documentElement;
  const root = document.getElementById("root");
  const touch = matchMedia("(pointer: coarse)").matches;
  const layer = document.createElement("button");
  layer.type = "button";
  layer.className = "eye-intro-layer";
  layer.setAttribute("aria-label", "Enter MNGM Studios");
  layer.innerHTML = `<canvas aria-hidden="true"></canvas><span class="eye-intro-brand" aria-hidden="true">MNGM Studios</span><span class="eye-intro-hint" aria-hidden="true">${
    touch ? "Tap the eye to enter" : "Click the eye to enter <kbd>Esc</kbd> skips"
  }</span>`;
  document.body.append(layer);
  html.classList.add("eye-live");
  root.inert = true;
  layer.focus({ preventScroll: true });

  const canvas = layer.querySelector("canvas");
  const eye = createEye(canvas, innerWidth < 700 ? 6 : 8);
  let phase = "idle";
  let phaseAt = 0;
  let raf = 0;

  // Phones: wide almond across a narrow screen. Desktop: a third of the width.
  const radius = () => (innerWidth < 700 ? Math.min(innerWidth * 0.44, innerHeight * 0.3) : Math.min(innerWidth * 0.3, innerHeight * 0.62));
  const size = () => eye.size(innerWidth, innerHeight);

  function frame(now) {
    const p = now - phaseAt;
    let scale = 1;
    let glitch = 0.015;
    if (phase === "close") {
      eye.s.open = 1 - easeInOut(Math.min(1, p / 170));
      glitch = p > 170 ? 0.25 : 0.05;
      if (p > 430) {
        phase = "reveal";
        phaseAt = now;
      }
    } else if (phase === "reveal") {
      const q = Math.min(1, p / 1250);
      eye.s.revealing = true;
      eye.s.open = easeInOut(Math.min(1, q * 1.6));
      scale = 1 + 7 * q ** 2.4;
      canvas.style.opacity = String(1 - smooth(0.8, 1, q));
      if (q >= 1) return finish();
    }
    eye.live(now, phase !== "idle");
    eye.draw(radius() * scale, innerWidth / 2, innerHeight / 2, glitch);
    raf = requestAnimationFrame(frame);
  }

  function enter() {
    if (phase !== "idle") return;
    phase = "close";
    phaseAt = performance.now();
    layer.classList.add("is-entering");
  }

  function finish() {
    cancelAnimationFrame(raf);
    removeEventListener("resize", size);
    removeEventListener("pointermove", look);
    removeEventListener("keydown", key);
    layer.remove();
    html.classList.remove("eye-intro", "eye-live");
    root.inert = false;
    try {
      sessionStorage.mngmEye = "1";
    } catch {
      // private mode: the intro may show again next visit, which is harmless
    }
  }

  function look(e) {
    eye.look(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2, performance.now());
  }

  function key(e) {
    if (e.key === "Escape") finish();
  }

  size();
  addEventListener("resize", size);
  addEventListener("pointermove", look); // on phones, dragging a finger moves the gaze; a tap enters
  addEventListener("keydown", key);
  layer.addEventListener("click", enter);
  raf = requestAnimationFrame(frame);
}
