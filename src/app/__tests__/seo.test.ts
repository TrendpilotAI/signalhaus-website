import { describe, expect, it } from "vitest";
import nextConfig from "../../../next.config";
import { GET as feed } from "@/app/feed.xml/route";
import { GET as llmsTxt } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { getAllPostsMeta, lastChanged } from "@/lib/mdx";
import { FIT_FOR } from "@/lib/offer";
import { SITE_PAGES } from "@/lib/pages";
import { NAMESAKES, SITE, SITE_URL, absoluteUrl } from "@/lib/site";

const RETIRED = ["/pricing", "/service-catalog", "/page", "/case-studies", "/roi-calculator"];

/** Where a retired path is allowed to land. Each one is a live page. */
const REDIRECT_TARGETS = ["/", "/services", "/blog", "/contact"];

/** The hosts the public site is served on. Neither may ever be told not to index. */
const PRODUCTION_HOSTS = ["www.signalhaus.ai", "signalhaus.ai"];

const PREVIEW_HOSTS = [
  "signalhaus-website.vercel.app",
  "signalhaus-website-git-main-trendpilot.vercel.app",
];

/** Next.js anchors a `has` host value at both ends before testing it. */
function hostMatches(pattern: string, host: string): boolean {
  return new RegExp(`^${pattern}$`).test(host);
}

describe("absoluteUrl", () => {
  it("writes the home page as the bare origin and never adds a trailing slash", () => {
    expect(absoluteUrl("/")).toBe(SITE_URL);
    expect(absoluteUrl("")).toBe(SITE_URL);
    expect(absoluteUrl("/services")).toBe(`${SITE_URL}/services`);
    expect(absoluteUrl("/services/")).toBe(`${SITE_URL}/services`);
    expect(absoluteUrl("blog/some-post")).toBe(`${SITE_URL}/blog/some-post`);
  });

  it("leaves a URL that is already absolute alone", () => {
    expect(absoluteUrl("https://example.com/a/")).toBe("https://example.com/a/");
  });
});

describe("sitemap", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  const today = new Date().toISOString().slice(0, 10);

  it("lists the live pages and every published post", () => {
    expect(urls).toContain(SITE_URL);
    for (const path of ["/services", "/about", "/blog", "/contact"]) {
      expect(urls).toContain(`${SITE_URL}${path}`);
    }
    for (const post of getAllPostsMeta()) {
      expect(urls).toContain(`${SITE_URL}/blog/${post.slug}`);
    }
  });

  it("writes every URL the way the canonical tag does, on the www host with no trailing slash", () => {
    for (const url of urls) {
      expect(url.startsWith(SITE_URL), url).toBe(true);
      expect(url.endsWith("/"), url).toBe(false);
    }
  });

  it("gives every URL a real date that is not in the future", () => {
    for (const entry of entries) {
      expect(entry.lastModified, entry.url).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(String(entry.lastModified))), entry.url).toBe(false);
      expect(String(entry.lastModified) <= today, entry.url).toBe(true);
    }
  });

  it("dates each page by its own last change, not by the build", () => {
    for (const page of SITE_PAGES.filter((page) => page.path !== "/blog")) {
      const entry = entries.find((candidate) => candidate.url === absoluteUrl(page.path));
      expect(entry?.lastModified, page.path).toBe(page.lastModified);
    }
    for (const post of getAllPostsMeta()) {
      const entry = entries.find((candidate) => candidate.url === absoluteUrl(`/blog/${post.slug}`));
      expect(entry?.lastModified, post.slug).toBe(lastChanged(post));
    }
    expect(new Set(entries.map((entry) => entry.lastModified)).size).toBeGreaterThan(1);
  });

  it("dates the guides index by the newest guide", () => {
    const newest = getAllPostsMeta().map(lastChanged).sort().at(-1);
    const index = entries.find((entry) => entry.url === absoluteUrl("/blog"));
    expect(String(index?.lastModified) >= String(newest)).toBe(true);
  });

  it("does not list the pages that were taken down", () => {
    for (const path of RETIRED) {
      expect(urls).not.toContain(`${SITE_URL}${path}`);
    }
  });

  it("has no duplicate URLs", () => {
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("redirects", () => {
  it("sends every retired page somewhere live, as a temporary redirect", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    const list = Array.isArray(redirects) ? redirects : [];
    for (const path of RETIRED) {
      const redirect = list.find((entry) => entry.source === path);
      expect(redirect, path).toBeDefined();
      expect(redirect?.permanent).toBe(false);
      expect(REDIRECT_TARGETS).toContain(redirect?.destination);
    }
  });

  it("sends the old pricing and service catalogue pages to /services", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    const list = Array.isArray(redirects) ? redirects : [];
    const destinationOf = (source: string) => list.find((entry) => entry.source === source)?.destination;
    expect(destinationOf("/pricing")).toBe("/services");
    expect(destinationOf("/service-catalog")).toBe("/services");
    expect(destinationOf("/service-catalog/:path*")).toBe("/services");
    expect(destinationOf("/page")).toBe("/");
  });

  it("never redirects a live page", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    const sources = (Array.isArray(redirects) ? redirects : []).map((entry) => entry.source);
    for (const page of SITE_PAGES) {
      expect(sources).not.toContain(page.path);
    }
  });

  it("does not redirect a published post", async () => {
    const redirects = (await nextConfig.redirects?.()) ?? [];
    const sources = (Array.isArray(redirects) ? redirects : []).map((entry) => entry.source);
    for (const post of getAllPostsMeta()) {
      expect(sources).not.toContain(`/blog/${post.slug}`);
    }
  });
});

