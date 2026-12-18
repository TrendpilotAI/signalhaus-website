import { afterEach, describe, expect, it, vi } from "vitest";
import { FIRST_TOUCH_STORAGE_KEY, rememberFirstTouch } from "../attribution";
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

describe("rememberFirstTouch", () => {
  function stubBrowser(options: { referrer?: string; search?: string; stored?: string | null; blocked?: boolean } = {}) {
    const store = new Map<string, string>();
    if (options.stored) store.set(FIRST_TOUCH_STORAGE_KEY, options.stored);
    const storage = {
      getItem: (key: string) => {
        if (options.blocked) throw new Error("blocked");
        return store.get(key) ?? null;
      },
      setItem: (key: string, value: string) => {
        if (options.blocked) throw new Error("blocked");
        store.set(key, value);
      },
    };
    vi.stubGlobal("window", {
      location: { pathname: "/blog/some-guide", search: options.search ?? "", host: "www.signalhaus.ai" },
      sessionStorage: storage,
    });
    vi.stubGlobal("document", { referrer: options.referrer ?? "" });
    return store;
  }

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("stores the first page of a visit and hands it back", () => {
    const store = stubBrowser({ referrer: "https://chatgpt.com/" });
    const firstTouch = rememberFirstTouch();

    expect(firstTouch).toEqual({ landingPath: "/blog/some-guide", referrer: "https://chatgpt.com/", utm: {} });
    expect(JSON.parse(store.get(FIRST_TOUCH_STORAGE_KEY) ?? "null")).toEqual(firstTouch);
  });

  it("returns null on a later page of the same visit, so a visit is reported once", () => {
    const store = stubBrowser({ referrer: "https://chatgpt.com/" });
    expect(rememberFirstTouch()).not.toBeNull();
    const stored = store.get(FIRST_TOUCH_STORAGE_KEY);

    expect(rememberFirstTouch()).toBeNull();
    expect(store.get(FIRST_TOUCH_STORAGE_KEY)).toBe(stored);
  });

  it("still returns the first touch when storage is blocked", () => {
    stubBrowser({ search: "?utm_source=chatgpt.com", blocked: true });
    expect(rememberFirstTouch()).toEqual({
      landingPath: "/blog/some-guide",
      referrer: null,
      utm: { source: "chatgpt.com" },
    });
  });

  it("returns null on the server", () => {
    expect(rememberFirstTouch()).toBeNull();
  });
});
