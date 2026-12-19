import type { MetadataRoute } from "next";

export interface SitePage {
  path: string;
  /** The name used for the page in /llms.txt. */
  label: string;
  /** One plain sentence on what the page holds, for /llms.txt. */
  summary: string;
  /**
   * The day the page's own copy last changed, as YYYY-MM-DD. It feeds the
   * sitemap's `lastmod`, so change it in the same commit as the copy and
   * leave it alone otherwise. A shared date on every page tells a crawler
   * nothing, which is why this is written by hand for each page.
   */
  lastModified: string;
  priority: number;
  changeFrequency: NonNullable<MetadataRoute.Sitemap[number]["changeFrequency"]>;
}

/** Every page that is not a guide. Guides carry their own dates in frontmatter. */
export const SITE_PAGES: SitePage[] = [
  {
    path: "/",
    label: "Home",
    summary: "What Signalhaus is, four questions founders ask, and how the work runs.",
    lastModified: "2026-11-24",
    priority: 1,
    changeFrequency: "monthly",
  },
  {
    path: "/services",
    label: "Services",
    summary:
      "What Services-as-Software means, what the work covers, who it is for and who it is not for, the weekly rhythm, and three ways to work together.",
    lastModified: "2026-12-19",
    priority: 0.8,
    changeFrequency: "monthly",
  },
  {
    path: "/blog",
    label: "Guides",
    summary: "Every guide, with the how-to guides first and the guides on choosing an advisor after them.",
    lastModified: "2026-12-18",
    priority: 0.8,
    changeFrequency: "weekly",
  },
  {
    path: "/about",
    label: "About",
    summary: "Who Nathan Stevenson is, how he works, and which Signalhaus this is.",
    lastModified: "2026-12-18",
    priority: 0.6,
    changeFrequency: "monthly",
  },
  {
    path: "/contact",
    label: "Contact",
    summary: "The form for telling Nathan what you're working on.",
    lastModified: "2026-12-18",
    priority: 0.6,
    changeFrequency: "yearly",
  },
];

/** The later of two YYYY-MM-DD dates. */
export function laterDate(a: string, b: string): string {
  return a > b ? a : b;
}
