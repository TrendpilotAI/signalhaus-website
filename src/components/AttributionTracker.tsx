"use client";

import { useEffect } from "react";
import { trackVisitStart } from "@/lib/analytics";

/**
 * Remembers the first page, referrer and UTM params of a visit so a lead form
 * filled in a few pages later still knows where the visitor came from. Kept
 * in sessionStorage, or in memory when the browser blocks it. Nothing leaves
 * the browser until a form is sent.
 *
 * When the visit started at an AI assistant (ChatGPT, Perplexity, Gemini,
 * Claude or Copilot), that is reported once to whichever analytics tags are
 * switched on. With no analytics env vars set, nothing is sent anywhere.
 */
export default function AttributionTracker() {
  useEffect(() => trackVisitStart(), []);
  return null;
}
