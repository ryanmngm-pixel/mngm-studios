import { projects } from "./projects.js";
import { CONTINUOUS, PACKAGES, usd } from "./plans.js";
import { FAQ, SERVICES } from "./copy.js";
import { ORIGIN } from "./site.js";

const NAME = "MNGM Studios";
const SOCIAL = ORIGIN + "/mngm-social.jpg";
const STUDIO = { "@id": ORIGIN + "/#studio" };

// A local business (a subtype of Organization), so search engines can place it for local searches
const ORGANIZATION = {
  "@type": "LocalBusiness",
  ...STUDIO,
  name: NAME,
  url: ORIGIN + "/",
  logo: ORIGIN + "/mngm-logo.png",
  image: SOCIAL,
  slogan: "Websites treated as a craft.",
  description:
    "Independent web design and development studio in Utah building custom websites for small businesses and organizations in St. George, across the state, and beyond.",
  address: { "@type": "PostalAddress", addressRegion: "UT", addressCountry: "US" },
  areaServed: [
    { "@type": "City", name: "St. George, Utah" },
    { "@type": "State", name: "Utah" },
    { "@type": "Country", name: "United States" },
  ],
  knowsAbout: ["Custom website development", "Web design", "Website maintenance", "Technical SEO", "Brand identity"],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Web design and development services",
    itemListElement: SERVICES.map(([name, description]) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name, description } })),
  },
};

const crumbs = (...items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: ORIGIN + path })),
});

const WEBSITE = { "@type": "WebSite", "@id": ORIGIN + "/#website", name: NAME, url: ORIGIN + "/", inLanguage: "en-US", publisher: STUDIO };

export const PAGES = [
  {
    path: "/",
    title: "Web Design & Development in St. George, Utah | MNGM Studios",
    description: `Custom websites for small businesses in St. George and across Utah: design, development, maintenance, and SEO. From ${usd(PACKAGES[0].price)}, or as a monthly partnership.`,
    preloadFilm: true,
    schema: [
      WEBSITE,
      ORGANIZATION,
      {
        "@type": "Service",
        name: "Custom website design and development",
        provider: STUDIO,
        areaServed: "Utah",
        offers: PACKAGES.filter((p) => p.price !== null).map((p) => ({
          "@type": "Offer",
          name: p.name,
          description: p.description,
          priceSpecification: { "@type": "PriceSpecification", minPrice: p.price, priceCurrency: "USD" },
        })),
      },
      {
        "@type": "FAQPage",
        "@id": ORIGIN + "/#questions",
        mainEntity: FAQ.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
      },
    ],
  },
  {
    path: "/work",
    title: "Web Design Portfolio | MNGM Studios, St. George, Utah",
    description: `Real websites designed and built by MNGM Studios, a web design studio in Utah: ${projects.map((p) => p.title).join(" and ")}.`,
    schema: [crumbs(["Home", "/"], ["Work", "/work"])],
  },
  {
    path: "/continuous",
    title: "Monthly Website Maintenance & SEO in Utah | MNGM Studios",
    description:
      "MNGM Continuous: custom development, hosting, updates, maintenance, and technical SEO for one monthly price. For businesses in St. George and across Utah.",
    schema: [
      crumbs(["Home", "/"], [CONTINUOUS.name, "/continuous"]),
      {
        "@type": "Service",
        name: CONTINUOUS.name,
        serviceType: "Website development, maintenance, and technical SEO",
        description: CONTINUOUS.pitch,
        provider: STUDIO,
        areaServed: "Utah",
        offers: {
          "@type": "Offer",
          url: ORIGIN + "/continuous",
          priceSpecification: [
            {
              "@type": "UnitPriceSpecification",
              name: "Monthly partnership",
              price: CONTINUOUS.monthly,
              priceCurrency: "USD",
              unitText: "month",
              billingDuration: "P1M",
            },
            { "@type": "PriceSpecification", name: "One-time development and onboarding", price: CONTINUOUS.onboarding, priceCurrency: "USD" },
          ],
        },
      },
    ],
  },
  {
    path: "/contact",
    title: "Start a Website Project | MNGM Studios, St. George, Utah",
    description:
      "Tell MNGM Studios what you're building. We'll come back with thoughts, a plan, and a clear price. A web design studio in Utah, serving St. George and beyond.",
    schema: [crumbs(["Home", "/"], ["Contact", "/contact"])],
  },
  ...projects.map((project) => ({
    path: "/work/" + project.slug,
    title: project.title + " Website Design | MNGM Studios",
    description: project.description + " Designed and built by MNGM Studios.",
    schema: [
      crumbs(["Home", "/"], ["Work", "/work"], [project.title, "/work/" + project.slug]),
      {
        "@type": "CreativeWork",
        name: project.title + " website",
        description: project.description,
        creator: STUDIO,
        image: ORIGIN + project.media.page.src,
        url: project.website,
        dateCreated: project.year,
      },
    ],
  })),
];

export const NOT_FOUND = {
  path: "/404",
  title: "Page Not Found | MNGM Studios",
  description: "The page you requested could not be found.",
  noindex: true,
};

const escape = (value) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export function pageHead(page) {
  const url = ORIGIN + page.path;
  const title = escape(page.title);
  const description = escape(page.description);
  const tags = [`<title>${title}</title>`, `<meta name="description" content="${description}" />`];

  if (page.noindex) tags.push('<meta name="robots" content="noindex" />');
  else
    tags.push(
      '<meta name="robots" content="max-image-preview:large" />',
      `<link rel="canonical" href="${url}" />`,
      '<meta property="og:type" content="website" />',
      `<meta property="og:site_name" content="${NAME}" />`,
      '<meta property="og:locale" content="en_US" />',
      `<meta property="og:title" content="${title}" />`,
      `<meta property="og:description" content="${description}" />`,
      `<meta property="og:url" content="${url}" />`,
      `<meta property="og:image" content="${SOCIAL}" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      '<meta property="og:image:alt" content="MNGM Studios: a machined block of six layers with a finished website on its surface" />',
      '<meta name="twitter:card" content="summary_large_image" />'
    );

  if (page.preloadFilm)
    tags.push(
      '<link rel="preload" as="image" type="image/webp" href="/build/v2/tall.webp" media="(max-aspect-ratio: 21/20)" fetchpriority="high" />',
      '<link rel="preload" as="image" type="image/webp" href="/build/v2/wide.webp" media="not all and (max-aspect-ratio: 21/20)" fetchpriority="high" />'
    );

  if (page.schema) {
    const json = JSON.stringify({ "@context": "https://schema.org", "@graph": page.schema }).replace(/</g, "\\u003c");
    tags.push(`<script type="application/ld+json">${json}</script>`);
  }
  return tags.join("\n    ");
}

export const sitemap = () =>
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  PAGES.map(({ path }) => `  <url><loc>${ORIGIN + path}</loc></url>`).join("\n") +
  "\n</urlset>\n";
