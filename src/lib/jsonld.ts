import type { FaqItem } from "./faq";
import { SITE, SITE_URL, absoluteUrl } from "./site";

export type JsonLdObject = Record<string, unknown>;

const ORGANIZATION_ID = `${SITE_URL}/#organization`;
const WEBSITE_ID = `${SITE_URL}/#website`;
const FOUNDER_ID = `${SITE_URL}/about#nathan-stevenson`;

/**
 * Serialises JSON-LD for a script tag. Escaping "<" stops a string value
 * such as "</script>" from closing the tag early.
 */
export function serializeJsonLd(data: JsonLdObject | JsonLdObject[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** The organisation as a short reference, for use inside another node. */
function organizationRef(): JsonLdObject {
  return { "@type": "Organization", "@id": ORGANIZATION_ID, name: SITE.name, url: absoluteUrl("/") };
}

/**
 * Nathan, with the role and the employer spelled out so an answer engine can
 * tell him apart from other people with the same name. `sameAs` is only
 * written when there is a confirmed profile to point at.
 */
export function personJsonLd(): JsonLdObject {
  const person: JsonLdObject = {
    "@type": "Person",
    "@id": FOUNDER_ID,
    name: SITE.founder.name,
    jobTitle: SITE.founder.jobTitle,
    description: SITE.founder.bio,
    url: absoluteUrl("/about"),
    worksFor: organizationRef(),
  };
  if (SITE.founder.sameAs.length > 0) person.sameAs = [...SITE.founder.sameAs];
  return person;
}

/**
 * The organisation. `alternateName` and `disambiguatingDescription` are there
 * because several unrelated businesses share the name. There is no address,
 * founding date, award or rating on purpose: none has been confirmed. See
 * content/research/removed-claims.md.
 */
export function organizationJsonLd(): JsonLdObject {
  const organization: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": ORGANIZATION_ID,
    name: SITE.name,
    legalName: SITE.legalName,
    alternateName: [...SITE.alternateNames],
    url: absoluteUrl("/"),
    logo: {
      "@type": "ImageObject",
      url: absoluteUrl("/icon.svg"),
    },
    description: SITE.description,
    disambiguatingDescription: SITE.disambiguation,
    slogan: SITE.tagline,
    knowsAbout: [...SITE.topics],
    founder: personJsonLd(),
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      url: absoluteUrl("/contact"),
    },
  };
  if (SITE.sameAs.length > 0) organization.sameAs = [...SITE.sameAs];
  return organization;
}

export interface ServiceInput {
  name: string;
  description: string;
  /** The page that describes the service, e.g. "/services". */
  path: string;
  serviceType: string;
  /** Who the service is for, in a few words. */
  audience: string;
}

/**
 * The advisory as a schema.org Service, provided by the organisation.
 *
 * TODO(pricing): there is no `offers` here on purpose. Nathan has not
 * confirmed a public starting price. Once he has, add it in one place
 * (a `startingPrice` on ServiceInput is the simplest) and emit:
 *
 *   offers: {
 *     "@type": "Offer",
 *     url: <the services page>,
 *     priceCurrency: "USD",
 *     priceSpecification: {
 *       "@type": "UnitPriceSpecification",
 *       minPrice: <the confirmed starting price>,
 *       priceCurrency: "USD",
 *       unitText: <"month", "project", ...>,
 *     },
 *   }
 *
 * The same figure then goes into the visible price line on /services, so
 * the markup and the page never disagree. Do not put a placeholder number
 * here, and do not reuse a price from the old site.
 */
export function serviceJsonLd(service: ServiceInput): JsonLdObject {
  const url = absoluteUrl(service.path);
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    "@id": `${url}#service`,
    name: service.name,
    serviceType: service.serviceType,
    description: service.description,
    url,
    provider: organizationRef(),
    audience: { "@type": "Audience", audienceType: service.audience },
  };
}

export function websiteJsonLd(): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": WEBSITE_ID,
    url: absoluteUrl("/"),
    name: SITE.name,
    alternateName: [...SITE.alternateNames],
    description: SITE.description,
    inLanguage: "en",
    publisher: { "@id": ORGANIZATION_ID },
  };
}

export interface ArticleInput {
  slug: string;
  title: string;
  excerpt: string;
  /** ISO date, e.g. "2026-11-23". */
  date: string;
  updated?: string;
  author: string;
  tags: string[];
  wordCount?: number;
}

export function articleUrl(slug: string): string {
  return absoluteUrl(`/blog/${slug}`);
}

function isoDate(date: string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error(`Invalid date for JSON-LD: ${date}`);
  }
  return parsed.toISOString();
}

export function articleJsonLd(post: ArticleInput): JsonLdObject {
  const url = articleUrl(post.slug);
  const article: JsonLdObject = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    headline: post.title,
    description: post.excerpt,
    datePublished: isoDate(post.date),
    dateModified: isoDate(post.updated ?? post.date),
    inLanguage: "en",
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    image: absoluteUrl(`/blog/${post.slug}/opengraph-image`),
    author:
      post.author === SITE.founder.name ? personJsonLd() : { "@type": "Person", name: post.author },
    publisher: {
      "@type": "Organization",
      "@id": ORGANIZATION_ID,
      name: SITE.name,
      logo: { "@type": "ImageObject", url: absoluteUrl("/icon.svg") },
    },
    isPartOf: { "@id": WEBSITE_ID },
  };
  if (post.tags.length > 0) article.keywords = post.tags.join(", ");
  if (post.wordCount) article.wordCount = post.wordCount;
  return article;
}

/** Returns null when there are no questions, because an empty FAQPage is invalid. */
export function faqPageJsonLd(items: FaqItem[], pageUrl: string): JsonLdObject | null {
  if (items.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "@id": `${pageUrl}#faq`,
    url: pageUrl,
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

export interface Breadcrumb {
  name: string;
  path: string;
}

export function breadcrumbJsonLd(crumbs: Breadcrumb[]): JsonLdObject {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}
