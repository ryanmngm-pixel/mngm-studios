import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import Pricing from "./Pricing";
import { ProjectFeature } from "./Work";
import { getFeaturedProjects } from "./projects";
import { FAQ, SERVICES } from "./copy";
import { PACKAGES, usd } from "./plans";
import "./Home.css";

const CHAPTERS = [
  {
    id: "strategy",
    name: "Strategy",
    title: "First, the foundation.",
    copy: "Before anything is drawn, we learn how your business works: who your customers are, what they need to decide, and what the site has to do for you.",
  },
  {
    id: "design",
    name: "Design",
    title: "Structure finds its identity.",
    copy: "Layout, type, color, and imagery are composed around your brand. You see it early, and we refine it together until it feels right.",
  },
  {
    id: "development",
    name: "Development",
    title: "Every part, made to fit.",
    copy: "We build the components by hand and fit them together into one working site, tested on phones, tablets, and desktops.",
  },
  {
    id: "optimization",
    name: "Optimization",
    title: "Then we remove the friction.",
    copy: "Responsive layouts, fast loading, accessible markup, and the technical SEO that search engines read before your customers do.",
  },
  {
    id: "evolution",
    name: "Evolution",
    title: "Launch is the first version.",
    copy: "Your business will change. With MNGM Continuous, your website changes with it: updates, maintenance, and search work, every month.",
    link: ["See the monthly partnership", "#continuous"],
  },
];

const STICKERS = [
  ["Web design", "sun", "lg"],
  ["Motion", "pink", "md"],
  ["SEO", "paper", "sm"],
  ["St. George, Utah", "tang", "lg"],
  ["Brand identity", "lilac", "md"],
  ["Hand-built", "paper", "md"],
  [`From ${usd(PACKAGES[0].price)}`, "sun", "sm"],
  ["Web development", "pink", "lg"],
  ["Upkeep", "lilac", "sm"],
];

function Hero() {
  const box = useRef(null);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let stop;
    let gone = false;
    import("./toybox.js").then((m) => !gone && (stop = m.default(box.current)));
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <section className="hero" id="top">
      <div className="container hero-copy">
        <h1>
          <span>Built to be</span> <span>experienced.</span>
        </h1>
        <div className="hero-foot">
          <p>
            Custom websites for businesses in St. George and across Utah, engineered to engage your customers and turn
            attention into opportunity.
          </p>
          <div className="actions">
            <a className="btn btn--solid" data-magnetic href="/contact">Start a project</a>
            <a className="btn btn--line" href="#work">Explore our work</a>
          </div>
        </div>
      </div>
      <div className="toybox" ref={box} aria-hidden="true">
        {STICKERS.map(([label, tone, size]) => (
          <span key={label} className={`sticker sticker--${tone} sticker--${size}`}>
            {label}
          </span>
        ))}
      </div>
      <p className="toybox-hint" aria-hidden="true">Grab a sticker. Throw it.</p>
    </section>
  );
}

/* Decorative: the same services are listed, readably, further down */
function Ticker() {
  const words = ["Web design", "Development", "Motion", "Brand identity", "Maintenance", "Search"];
  return (
    <div className="ticker" aria-hidden="true">
      <p className="ticker-track">
        {[0, 1].map((copy) => (
          <span key={copy}>
            {words.map((word) => (
              <b key={word}>{word}</b>
            ))}
          </span>
        ))}
      </p>
    </div>
  );
}

function Process() {
  return (
    <section id="process" className="section process">
      <div className="container">
        <header className="heading heading--split">
          <h2 data-reveal>How we build a website.</h2>
          <p>Five steps, from the first conversation to the version after launch.</p>
        </header>
        <ol className="steps">
          {CHAPTERS.map(({ id, name, title, copy, link }, i) => (
            <li className="step" id={id} key={id} style={{ "--i": i }}>
              <span className="step-number" aria-hidden="true">{i + 1}</span>
              <div className="step-copy">
                <h3>{name}</h3>
                <p className="step-title">{title}</p>
                <p>{copy}</p>
                {link && (
                  <a className="link" href={link[1]}>
                    {link[0]} <ArrowRight size={18} strokeWidth={2.5} aria-hidden="true" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ol>
        <p className="process-finale">
          <strong>Many layers. One experience.</strong> What your customers see is simple. Everything underneath is why
          it works.
        </p>
      </div>
    </section>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        <Hero />
        <Ticker />
        <Process />

        <section id="work" className="section work-section">
          <div className="container">
            <header className="heading heading--split">
              <h2 data-reveal>Selected work</h2>
              <p>
                Real sites for real organizations.{" "}
                <a className="link" href="/work">
                  View all work <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </a>
              </p>
            </header>
            <div className="features">
              {getFeaturedProjects().map((project, i) => (
                <ProjectFeature key={project.slug} project={project} flip={i % 2 === 1} />
              ))}
            </div>
          </div>
        </section>

        <section id="services" className="section services">
          <div className="container services-grid">
            <header className="heading">
              <h2 data-reveal>Design and engineering, under one roof.</h2>
              <p>
                MNGM Studios is an independent web design and development studio in Utah, working with small businesses
                and organizations in St. George, across the state, and beyond.
              </p>
            </header>
            <dl className="service-list">
              {SERVICES.map(([title, copy]) => (
                <div key={title}>
                  <dt>{title}</dt>
                  <dd>{copy}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <Pricing />

        <section id="questions" className="section faq">
          <div className="container services-grid">
            <header className="heading">
              <h2 data-reveal>Questions, answered.</h2>
            </header>
            <div className="faq-list">
              {FAQ.map(([question, answer, link]) => (
                <details key={question}>
                  <summary>{question}</summary>
                  <p>{answer}</p>
                  {link && (
                    <a className="link" href={link[1]}>
                      {link[0]} <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                    </a>
                  )}
                </details>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="section closing">
          <div className="container">
            <h2 data-reveal>Tell us what you're building.</h2>
            <div className="closing-foot">
              <p>Share your idea. We'll come back with thoughts, a plan, and a clear price.</p>
              <a className="btn btn--solid btn--large" data-magnetic href="/contact">Start a project</a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
