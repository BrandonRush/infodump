// Two chips make a grid; one on its own is just a row, like any other.
const MIN_CHIPS = 2;

/**
 * The rows in order, with each run of `chip` rows (see Displays) turned into
 * one grid. Returns what to render: `{ rows }` for a grid, `{ row }` for one.
 */
export function groupRows(rows) {
  const groups = [];
  let run = [];

  const endRun = () => {
    if (run.length >= MIN_CHIPS) groups.push({ rows: run });
    else groups.push(...run.map(row => ({ row })));
    run = [];
  };

  for (const row of rows) {
    if (row.display === 'chip') {
      run.push(row);
    } else {
      endRun();
      groups.push({ row });
    }
  }
  endRun();

  return groups;
}
