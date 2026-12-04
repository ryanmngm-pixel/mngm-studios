import { ClosingEye, SiteHeader, SiteFooter } from "./SiteChrome";
import { ContinuousTerms } from "./Pricing";
import { CONTINUOUS, usd } from "./plans";
import "./Continuous.css";

const SEO = [
  {
    title: "Technical foundations",
    copy: "The work search engines depend on. We do this, and keep doing it.",
    items: [
      "Unique page titles and meta descriptions",
      "Canonical URLs and redirects",
      "Semantic HTML and logical headings",
      "XML sitemap and robots.txt",
      "Structured data",
      "Image alt text and internal links",
      "Broken link repair",
      "Mobile usability and Core Web Vitals",
    ],
  },
  {
    title: "Local search",
    copy: "For businesses that serve a place. Included where it applies to you.",
    items: [
      "Location and service pages, written for real customers",
      "Consistent business name, address, and phone",
      "LocalBusiness structured data",
      "Local keyword research",
      "Google Business Profile guidance",
    ],
  },
  {
    title: "Measurement",
    copy: "What we look at in your monthly review, using access you grant us.",
    items: [
      "Search impressions and clicks",
      "Click-through rate and average position",
      "Indexed pages and technical errors",
      "Core Web Vitals",
      "Organic traffic trends",
    ],
  },
];

export default function Continuous() {
  return (
    <>
      <SiteHeader current="/continuous" />
      <main id="top">
        <section className="page-hero continuous-hero">
          <div className="container">
            <div>
              <h1>{CONTINUOUS.name}</h1>
              <p className="continuous-tagline">{CONTINUOUS.tagline}</p>
              <p>{CONTINUOUS.pitch}</p>
            </div>
            <div className="continuous-offer">
              <p className="partner-price">
                {usd(CONTINUOUS.monthly)} <small>per month</small>
              </p>
              <ContinuousTerms />
              <a className="btn btn--solid" data-magnetic href={`/contact?plan=${CONTINUOUS.id}`}>{CONTINUOUS.cta}</a>
            </div>
          </div>
        </section>

        <section className="section">
          <div className="container">
            <header className="heading"><h2 data-reveal>Everything a website needs after it exists.</h2></header>
            <div className="partner-groups partner-groups--wide">
              {CONTINUOUS.included.map((group) => (
                <section key={group.title}>
                  <h3>{group.title}</h3>
                  <ul>{group.items.map((item) => <li key={item}>{item}</li>)}</ul>
                </section>
              ))}
            </div>
          </div>
        </section>

        <section className="section scope">
          <div className="container scope-grid">
            <header className="heading">
              <h2 data-reveal>Where routine ends.</h2>
              <p>
                Send us changes whenever you need them. If it's an update to the website you have, it's included. If it's
                really a new project, we'll tell you first and quote it separately, so nothing is ever a surprise.
              </p>
            </header>
            <div>
              <h3>Quoted separately</h3>
              <ul className="scope-list">
                {CONTINUOUS.separate.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <section className="section" id="seo">
          <div className="container">
            <header className="heading heading--split">
              <h2 data-reveal>Search, looked after properly.</h2>
              <p>
                SEO isn't a trick or a one-time setting. It's maintenance. Each month we check your site's health, fix what
                we find, and tell you which is which.
              </p>
            </header>
            <div className="seo-grid">
              {SEO.map((group) => (
                <section key={group.title}>
                  <h3>{group.title}</h3>
                  <p>{group.copy}</p>
                  <ul>{group.items.map((item) => <li key={item}>{item}</li>)}</ul>
                </section>
              ))}
            </div>
            <p className="seo-honest">
              No one can promise you first place on Google, and we won't. Rankings depend on your competition, location,
              content, and reputation, along with things no studio controls. What we can promise is that the parts within
              our reach are done well and kept that way.
            </p>
          </div>
        </section>

        <section className="section closing">
          <ClosingEye />
          <div className="container">
            <h2 data-reveal>Hand us the website. Keep the business.</h2>
            <div className="closing-foot">
              <p>Tell us about your business and we'll confirm the scope together before anything begins.</p>
              <a className="btn btn--solid btn--large" data-magnetic href={`/contact?plan=${CONTINUOUS.id}`}>{CONTINUOUS.cta}</a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
