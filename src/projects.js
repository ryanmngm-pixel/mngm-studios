
/* Captures of the real, live sites, in public/work-media */
const media = (slug) => ({
  page: {
    src: `/work-media/${slug}-page.webp`,
    srcSet: `/work-media/${slug}-page-720.webp 720w, /work-media/${slug}-page.webp 1200w`,
    sizes: "(max-width: 900px) 45vw, 55vw",
    width: 1200,
    height: 3000,
  },
  mobile: { src: `/work-media/${slug}-mobile.webp`, width: 468, height: 960 },
});

export const projects = [
  {
    title: "Guatemala Children's Project",
    shortName: "GCP",
    slug: "guatemala-childrens-project",
    // Captures of gcp.mngmstudios.com. New file names each time, since /work-media is cached for a week.
    media: media("gcp-2026-12"),
    client: "Guatemala Children's Project",
    category: "Website",
    type: "client",
    year: "2026",
    featured: true,

    accent: "#d4b99b",
    background: "#e8e1d5",

    logo: "/work-media/guatemala-childrens-project-logo.webp",
    // shortcut: our hosted build until the client's own domain points at it; switch to https://guatemalachildrensproject.org then.
    website: "https://gcp.mngmstudios.com",

    tagline: "Designed around a greater purpose.",

    description:
      "A modern digital experience for a nonprofit dedicated to helping children and families in Guatemala.",

    challenge:
      "Create a digital home that communicates the organization's mission and makes its humanitarian efforts easier to explore.",

    approach:
      "Combine intentional typography, meaningful photography, and accessible navigation.",

    outcome: "",

    services: [
      "Web design",
      "Web development",
      "Content management",
    ],

    images: [],
  },

  {
    title: "MyLynkr",
    shortName: "MyLynkr",
    slug: "mylynkr",
    media: media("mylynkr"),
    client: "MyLynkr",
    category: "Website",
    type: "internal",
    year: "2026",
    featured: true,

    accent: "#c3c8d0",
    background: "#101114",

    logo: "/work-media/mylynkr-logo.webp",
    logoBackground: "#101114",
    website: "https://mylynkr.com",

    tagline: "A more connected world.",

    description:
      "A digital introduction to a new generation of connected home technology.",

    challenge:
      "Establish a distinctive digital presence for an emerging smart home brand.",

    approach:
      "A restrained visual language combining motion, typography, and immersive digital interactions.",

    outcome: "",

    services: [
      "Creative direction",
      "Web design",
      "Web development",
    ],

    images: [],
  },

  
];

export const categories = [
  "All work",
  "Website",
  "Digital product",
  "Digital identity",
];

export function getProject(slug) {
  return projects.find(
    (project) => project.slug === slug
  );
}

export function getFeaturedProjects() {
  return projects.filter(
    (project) => project.featured
  );
}

export function safeURL(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}
