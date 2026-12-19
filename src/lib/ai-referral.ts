/**
 * The AI assistants a visitor can arrive from. A visit counts when the
 * referrer is one of the hosts below (or a subdomain of one), or when the
 * link carried a `utm_source` naming the assistant, which is how ChatGPT
 * marks the links it hands out.
 */
export const AI_SOURCES = [
  { id: "chatgpt", label: "ChatGPT", hosts: ["chatgpt.com", "chat.openai.com"] },
  { id: "perplexity", label: "Perplexity", hosts: ["perplexity.ai"] },
  { id: "gemini", label: "Gemini", hosts: ["gemini.google.com"] },
  { id: "claude", label: "Claude", hosts: ["claude.ai"] },
  { id: "copilot", label: "Microsoft Copilot", hosts: ["copilot.microsoft.com"] },
] as const;

export type AiSource = (typeof AI_SOURCES)[number]["id"];

export function aiSourceLabel(source: AiSource): string {
  return AI_SOURCES.find((entry) => entry.id === source)?.label ?? source;
}

function matchHost(host: string): AiSource | null {
  const name = host.toLowerCase().replace(/\.$/, "");
  const match = AI_SOURCES.find((entry) =>
    entry.hosts.some((known) => name === known || name.endsWith(`.${known}`))
  );
  return match?.id ?? null;
}

export function aiSourceFromReferrer(referrer: string | null | undefined): AiSource | null {
  if (!referrer) return null;
  try {
    const url = new URL(referrer);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return matchHost(url.hostname);
  } catch {
    return null;
  }
}

export function aiSourceFromUtmSource(utmSource: string | null | undefined): AiSource | null {
  const value = utmSource?.trim().toLowerCase();
  if (!value) return null;
  return AI_SOURCES.find((entry) => entry.id === value)?.id ?? matchHost(value);
}

export interface AiReferralSignals {
  referrer?: string | null;
  utm?: { source?: string };
}

/** The referrer is checked first, because it cannot be typed into a link by hand. */
export function detectAiSource(signals: AiReferralSignals): AiSource | null {
  return aiSourceFromReferrer(signals.referrer) ?? aiSourceFromUtmSource(signals.utm?.source);
}
