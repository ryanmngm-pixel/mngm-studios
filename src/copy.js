/*
  Copy that both the homepage and the search metadata (seo.js) use, so the two can't drift apart.
  Every answer restates something the site already says; prices come from plans.js.
*/
import { CONTINUOUS, PACKAGES, usd } from "./plans.js";

export const SERVICES = [
  ["Web design", "Distinctive sites designed around your business, your audience, and the impression you want to leave."],
  ["Web development", "Hand-built, responsive websites engineered for speed, usability, and reliability."],
  ["Motion and interaction", "Animation and 3D that make a brand feel alive, without slowing anyone down."],
  ["Brand identity", "A visual language that makes your business recognizable, consistent, and memorable everywhere."],
  ["Website maintenance", "Updates, fixes, and monthly checkups, so your site keeps pace with your business."],
  ["Search optimization", "The technical groundwork that helps people find you on Google and other search engines."],
];

const [essential, elevate, signature] = PACKAGES;

// [question, answer, optional link]
export const FAQ = [
  [
    "How much does a website cost?",
    `One-time builds start at ${usd(essential.price)} for ${essential.name} and ${usd(elevate.price)} for ${elevate.name}. ${signature.name} projects are quoted per project. Your final price depends on the scope we agree together. Or choose ${CONTINUOUS.name}: ${usd(CONTINUOUS.monthly)} a month after a ${usd(CONTINUOUS.onboarding)} onboarding, with a ${CONTINUOUS.commitmentMonths}-month initial commitment.`,
  ],
  [
    "Do you only work with businesses in St. George?",
    "No. MNGM Studios is an independent web design and development studio in Utah. We work with small businesses and organizations in St. George, across the state, and beyond.",
  ],
  [
    "Is hosting included?",
    `With ${CONTINUOUS.name}, yes: hosting, SSL certificate management, maintenance, and routine updates are part of the monthly price. One-time packages cover the build; ongoing hosting, updates, and search work aren't included.`,
    ["What MNGM Continuous includes", "/continuous"],
  ],
  [
    "Will my website work on phones?",
    "Yes. We build every site for phones, tablets, and desktops, and test it on all three.",
  ],
  [
    "Do you handle SEO?",
    `Yes, the technical side: fast loading, accessible markup, metadata, sitemaps, and the groundwork search engines read before your customers do. With ${CONTINUOUS.name}, we keep it maintained every month, with search indexing checks and a monthly website and SEO health review.`,
  ],
  [
    "What happens after launch?",
    `Launch is the first version. With ${CONTINUOUS.name}, your website changes with your business: updates, maintenance, and search work every month. Routine updates never cost extra; larger projects, such as a full redesign, are quoted before any work begins.`,
  ],
  [
    "How do we get started?",
    "Tell us what you're building through our project form. We'll come back with thoughts, a plan, and a clear price.",
    ["Start a project", "/contact"],
  ],
];
