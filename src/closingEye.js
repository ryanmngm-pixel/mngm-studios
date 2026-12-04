// The eye again, behind each closing call to action: it watches the pointer, wanders, blinks.
// Draws only while the section is on screen; with reduced motion it draws once and holds still.
import { createEye } from "./asciiEye";

export default function closingEye(canvas) {
  const section = canvas.parentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const eye = createEye(canvas, innerWidth < 700 ? 4 : 5);
  let raf = 0;
  let visible = false;
  let W = 0;
  let H = 0;

  // Wide screens: to the right of the heading. Narrow: centred behind the copy (dimmed in CSS).
  const place = () => (W < 700 ? [W / 2, H * 0.42, Math.min(W * 0.42, H * 0.36)] : [W * 0.72, H * 0.4, Math.min(W * 0.2, H * 0.42)]);

  function frame(now) {
    eye.live(now);
    const [cx, cy, R] = place();
    eye.draw(R, cx, cy);
    raf = visible && !still ? requestAnimationFrame(frame) : 0;
  }

  function look(e) {
    const r = canvas.getBoundingClientRect();
    const [cx, cy] = place();
    eye.look(e.clientX - r.left - cx, e.clientY - r.top - cy, performance.now());
  }

  const resize = new ResizeObserver(() => {
    W = section.clientWidth;
    H = section.clientHeight;
    eye.size(W, H);
    if (!raf) frame(performance.now());
  });
  const seen = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf && !still) raf = requestAnimationFrame(frame);
  });
  resize.observe(section);
  seen.observe(section);
  addEventListener("pointermove", look, { passive: true });

  return () => {
    cancelAnimationFrame(raf);
    resize.disconnect();
    seen.disconnect();
    removeEventListener("pointermove", look);
  };
}
