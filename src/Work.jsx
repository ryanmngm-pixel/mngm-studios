import { useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { ClosingEye, SiteHeader, SiteFooter } from "./SiteChrome";
import { useScrollProgress } from "./hooks";
import { projects, safeURL } from "./projects";
import "./Work.css";

function Shot({ media, alt, eager }) {
  return (
    <img
      {...media}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

export function ProjectLogo({ project }) {
  return (
    <span className="project-logo" style={{ background: project.logoBackground }}>
      <img src={project.logo} alt="" width="64" height="64" loading="lazy" decoding="async" />
    </span>
  );
}

export function VisitLink({ project, className = "link" }) {
  const url = safeURL(project.website);
  if (!url) return null;
  return (
    <a className={className} href={url.href} target="_blank" rel="noopener noreferrer">
      Visit site <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" />
      <span className="sr-only"> for {project.title} (opens in a new tab)</span>
    </a>
  );
}

/* Desktop and phone captures of the real site. The page inside the desktop frame travels as you scroll. */
export function Devices({ project, eager }) {
  const ref = useRef(null);
  useScrollProgress(ref);

  return (
    <div className="devices" ref={ref}>
      <div className="device device--desktop">
        <div className="device-screen">
          <Shot media={project.media.page} alt={`${project.title} website on a desktop screen`} eager={eager} />
        </div>
      </div>
      <div className="device device--phone">
        <div className="device-screen">
          <Shot media={project.media.mobile} alt={`${project.title} website on a phone`} eager={eager} />
        </div>
      </div>
    </div>
  );
}

export function ProjectFeature({ project, flip = false, heading: Heading = "h3", eager }) {
  return (
    <article className={`feature ${flip ? "feature--flip" : ""}`}>
      <a className="feature-media" href={`/work/${project.slug}`} tabIndex={-1} aria-hidden="true">
        <Devices project={project} eager={eager} />
      </a>
      <div className="feature-copy">
        <ProjectLogo project={project} />
        <Heading>{project.title}</Heading>
        <p>{project.description}</p>
        <p className="feature-meta">
          {project.type === "client" ? "Client work" : "Studio project"}, {project.year}. {project.services.join(", ")}.
        </p>
        <div className="actions">
          <a className="link" href={`/work/${project.slug}`}>
            View project <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
            <span className="sr-only">: {project.title}</span>
          </a>
          <VisitLink project={project} />
        </div>
      </div>
    </article>
  );
}

const LIVE_WIDTH = 1440;

function LiveFrame({ project, url }) {
  const box = useRef(null);
  const [size, setSize] = useState(null);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);

  // Desktop layout scaled to fit on large screens; the site's own phone layout on small ones
  const scale = size && size.width > 640 ? size.width / LIVE_WIDTH : 1;

  return (
    <div className="viewer-live" ref={box}>
      <p>Loading the live site…</p>
      {size && (
        <iframe
          title={`${project.title}, live website`}
          src={url.href}
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
          style={{ width: size.width / scale, height: size.height / scale, transform: `scale(${scale})` }}
        />
      )}
    </div>
  );
}

/* Switch between captures and the real, running site. The live site loads only when asked for. */
export function SiteViewer({ project }) {
  const [view, setView] = useState("desktop");
  const url = safeURL(project.website);
  const views = [["desktop", "Desktop"], ["mobile", "Phone"], ...(url ? [["live", "Live site"]] : [])];

  return (
    <div className="viewer">
      <fieldset className="viewer-tabs">
        <legend className="sr-only">Choose a preview</legend>
        {views.map(([value, label]) => (
          <label key={value}>
            <input type="radio" name="viewer" value={value} checked={view === value} onChange={() => setView(value)} />
            <span>{label}</span>
          </label>
        ))}
      </fieldset>

      <div className={`viewer-stage viewer-stage--${view}`} key={view}>
        {view === "desktop" && (
          <div className="viewer-scroll" tabIndex={0} role="group" aria-label={`${project.title}, scrollable page capture`}>
            <Shot media={project.media.page} alt={`${project.title} website, full homepage`} eager />
          </div>
        )}
        {view === "mobile" && (
          <div className="device device--phone">
            <div className="device-screen">
              <Shot media={project.media.mobile} alt={`${project.title} website on a phone`} eager />
            </div>
          </div>
        )}
        {view === "live" && <LiveFrame project={project} url={url} />}
      </div>
    </div>
  );
}

export function WorkCTA() {
  return (
    <section className="section closing">
      <ClosingEye />
      <div className="container">
        <h2 data-reveal>Yours could be next.</h2>
        <div className="closing-foot">
          <p>Tell us what you're building. We'll come back with ideas, a plan, and a clear price.</p>
          <a className="btn btn--solid btn--large" data-magnetic href="/contact">Start a project</a>
        </div>
      </div>
    </section>
  );
}

export default function Work() {
  return (
    <>
      <SiteHeader current="/work" />
      <main id="top">
        <section className="page-hero">
          <div className="container">
            <h1>Our work</h1>
            <p>A small collection, made carefully. Every capture is the real site, and every one is live to visit.</p>
          </div>
        </section>
        <section className="section work-list">
          <div className="container features">
            {projects.map((project, i) => (
              <ProjectFeature key={project.slug} project={project} flip={i % 2 === 1} heading="h2" eager={i === 0} />
            ))}
          </div>
        </section>
        <WorkCTA />
      </main>
      <SiteFooter />
    </>
  );
}
