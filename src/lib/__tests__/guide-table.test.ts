import { describe, expect, it } from "vitest";
import { parseGuideTables, tableNamesIn } from "../guide-table";
import { GUIDE_SERIES_LABELS, guideLabel, lastChanged, postsInSeries, type PostMeta } from "../mdx";
import { laterDate } from "../pages";

const valid = {
  caption: "Two options, side by side",
  rowHeader: "Option",
  columns: ["What you get", "Fits when"],
  rows: [
    { label: "One", cells: ["A", "B"] },
    { label: "Two", cells: ["C", "D"] },
  ],
};

describe("parseGuideTables", () => {
  it("returns no tables when the frontmatter has none", () => {
    expect(parseGuideTables(undefined)).toEqual({});
    expect(parseGuideTables(null)).toEqual({});
  });

  it("reads a well-formed table, keyed by its name", () => {
    expect(parseGuideTables({ options: valid })).toEqual({ options: valid });
  });

  it("trims the text it reads", () => {
    const tables = parseGuideTables({ options: { ...valid, caption: "  Padded  " } });
    expect(tables.options.caption).toBe("Padded");
  });

  it.each([
    ["a list in place of the block", [valid]],
    ["a table that is not an object", { options: "nope" }],
    ["a missing caption", { options: { ...valid, caption: undefined } }],
    ["an empty row header", { options: { ...valid, rowHeader: " " } }],
    ["no columns", { options: { ...valid, columns: [] } }],
    ["no rows", { options: { ...valid, rows: [] } }],
    ["a row without a label", { options: { ...valid, rows: [{ cells: ["A", "B"] }] } }],
    ["a row with too few cells", { options: { ...valid, rows: [{ label: "One", cells: ["A"] }] } }],
    ["a row with too many cells", { options: { ...valid, rows: [{ label: "One", cells: ["A", "B", "C"] }] } }],
    ["a cell that is not text", { options: { ...valid, rows: [{ label: "One", cells: ["A", 2] }] } }],
  ])("refuses %s", (_what, value) => {
    expect(() => parseGuideTables(value)).toThrow(/^Guide table:/);
  });
});

describe("tableNamesIn", () => {
  it("finds every table the body places, in order", () => {
    const body = 'Intro.\n\n<CompareTable name="fees" />\n\nMore.\n\n<CompareTable name="options"/>\n';
    expect(tableNamesIn(body)).toEqual(["fees", "options"]);
  });

  it("finds nothing in a body without one", () => {
    expect(tableNamesIn("Plain text with a | pipe | in it.")).toEqual([]);
  });
});

describe("guide series helpers", () => {
  const meta = (overrides: Partial<PostMeta>): PostMeta => ({
    slug: "a",
    title: "A",
    excerpt: "",
    date: "2026-11-23",
    series: "how-to",
    tags: [],
    author: "Nathan Stevenson",
    readingTime: "5 min read",
    ...overrides,
  });

  it("splits guides by series and keeps their order", () => {
    const posts = [meta({ slug: "a" }), meta({ slug: "b", series: "hiring" }), meta({ slug: "c" })];
    expect(postsInSeries(posts, "how-to").map((p) => p.slug)).toEqual(["a", "c"]);
    expect(postsInSeries(posts, "hiring").map((p) => p.slug)).toEqual(["b"]);
  });

  it("labels a guide by its topic, and a hiring guide by its series", () => {
    expect(guideLabel(meta({ topic: "positioning" }))).toBe("Positioning");
    expect(guideLabel(meta({ series: "hiring" }))).toBe(GUIDE_SERIES_LABELS.hiring);
    expect(guideLabel(meta({}))).toBe("Guide");
  });

  it("dates a guide by its last edit when it has one", () => {
    expect(lastChanged(meta({}))).toBe("2026-11-23");
    expect(lastChanged(meta({ updated: "2026-12-18" }))).toBe("2026-12-18");
  });

  it("picks the later of two dates", () => {
    expect(laterDate("2026-11-23", "2026-12-18")).toBe("2026-12-18");
    expect(laterDate("2026-12-18", "2026-11-23")).toBe("2026-12-18");
    expect(laterDate("2026-12-18", "")).toBe("2026-12-18");
  });
});
