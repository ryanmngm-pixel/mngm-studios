import { useEffect, useRef } from "react";
import { useMedia } from "./hooks";
import { light } from "./light";

/* Made in Blender: see /blender. Bump the version when re-exporting. */
const BASE = "/build/v2";
const KEYS = 7; // hero, five chapters, finale
const TALL = "(max-aspect-ratio: 21/20)";

/* Where the picture sits inside the stage. Home.css places the still with the same numbers. */
function pictureArea(width, height, tall) {
  if (tall) {
    const w = Math.min(width, height * 0.82);
    const y = Math.min(Math.max(height - width * 1.9, width * -0.12), 0) - w * 0.14;
    return { width: w, height: (w * 4) / 3, x: (width - w) / 2, y, scale: 0.8 };
  }
  const w = Math.min(width * (width / height < 1.5 ? 0.76 : 0.86), height * 1.5);
  const h = w / 1.6;
  const right = Math.max(width - 1704, 0) * 0.3;
  return { width: w, height: h, x: width - w - right + w * 0.15, y: (height - h) * 0.44, scale: 1 };
}

/*
  The sticky 3D model behind the hero and the five chapters. The copy scrolls
  normally on top of it, so the page never traps anyone. Until the model is
  ready, or if it can't run, a still of it stands in.
*/
export default function BuildStage({ trackRef }) {
  const stage = useRef(null);
  const canvas = useRef(null);
  const tall = useMedia(TALL);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    const track = trackRef.current;
    const box = stage.current;
    const el = canvas.current;
    const blocks = track.querySelectorAll(".build-block");
    const abort = new AbortController();
    let build = null;
    let raf = 0;
    let visible = true;
    let current = 0;
    let target = 0;
    let last = 0;
    let slow = 0;
    // Full Retina sharpness, up to a budget of six million pixels
    let ratio = Math.min(window.devicePixelRatio || 1, 2, Math.max(Math.sqrt(6e6 / (box.clientWidth * box.clientHeight)), 1));
    let timer = 0;

    const read = () => {
      const { top, height } = track.getBoundingClientRect();
      const p = Math.min(Math.max(-top / Math.max(height - window.innerHeight, 1), 0), 1);
      blocks.forEach((block, i) => block.style.setProperty("--away", Math.abs(p * (KEYS - 1) - i).toFixed(3)));
      box.dataset.chapter = String(Math.round(p * (KEYS - 1)));
      target = reduced ? Math.round(p * (KEYS - 1)) / (KEYS - 1) : p;
    };

    const size = () => {
      const { clientWidth: w, clientHeight: h } = box;
      if (!build) return;
      build.resize(w, h, pictureArea(w, h, tall), ratio);
      light.pin = build.pin(1); // where the light leaves the model once the build is done (lightTrace.js)
      build.render(current); // resizing clears the canvas; never show it empty
    };

    const tick = (now) => {
      raf = 0;
      const gap = now - last;
      last = now;
      // A wheel click arrives as a jump; this turns it into a short glide
      current = reduced ? target : current + (target - current) * (1 - Math.exp(-Math.min(gap, 50) / 90));
      if (Math.abs(target - current) < 0.00004) current = target;
      build.render(current);

      // Trade resolution for smoothness if this device can't keep up
      slow = gap > 24 && gap < 200 ? slow + 1 : Math.max(slow - 0.5, 0);
      if (slow > 14 && ratio > 1) {
        ratio = Math.max(ratio * 0.75, 1);
        slow = 0;
        size();
      }
      if (current !== target && visible) raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      read();
      if (!raf && visible && build) {
        last = performance.now() - 16;
        raf = requestAnimationFrame(tick);
      }
    };
    const resize = () => {
      size();
      wake();
    };

    const start = async () => {
      if (navigator.connection?.saveData || !("DecompressionStream" in window)) return;
      try {
        const { createBuild } = await import("./buildScene.js");
        if (abort.signal.aborted) return;
        const made = await createBuild(el, {
          base: BASE,
          signal: abort.signal,
          onLost: () => {
            delete el.dataset.ready;
            build = null;
          },
        });
        if (abort.signal.aborted) return made.dispose();
        build = made;
        read();
        current = target;
        size();
        await made.warm();
        if (abort.signal.aborted) return;
        build.render(current);
        el.dataset.ready = "true";
        wake();
      } catch (error) {
        if (error.name !== "AbortError") console.warn("3D model unavailable:", error);
        // The still stays; nothing else on the page depends on the model.
      }
    };

    const begin = () => {
      timer = setTimeout(start, 150);
    };
    if (document.readyState === "complete") begin();
    else window.addEventListener("load", begin, { once: true });

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    observer.observe(track);
    const sizes = new ResizeObserver(resize);
    sizes.observe(box);
    window.addEventListener("scroll", wake, { passive: true });
    read();

    return () => {
      abort.abort();
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      window.removeEventListener("load", begin);
      window.removeEventListener("scroll", wake);
      observer.disconnect();
      sizes.disconnect();
      build?.dispose();
      light.pin = null;
      delete el.dataset.ready;
    };
  }, [tall, reduced, trackRef]);

  return (
    <div className="build-stage" ref={stage} data-chapter="0">
      <div className="build-film" aria-hidden="true">
        <picture>
          <source media={TALL} srcSet={`${BASE}/tall.webp`} width="1170" height="1560" />
          <img src={`${BASE}/wide.webp`} width="2400" height="1500" alt="" fetchPriority="high" decoding="async" />
        </picture>
        {/* A lost or replaced context can't be reused, so each layout gets its own canvas */}
        <canvas key={tall ? "tall" : "wide"} ref={canvas} />
      </div>

      <nav className="build-timeline" aria-label="Chapters">
        {["Strategy", "Design", "Development", "Optimization", "Evolution"].map((name) => (
          <a key={name} href={"#" + name.toLowerCase()}>{name}</a>
        ))}
        <a href="#work" className="build-skip">Skip to our work</a>
      </nav>
    </div>
  );
}
