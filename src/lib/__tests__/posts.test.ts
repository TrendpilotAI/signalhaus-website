import { describe, expect, it } from "vitest";
import { extractFaq } from "../faq";
import { tableNamesIn } from "../guide-table";
import { articleJsonLd, articleUrl, faqPageJsonLd, serializeJsonLd } from "../jsonld";
import { isLeadTopic } from "../leads/schema";
import { getAllPostsMeta, getPostBySlug, lastChanged, postsInSeries, type Post } from "../mdx";
import { TOOLKIT_URL } from "../site";

const HOW_TO_SLUGS = [
  "data-driven-decision-making-for-startups",
  "how-to-position-a-startup",
  "how-to-prioritize-as-a-startup-founder",
  "how-to-survive-vc-due-diligence-meetings",
];

/** The buyer-question guides, in the order they are meant to be read. */
const HIRING_SLUGS = [
  "fractional-cmo-vs-growth-advisor-vs-agency",
  "how-much-does-a-startup-growth-advisor-cost",
  "what-to-ask-before-hiring-a-growth-consultant",
];

const ALL_SLUGS = [...HOW_TO_SLUGS, ...HIRING_SLUGS].sort();

const LIVE_PAGES = new Set(["/", "/services", "/about", "/contact", "/blog"]);

/**
 * Prices from the old Framer site and the package names that went with them.
 * None was ever confirmed, so none may come back. See
 * content/research/removed-claims.md, section 1.
 */
const STALE_PRICING = [/1,?250/, /4,?800/, /25\s?k/i, /100\s?k/i, /quick\s?start/i, /growth engine/i];

/** Words the site's voice does not use. */
const BROCHURE_WORDS =
  /\b(leverage|synerg\w*|unlock|supercharge|game-chang\w*|cutting-edge|world-class|best-in-class|seamless\w*|robust|holistic|turnkey|revolutioni[sz]e\w*|skyrocket\w*|10x|delve|elevate|empower\w*|tailored|bespoke|testimonials?|case stud(y|ies))\b/i;

const posts: Post[] = getAllPostsMeta().map((meta) => {
  const post = getPostBySlug(meta.slug);
  if (!post) throw new Error(`Missing post: ${meta.slug}`);
  return post;
});

function sentenceCount(text: string): number {
  return text.split(/(?<=[.!?])\s+/).filter(Boolean).length;
}

function internalLinks(content: string): string[] {
  return [...content.matchAll(/\]\((\/[^)]*)\)/g)].map((m) => m[1]);
}

/** Everything a reader sees: the title, the excerpt, the body and the table cells. */
function visibleText(post: Post): string {
  const tables = Object.values(post.tables).flatMap((table) => [
    table.caption,
    table.rowHeader,
    ...table.columns,
    ...table.rows.flatMap((row) => [row.label, ...row.cells]),
  ]);
  return [post.title, post.excerpt, post.content, ...tables].join("\n");
}

function byGroup(slugs: string[]) {
  return posts.filter((post) => slugs.includes(post.slug)).map((post) => [post.slug, post] as const);
}