describe("security headers", () => {
  it("sends HSTS as a plain max-age, without preload or includeSubDomains", async () => {
    const rules = (await nextConfig.headers?.()) ?? [];
    const hsts = rules
      .flatMap((rule) => rule.headers)
      .filter((header) => header.key === "Strict-Transport-Security");

    expect(hsts).toHaveLength(1);
    expect(hsts[0].value).toMatch(/^max-age=\d+$/);
  });
});

describe("preview host noindex", () => {
  async function rules() {
    return (await nextConfig.headers?.()) ?? [];
  }

  async function robotsRules() {
    return (await rules()).filter((rule) => rule.headers.some((header) => header.key === "X-Robots-Tag"));
  }

  it("sends noindex from one rule, and that rule only matches on the host", async () => {
    const matching = await robotsRules();
    expect(matching).toHaveLength(1);
    const [rule] = matching;
    expect(rule.source).toBe("/(.*)");
    expect(rule.headers).toEqual([{ key: "X-Robots-Tag", value: "noindex, nofollow" }]);
    expect(rule.has).toHaveLength(1);
    expect(rule.has?.[0].type).toBe("host");
    expect(rule.missing).toBeUndefined();
  });

  it("matches the vercel.app hosts", async () => {
    const [rule] = await robotsRules();
    const pattern = String(rule.has?.[0].value);
    for (const host of PREVIEW_HOSTS) {
      expect(hostMatches(pattern, host), host).toBe(true);
    }
  });

  it("can never match the production hosts", async () => {
    const [rule] = await robotsRules();
    const pattern = String(rule.has?.[0].value);
    const neverMatch = [
      ...PRODUCTION_HOSTS,
      new URL(SITE_URL).host,
      "signalhaus.ai:443",
      "vercel.app.signalhaus.ai",
      "localhost:3000",
    ];
    for (const host of neverMatch) {
      expect(hostMatches(pattern, host), host).toBe(false);
    }
  });

  it("leaves the security headers on every host", async () => {
    const unconditional = (await rules()).filter((rule) => !rule.has && !rule.missing);
    expect(unconditional).toHaveLength(1);
    expect(unconditional[0].source).toBe("/(.*)");
    expect(unconditional[0].headers.map((header) => header.key)).toContain("Content-Security-Policy");
    expect(unconditional[0].headers.map((header) => header.key)).not.toContain("X-Robots-Tag");
  });

  it("keeps robots.txt open, so a crawler can fetch a page and read the header", () => {
    const config = robots();
    const list = Array.isArray(config.rules) ? config.rules : [config.rules];
    expect(list).toEqual([{ userAgent: "*", allow: "/", disallow: "/api/" }]);
  });
});

describe("robots", () => {
  it("allows the site, keeps the API out and points at the sitemap", () => {
    const config = robots();
    expect(config.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
    expect(JSON.stringify(config.rules)).toContain("/api/");
  });
});

describe("feed", () => {
  it("is RSS with one item per published post", async () => {
    const response = feed();
    expect(response.headers.get("Content-Type")).toContain("application/rss+xml");
    const xml = await response.text();
    expect(xml.startsWith("<?xml")).toBe(true);
    const posts = getAllPostsMeta();
    expect(xml.match(/<item>/g)).toHaveLength(posts.length);
    for (const post of posts) {
      expect(xml).toContain(`<link>${SITE_URL}/blog/${post.slug}</link>`);
    }
  });
});

describe("llms.txt", () => {
  async function body() {
    return llmsTxt().text();
  }

  it("is served as plain text", () => {
    expect(llmsTxt().headers.get("Content-Type")).toBe("text/plain; charset=utf-8");
  });

  it("opens with the site name and a one-line summary", async () => {
    const lines = (await body()).split("\n");
    expect(lines[0]).toBe("# Signalhaus");
    expect(lines[2]).toBe(`> ${SITE.description}`);
  });

  it("says who runs it and which Signalhaus this is", async () => {
    const text = await body();
    expect(text).toContain(SITE.legalName);
    expect(text).toContain(SITE.founder.name);
    expect(text).toContain(SITE.founder.bio);
    expect(text).toContain(SITE.disambiguation);
    for (const namesake of NAMESAKES) {
      expect(text).toContain(namesake.name);
    }
  });

  it("says who it is for in the page's own words, with no funding stage", async () => {
    const text = await body();
    expect(text).toContain(`- Who it is for: ${FIT_FOR.answer}`);
    expect(text).toContain("early-stage founders");
    expect(text).not.toMatch(/pre-seed|series [a-d]\b/i);
  });

  it("links every live page and every published guide, in the canonical form", async () => {
    const text = await body();
    for (const page of SITE_PAGES) {
      expect(text).toContain(`(${absoluteUrl(page.path)})`);
    }
    for (const post of getAllPostsMeta()) {
      expect(text).toContain(`[${post.title}](${absoluteUrl(`/blog/${post.slug}`)})`);
    }
    const links = Array.from(text.matchAll(/\]\(([^)]+)\)/g), (match) => match[1]);
    for (const url of links.filter((link) => link.startsWith(SITE_URL))) {
      expect(url.endsWith("/"), url).toBe(false);
    }
  });

  it("does not link a retired page", async () => {
    const text = await body();
    for (const path of RETIRED) {
      expect(text).not.toContain(`(${SITE_URL}${path})`);
    }
  });

  it("carries no price, percentage or markup", async () => {
    const text = await body();
    expect(text).not.toMatch(/[$£€]\s?\d/);
    expect(text).not.toMatch(/\d\s?%/);
    expect(text).not.toMatch(/<[a-z!/]/i);
    expect(text).toContain("no price is published");
  });

  it("stays short enough to read in one go", async () => {
    expect((await body()).length).toBeLessThan(6000);
  });
});
