import { useEffect, useRef } from "react";
import { createPlayer, loadSequence } from "./sequence";
import { useMedia } from "./hooks";

/* Rendered in Blender: see /blender. Bump the version when re-rendering. */
const BASE = "/build/v1";
const CUTS = {
  wide: { frames: 121, width: 1440, height: 900 },
  tall: { frames: 73, width: 780, height: 1040 },
};
const KEYS = 7; // hero, five chapters, finale
const TALL = "(max-aspect-ratio: 21/20)";

/*
  The sticky film behind the hero and the five chapters. The copy scrolls
  normally on top of it, so the page never traps anyone, and if the film can't
  load (or motion is reduced, or data is limited) stills stand in.
*/
export default function BuildStage({ trackRef }) {
  const stage = useRef(null);
  const canvas = useRef(null);
  const tall = useMedia(TALL);
  const reduced = useMedia("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    const track = trackRef.current;
    const blocks = track.querySelectorAll(".build-block");
    const cut = tall ? "tall" : "wide";
    const { frames, width, height } = CUTS[cut];
    const saveData = navigator.connection?.saveData === true;
    const film = !reduced && !saveData && "createImageBitmap" in window;

    const el = canvas.current;
    el.width = width;
    el.height = height;
    delete el.dataset.ready;

    const abort = new AbortController();
    const player = createPlayer(el, film ? frames : KEYS);
    let raf = 0;
    let visible = true;
    let current = 0;
    let target = 0;
    let last = 0;
    let started = false;
    let timer = 0;

    const read = () => {
      const { top, height: h } = track.getBoundingClientRect();
      const p = Math.min(Math.max(-top / Math.max(h - window.innerHeight, 1), 0), 1);
      blocks.forEach((block, i) => block.style.setProperty("--gone", Math.max(p * (KEYS - 1) - i, 0).toFixed(3)));
      stage.current.dataset.chapter = String(Math.round(p * (KEYS - 1)));
      // Whole frames only, so a resting image is always sharp; motion blends between them
      target = Math.round(p * ((film ? frames : KEYS) - 1));
    };

    const tick = (now) => {
      raf = 0;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      current = film ? current + (target - current) * (1 - Math.exp(-dt * 11)) : target;
      if (Math.abs(target - current) < 0.02) current = target;
      player.seek(current);
      if (current !== target && visible) raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      read();
      if (!raf && visible) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const start = async () => {
      if (started) return;
      started = true;
      const onFrame = (frame, blob) => {
        if (abort.signal.aborted) return;
        player.add(frame, blob);
      };
      try {
        if (film) {
          await loadSequence(`${BASE}/${cut}.seq`, onFrame, abort.signal);
        } else {
          for (let i = 0; i < KEYS; i++) {
            const response = await fetch(`${BASE}/${cut}-${i}.webp`, { signal: abort.signal });
            if (response.ok) onFrame(i, await response.blob());
          }
        }
      } catch {
        // The still underneath stays; nothing else on the page depends on the film.
      }
    };

    // Let the headline and still paint first, then fetch: on idle, or at the first scroll.
    const begin = () => {
      if (window.requestIdleCallback) timer = requestIdleCallback(start, { timeout: 1500 });
      else timer = setTimeout(start, 400);
    };
    if (document.readyState === "complete") begin();
    else window.addEventListener("load", begin, { once: true });
    const onScroll = () => {
      start();
      wake();
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) wake();
    });
    observer.observe(track);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", wake);
    read();
    current = target;

    return () => {
      abort.abort();
      cancelAnimationFrame(raf);
      if (window.cancelIdleCallback) cancelIdleCallback(timer);
      clearTimeout(timer);
      window.removeEventListener("load", begin);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", wake);
      observer.disconnect();
      player.close();
    };
  }, [tall, reduced, trackRef]);

  return (
    <div className="build-stage" ref={stage} data-chapter="0">
      <div className="build-film" aria-hidden="true">
        <picture>
          <source media={TALL} srcSet={`${BASE}/tall-0.webp`} width="780" height="1040" />
          <img src={`${BASE}/wide-0.webp`} width="1440" height="900" alt="" fetchPriority="high" decoding="async" />
        </picture>
        <canvas ref={canvas} />
      </div>
      <div className="build-shade" aria-hidden="true" />

      <nav className="build-timeline" aria-label="Chapters">
        {["Strategy", "Design", "Development", "Optimization", "Evolution"].map((name) => (
          <a key={name} href={"#" + name.toLowerCase()}>{name}</a>
        ))}
        <a href="#work" className="build-skip">Skip to our work</a>
      </nav>
    </div>
  );
}
