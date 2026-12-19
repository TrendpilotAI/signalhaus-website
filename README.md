# Signalhaus website

The marketing site for Signalhaus LLC, Nathan Stevenson's Services-as-Software consulting firm. It is an AI growth advisory for founders.

Built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4 and an MDX blog.

## Local development

```bash
pnpm install
cp .env.example .env.local   # every value is optional for local work
pnpm dev                     # http://localhost:3000
```

| Command | What it does |
|---|---|
| `pnpm dev` | Start the dev server |
| `pnpm build` | Production build |
| `pnpm start` | Serve the production build |
| `pnpm test` | Run the Vitest suite |
| `pnpm lint` | ESLint with the Next.js config |
| `pnpm typecheck` | `tsc --noEmit` |

The project uses pnpm. `vercel.json` and CI both install with pnpm.

## Pages

| Route | What it is |
|---|---|
| `/` | Landing page with the Services-as-Software positioning and a lead form |
| `/services` | What the work covers, who it is for and who it is not for, the weekly rhythm and three ways to work together. Carries Service and FAQPage JSON-LD |
| `/about` | Who Signalhaus is, and which Signalhaus this is |
| `/blog` | The how-to guides, then the guides on choosing an advisor |
| `/blog/[slug]` | One guide, with Article and FAQPage JSON-LD and a lead form |
| `/contact` | The lead form on its own |
| `/api/leads` | The server route behind every lead form |
| `/llms.txt` | A short plain-text summary of the site and its key URLs, for language models |
| `/sitemap.xml`, `/robots.txt`, `/feed.xml` | Generated SEO files |

`/pricing`, `/case-studies`, `/roi-calculator` and the five older blog posts were taken down. `/service-catalog` and `/page` are paths from the older Framer site that are still in search indexes. All of them redirect with a temporary (307) redirect set in `next.config.ts`. The reasons are in `content/research/removed-claims.md`.

## SEO and answer engines

- **One form for every URL.** `absoluteUrl()` in `src/lib/site.ts` writes the site's own URLs with no trailing slash, and the home page as the bare origin. That is what Next.js puts in the canonical tag, so the sitemap, JSON-LD, feed and `/llms.txt` all match it.
- **Sitemap dates.** Each page's `lastmod` is its own date, not the build date. Pages keep theirs in `src/lib/pages.ts`, and guides use `updated` or `date` from their frontmatter. When you change a page's copy, change its `lastModified` in the same commit.
- **Who Signalhaus is.** `SITE` in `src/lib/site.ts` holds the names, the founder and the one sentence that tells this Signalhaus apart from the businesses with a similar name. The Organization and Person JSON-LD, the note on `/about` and `/llms.txt` all read from it. `sameAs` lists hold confirmed profile URLs only. A test in `src/lib/__tests__/jsonld.test.ts` fails if a URL is added there without being added to the test's verified list, so never add one on a guess.
- **Deployment hosts.** Any `*.vercel.app` host answers with `X-Robots-Tag: noindex, nofollow`, so the copy at `signalhaus-website.vercel.app` stays out of search indexes. The rule in `next.config.ts` only matches a `vercel.app` host. `www.signalhaus.ai` and `signalhaus.ai` never get the header.
- **No price yet.** Nathan has not confirmed a public starting price, so the site shows none and the Service JSON-LD has no `Offer`. Search the repo for `TODO(pricing)` to find the four places a confirmed price goes.

## Content

| Path | What it holds |
|---|---|
| `content/blog/*.mdx` | Published guides |
| `content/archive/blog/` | Older posts kept for reference. Nothing here is published |
| `content/research/toolkit-copy.md` | Copy angles from the Data-Driven Decision-Making Toolkit |
| `content/research/removed-claims.md` | Every claim and page removed in the rebuild, and why |

### Writing a guide

Add `content/blog/<slug>.mdx` with this frontmatter:

```mdx
---
title: "How to do the thing"
excerpt: "One or two plain sentences, 170 characters at most."
date: "2026-11-23"
updated: "2026-12-18"  # optional, the day of the last real edit. Feeds the sitemap and the Article JSON-LD
series: "how-to"       # how-to (the default) | hiring
topic: "positioning"   # how-to guides only: due-diligence | positioning | prioritization | data-driven-decisions
order: 1               # optional, orders posts that share a date
tags: ["Positioning"]
author: "Nathan Stevenson"
---
```

