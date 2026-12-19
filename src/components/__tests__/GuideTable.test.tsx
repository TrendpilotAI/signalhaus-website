import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import GuideTable from "../GuideTable";

const table = {
  caption: "Two options, side by side",
  rowHeader: "Option",
  columns: ["What you get", "Fits when"],
  rows: [
    { label: "Advisor", cells: ["Someone to think with.", "You have more ideas than time."] },
    { label: "Agency", cells: ["A team that delivers.", "The message already lands."] },
  ],
};

describe("GuideTable", () => {
  const html = renderToStaticMarkup(<GuideTable name="options" table={table} />);

  it("renders a real table with column and row headers", () => {
    expect(html).toContain('<th scope="col">Option</th>');
    expect(html).toContain('<th scope="col">What you get</th>');
    expect(html).toContain('<th scope="col">Fits when</th>');
    expect(html).toContain('<th scope="row">Advisor</th>');
    expect(html).toContain('<th scope="row">Agency</th>');
    expect(html.match(/<tr>/g)).toHaveLength(3);
    expect(html.match(/<td>/g)).toHaveLength(4);
  });

  it("names the table by its caption", () => {
    expect(html).toContain('<figcaption id="table-options" class="caption">Two options, side by side</figcaption>');
    expect(html).toMatch(/<table[^>]*aria-labelledby="table-options"/);
  });

  it("repeats every cell in a stacked card for narrow screens", () => {
    expect(html.match(/role="listitem"/g)).toHaveLength(2);
    expect(html.match(/<dt>/g)).toHaveLength(4);
    for (const row of table.rows) {
      for (const cell of row.cells) {
        expect(html.split(cell).length - 1).toBe(2);
      }
    }
  });

  it("shows only one of the two layouts at any width", () => {
    expect(html).toMatch(/<table class="[^"]*\bhidden md:table\b/);
    expect(html).toMatch(/class="[^"]*\bmd:hidden\b[^"]*" role="list"/);
  });
});
