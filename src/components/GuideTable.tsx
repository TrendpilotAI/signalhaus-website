import type { GuideTable as GuideTableData } from "@/lib/guide-table";

interface GuideTableProps {
  /** Used to build the ids that tie the caption to the table. */
  name: string;
  table: GuideTableData;
}

/**
 * A comparison table inside a guide. From 768px up it is a real table, so
 * the rows and columns are in the page's HTML for anyone reading it by
 * machine. Below that the same cells stack into one card for each row,
 * the way the services page does it.
 */
export default function GuideTable({ name, table }: GuideTableProps) {
  const captionId = `table-${name}`;
  return (
    <figure className="guide-table">
      <figcaption id={captionId} className="caption">
        {table.caption}
      </figcaption>

      <table className="compare hidden md:table" aria-labelledby={captionId}>
        <thead>
          <tr>
            <th scope="col">{table.rowHeader}</th>
            {table.columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              {row.cells.map((cell, index) => (
                <td key={table.columns[index]}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex flex-col gap-6 md:hidden" role="list" aria-labelledby={captionId}>
        {table.rows.map((row) => (
          <div key={row.label} className="compare-card" role="listitem">
            <div className="compare-card-head">
              <p className="h3">{row.label}</p>
            </div>
            <dl>
              {table.columns.map((column, index) => (
                <div key={column} className="compare-card-row">
                  <dt>{column}</dt>
                  <dd className="body-sm">{row.cells[index]}</dd>
                </div>
              ))}
            </dl>
          </div>
        ))}
      </div>
    </figure>
  );
}
