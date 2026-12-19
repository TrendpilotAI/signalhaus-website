import { afterEach, describe, expect, it, vi } from "vitest";
import { AI_REFERRAL_EVENT, trackVisitStart } from "../../analytics";
import {
  FIRST_TOUCH_STORAGE_KEY,
  collectAttribution,
  looksLikeVisitStart,
  rememberFirstTouch,
} from "../attribution";
import { buildLeadEmail, leadDiscoveryRows, leadSummaryRows } from "../email";
import type { SinkContext } from "../pipeline";
import { slackSink } from "../sinks";
import { noteContent, opportunityDescription } from "../sinks/lightfield";
import type { Lead } from "../schema";
import { makeLead, silentLogger } from "./fixtures";

function leadFrom(referrer: string | null, utm: Lead["attribution"]["utm"] = {}, heardFrom: Lead["heardFrom"] = null) {
  return makeLead({ heardFrom, attribution: { ...makeLead().attribution, referrer, utm } });
}

describe("leadDiscoveryRows", () => {
  it("is empty for an ordinary lead, so nothing changes for one", () => {
    expect(leadDiscoveryRows(makeLead())).toEqual([]);
  });

  it("shows what the visitor picked in the form", () => {
    expect(leadDiscoveryRows(leadFrom("https://www.google.com/", {}, "ai-assistant"))).toEqual([
      ["Heard about us from", "AI assistant (ChatGPT, Claude, Perplexity, etc.)"],
    ]);
  });

  it("shows the AI assistant the visit started at", () => {
    expect(leadDiscoveryRows(leadFrom("https://chatgpt.com/"))).toEqual([["AI referral", "ChatGPT"]]);
    expect(leadDiscoveryRows(leadFrom(null, { source: "perplexity" }))).toEqual([["AI referral", "Perplexity"]]);
  });

  it("shows both when both are known, even when they disagree", () => {
    expect(leadDiscoveryRows(leadFrom("https://claude.ai/", {}, "search"))).toEqual([
      ["Heard about us from", "Search engine"],
      ["AI referral", "Claude"],
    ]);
  });
});

describe("where the discovery rows go", () => {
  const lead = leadFrom("https://www.perplexity.ai/search/x", {}, "ai-assistant");

  it("puts them in the summary, before the received time and the lead ID", () => {
    const labels = leadSummaryRows(lead).map(([label]) => label);
    expect(labels.slice(-4)).toEqual(["Heard about us from", "AI referral", "Received", "Lead ID"]);
    expect(leadSummaryRows(makeLead()).map(([label]) => label)).not.toContain("AI referral");
  });

  it("puts them in the notification email", () => {
    const email = buildLeadEmail(lead);
    expect(email.text).toContain("Heard about us from: AI assistant (ChatGPT, Claude, Perplexity, etc.)");
    expect(email.text).toContain("AI referral: Perplexity");
    expect(email.html).toContain("<td><strong>AI referral</strong></td><td>Perplexity</td>");
  });

  it("puts them in the Lightfield note and the opportunity description", () => {
    expect(noteContent(lead)).toContain("- **AI referral:** Perplexity");
    expect(noteContent(lead)).toContain("- **Heard about us from:** AI assistant (ChatGPT, Claude, Perplexity, etc.)");
    expect(opportunityDescription(lead)).toContain("\nAI referral: Perplexity\n");
    expect(opportunityDescription(makeLead())).not.toContain("AI referral");
  });

  it("puts them in the Slack message", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response("ok"));
    const ctx: SinkContext = {
      env: { LEAD_SLACK_ENABLED: "true", SLACK_WEBHOOK_URL: "https://hooks.slack.test/x" },
      fetch: fetchMock,
      logger: silentLogger(),
      signal: new AbortController().signal,
    };

    await slackSink.deliver(lead, ctx);
    const withAi = String(fetchMock.mock.calls[0][1]?.body);
    expect(withAi).toContain("*AI referral*\\nPerplexity");
    expect(withAi).toContain("*Heard about us from*\\nAI assistant (ChatGPT, Claude, Perplexity, etc.)");

    await slackSink.deliver(makeLead(), ctx);
    const plain = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
    expect(plain.blocks[1].fields).toHaveLength(4);
  });
});

const HOST = "www.signalhaus.ai";

interface BrowserOptions {
  pathname?: string;
  referrer?: string;
  search?: string;
  /** Every sessionStorage call throws, as it does when the browser blocks storage. */
  blocked?: boolean;
  /** Reads work and writes throw, as they do when storage is full. */
  readOnly?: boolean;
  navigationType?: string;
}

