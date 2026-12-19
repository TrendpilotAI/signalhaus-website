import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import AboutPage from "@/app/about/page";
import BlogIndexPage from "@/app/blog/page";
import ServicesPage from "@/app/services/page";
import Footer from "@/components/Footer";
import LeadForm from "@/components/LeadForm";
import { getAllPostsMeta, postsInSeries } from "@/lib/mdx";
import { FIT_FOR, FIT_NOT_FOR, SERVICE } from "@/lib/offer";
import { NAMESAKES, SITE, SITE_URL } from "@/lib/site";

const HIRING = postsInSeries(getAllPostsMeta(), "hiring");

/** Prices from the old Framer site. None was ever confirmed. */
const STALE_PRICING = [/1,?250/, /4,?800/, /25\s?k\b/i, /100\s?k\b/i, /quick\s?start/i, /growth engine/i];

function decode(html: string): string {
  return html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
}

function jsonLdIn(html: string): Array<Record<string, unknown>> {
  return Array.from(html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)).flatMap((match) => {
    const parsed: unknown = JSON.parse(match[1]);
    return (Array.isArray(parsed) ? parsed : [parsed]) as Array<Record<string, unknown>>;
  });
}

/** The page as a reader sees it: no markup and no JSON-LD. */
function visibleText(html: string): string {
  return decode(html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ");
}

describe("services page", () => {
  const html = renderToStaticMarkup(<ServicesPage />);
  const text = visibleText(html);
  const jsonLd = jsonLdIn(html);

  it("says who it is for and who it is not for, in full", () => {
    for (const section of [FIT_FOR, FIT_NOT_FOR]) {
      expect(text).toContain(section.question);
      expect(text).toContain(section.answer);
      for (const point of section.points) {
        expect(text).toContain(point);
      }
    }
  });

  it("names no funding stage, on the page or in its JSON-LD", () => {
    expect(text).toContain("early-stage founders");
    expect(text).not.toMatch(/pre-seed|series [a-d]\b/i);
    expect(JSON.stringify(jsonLd)).not.toMatch(/pre-seed|series [a-d]\b/i);
  });

  it("carries Service JSON-LD with the organisation as the provider and no price", () => {
    const service = jsonLd.find((node) => node["@type"] === "Service");
    expect(service).toMatchObject({
      "@id": `${SITE_URL}/services#service`,
      name: SERVICE.name,
      url: `${SITE_URL}/services`,
      provider: { "@type": "Organization", name: "Signalhaus" },
    });
    expect(service).not.toHaveProperty("offers");
  });

  it("only puts a question in the FAQ JSON-LD when the page shows the same question and answer", () => {
    const faq = jsonLd.find((node) => node["@type"] === "FAQPage");
    const entities = faq?.mainEntity as Array<{ name: string; acceptedAnswer: { text: string } }>;
    expect(entities.map((entity) => entity.name)).toEqual([
      "What is Services-as-Software?",
      FIT_FOR.question,
      FIT_NOT_FOR.question,
      "How does a week run?",
    ]);
    for (const entity of entities) {
      expect(text).toContain(entity.name);
      expect(text).toContain(entity.acceptedAnswer.text);
    }
  });

  it("shows no price anywhere, in the copy or the markup", () => {
    const everything = decode(html);
    expect(everything).not.toMatch(/[$£€]\s?\d/);
    expect(everything).not.toMatch(/\b(USD|GBP|EUR)\b/);
    expect(everything).not.toMatch(/\d\s?%/);
    for (const pattern of STALE_PRICING) {
      expect(everything).not.toMatch(pattern);
    }
    expect(everything).not.toMatch(/"(offers|price|priceRange|priceSpecification)"/);
  });

  it("links the three guides on choosing an advisor", () => {
    expect(HIRING).toHaveLength(3);
    for (const post of HIRING) {
      expect(html).toContain(`href="/blog/${post.slug}"`);
    }
  });
});

describe("about page", () => {
  const html = renderToStaticMarkup(<AboutPage />);
  const text = visibleText(html);

  it("says which Signalhaus this is, and names the ones it is not", () => {
    expect(text).toContain("Which Signalhaus is this?");
    expect(text).toContain(SITE.legalName);
    for (const namesake of NAMESAKES) {
      expect(text).toContain(namesake.name);
    }
  });

  it("does not link to a namesake", () => {
    for (const host of ["signal-haus.com", "signalha.us", "signal.haus", "signalhouse"]) {
      expect(html).not.toMatch(new RegExp(`href="[^"]*${host.replace(/\./g, "\\.")}`));
    }
  });

  it("carries the founder as a Person who works for the organisation", () => {
    const person = jsonLdIn(html).find((node) => node["@type"] === "Person");
    expect(person).toMatchObject({
      name: "Nathan Stevenson",
      jobTitle: "Founder",
      worksFor: { "@type": "Organization", name: "Signalhaus" },
      sameAs: [...SITE.founder.sameAs],
    });
  });
});

describe("guides index", () => {
  const html = renderToStaticMarkup(<BlogIndexPage />);

  it("links every published guide", () => {
    for (const post of getAllPostsMeta()) {
      expect(html, post.slug).toContain(`href="/blog/${post.slug}"`);
    }
  });

  it("puts the guides on choosing an advisor in their own section, after the how-to guides", () => {
    const heading = html.indexOf(">Choosing an advisor</h2>");
    expect(heading).toBeGreaterThan(-1);
    for (const post of postsInSeries(getAllPostsMeta(), "how-to")) {
      expect(html.indexOf(`href="/blog/${post.slug}"`)).toBeLessThan(heading);
    }
    for (const post of HIRING) {
      expect(html.indexOf(`href="/blog/${post.slug}"`)).toBeGreaterThan(heading);
    }
  });
});

describe("footer", () => {
  it("links every guide, with the how-to guides first", () => {
    const html = renderToStaticMarkup(<Footer />);
    const positions = getAllPostsMeta().map((post) => ({
      series: post.series,
      at: html.indexOf(`href="/blog/${post.slug}"`),
    }));
    for (const { at } of positions) expect(at).toBeGreaterThan(-1);
    const lastHowTo = Math.max(...positions.filter((p) => p.series === "how-to").map((p) => p.at));
    const firstHiring = Math.min(...positions.filter((p) => p.series === "hiring").map((p) => p.at));
    expect(lastHowTo).toBeLessThan(firstHiring);
  });
});

describe("lead form source question", () => {
  const html = decode(renderToStaticMarkup(<LeadForm source="contact" />));
  const select = html.match(/<select[^>]*name="heardFrom"[^>]*>[\s\S]*?<\/select>/)?.[0] ?? "";

  it("asks how the visitor heard about Signalhaus, with a label tied to the field", () => {
    const id = select.match(/\sid="([^"]+)"/)?.[1];
    expect(id).toBeTruthy();
    expect(html).toMatch(new RegExp(`<label for="${id}"[^>]*>How did you hear about Signalhaus\\?`));
  });

  it("offers the AI assistant answer", () => {
    expect(select).toContain('<option value="ai-assistant">AI assistant (ChatGPT, Claude, Perplexity, etc.)</option>');
  });

  it("is optional, and starts on an empty choice", () => {
    expect(select).not.toMatch(/\srequired/);
    expect(select).not.toContain("aria-invalid");
    expect(select).toMatch(/<option value="" selected="">/);
    expect(html).toMatch(/How did you hear about Signalhaus\?[^<]*<span[^>]*>\(optional\)<\/span>/);
  });
});
