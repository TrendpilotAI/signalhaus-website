"use client";

import { useEffect } from "react";
import { detectAiSource } from "@/lib/ai-referral";
import { reportAiReferral } from "@/lib/analytics";
import { rememberFirstTouch } from "@/lib/leads/attribution";

/**
 * Remembers the first page, referrer and UTM params of a visit so a lead form
 * filled in a few pages later still knows where the visitor came from.
 * Stored in sessionStorage only. Nothing leaves the browser until a form is sent.
 *
 * When the visit started at an AI assistant (ChatGPT, Perplexity, Gemini,
 * Claude or Copilot), that is reported once to whichever analytics tags are
 * switched on. With no analytics env vars set, nothing is sent anywhere.
 */
export default function AttributionTracker() {
  useEffect(() => {
    const firstTouch = rememberFirstTouch();
    if (!firstTouch) return;
    const aiSource = detectAiSource(firstTouch);
    if (!aiSource) return;
    return reportAiReferral(aiSource);
  }, []);
  return null;
}
