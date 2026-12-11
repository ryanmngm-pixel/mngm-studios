import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { ClosingEye, SiteHeader, SiteFooter } from "./SiteChrome";
import BuildStage from "./BuildStage";
import Pricing from "./Pricing";
import { ProjectFeature } from "./Work";
import { getFeaturedProjects } from "./projects";
import { FAQ, SERVICES } from "./copy";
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

function Build() {
  const track = useRef(null);

  return (
    <section className="build" id="top" ref={track} aria-label="How we build a website">
      <BuildStage trackRef={track} />

      <div className="build-copy">
        <div className="build-block build-hero">
          <div className="container">
            <h1>
              <span>Built to be</span> <span>experienced.</span>
            </h1>
            <p>
              Custom websites for businesses in St. George and across Utah, engineered to engage your customers and
              turn attention into opportunity.
            </p>
            <div className="actions">
              <a className="btn btn--solid" data-magnetic href="/contact">Start a project</a>
              <a className="btn btn--line" href="#work">Explore our work</a>
            </div>
          </div>
        </div>

        <h2 className="sr-only" id="process">Our process</h2>
        {CHAPTERS.map(({ id, name, title, copy, link }, i) => (
          <div className="build-block build-chapter" id={id} key={id}>
            <div className="container">
              <p className="build-name">Chapter {i + 1}: {name}</p>
              <h3>{title}</h3>
              <p>{copy}</p>
              {link && (
                <a className="link" href={link[1]}>
                  {link[0]} <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        ))}

        <div className="build-block build-chapter build-finale">
          <div className="container">
            <h3>Many layers. One experience.</h3>
            <p>What your customers see is simple. Everything underneath is why it works.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

/* When the build ends, its pin of light follows the scroll to the bottom of the page (lightTrace.js) */
function useLight() {
  useEffect(() => {
    let stop;
    let gone = false;
    const begin = () => import("./lightTrace.js").then((m) => !gone && (stop = m.default()));
    if (document.readyState === "complete") begin();
    else window.addEventListener("load", begin, { once: true });
    return () => {
      gone = true;
      window.removeEventListener("load", begin);
      stop?.();
    };
  }, []);
}

export default function Home() {
  useLight();
  return (
    <>
      <SiteHeader />
      <main>
        <Build />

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
          <ClosingEye />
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
