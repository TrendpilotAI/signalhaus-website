import { GUIDE_SERIES, GUIDE_SERIES_LABELS, postsInSeries, type PostMeta } from "./mdx";
import { FIT_FOR, FIT_NOT_FOR } from "./offer";
import { SITE_PAGES } from "./pages";
import { SITE, TOOLKIT_URL, absoluteUrl } from "./site";

function link(label: string, url: string, note: string): string {
  return `- [${label}](${url}): ${note}`;
}

/**
 * The text of /llms.txt: a short, plain summary of the site for language
 * models, in the llmstxt.org layout (a title, a one-line summary, then
 * sections of links). Everything in it is already said on a page. There are
 * no prices, clients or results here, because the site carries none.
 */
export function buildLlmsTxt(posts: PostMeta[]): string {
  const guideSections = GUIDE_SERIES.flatMap((series) => {
    const guides = postsInSeries(posts, series);
    if (guides.length === 0) return [];
    return [
      `## ${GUIDE_SERIES_LABELS[series]}`,
      "",
      ...guides.map((post) => link(post.title, absoluteUrl(`/blog/${post.slug}`), post.excerpt)),
      "",
    ];
  });

  return [
    `# ${SITE.name}`,
    "",
    `> ${SITE.description}`,
    "",
    `- Legal name: ${SITE.legalName}`,
    `- Website: ${absoluteUrl("/")}`,
    `- Founder: ${SITE.founder.name}. ${SITE.founder.bio}`,
    `- Who it is for: ${FIT_FOR.answer}`,
    `- Who it is not for: ${FIT_NOT_FOR.answer}`,
    "- How it works: advice from a person, with AI agents doing the research, the tracking and a lot of the follow-up between weekly calls.",
    "- Pricing: no price is published on this site at the moment.",
    `- Which Signalhaus this is: ${SITE.disambiguation}`,
    `- Contact: the form at ${absoluteUrl("/contact")}`,
    "",
    "## Pages",
    "",
    ...SITE_PAGES.map((page) => link(page.label, absoluteUrl(page.path), page.summary)),
    "",
    ...guideSections,
    "## Optional",
    "",
    link(
      "Data-Driven Decision-Making Toolkit",
      TOOLKIT_URL,
      "Nathan's free toolkit. It is the method behind most of the guides."
    ),
    link("RSS feed", absoluteUrl("/feed.xml"), "New guides as they are published."),
    link("Sitemap", absoluteUrl("/sitemap.xml"), "Every page with the date it last changed."),
    "",
  ].join("\n");
}
