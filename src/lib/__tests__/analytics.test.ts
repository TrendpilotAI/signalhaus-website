import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AI_REFERRAL_EVENT,
  AI_REFERRAL_MAX_TRIES,
  AI_REFERRAL_RETRY_MS,
  reportAiReferral,
  sendAiReferral,
  type AnalyticsTarget,
} from "../analytics";

describe("sendAiReferral", () => {
  it("sends one Google Analytics event and one Clarity tag", () => {
    const target = { gtag: vi.fn(), clarity: vi.fn() };
    const sent = sendAiReferral("chatgpt", target);

    expect(sent).toEqual({ ga: true, clarity: true });
    expect(target.gtag).toHaveBeenCalledTimes(1);
    expect(target.gtag).toHaveBeenCalledWith("event", AI_REFERRAL_EVENT, {
      event_category: "acquisition",
      event_label: "chatgpt",
      ai_source: "chatgpt",
    });
    expect(target.clarity).toHaveBeenCalledTimes(1);
    expect(target.clarity).toHaveBeenCalledWith("set", "ai_source", "chatgpt");
  });

  it("sends nothing, and does not throw, when no analytics tag is on the page", () => {
    expect(sendAiReferral("claude", {})).toEqual({ ga: false, clarity: false });
  });

  it("tells only the tag that has loaded", () => {
    const target = { gtag: vi.fn() };
    expect(sendAiReferral("perplexity", target)).toEqual({ ga: true, clarity: false });
  });

  it("does not tell a tag twice", () => {
    const target = { gtag: vi.fn(), clarity: vi.fn() };
    const first = sendAiReferral("gemini", { gtag: target.gtag });
    const second = sendAiReferral("gemini", target, first);

    expect(second).toEqual({ ga: true, clarity: true });
    expect(target.gtag).toHaveBeenCalledTimes(1);
    expect(target.clarity).toHaveBeenCalledTimes(1);
  });

  it("sends the assistant's name and nothing about the visitor", () => {
    const target = { gtag: vi.fn(), clarity: vi.fn() };
    sendAiReferral("copilot", target);
    const everything = JSON.stringify([target.gtag.mock.calls, target.clarity.mock.calls]);
    expect(everything).not.toMatch(/https?:|@|referrer/);
  });
});

describe("reportAiReferral", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reports straight away when the tags are already there, and then stops", () => {
    const target = { gtag: vi.fn(), clarity: vi.fn() };
    reportAiReferral("chatgpt", target);
    vi.advanceTimersByTime(AI_REFERRAL_RETRY_MS * AI_REFERRAL_MAX_TRIES * 2);

    expect(target.gtag).toHaveBeenCalledTimes(1);
    expect(target.clarity).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("waits for a tag that loads a moment later", () => {
    const target: AnalyticsTarget = {};
    reportAiReferral("claude", target);

    const gtag = vi.fn();
    const clarity = vi.fn();
    target.gtag = gtag;
    vi.advanceTimersByTime(AI_REFERRAL_RETRY_MS);
    expect(gtag).toHaveBeenCalledTimes(1);

    target.clarity = clarity;
    vi.advanceTimersByTime(AI_REFERRAL_RETRY_MS);
    expect(clarity).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(AI_REFERRAL_RETRY_MS * AI_REFERRAL_MAX_TRIES);
    expect(gtag).toHaveBeenCalledTimes(1);
    expect(clarity).toHaveBeenCalledTimes(1);
  });

  it("gives up after a few seconds when analytics is switched off", () => {
    reportAiReferral("perplexity", {});
    vi.advanceTimersByTime(AI_REFERRAL_RETRY_MS * AI_REFERRAL_MAX_TRIES * 2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops trying when it is cancelled", () => {
    const target: AnalyticsTarget = {};
    const cancel = reportAiReferral("gemini", target);
    cancel();

    const gtag = vi.fn();
    target.gtag = gtag;
    vi.advanceTimersByTime(AI_REFERRAL_RETRY_MS * AI_REFERRAL_MAX_TRIES * 2);
    expect(gtag).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
});
