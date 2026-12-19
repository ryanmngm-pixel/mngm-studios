import { SiteHeader, SiteFooter } from "./SiteChrome";
import { useMagneticButtons, useReveals } from "./hooks";
import Home from "./Home";
import ContactPage from "./Contact";
import ContinuousPage from "./Continuous";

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
            <a className="btn btn--line" href="/contact">Start a project</a>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function route(path) {
  if (path === "/") return <Home />;
  if (path === "/continuous") return <ContinuousPage />;
  if (path === "/contact") return <ContactPage />;
  return <NotFound />;
}

export default function App({ path }) {
  useReveals();
  useMagneticButtons();
  return route(path.replace(/\/+$/, "") || "/");
}
