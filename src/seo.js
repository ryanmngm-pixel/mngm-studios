import { projects } from "./projects.js";
import { CONTINUOUS, PACKAGES } from "./plans.js";
import { ORIGIN } from "./site.js";

const NAME = "MNGM Studios";
const SOCIAL = ORIGIN + "/mngm-social.jpg";
const STUDIO = { "@id": ORIGIN + "/#studio" };

const ORGANIZATION = {
  "@type": "Organization",
  ...STUDIO,
  name: NAME,
  url: ORIGIN + "/",
  logo: ORIGIN + "/mngm-logo.png",
  image: SOCIAL,
  description: "Independent web design and development studio in Utah building custom websites for small businesses and organizations.",
  areaServed: [
    { "@type": "City", name: "St. George, Utah" },
    { "@type": "State", name: "Utah" },
    { "@type": "Country", name: "United States" },
  ],
  knowsAbout: ["Custom website development", "Web design", "Website maintenance", "Technical SEO", "Brand identity"],
};

const crumbs = (...items) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: ORIGIN + path })),
});

const WEBSITE = { "@type": "WebSite", "@id": ORIGIN + "/#website", name: NAME, url: ORIGIN + "/", publisher: STUDIO };

export const PAGES = [
  {
    path: "/",
    title: "Custom Web Design & Development in Utah | MNGM Studios",
    description:
      "MNGM Studios builds custom websites for small businesses in St. George and across Utah. Design, development, maintenance, and SEO, one-time or monthly.",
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
    ],
  },
  {
    path: "/work",
    title: "Web Design Portfolio | MNGM Studios",
    description:
      "Explore custom website and digital design projects by MNGM Studios, including work for Guatemala Children's Project and MyLynkr.",
    schema: [crumbs(["Home", "/"], ["Work", "/work"])],
  },
  {
    path: "/continuous",
    title: "Monthly Website Design, Maintenance & SEO | MNGM Studios",
    description:
      "MNGM Continuous is a monthly website partnership: custom development, hosting, routine updates, maintenance, and technical SEO for one monthly price.",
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
    title: "Start a Website Project | MNGM Studios",
    description:
      "Tell MNGM Studios what you're building. Request a custom website and share your design preferences with our interactive demo builder.",
    schema: [crumbs(["Home", "/"], ["Contact", "/contact"])],
  },
  ...projects.map((project) => ({
    path: "/work/" + project.slug,
    title: project.title + " Website Project | MNGM Studios",
    description: project.description,
    schema: [
      crumbs(["Home", "/"], ["Work", "/work"], [project.title, "/work/" + project.slug]),
      {
        "@type": "CreativeWork",
        name: project.title + " website",
        description: project.description,
        creator: STUDIO,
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
      '<link rel="preload" as="image" type="image/webp" href="/build/v1/tall-0.webp" media="(max-aspect-ratio: 21/20)" fetchpriority="high" />',
      '<link rel="preload" as="image" type="image/webp" href="/build/v1/wide-0.webp" media="not all and (max-aspect-ratio: 21/20)" fetchpriority="high" />'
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
