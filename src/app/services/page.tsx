import type { Metadata } from "next";
import Link from "next/link";
import ClosingCard from "@/components/ClosingCard";
import { CompactGuideRows } from "@/components/GuideRows";
import { IconAgent, IconCalendar, IconChart, IconCheck, IconClose } from "@/components/icons";
import JsonLd from "@/components/JsonLd";
import ToolkitCallout from "@/components/ToolkitCallout";
import { breadcrumbJsonLd, faqPageJsonLd, serviceJsonLd, type JsonLdObject } from "@/lib/jsonld";
import { getAllPostsMeta, postsInSeries } from "@/lib/mdx";
import { alternatesFor, shareMetadataFor } from "@/lib/metadata";
import { FIT_FOR, FIT_NOT_FOR, SERVICE, type FitSection } from "@/lib/offer";
import { absoluteUrl } from "@/lib/site";

const DESCRIPTION =
  "How Signalhaus works with founders, who it's for and who it isn't. Advice from a person, AI agents doing the legwork between calls, and three ways to work together.";

/*
 * The questions this page answers in its own headings. The same strings are
 * shown on the page and sent in the FAQPage JSON-LD.
 */
const WHAT_IS = {
  question: "What is Services-as-Software?",
  answer:
    "It's a service that runs on software and AI agents, so it can scale the way a software company does. You still talk to a person. The difference is that the research, the tracking and a lot of the follow-up get done by agents during the week.",
};

const WEEK_RUNS = {
  question: "How does a week run?",
  answer:
    "Two short meetings, with agents working in between. Each week is a set of small experiments, and real conversations with buyers shape the next one.",
};

const PAGE_FAQ = [WHAT_IS, FIT_FOR, FIT_NOT_FOR, WEEK_RUNS];

export const metadata: Metadata = {
  title: "Services",
  description: DESCRIPTION,
  alternates: alternatesFor("/services"),
  ...shareMetadataFor({ title: "Services", description: DESCRIPTION, path: "/services" }),
};

const WORK = [
  {
    title: "Target",
    body: "Work out who you're selling to. Who the buyers are, who else they could pick, and what they say in their own words.",
  },
  {
    title: "Reach",
    body: "Reach more of them. AI agents research each person first, so the message is written for that person.",
  },
  {
    title: "Message",
    body: "Find the story that's true and that stands out. Test a few versions and keep the ones that get replies.",
  },
  {
    title: "Convert",
    body: "Track what happens from first contact to customer. Look at it every week and work on the step where people drop off.",
  },
  {
    title: "Run",
    body: "Set a simple weekly rhythm and write the playbooks down, so your team owns the system.",
  },
];

const WEEK = [
  {
    icon: <IconCalendar />,
    title: "Start of the week",
    body: "A short team meeting to set the week's priorities and agree who is doing what.",
  },
  {
    icon: <IconAgent />,
    title: "During the week",
    body: "Agents gather information, work through each person's tasks and put the results into one shared sheet.",
  },
  {
    icon: <IconChart />,
    title: "End of the week",
    body: "A short review. Each person walks through their own numbers, what worked, what didn't and what moved.",
  },
];

const WAY_ROWS = ["Research", "Outreach and tracking", "Experiments", "Story and messages"];

/** One column per way of working. Each has one cell for every row in WAY_ROWS, in order. */
const WAYS = [
  {
    title: "Advisory",
    summary: "I advise, and your team does the work.",
    cells: [
      "I guide the research on customers and competitors.",
      "I recommend how to set up outreach and tracking.",
      "We plan and review the weekly experiments together.",
      "I give you message frameworks and feedback.",
    ],
  },
  {
    title: "Advisory and build",
    summary: "Advice, and I take on some of the implementation with you.",
    cells: [
      "I lead the research with your input.",
      "I set up the outreach workflow and tracking with you.",
      "We plan the experiments together and I run some of them.",
      "We develop the story and the message versions together.",
    ],
  },
  {
    title: "Hands-on",
    summary: "I do more of the building myself, so you get moving faster.",
    cells: [
      "I lead the work and hand you a playbook you can use.",
      "I build and run the outreach system and tracking with you.",
      "I design, run and tune the experiments with you.",
      "I draft the story, the versions, the outreach and the follow-up.",
    ],
  },
];

