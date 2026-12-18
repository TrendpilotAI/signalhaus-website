/**
 * A comparison table for a guide. The data lives in the guide's frontmatter
 * and the body places it with `<CompareTable name="..." />`, so the same
 * cells can be drawn as a table on a wide screen and as cards on a phone.
 */
export interface GuideTable {
  /** Says what is being compared. Shown above the table. */
  caption: string;
  /** Heading for the first column, which holds each row's label. */
  rowHeader: string;
  /** Headings for the remaining columns. */
  columns: string[];
  rows: GuideTableRow[];
}

export interface GuideTableRow {
  label: string;
  /** One cell for each entry in `columns`, in order. */
  cells: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown, where: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Guide table: ${where} must be a non-empty string`);
  }
  return value.trim();
}

function textList(value: unknown, where: string): string[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error(`Guide table: ${where} must be a non-empty list`);
  }
  return value.map((entry, index) => text(entry, `${where}[${index}]`));
}

function parseTable(name: string, value: unknown): GuideTable {
  if (!isRecord(value)) throw new Error(`Guide table: "${name}" must be an object`);
  const columns = textList(value.columns, `${name}.columns`);
  if (!Array.isArray(value.rows) || value.rows.length === 0) {
    throw new Error(`Guide table: ${name}.rows must be a non-empty list`);
  }
  const rows = value.rows.map((row, index) => {
    const where = `${name}.rows[${index}]`;
    if (!isRecord(row)) throw new Error(`Guide table: ${where} must be an object`);
    const cells = textList(row.cells, `${where}.cells`);
    if (cells.length !== columns.length) {
      throw new Error(
        `Guide table: ${where} has ${cells.length} cells for ${columns.length} columns`
      );
    }
    return { label: text(row.label, `${where}.label`), cells };
  });
  return {
    caption: text(value.caption, `${name}.caption`),
    rowHeader: text(value.rowHeader, `${name}.rowHeader`),
    columns,
    rows,
  };
}

/**
 * Reads the `tables` block of a guide's frontmatter. A malformed table
 * throws, so a typo fails the build instead of shipping a broken table.
 */
export function parseGuideTables(value: unknown): Record<string, GuideTable> {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) throw new Error("Guide table: `tables` must be an object keyed by name");
  return Object.fromEntries(
    Object.entries(value).map(([name, table]) => [name, parseTable(name, table)])
  );
}

const TABLE_TAG = /<CompareTable\s+name="([^"]+)"\s*\/>/g;

/** The table names a guide's body asks for, in the order they appear. */
export function tableNamesIn(content: string): string[] {
  return Array.from(content.matchAll(TABLE_TAG), (match) => match[1]);
}