Rules the tests in `src/lib/__tests__/posts.test.ts` enforce:

- Every H2 is a question that starts with How, What, When, Why, Who or Which.
- The first paragraph under each H2 answers it directly in one or two sentences. That pair becomes a FAQPage entry.
- Every guide links to the landing page, and only to pages that exist.
- A how-to guide has a topic and links to the other how-to guides and to the toolkit.
- A guide on choosing an advisor (`series: "hiring"`) links to the other guides in its series, to a how-to guide and to `/services`. It quotes no price, statistic, client or result, and its only numbers are the year and numbered lists.
- A year in a title has to be the year the guide was last changed, so a dated title cannot go stale unnoticed.
- No em dashes, en dashes or semicolons in the prose.

### Comparison tables

Markdown tables are not switched on. A guide keeps a table's cells in its frontmatter and places it in the body by name, so the same cells render as a real table on a wide screen and as stacked cards on a phone:

```mdx
---
tables:
  options:
    caption: "Two options, side by side"
    rowHeader: "Option"
    columns: ["What you get", "Fits when"]
    rows:
      - label: "Growth advisor"
        cells: ["Someone to think with.", "You have more ideas than time."]
---

<CompareTable name="options" />
```

Every row needs one cell for each column. A malformed table, or a name with no table behind it, fails the build.

## Lead capture

Every form posts to `/api/leads`. The route rate-limits by IP (5 requests per 15 minutes), drops honeypot submissions, validates the fields, then hands the lead to a list of sinks in `src/lib/leads/sinks/`.

| Sink | Kind | Switched on by | Also needs |
|---|---|---|---|
| Log | Stub | Always on. Writes one line with a masked email, the topic, the source form, the post slug, the "how did you hear" answer and the AI assistant the visit came from, if any | |
| Resend email | Record | `LEAD_RESEND_ENABLED` exactly `true` | `RESEND_API_KEY`, `LEAD_NOTIFY_TO` |
| Proton inbox copy | Record | `LEAD_RESEND_ENABLED` exactly `true` and `LEAD_PROTON_INBOX` set | `RESEND_API_KEY` |
| Lightfield | Record | `LEAD_LIGHTFIELD_ENABLED` exactly `true` | `LIGHTFIELD_API_KEY`, `LIGHTFIELD_STAGE_LEAD` |
| Slack | Notify | `LEAD_SLACK_ENABLED` exactly `true` | `SLACK_WEBHOOK_URL` |

A key on its own never turns a sink on.

The pipeline fails closed, in every environment:

- `/api/leads` answers with success only when at least one record sink took the lead.
- Slack only notifies, so a Slack message on its own does not count. Neither does the log line, which never holds the name, the message or the full email (`j***@acme.com`, not the address).
- With no record sink switched on, every submission gets an error. That includes local development and Preview, so set up Resend or Lightfield before testing the form end to end.
- A sink that is switched on without the variables in the last column counts as failed, not skipped. The log says which variables are missing, and nothing about the lead.

When a submission is not accepted, the route answers 502 and the form shows "Something went wrong on our end, please try again in a minute", with everything the visitor typed still in place. All sinks share one 9 second deadline, and their requests are aborted when it passes.

### Lightfield

The Lightfield sink looks the contact up by exact email (ignoring case) and then goes one of two ways.

- **The email is new.** The lead becomes a new contact in one holding account, named `Signalhaus web leads` unless `LIGHTFIELD_HOLDING_ACCOUNT` says otherwise. The account is found by its exact name and is made the first time a lead needs it. The form never makes an account for the company a visitor typed in. The lead gets an opportunity named `Signalhaus · <topic> · <company or name>` and a note with what they wrote.
- **The email matches an existing contact.** The form does not check who owns an address, so the lead is marked `(email not verified)` at the end of the opportunity name and at the top of the note. It is filed under the existing contact, on that contact's account, and the contact is never written to. If the contact sits in an account of their own with an open `Signalhaus · ` opportunity, the note goes on that one and no second opportunity is made. In the holding account the opportunities belong to many different people, so nothing is reused there and the lead gets a new opportunity.