function FitCard({ section, fits }: { section: FitSection; fits: boolean }) {
  return (
    <div className={`${fits ? "callout" : "tile"} flex flex-col gap-5 !p-6 md:!p-8`}>
      <h3 className="h3">{section.question}</h3>
      <p className="text-ink">{section.answer}</p>
      <ul className="flex flex-col gap-3">
        {section.points.map((point) => (
          <li key={point} className="body-sm flex gap-3 text-ink">
            <span className={`flex-none pt-[2px] ${fits ? "text-accent" : "text-navy"}`}>
              {fits ? <IconCheck width={20} height={20} /> : <IconClose width={20} height={20} />}
            </span>
            <span>{point}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ServicesPage() {
  const hiringGuides = postsInSeries(getAllPostsMeta(), "hiring");
  const jsonLd: JsonLdObject[] = [
    breadcrumbJsonLd([
      { name: "Home", path: "/" },
      { name: "Services", path: "/services" },
    ]),
    serviceJsonLd(SERVICE),
  ];
  const faq = faqPageJsonLd(PAGE_FAQ, absoluteUrl("/services"));
  if (faq) jsonLd.push(faq);

  return (
    <>
      <JsonLd data={jsonLd} />

      <section className="page flex flex-col gap-6 pb-12 pt-10 md:pt-16">
        <p className="eyebrow">Services</p>
        <h1 className="h1 max-w-[18ch]">Advice from a person. Legwork from agents.</h1>
        <p className="lead max-w-[60ch]">
          Signalhaus is a Services-as-Software consulting firm. You get advice from me, and AI
          agents and a simple weekly rhythm carry the work between our calls.
        </p>
      </section>

      {/* The navy title card, used once, for the one definition on the page. */}
      <section className="section !pt-8" aria-labelledby="what-heading">
        <div className="page">
          <div className="title-card grid gap-6 lg:grid-cols-[5fr_7fr] lg:gap-16">
            <h2 id="what-heading" className="h2">
              {WHAT_IS.question}
            </h2>
            <p className="lead">{WHAT_IS.answer}</p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="work-heading">
        <div className="page flex flex-col gap-10">
          <div className="flex max-w-[62ch] flex-col gap-6">
            <h2 id="work-heading" className="h2">
              What we work on
            </h2>
            <p>
              Most of it comes down to growth. Finding the right buyers, getting in front of them
              and learning from every conversation.
            </p>
          </div>
          <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {WORK.map((item, index) => (
              <li key={item.title} className="tile flex flex-col gap-4">
                <span className="marker">{String(index + 1).padStart(2, "0")}</span>
                <h3 className="h3">{item.title}</h3>
                <p className="body-sm">{item.body}</p>
              </li>
            ))}
            <li className="callout flex flex-col gap-4 !p-6">
              <span className="text-accent">
                <IconCheck />
              </span>
              <h3 className="h3">Practical tools</h3>
              <p className="body-sm">
                We use practical, affordable tools and skip the heavy stack. A sheet is fine to
                start with.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section className="section" aria-labelledby="fit-heading">
        <div className="page flex flex-col gap-10">
          <div className="flex max-w-[62ch] flex-col gap-6">
            <p className="eyebrow">Is it a fit?</p>
            <h2 id="fit-heading" className="h2">
              Who it&apos;s for, and who it isn&apos;t
            </h2>
            <p>The work suits some founders and not others. Here is how to tell which you are.</p>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <FitCard section={FIT_FOR} fits />
            <FitCard section={FIT_NOT_FOR} fits={false} />
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="week-heading">
        <div className="page flex flex-col gap-10">
          <div className="flex max-w-[62ch] flex-col gap-6">
            <p className="eyebrow">The weekly rhythm</p>
            <h2 id="week-heading" className="h2">
              {WEEK_RUNS.question}
            </h2>
            <p>{WEEK_RUNS.answer}</p>
          </div>
          <ol className="grid gap-x-6 gap-y-10 md:grid-cols-3">
            {WEEK.map((step) => (
              <li key={step.title} className="flex flex-col items-start gap-4">
                <span className="icon-tile">{step.icon}</span>
                <h3 className="h3">{step.title}</h3>
                <p className="body-sm">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="caption max-w-[70ch]">
            The rhythm is a starting point. We set the days and times with your team. There is more
            on it in{" "}
            <Link href="/blog/how-to-prioritize-as-a-startup-founder">
              how to prioritize as a startup founder
            </Link>
            .
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="ways-heading">
        <div className="page flex flex-col gap-10">
          <div className="flex max-w-[62ch] flex-col gap-6">
            <h2 id="ways-heading" className="h2">
              Three ways to work together
            </h2>
            <p>
              The work is the same in each one. What changes is how much of it I do and how much
              your team does.
            </p>
          </div>
          {/* From 768px up: a table with filled cells and no outer lines. No prices on purpose. */}
          <table className="compare hidden md:table">
            <caption className="sr-only">
              What I do and what your team does in each of the three ways to work together
            </caption>
            <thead>
              <tr>
                <td />
                {WAYS.map((way) => (
                  <th key={way.title} scope="col">
                    <span className="h3 block">{way.title}</span>
                    <span className="body-sm mt-2 block font-normal">{way.summary}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {WAY_ROWS.map((row, index) => (
                <tr key={row}>
                  <th scope="row">{row}</th>
                  {WAYS.map((way) => (
                    <td key={way.title}>{way.cells[index]}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          {/* Below 768px the same cells stack into one card for each way. */}
          <ul className="flex flex-col gap-6 md:hidden">
            {WAYS.map((way) => (
              <li key={way.title} className="compare-card">
                <div className="compare-card-head">
                  <h3 className="h3">{way.title}</h3>
                  <p className="body-sm mt-2">{way.summary}</p>
                </div>
                <dl>
                  {WAY_ROWS.map((row, index) => (
                    <div key={row} className="compare-card-row">
                      <dt>{row}</dt>
                      <dd className="body-sm">{way.cells[index]}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <p className="caption max-w-[70ch]">
            All three are built around a weekly call. I&apos;m selective about who I take on,
            because it has to be someone I can actually help.
          </p>
          {/*
           * TODO(pricing): the price line goes here, directly under the table.
           * Nathan has not confirmed a public starting price, so there is none
           * on this page yet. Once he has, add it to src/lib/offer.ts, show it
           * here as one plain sentence, and pass the same figure to
           * serviceJsonLd() so the Service gets its Offer. Do not write a
           * placeholder figure, and do not reuse a price from the old site.
           */}
        </div>
      </section>

      {hiringGuides.length > 0 ? (
        <section className="section" aria-labelledby="choosing-heading">
          <div className="page flex flex-col gap-8">
            <div className="flex max-w-[62ch] flex-col gap-6">
              <h2 id="choosing-heading" className="h2">
                Still deciding what kind of help you need?
              </h2>
              <p>
                These guides are about choosing outside help in general. They should be useful
                whoever you end up working with.
              </p>
            </div>
            <CompactGuideRows posts={hiringGuides} />
          </div>
        </section>
      ) : null}

      <section className="section" aria-label="The free toolkit">
        <div className="page">
          <ToolkitCallout />
        </div>
      </section>

      <ClosingCard
        heading="Not sure which one fits?"
        body="A few plain sentences is plenty. We can work it out from there."
      />
    </>
  );
}
