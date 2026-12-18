export const SITE_URL = "https://www.signalhaus.ai";

export const TOOLKIT_URL =
  "https://gamma.app/docs/Data-Driven-Decision-Making-Toolkit-From-Analytics-to-Visualiza-smz2m6k9t7u666d";

/**
 * Other businesses with a similar name that answer engines have mixed up with
 * this one. The list comes from the December 2026 AEO audit. It is used for
 * the plain "which Signalhaus is this" note on /about, in /llms.txt and in the
 * Organization JSON-LD, so all three say the same thing.
 */
export const NAMESAKES = [
  { name: "Signal House", note: "an SMS messaging provider" },
  { name: "signal-haus.com" },
  { name: "signalha.us" },
  { name: "signal.haus" },
] as const;

function namesakeList(): string {
  const names = NAMESAKES.map((entry) => ("note" in entry ? `${entry.name} (${entry.note})` : entry.name));
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

interface SiteConfig {
  name: string;
  legalName: string;
  alternateNames: readonly string[];
  url: string;
  tagline: string;
  description: string;
  disambiguation: string;
  topics: readonly string[];
  founder: {
    name: string;
    jobTitle: string;
    bio: string;
    sameAs: readonly string[];
  };
  sameAs: readonly string[];
}

export const SITE: SiteConfig = {
  name: "Signalhaus",
  legalName: "Signalhaus LLC",
  /** Other spellings of the same name. Not other brands. */
  alternateNames: ["SignalHaus", "Signalhaus.ai"],
  url: SITE_URL,
  tagline: "Services-as-Software for founders",
  description:
    "Signalhaus is Nathan Stevenson's AI growth advisory for founders. Plain help with positioning, priorities, due diligence and the numbers, delivered as Services-as-Software.",
  /** One sentence that tells this Signalhaus apart from the others. */
  disambiguation: `Signalhaus LLC, at signalhaus.ai, is Nathan Stevenson's AI growth advisory for founders. It is not connected to ${namesakeList()}.`,
  /** What the advisory covers, in the words the guides already use. */
  topics: [
    "Startup positioning",
    "Founder prioritization",
    "Investor due diligence preparation",
    "Data-driven decision making for startups",
    "Go-to-market for early-stage startups",
    "Services-as-Software",
  ],
  founder: {
    name: "Nathan Stevenson",
    /*
     * "Founder" and nothing longer. The older "Founder & CEO" title was taken
     * out as unconfirmed. See content/research/removed-claims.md.
     */
    jobTitle: "Founder",
    // The only bio the site is allowed to carry. See content/research/removed-claims.md.
    bio: "AI fintech founder and former quantitative researcher at CQS, an alternative asset manager.",
    /*
     * Profiles that are confirmed to be this Nathan Stevenson. The AEO audit
     * names nathanstevenson.com as his, and the /ai page was checked by hand:
     * it describes the same person and links back to signalhaus.ai. The root
     * of that domain is an unrelated page, so it is not listed. Add a URL here
     * only once Nathan has confirmed it. Never guess a profile URL.
     */
    sameAs: ["https://nathanstevenson.com/ai"],
  },
  /*
   * Confirmed company profiles. Empty on purpose: no company profile has been
   * confirmed yet, and the old LinkedIn company link was removed as unverified.
   */
  sameAs: [],
};

/** The one call to action the site uses. Every button and closing card says this. */
export const PRIMARY_CTA = {
  label: "Tell me what you're working on",
  href: "/contact",
} as const;

/**
 * The one way the site writes its own URLs: no trailing slash, and the home
 * page is the bare origin. That is the form Next.js writes into the canonical
 * tag, so the sitemap, JSON-LD, feed and llms.txt all agree with it.
 */
export function absoluteUrl(path: string): string {
  if (/^https?:\/\//.test(path)) return path;
  const trimmed = path.replace(/^\/+|\/+$/g, "");
  return trimmed ? `${SITE_URL}/${trimmed}` : SITE_URL;
}