Existing records are never edited. It is worth making the holding account by hand before switching Lightfield on. Lists in Lightfield can lag a moment behind a new record, so two first leads that arrive together could each make one.

| Variable | What it does |
|---|---|
| `LIGHTFIELD_HOLDING_ACCOUNT` | Optional. Name of the holding account for new contacts. Defaults to `Signalhaus web leads` |
| `LIGHTFIELD_STAGE_LEAD` | Stage for a new opportunity. Use the option id of the Lead stage in the Signalhaus pipeline, which picks the stage and the pipeline together. A label works too, but alone it is looked up in the default pipeline. Required: with Lightfield switched on and this empty, the sink counts as failed |
| `LIGHTFIELD_PIPELINE_OPTION` | Optional. Pipeline for a new opportunity: its id or name. Only needed when `LIGHTFIELD_STAGE_LEAD` is a label |
| `LIGHTFIELD_OPPORTUNITY_DESCRIPTION_FIELD` | Key of the opportunity field that gets the description (source, page, post slug, topic, UTM, message). Opportunities have no such field until one is added in Lightfield. The note carries the same details either way |

Email is sent from `send.signalhaus.ai`. A From address on any other domain is ignored and the default `leads@send.signalhaus.ai` is used instead.

Each lead carries its source form, the page path, the post slug, the first page of the visit, the referrer and any UTM params.

### Leads from AI assistants

Two things show whether a lead came from an answer engine.

- **What the visitor says.** The form has an optional "How did you hear about Signalhaus?" select, and its first answer is "AI assistant (ChatGPT, Claude, Perplexity, etc.)". The options are `LEAD_HEARD_FROM` in `src/lib/leads/schema.ts`. A missing or unknown answer is dropped and never fails the lead.
- **What the browser says.** `src/lib/ai-referral.ts` recognises a visit that started at `chatgpt.com`, `perplexity.ai`, `gemini.google.com`, `claude.ai` or `copilot.microsoft.com`, from the referrer or from a `utm_source` naming the assistant. To add an assistant, add it to `AI_SOURCES`.

Both appear on the lead as "Heard about us from" and "AI referral" rows in the email, the Lightfield note and description, and the Slack message, and as `heardFrom` and `aiReferral` in the log line. A lead with neither looks exactly as it did before.

The same check runs once at the start of each visit. If the visit came from an AI assistant, Google Analytics gets an `ai_referral` event with an `ai_source` parameter, and Microsoft Clarity gets an `ai_source` tag on the session. Only the assistant's name is sent. The start of a visit is marked in `sessionStorage`. When the browser blocks it, the mark is kept in memory for as long as the page is open, and a reload, a step back or forward, or a page reached from this site does not count as a new visit. The first page, referrer and UTM params are kept the same way, so a lead still carries them. To report on it in GA4, register `ai_source` as an event-scoped custom dimension. With no analytics ids set, nothing is sent.

To add a sink, implement `LeadSink` from `src/lib/leads/pipeline.ts` and add it to `src/lib/leads/sinks/index.ts`.

## Environment variables

`.env.example` lists every variable with a description. None are required to build or browse the site. The lead forms need a record sink, as described above. Analytics tags (Google Analytics, Microsoft Clarity, LinkedIn Insight) render only when their `NEXT_PUBLIC_*` id is set.

Without the Upstash variables the rate limiter falls back to memory, which does not hold across serverless instances. Set them in production.

## Design

Colours, type and components follow the Signalhaus design system. The tokens are in `src/app/globals.css`. Icons and illustrations are inline SVG in `src/components/icons.tsx` and `src/components/illustrations.tsx`. Share images are generated in `src/lib/og/card.tsx`.

The site has one call to action, "Tell me what you're working on". It lives in `PRIMARY_CTA` in `src/lib/site.ts`, and the header, the footer, the closing cards and the lead sections all read it from there. The lead form's button says "Send it to Nathan".

The three typefaces (Newsreader, Hanken Grotesk and DM Mono) are served from the site itself. `src/app/fonts.ts` loads the files from the `@fontsource` packages, so neither the build nor a visitor's browser makes a request to Google Fonts.

## Security headers

`next.config.ts` sets a Content Security Policy, HSTS, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` on every route. It also sets `X-Robots-Tag: noindex, nofollow` on `*.vercel.app` hosts only, as described under SEO and answer engines.
