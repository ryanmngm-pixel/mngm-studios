import { useEffect, useRef, useState } from "react";
import { NAV } from "./site";
import "./SiteChrome.css";

function Wordmark() {
  return (
    <a href="/" className="wordmark" aria-label="MNGM Studios home">
      MNGM<i aria-hidden="true" />
      <span>Studios</span>
    </a>
  );
}

const LINKS = [...NAV, ["Contact", "/contact"]];

export function SiteHeader({ current }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggle = useRef(null);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 24);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    if (!open) return;
    const behind = document.querySelectorAll("main, footer");
    const desktop = window.matchMedia("(min-width: 860px)");
    const close = () => setOpen(false);
    const key = (event) => {
      if (event.key !== "Escape") return;
      close();
      toggle.current?.focus();
    };
    document.documentElement.style.overflow = "hidden";
    behind.forEach((el) => (el.inert = true));
    window.addEventListener("keydown", key);
    desktop.addEventListener("change", close);
    return () => {
      document.documentElement.style.overflow = "";
      behind.forEach((el) => (el.inert = false));
      window.removeEventListener("keydown", key);
      desktop.removeEventListener("change", close);
    };
  }, [open]);

  return (
    <header className={`site-header ${scrolled ? "is-scrolled" : ""} ${open ? "is-open" : ""}`}>
      <a className="skip-link" href="#top">Skip to content</a>
      <div className="site-header-inner">
        <Wordmark />

        <nav className="site-nav" aria-label="Main">
          {NAV.map(([title, href]) => (
            <a key={href} href={href} aria-current={current === href ? "page" : undefined}>{title}</a>
          ))}
        </nav>

        {current !== "/contact" && <a className="site-cta" href="/contact">Start a project</a>}

        <button
          type="button"
          ref={toggle}
          className="menu-toggle"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          aria-controls="site-menu"
        >
          <i />
          <i />
        </button>
      </div>

      <nav id="site-menu" className="site-menu" aria-label="Menu" inert={!open}>
        {LINKS.map(([title, href], i) => (
          <a key={href} href={href} style={{ "--i": i }} aria-current={current === href ? "page" : undefined} onClick={() => setOpen(false)}>
            <span>{title}</span>
          </a>
        ))}
      </nav>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer-top">
          <p>Websites treated as a craft.</p>
          <nav aria-label="Footer">
            {[...NAV, ["MNGM Continuous", "/continuous"], ["Contact", "/contact"]].map(([title, href]) => (
              <a key={href} href={href}>{title}</a>
            ))}
          </nav>
        </div>
        <p className="site-footer-mark" aria-hidden="true">MNGM</p>
        <div className="site-footer-bottom">
          <span suppressHydrationWarning>© {new Date().getFullYear()} MNGM Studios</span>
          <span>Independent web studio, made in Utah</span>
          <a href="#top">Back to top</a>
        </div>
      </div>
    </footer>
  );
}
