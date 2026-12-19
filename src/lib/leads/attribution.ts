import { UTM_KEYS, type LeadAttribution, type UtmParams } from "./schema";

export const FIRST_TOUCH_STORAGE_KEY = "signalhaus:first-touch";

export interface FirstTouch {
  landingPath: string;
  referrer: string | null;
  utm: UtmParams;
}

export function parseUtm(search: string): UtmParams {
  const params = new URLSearchParams(search);
  const utm: UtmParams = {};
  for (const key of UTM_KEYS) {
    const value = params.get(`utm_${key}`)?.trim();
    if (value) utm[key] = value;
  }
  return utm;
}

/** A referrer on the same host says nothing about where the visitor came from. */
export function externalReferrer(referrer: string, currentHost: string): string | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.host === currentHost ? null : url.toString();
  } catch {
    return null;
  }
}

export function parseFirstTouch(raw: string | null): FirstTouch | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.landingPath !== "string") return null;
    const utm: UtmParams = {};
    if (typeof record.utm === "object" && record.utm !== null) {
      for (const key of UTM_KEYS) {
        const value = (record.utm as Record<string, unknown>)[key];
        if (typeof value === "string" && value) utm[key] = value;
      }
    }
    return {
      landingPath: record.landingPath,
      referrer: typeof record.referrer === "string" ? record.referrer : null,
      utm,
    };
  } catch {
    return null;
  }
}

export interface PageContext {
  pathname: string;
  search: string;
  referrer: string;
  host: string;
}

export function firstTouchFromPage(page: PageContext): FirstTouch {
  return {
    landingPath: page.pathname,
    referrer: externalReferrer(page.referrer, page.host),
    utm: parseUtm(page.search),
  };
}

export interface AttributionInput {
  leadSource: string;
  postSlug?: string | null;
  page: PageContext;
  firstTouch: FirstTouch | null;
}

/**
 * UTM params on the current URL win. Otherwise the first-touch values from
 * earlier in the visit are used, so a visitor who lands on a post with UTM
 * params and submits from /contact keeps their campaign.
 */
export function buildAttribution(input: AttributionInput): LeadAttribution {
  const current = firstTouchFromPage(input.page);
  const hasCurrentUtm = Object.keys(current.utm).length > 0;

  return {
    leadSource: input.leadSource,
    pagePath: input.page.pathname,
    postSlug: input.postSlug ?? null,
    landingPath: input.firstTouch?.landingPath ?? current.landingPath,
    referrer: input.firstTouch?.referrer ?? current.referrer,
    utm: hasCurrentUtm ? current.utm : (input.firstTouch?.utm ?? {}),
  };
}

function readPage(): PageContext {
  return {
    pathname: window.location.pathname,
    search: window.location.search,
    referrer: document.referrer,
    host: window.location.host,
  };
}

/**
 * The first touch of a page whose sessionStorage is blocked, kept against its
 * window. A window lasts as long as the page does, so the entry holds across
 * client-side navigation and is gone after a full page load.
 */
const unstoredFirstTouch = new WeakMap<Window, FirstTouch>();

function readFirstTouch(): FirstTouch | null {
  try {
    const stored = parseFirstTouch(window.sessionStorage.getItem(FIRST_TOUCH_STORAGE_KEY));
    if (stored) return stored;
  } catch {
    // Storage is blocked. The copy kept for this page is used instead.
  }
  return unstoredFirstTouch.get(window) ?? null;
}

/** How the browser got to this page: "navigate", "reload", "back_forward" or "prerender". */
function readNavigationType(): string | null {
  try {
    const entries = window.performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    return entries[0]?.type ?? null;
  } catch {
    return null;
  }
}

function referrerHost(referrer: string): string | null {
  try {
    return new URL(referrer).host;
  } catch {
    return null;
  }
}

/**
 * Whether a page load looks like the start of a visit, judged from the page
 * alone. Only used when sessionStorage cannot say. A reload, a step back or
 * forward, and a page reached from this site are all later loads of a visit
 * that has already started.
 */
export function looksLikeVisitStart(page: PageContext, navigationType: string | null): boolean {
  if (navigationType === "reload" || navigationType === "back_forward") return false;
  return referrerHost(page.referrer) !== page.host;
}

/**
 * Call when a page loads. Keeps the first page, referrer and UTM params of
 * the visit.
 *
 * Returns the first touch when this load is the start of the visit, and null
 * on every later call. That lets the caller report where a visit came from
 * once.
 *
 * sessionStorage decides which load is the first. When it is blocked, the
 * first touch is kept in memory for the life of the page, so a second call on
 * the same page returns null and a lead form still gets its attribution. A
 * later full page load starts with an empty memory, so it only counts as the
 * start of a visit when it looks like one.
 */
export function rememberFirstTouch(): FirstTouch | null {
  if (typeof window === "undefined") return null;
  const page = readPage();
  const firstTouch = firstTouchFromPage(page);
  try {
    if (window.sessionStorage.getItem(FIRST_TOUCH_STORAGE_KEY)) return null;
    window.sessionStorage.setItem(FIRST_TOUCH_STORAGE_KEY, JSON.stringify(firstTouch));
    return firstTouch;
  } catch {
    if (unstoredFirstTouch.has(window)) return null;
    unstoredFirstTouch.set(window, firstTouch);
    return looksLikeVisitStart(page, readNavigationType()) ? firstTouch : null;
  }
}

export function collectAttribution(leadSource: string, postSlug?: string | null): LeadAttribution {
  return buildAttribution({
    leadSource,
    postSlug,
    page: readPage(),
    firstTouch: readFirstTouch(),
  });
}
