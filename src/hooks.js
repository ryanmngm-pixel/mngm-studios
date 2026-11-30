import { useEffect, useSyncExternalStore } from "react";

/* Media query as state. The server, and the first client render, see `false`. */
export function useMedia(query) {
  return useSyncExternalStore(
    (notify) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", notify);
      return () => media.removeEventListener("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/*
  Reveals [data-reveal] elements as they enter. Only elements already below the
  fold are hidden, and only by script, so content never depends on it.
*/
export function useReveals() {
  useEffect(() => {
    if (still()) return;
    const items = [...document.querySelectorAll("[data-reveal]")].filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight * 0.9
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) {
          if (!isIntersecting) continue;
          target.classList.remove("is-waiting");
          observer.unobserve(target);
        }
      },
      { rootMargin: "0px 0px -8% 0px" }
    );
    for (const el of items) {
      el.classList.add("is-waiting");
      observer.observe(el);
    }
    return () => {
      observer.disconnect();
      for (const el of items) el.classList.remove("is-waiting");
    };
  }, []);
}

/* Writes an element's progress through the viewport (0..1) to --p while visible. */
export function useScrollProgress(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || still()) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top, height } = el.getBoundingClientRect();
      const p = (window.innerHeight - top) / (window.innerHeight + height);
      el.style.setProperty("--p", Math.min(Math.max(p, 0), 1).toFixed(4));
    };
    const queue = () => (frame ||= requestAnimationFrame(update));
    const observer = new IntersectionObserver(([entry]) => {
      window.removeEventListener("scroll", queue);
      if (entry.isIntersecting) {
        window.addEventListener("scroll", queue, { passive: true });
        queue();
      }
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queue);
    };
  }, [ref]);
}

/* Primary buttons lean a few pixels toward a mouse. Touch and reduced motion are unaffected. */
export function useMagneticButtons() {
  useEffect(() => {
    if (still() || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let held = null;
    const release = () => {
      held?.style.removeProperty("translate");
      held = null;
    };
    const move = (event) => {
      const button = event.target.closest?.("[data-magnetic]");
      if (button !== held) release();
      if (!button) return;
      held = button;
      const r = button.getBoundingClientRect();
      const x = (event.clientX - r.left - r.width / 2) * 0.12;
      const y = (event.clientY - r.top - r.height / 2) * 0.18;
      button.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.documentElement.addEventListener("pointerleave", release);
    return () => {
      release();
      document.removeEventListener("pointermove", move);
      document.documentElement.removeEventListener("pointerleave", release);
    };
  }, []);
}
