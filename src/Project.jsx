import { ArrowLeft, ArrowRight } from "lucide-react";
import { SiteHeader, SiteFooter } from "./SiteChrome";
import { ProjectLogo, SiteViewer, VisitLink, WorkCTA } from "./Work";
import { getProject, projects } from "./projects";
import "./Project.css";

export default function Project({ slug, NotFound }) {
  const project = getProject(slug);
  if (!project) return <NotFound />;

  const next = projects.length > 1 ? projects[(projects.indexOf(project) + 1) % projects.length] : null;
  const story = [
    ["The challenge", project.challenge],
    ["The approach", project.approach],
    ["The outcome", project.outcome],
  ].filter(([, copy]) => copy);

  return (
    <>
      <SiteHeader current="/work" />
      <main id="top">
        <section className="page-hero project-hero">
          <div className="container">
            <a className="link link--back" href="/work">
              <ArrowLeft size={16} strokeWidth={1.75} aria-hidden="true" /> All work
            </a>
            <div className="project-title">
              <ProjectLogo project={project} />
              <h1>{project.title}</h1>
            </div>
            <p>{project.tagline}</p>
            <SiteViewer project={project} />
          </div>
        </section>

        <section className="section project-body">
          <div className="container project-grid">
            <dl className="project-facts">
              <div><dt>{project.type === "client" ? "Client" : "Studio project"}</dt><dd>{project.client}</dd></div>
              <div><dt>Year</dt><dd>{project.year}</dd></div>
              <div><dt>Services</dt><dd>{project.services.join(", ")}</dd></div>
              <div><dt>Website</dt><dd><VisitLink project={project} /></dd></div>
            </dl>
            <div className="project-story">
              <p className="project-lede">{project.description}</p>
              {story.map(([title, copy]) => (
                <section key={title}>
                  <h2>{title}</h2>
                  <p>{copy}</p>
                </section>
              ))}
            </div>
          </div>
        </section>

        {next && (
          <a className="project-next" href={`/work/${next.slug}`}>
            <span className="container">
              <small>Next project</small>
              <strong>{next.title} <ArrowRight strokeWidth={1} aria-hidden="true" /></strong>
            </span>
          </a>
        )}
        <WorkCTA />
      </main>
      <SiteFooter />
    </>
  );
}