describe("published posts", () => {
  it("are the four how-to posts and the three guides on choosing an advisor", () => {
    expect(posts.map((p) => p.slug).sort()).toEqual(ALL_SLUGS);
  });

  it("sorts each guide into its series", () => {
    const meta = getAllPostsMeta();
    expect(postsInSeries(meta, "how-to").map((p) => p.slug).sort()).toEqual(HOW_TO_SLUGS);
    expect(postsInSeries(meta, "hiring").map((p) => p.slug)).toEqual(HIRING_SLUGS);
  });

  it("does not resolve slugs outside the blog folder", () => {
    expect(getPostBySlug("../archive/blog/ai-roi-calculator-guide")).toBeNull();
    expect(getPostBySlug("ai-roi-calculator-guide")).toBeNull();
  });

  describe.each(posts.map((post) => [post.slug, post] as const))("%s", (_slug, post) => {
    const faq = extractFaq(post.content);
    const headings = [...post.content.matchAll(/^##\s+(.+)$/gm)].map((m) => m[1].trim());

    it("has complete frontmatter", () => {
      expect(post.title.length).toBeGreaterThan(10);
      expect(post.excerpt.length).toBeGreaterThan(40);
      expect(post.excerpt.length).toBeLessThanOrEqual(170);
      expect(post.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(post.date))).toBe(false);
      if (post.updated !== undefined) {
        expect(post.updated).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(post.updated >= post.date).toBe(true);
      }
      expect(post.author).toBe("Nathan Stevenson");
    });

    it("uses question H2 headings throughout", () => {
      expect(headings.length).toBeGreaterThanOrEqual(5);
      for (const heading of headings) {
        expect(heading).toMatch(/^(How|What|When|Why|Who|Which)\b.*\?$/);
      }
    });

    it("answers every question directly in the first one or two sentences", () => {
      expect(faq).toHaveLength(headings.length);
      for (const item of faq) {
        expect(sentenceCount(item.answer)).toBeLessThanOrEqual(2);
        expect(item.answer.length).toBeGreaterThan(40);
        expect(item.answer.length).toBeLessThan(320);
        expect(item.answer).not.toMatch(/[[\]*_`<>]/);
      }
    });

    it("produces valid FAQPage JSON-LD from those Q&As", () => {
      const jsonLd = faqPageJsonLd(faq, articleUrl(post.slug));
      expect(jsonLd).not.toBeNull();
      const parsed = JSON.parse(serializeJsonLd(jsonLd!));
      expect(parsed["@type"]).toBe("FAQPage");
      expect(parsed.mainEntity).toHaveLength(faq.length);
      for (const entity of parsed.mainEntity) {
        expect(entity["@type"]).toBe("Question");
        expect(entity.name).toMatch(/\?$/);
        expect(entity.acceptedAnswer["@type"]).toBe("Answer");
        expect(entity.acceptedAnswer.text.length).toBeGreaterThan(0);
      }
    });

    it("produces valid Article JSON-LD", () => {
      const parsed = JSON.parse(serializeJsonLd(articleJsonLd(post)));
      expect(parsed["@type"]).toBe("Article");
      expect(parsed.headline).toBe(post.title);
      expect(parsed.headline.length).toBeLessThanOrEqual(110);
      expect(parsed.author.name).toBe("Nathan Stevenson");
      expect(parsed.wordCount).toBeGreaterThan(600);
    });

    it("links to the landing page", () => {
      expect(post.content).toContain("](/)");
    });

    it("only links to pages that exist", () => {
      for (const href of internalLinks(post.content)) {
        const ok = LIVE_PAGES.has(href) || ALL_SLUGS.some((slug) => href === `/blog/${slug}`);
        expect(ok, `unexpected link ${href}`).toBe(true);
      }
    });

    it("has a table in its frontmatter for every table the body places", () => {
      const placed = tableNamesIn(post.content);
      expect(new Set(placed).size).toBe(placed.length);
      expect(placed.sort()).toEqual(Object.keys(post.tables).sort());
      // Any other use of the tag would be dropped by the parser and render nothing.
      expect(post.content.match(/<CompareTable\b/g) ?? []).toHaveLength(placed.length);
    });

    it("only names a year in its title while that year is still the year it was last changed", () => {
      const years = post.title.match(/\b20\d{2}\b/g) ?? [];
      for (const year of years) {
        expect(year).toBe(lastChanged(post).slice(0, 4));
      }
    });

    it("follows the house style", () => {
      const text = visibleText(post);
      expect(text).not.toMatch(/[\u2014\u2013]/);
      expect(text).not.toContain(";");
    });
  });

  describe.each(byGroup(HOW_TO_SLUGS))("how-to guide %s", (_slug, post) => {
    it("is filed under one of the four lead topics", () => {
      expect(post.series).toBe("how-to");
      expect(isLeadTopic(post.topic)).toBe(true);
      expect(post.topic).not.toBe("other");
    });

    it("links to the other three how-to posts and the toolkit", () => {
      for (const slug of HOW_TO_SLUGS.filter((s) => s !== post.slug)) {
        expect(post.content).toContain(`](/blog/${slug})`);
      }
      expect(post.content).toContain(`](${TOOLKIT_URL})`);
    });
  });

  describe.each(byGroup(HIRING_SLUGS))("guide on choosing an advisor %s", (_slug, post) => {
    const text = visibleText(post);

    it("is in the hiring series, which has no lead topic of its own", () => {
      expect(post.series).toBe("hiring");
      expect(post.topic).toBeUndefined();
    });

    it("links to the other two guides in the series, a how-to guide and the services page", () => {
      for (const slug of HIRING_SLUGS.filter((s) => s !== post.slug)) {
        expect(post.content).toContain(`](/blog/${slug})`);
      }
      expect(HOW_TO_SLUGS.some((slug) => post.content.includes(`](/blog/${slug})`))).toBe(true);
      expect(post.content).toContain("](/services)");
    });

    it("quotes no price, in any currency", () => {
      expect(text).not.toMatch(/[$£€]/);
      expect(text).not.toMatch(/\b(USD|GBP|EUR|dollars?|pounds|euros?)\b/i);
      expect(text).not.toMatch(/\b\d[\d,.]*\s?(k|m|bn)\b/i);
      expect(text).not.toMatch(/\b\d+\s?(?:\/|per|an|a)\s?(hour|hr|day|week|month|mo|year)\b/i);
    });

    it("does not bring back the old site's prices or package names", () => {
      for (const pattern of STALE_PRICING) {
        expect(text).not.toMatch(pattern);
      }
    });

    it("states no statistic, percentage or multiple", () => {
      expect(text).not.toMatch(/\d\s?%/);
      expect(text).not.toMatch(/\bper ?cent\b/i);
      expect(text).not.toMatch(/\b\d+(\.\d+)?x\b/i);
      expect(text).not.toMatch(/\b(studies|research|surveys?|data|reports?) (shows?|suggests?|finds?|found|says?)\b/i);
      expect(text).not.toMatch(/\b(most|many|the majority of|half of) (founders|startups|companies|advisors|agencies)\b/i);
      expect(text).not.toMatch(/\b(on average|typically costs?|industry (average|standard|benchmark)s?)\b/i);
    });

    it("uses digits only for the year and for numbered lists", () => {
      // Link targets are addresses, not copy. The toolkit URL has digits in it.
      const copy = text.replace(/\]\([^)]*\)/g, "]").replace(/^\d+\.\s/gm, "");
      const digits = copy.match(/\d+/g) ?? [];
      const year = lastChanged(post).slice(0, 4);
      for (const number of digits) {
        expect(number, `unexpected number ${number}`).toBe(year);
      }
    });

    it("names no client, quotes nobody and claims no result", () => {
      expect(text).not.toMatch(/\b(our|my) clients?\b/i);
      expect(text).not.toMatch(/\bclients? (of mine|like|such as|including)\b/i);
      expect(text).not.toMatch(/\b(we|I)(?:'ve| have)? (helped|grew|grown|increased|doubled|tripled|raised|generated|delivered)\b/i);
      expect(text).not.toMatch(/\b(as|one) (a |one )?founder (told|said|put it)\b/i);
      expect(text).not.toMatch(/^>\s/m);
      expect(text).not.toMatch(/[\u201C\u201D]/);
    });

    it("keeps to the plain voice", () => {
      expect(text).not.toMatch(BROCHURE_WORDS);
      expect(text).not.toMatch(/!/);
    });
  });

  describe("the comparison guide", () => {
    const post = posts.find((p) => p.slug === "fractional-cmo-vs-growth-advisor-vs-agency");

    it("compares the three options in one table", () => {
      const table = post?.tables.options;
      expect(table?.rows.map((row) => row.label)).toEqual(["Fractional CMO", "Growth advisor", "Agency"]);
      expect(table?.columns.length).toBeGreaterThanOrEqual(3);
    });

    it("names the current year in its title", () => {
      expect(post?.title).toContain(lastChanged(post!).slice(0, 4));
    });
  });

  describe("the cost guide", () => {
    const post = posts.find((p) => p.slug === "how-much-does-a-startup-growth-advisor-cost");

    it("compares the four fee models in one table", () => {
      expect(post?.tables.fees?.rows.map((row) => row.label)).toEqual([
        "Hourly",
        "Monthly retainer",
        "Fixed project fee",
        "Equity",
      ]);
    });

    it("says plainly that Signalhaus has not published a price", () => {
      expect(post?.content).toMatch(/haven't published a price/);
    });

    it("covers how a founder judges the return", () => {
      const headings = [...(post?.content.matchAll(/^##\s+(.+)$/gm) ?? [])].map((m) => m[1]);
      expect(headings.some((heading) => /worth|return|ROI/i.test(heading))).toBe(true);
    });
  });

  describe("the vetting guide", () => {
    const post = posts.find((p) => p.slug === "what-to-ask-before-hiring-a-growth-consultant");

    it("has a checklist of questions and a list of red flags", () => {
      const questions = post?.content.match(/^- .+\?/gm) ?? [];
      expect(questions.length).toBeGreaterThanOrEqual(10);
      const headings = [...(post?.content.matchAll(/^##\s+(.+)$/gm) ?? [])].map((m) => m[1]);
      expect(headings.some((heading) => /red flags/i.test(heading))).toBe(true);
    });
  });
});
