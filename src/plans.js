/*
  Every price, term, and plan description on the site comes from this file.
  Change it here and the homepage, /continuous, the contact form, and the
  search metadata all follow.
*/

export const PACKAGES = [
  {
    id: "essential",
    name: "Essential",
    price: 500,
    prefix: "From",
    description: "A considered online presence for businesses ready to establish themselves.",
    features: ["Custom website design", "Responsive development", "Contact form integration", "Deployment"],
  },
  {
    id: "elevate",
    name: "Elevate",
    price: 1250,
    prefix: "From",
    description: "A more expressive site for businesses ready to stand apart from their competitors.",
    features: ["Expanded website experience", "Custom motion and interaction", "Conversion-focused design", "Expanded functionality"],
  },
  {
    id: "signature",
    name: "Signature",
    price: null, // null shows as "Custom"
    prefix: "Quoted per project",
    description: "A fully bespoke experience for ambitious brands with unconventional ideas.",
    features: ["Bespoke creative direction", "Advanced development", "Immersive digital experiences", "Custom integrations"],
  },
];

/* PROPOSED TERMS, awaiting owner approval before launch. */
export const CONTINUOUS = {
  id: "continuous",
  name: "MNGM Continuous",
  tagline: "Your website. Always evolving.",
  monthly: 149,
  onboarding: 299,
  commitmentMonths: 12,
  renewal: "Month to month after that",
  cta: "Start your partnership",
  pitch:
    "Your business never stops evolving. Neither should your website. We handle the development, maintenance, updates, and ongoing search optimization so you can focus on running your business.",
  included: [
    {
      title: "Your website, built",
      items: [
        "Custom development within a scope we agree together",
        "Designed for desktop, tablet, and mobile",
        "Standard website hosting",
        "SSL certificate management",
      ],
    },
    {
      title: "Updates, included",
      items: [
        "Text and image replacements",
        "Business information, services, and prices",
        "Adjustments to existing pages",
        "Routine design refinements",
      ],
    },
    {
      title: "Care, every month",
      items: [
        "Routine maintenance and bug fixes",
        "Performance checks and periodic improvements",
        "Ongoing mobile optimization",
        "Broken link checks",
        "Direct support from MNGM Studios",
      ],
    },
    {
      title: "Search, maintained",
      items: [
        "Technical SEO maintenance",
        "Metadata and sitemap upkeep",
        "Search indexing checks",
        "Monthly website and SEO health review",
      ],
    },
  ],
  separate: [
    "Complete redesigns",
    "Major additions beyond the agreed scope",
    "Custom applications and complex backends",
    "Advanced third-party integrations",
    "Large e-commerce systems",
    "Extensive original content production",
    "Paid advertising",
    "Premium third-party subscriptions",
  ],
};

export const usd = (n) => "$" + n.toLocaleString("en-US");
export const priceLabel = (plan) => (plan.price === null ? "Custom" : usd(plan.price));
export const firstYearTotal = CONTINUOUS.onboarding + CONTINUOUS.monthly * CONTINUOUS.commitmentMonths;

export const PLAN_OPTIONS = [
  ...PACKAGES.map((p) => ({ id: p.id, label: `${p.name} (${p.price === null ? "custom quote" : "from " + usd(p.price)})` })),
  { id: CONTINUOUS.id, label: `${CONTINUOUS.name} (${usd(CONTINUOUS.monthly)} per month)` },
];
