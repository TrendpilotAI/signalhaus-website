import { detectAiSource, type AiSource } from "./ai-referral";
import { rememberFirstTouch } from "./leads/attribution";

type AnalyticsCall = (...args: unknown[]) => void;

/** The parts of `window` the analytics tags add. Either can be missing. */
export interface AnalyticsTarget {
  gtag?: AnalyticsCall;
  clarity?: AnalyticsCall;
}

declare global {
  interface Window {
    clarity?: AnalyticsCall;
  }
}

/** Which analytics tags have been told about the AI referral so far. */
export interface AiReferralSent {
  ga: boolean;
  clarity: boolean;
}

export const AI_REFERRAL_EVENT = "ai_referral";

/**
 * Tells each analytics tag that is on the page that this visit started at an
 * AI assistant. Google Analytics gets an `ai_referral` event with the
 * assistant as `ai_source`. Microsoft Clarity gets an `ai_source` tag on the
 * session, so recordings can be filtered by it.
 *
 * A tag that has not loaded yet is left for a later call. A tag whose env
 * var is not set never loads, and is simply never told.
 */
export function sendAiReferral(
  source: AiSource,
  target: AnalyticsTarget,
  sent: AiReferralSent = { ga: false, clarity: false }
): AiReferralSent {
  const next = { ...sent };
  if (!next.ga && typeof target.gtag === "function") {
    target.gtag("event", AI_REFERRAL_EVENT, {
      event_category: "acquisition",
      event_label: source,
      ai_source: source,
    });
    next.ga = true;
  }
  if (!next.clarity && typeof target.clarity === "function") {
    target.clarity("set", "ai_source", source);
    next.clarity = true;
  }
  return next;
}

export const AI_REFERRAL_RETRY_MS = 500;
export const AI_REFERRAL_MAX_TRIES = 10;

/**
 * Reports an AI referral, trying again for a few seconds while the analytics
 * scripts load. They are added after the page is interactive, so they are
 * often not there on the first try. Returns a function that stops the
 * retries, for when the component that asked goes away.
 */
export function reportAiReferral(source: AiSource, target: AnalyticsTarget = window): () => void {
  let sent: AiReferralSent = { ga: false, clarity: false };
  let tries = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const attempt = () => {
    tries += 1;
    sent = sendAiReferral(source, target, sent);
    if ((sent.ga && sent.clarity) || tries >= AI_REFERRAL_MAX_TRIES) return;
    timer = setTimeout(attempt, AI_REFERRAL_RETRY_MS);
  };
  attempt();

  return () => {
    if (timer !== undefined) clearTimeout(timer);
  };
}

/**
 * Call when a page loads. Remembers where the visit started and, when it
 * started at an AI assistant, reports that once. Returns a function that
 * stops the retries, or nothing when there was nothing to report.
 */
export function trackVisitStart(target?: AnalyticsTarget): (() => void) | undefined {
  const firstTouch = rememberFirstTouch();
  if (!firstTouch) return undefined;
  const aiSource = detectAiSource(firstTouch);
  return aiSource ? reportAiReferral(aiSource, target) : undefined;
}