/**
 * Stands in for one page load. Each call makes a new window, which is what a
 * full page load does. The returned `goTo` changes the URL on the same window,
 * which is what a client-side navigation does.
 */
function loadPage(options: BrowserOptions = {}) {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => {
      if (options.blocked) throw new Error("blocked");
      return store.get(key) ?? null;
    },
    setItem: (key: string, value: string) => {
      if (options.blocked || options.readOnly) throw new Error("blocked");
      store.set(key, value);
    },
  };
  const location = { pathname: options.pathname ?? "/blog/some-guide", search: options.search ?? "", host: HOST };
  const gtag = vi.fn();
  const clarity = vi.fn();
  vi.stubGlobal("window", {
    location,
    sessionStorage: storage,
    performance: {
      getEntriesByType: () => (options.navigationType ? [{ type: options.navigationType }] : []),
    },
    gtag,
    clarity,
  });
  vi.stubGlobal("document", { referrer: options.referrer ?? "" });
  return {
    store,
    gtag,
    clarity,
    goTo(pathname: string) {
      location.pathname = pathname;
      location.search = "";
    },
  };
}

describe("rememberFirstTouch", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stores the first page of a visit and hands it back", () => {
    const { store } = loadPage({ referrer: "https://chatgpt.com/" });
    const firstTouch = rememberFirstTouch();

    expect(firstTouch).toEqual({ landingPath: "/blog/some-guide", referrer: "https://chatgpt.com/", utm: {} });
    expect(JSON.parse(store.get(FIRST_TOUCH_STORAGE_KEY) ?? "null")).toEqual(firstTouch);
  });

  it("returns null on a later page of the same visit, so a visit is reported once", () => {
    const { store } = loadPage({ referrer: "https://chatgpt.com/" });
    expect(rememberFirstTouch()).not.toBeNull();
    const stored = store.get(FIRST_TOUCH_STORAGE_KEY);

    expect(rememberFirstTouch()).toBeNull();
    expect(store.get(FIRST_TOUCH_STORAGE_KEY)).toBe(stored);
  });

  it("still returns the first touch when storage is blocked", () => {
    loadPage({ search: "?utm_source=chatgpt.com", blocked: true });
    expect(rememberFirstTouch()).toEqual({
      landingPath: "/blog/some-guide",
      referrer: null,
      utm: { source: "chatgpt.com" },
    });
  });

  it("returns it once per page when storage is blocked, not on every call", () => {
    loadPage({ referrer: "https://chatgpt.com/", blocked: true });
    expect(rememberFirstTouch()).not.toBeNull();
    expect(rememberFirstTouch()).toBeNull();
    expect(rememberFirstTouch()).toBeNull();
  });

  it("returns it once per page when storage can be read but not written", () => {
    loadPage({ referrer: "https://chatgpt.com/", readOnly: true });
    expect(rememberFirstTouch()).not.toBeNull();
    expect(rememberFirstTouch()).toBeNull();
  });

  it.each(["reload", "back_forward"])(
    "does not treat a %s as a new visit when storage is blocked",
    (navigationType) => {
      loadPage({ referrer: "https://chatgpt.com/", blocked: true, navigationType });
      expect(rememberFirstTouch()).toBeNull();
    }
  );

  it("does not treat a page reached from this site as a new visit when storage is blocked", () => {
    loadPage({
      pathname: "/contact",
      search: "?utm_source=chatgpt.com",
      referrer: `https://${HOST}/blog/some-guide`,
      blocked: true,
      navigationType: "navigate",
    });
    expect(rememberFirstTouch()).toBeNull();
  });

  it("treats a fresh arrival from another site as a new visit when storage is blocked", () => {
    loadPage({ referrer: "https://chatgpt.com/", blocked: true, navigationType: "navigate" });
    expect(rememberFirstTouch()).not.toBeNull();
  });

  it("returns null on the server", () => {
    expect(rememberFirstTouch()).toBeNull();
  });
});

