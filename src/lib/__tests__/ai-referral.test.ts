import { describe, expect, it } from "vitest";
import {
  AI_SOURCES,
  aiSourceFromReferrer,
  aiSourceFromUtmSource,
  aiSourceLabel,
  detectAiSource,
} from "../ai-referral";

describe("AI_SOURCES", () => {
  it("covers the five assistants in the AEO plan", () => {
    const hosts = AI_SOURCES.flatMap((source) => source.hosts);
    for (const host of [
      "chatgpt.com",
      "perplexity.ai",
      "gemini.google.com",
      "claude.ai",
      "copilot.microsoft.com",
    ]) {
      expect(hosts).toContain(host);
    }
    expect(AI_SOURCES.map((source) => source.id)).toEqual(["chatgpt", "perplexity", "gemini", "claude", "copilot"]);
  });

  it("has a readable name for each one", () => {
    expect(aiSourceLabel("chatgpt")).toBe("ChatGPT");
    expect(aiSourceLabel("copilot")).toBe("Microsoft Copilot");
  });
});

describe("aiSourceFromReferrer", () => {
  it.each([
    ["https://chatgpt.com/", "chatgpt"],
    ["https://chatgpt.com/c/abc-123", "chatgpt"],
    ["https://chat.openai.com/", "chatgpt"],
    ["https://www.perplexity.ai/search/some-question", "perplexity"],
    ["https://perplexity.ai/", "perplexity"],
    ["https://gemini.google.com/app", "gemini"],
    ["https://claude.ai/chat/1", "claude"],
    ["https://copilot.microsoft.com/", "copilot"],
    ["HTTPS://CHATGPT.COM/", "chatgpt"],
    ["http://claude.ai/", "claude"],
  ])("reads %s as %s", (referrer, source) => {
    expect(aiSourceFromReferrer(referrer)).toBe(source);
  });

  it.each([
    "https://www.google.com/",
    "https://google.com/search?q=gemini.google.com",
    "https://www.bing.com/",
    "https://microsoft.com/",
    "https://openai.com/",
    "https://notchatgpt.com/",
    "https://chatgpt.com.evil.example/",
    "https://evil.example/chatgpt.com",
    "https://evil.example/?ref=claude.ai",
    "https://www.signalhaus.ai/blog",
    "android-app://com.openai.chatgpt",
    "javascript:alert(1)",
    "not a url",
    "",
  ])("does not count %s", (referrer) => {
    expect(aiSourceFromReferrer(referrer)).toBeNull();
  });

  it("handles a missing referrer", () => {
    expect(aiSourceFromReferrer(null)).toBeNull();
    expect(aiSourceFromReferrer(undefined)).toBeNull();
  });
});

describe("aiSourceFromUtmSource", () => {
  it.each([
    ["chatgpt.com", "chatgpt"],
    ["ChatGPT.com", "chatgpt"],
    ["chatgpt", "chatgpt"],
    ["perplexity", "perplexity"],
    ["perplexity.ai", "perplexity"],
    [" claude.ai ", "claude"],
    ["copilot.microsoft.com", "copilot"],
    ["gemini", "gemini"],
  ])("reads utm_source=%s as %s", (utmSource, source) => {
    expect(aiSourceFromUtmSource(utmSource)).toBe(source);
  });

  it.each(["newsletter", "google", "linkedin", "openai", "ai", "", "   "])("does not count utm_source=%s", (utmSource) => {
    expect(aiSourceFromUtmSource(utmSource)).toBeNull();
  });
});

describe("detectAiSource", () => {
  it("finds the assistant from the referrer", () => {
    expect(detectAiSource({ referrer: "https://www.perplexity.ai/", utm: {} })).toBe("perplexity");
  });

  it("falls back to utm_source when the browser sent no referrer", () => {
    expect(detectAiSource({ referrer: null, utm: { source: "chatgpt.com" } })).toBe("chatgpt");
  });

  it("trusts the referrer over a utm_source that disagrees", () => {
    expect(detectAiSource({ referrer: "https://claude.ai/", utm: { source: "chatgpt.com" } })).toBe("claude");
  });

  it("uses utm_source when the referrer is some other site", () => {
    expect(detectAiSource({ referrer: "https://www.google.com/", utm: { source: "chatgpt.com" } })).toBe("chatgpt");
  });

  it("returns null for an ordinary visit", () => {
    expect(detectAiSource({ referrer: "https://www.google.com/", utm: { source: "newsletter" } })).toBeNull();
    expect(detectAiSource({})).toBeNull();
  });
});
