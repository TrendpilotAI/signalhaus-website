import type { ServiceInput } from "./jsonld";

/*
 * What Signalhaus offers and who it suits, in one place. The services page
 * shows these lines, and the Service and FAQPage JSON-LD and /llms.txt are
 * built from the same strings, so the markup can never say something the
 * page does not.
 *
 * TODO(pricing): no price appears anywhere in this file on purpose. Nathan
 * has not confirmed a public starting price. When he does, add it here as
 * one field (the amount, the currency and what it buys), render it as the
 * price line on /services, and pass it to serviceJsonLd() for the Offer.
 * Do not write a placeholder figure, and do not bring back a price from the
 * old site. See content/research/removed-claims.md, section 1.
 */

export const SERVICE: ServiceInput = {
  name: "AI growth advisory for founders",
  serviceType: "Growth advisory",
  path: "/services",
  audience: "Early-stage startup founders",
  description:
    "Advice from Nathan Stevenson on positioning, priorities, investor due diligence and the numbers. AI agents do the research, the tracking and a lot of the follow-up between weekly calls.",
};

export interface FitSection {
  /** The heading, written as the question a buyer would ask. */
  question: string;
  /** The direct answer. It is shown under the heading and used in the FAQPage JSON-LD. */
  answer: string;
  points: string[];
}

export const FIT_FOR: FitSection = {
  question: "Who is Signalhaus for?",
  answer:
    "It's for early-stage founders, usually somewhere between pre-seed and Series A, who want a person to think with and AI agents to carry the legwork between calls.",
  points: [
    "The growth work still lands on you or a small team.",
    "You're stuck on who to sell to, what to do first, which numbers matter, or what an investor will ask.",
    "You can make a short meeting at the start of the week and a short review at the end.",
    "You want your own team to own the system, with the playbooks written down.",
    "You're happy to start with a sheet and practical, affordable tools.",
  ],
};

export const FIT_NOT_FOR: FitSection = {
  question: "Who is it not for?",
  answer:
    "It isn't a fit if you want the work taken off your hands completely, or if you need a large build more than you need advice.",
  points: [
    "You want to hand growth to someone else and not think about it. An agency or a full-time hire suits that better.",
    "You're a large company looking for a custom AI or data build. The work here is advice and a weekly rhythm for founders.",
    "You don't have time for a weekly call. The rhythm is what makes the rest work.",
    "You want a guaranteed result. Nobody can promise one, and I won't.",
  ],
};