describe("looksLikeVisitStart", () => {
  const page = { pathname: "/services", search: "", referrer: "", host: HOST };

  it("says yes to an arrival with no referrer or with one from another site", () => {
    expect(looksLikeVisitStart(page, "navigate")).toBe(true);
    expect(looksLikeVisitStart(page, null)).toBe(true);
    expect(looksLikeVisitStart({ ...page, referrer: "https://claude.ai/chat/1" }, "navigate")).toBe(true);
    expect(looksLikeVisitStart({ ...page, referrer: "not a url" }, "navigate")).toBe(true);
  });

  it("says no to a reload, a step back or forward, and a page reached from this site", () => {
    expect(looksLikeVisitStart({ ...page, referrer: "https://claude.ai/" }, "reload")).toBe(false);
    expect(looksLikeVisitStart({ ...page, referrer: "https://claude.ai/" }, "back_forward")).toBe(false);
    expect(looksLikeVisitStart({ ...page, referrer: `https://${HOST}/blog` }, "navigate")).toBe(false);
  });
});

describe("lead attribution when storage is blocked", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("keeps the first page, referrer and UTM params across client-side navigation", () => {
    const browser = loadPage({
      referrer: "https://www.perplexity.ai/search/x",
      search: "?utm_campaign=launch",
      blocked: true,
    });
    rememberFirstTouch();
    browser.goTo("/contact");
    rememberFirstTouch();

    expect(collectAttribution("contact-page")).toEqual({
      leadSource: "contact-page",
      pagePath: "/contact",
      postSlug: null,
      landingPath: "/blog/some-guide",
      referrer: "https://www.perplexity.ai/search/x",
      utm: { campaign: "launch" },
    });
  });

  it("falls back to the current page when nothing was remembered", () => {
    loadPage({ pathname: "/contact", referrer: "https://chatgpt.com/", blocked: true });

    expect(collectAttribution("contact-page")).toEqual({
      leadSource: "contact-page",
      pagePath: "/contact",
      postSlug: null,
      landingPath: "/contact",
      referrer: "https://chatgpt.com/",
      utm: {},
    });
  });

  it("still reads the stored first touch when storage works", () => {
    const browser = loadPage({ referrer: "https://gemini.google.com/app" });
    rememberFirstTouch();
    browser.goTo("/contact");

    expect(collectAttribution("contact-page")).toMatchObject({
      pagePath: "/contact",
      landingPath: "/blog/some-guide",
      referrer: "https://gemini.google.com/app",
    });
  });
});

describe("trackVisitStart", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const aiEvent = ["event", AI_REFERRAL_EVENT, { event_category: "acquisition", event_label: "chatgpt", ai_source: "chatgpt" }];

  it("reports an AI referral once per visit", () => {
    const { gtag, clarity } = loadPage({ referrer: "https://chatgpt.com/" });
    trackVisitStart();
    trackVisitStart();

    expect(gtag.mock.calls).toEqual([aiEvent]);
    expect(clarity.mock.calls).toEqual([["set", "ai_source", "chatgpt"]]);
  });

  it.each([
    ["blocked", { blocked: true }],
    ["full", { readOnly: true }],
  ])("reports it once, not on every call, when sessionStorage is %s", (_state, storage) => {
    const { gtag, clarity } = loadPage({ referrer: "https://chatgpt.com/", ...storage });
    trackVisitStart();
    trackVisitStart();
    trackVisitStart();

    expect(gtag.mock.calls).toEqual([aiEvent]);
    expect(clarity.mock.calls).toEqual([["set", "ai_source", "chatgpt"]]);
  });

  it("does not report it again on a reload or a later page load when sessionStorage is blocked", () => {
    const landing = loadPage({ referrer: "https://chatgpt.com/", blocked: true, navigationType: "navigate" });
    trackVisitStart();
    expect(landing.gtag).toHaveBeenCalledTimes(1);
    expect(landing.clarity).toHaveBeenCalledTimes(1);

    const laterLoads: BrowserOptions[] = [
      { referrer: "https://chatgpt.com/", navigationType: "reload" },
      { referrer: "https://chatgpt.com/", navigationType: "back_forward" },
      {
        pathname: "/contact",
        search: "?utm_source=chatgpt",
        referrer: `https://${HOST}/blog/some-guide`,
        navigationType: "navigate",
      },
    ];
    for (const options of laterLoads) {
      const later = loadPage({ ...options, blocked: true });
      trackVisitStart();
      trackVisitStart();

      expect(later.gtag, options.navigationType).not.toHaveBeenCalled();
      expect(later.clarity, options.navigationType).not.toHaveBeenCalled();
    }
  });

  it("reports nothing for a visit that did not start at an AI assistant", () => {
    const { gtag, clarity } = loadPage({ referrer: "https://www.google.com/", blocked: true });
    trackVisitStart();

    expect(gtag).not.toHaveBeenCalled();
    expect(clarity).not.toHaveBeenCalled();
  });
});
