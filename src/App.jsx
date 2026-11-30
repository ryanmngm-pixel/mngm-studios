import { SiteHeader, SiteFooter } from "./SiteChrome";
import { useMagneticButtons, useReveals } from "./hooks";
import Home from "./Home";
import ContactPage from "./Contact";
import ContinuousPage from "./Continuous";
import WorkPage from "./Work";
import Project from "./Project";

function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="top" className="page-hero">
        <div className="container">
          <h1>This page isn't here.</h1>
          <p>It may have moved, or the address may be mistyped.</p>
          <div className="actions">
            <a className="btn btn--solid" href="/">Back to home</a>
            <a className="btn btn--line" href="/work">See our work</a>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function route(path) {
  if (path === "/") return <Home />;
  if (path === "/work") return <WorkPage />;
  if (path === "/continuous") return <ContinuousPage />;
  if (path === "/contact") return <ContactPage />;
  const project = path.match(/^\/work\/([^/]+)$/);
  if (project) return <Project slug={project[1]} NotFound={NotFound} />;
  return <NotFound />;
}

export default function App({ path }) {
  useReveals();
  useMagneticButtons();
  return route(path.replace(/\/+$/, "") || "/");
}
