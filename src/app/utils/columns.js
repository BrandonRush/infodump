import { groupRows } from './rows';

// Rough heights, in "rows", used to balance panels across columns. They are
// estimates from the data (not measured), so the layout never shifts as
// values load in. The pixel sizes below are what the stylesheet works out to.
const ROW_PX = 37.5;
const PANEL_OVERHEAD = 3; // heading and summary
const SECTION_HEADER = 0.85;
// A bar under the usual line.
const METER = 1.4;

// Chips flow like words, so how many lines a grid takes depends on how long
// the names are: an icon and some padding, then a letter at a time.
const GRID_WIDTH_PX = 370;
const CHIP_LINE_PX = 32; // a chip and the gap under it
const CHIP_PADDING_PX = 36;
const CHIP_LETTER_PX = 8;
const CHIP_GAP_PX = 6;
// The "Ask" (or "Test") on a permission that can be asked for.
const CHIP_ASK_PX = 44;
const GRID_PADDING_PX = 20;

/** How tall a grid of chips will be, in rows, by wrapping them as they will be. */
function gridWeight(chips) {
  let lines = 1;
  let used = 0;
  for (const { name, request, test } of chips) {
    const width =
      CHIP_PADDING_PX +
      CHIP_LETTER_PX * name.length +
      (request || test ? CHIP_ASK_PX : 0);
    if (used > 0 && used + CHIP_GAP_PX + width > GRID_WIDTH_PX) {
      lines += 1;
      used = width;
    } else {
      used += (used > 0 ? CHIP_GAP_PX : 0) + width;
    }
  }
  return (lines * CHIP_LINE_PX + GRID_PADDING_PX) / ROW_PX;
}

const rowWeight = item => {
  if (item.variant === 'header') return SECTION_HEADER;
  if (item.weight !== undefined) return item.weight;
  return item.display === 'meter' ? METER : 1;
};

/**
 * How tall a panel will be, in rows. A row counts as one unless its data says
 * otherwise with a `weight` (a long value that wraps onto several lines), and
 * chips (yes/no rows packed in beside each other) are worked out together.
 */
export function panelWeight(panel) {
  return (
    PANEL_OVERHEAD +
    groupRows(panel.data).reduce(
      (total, group) =>
        total + (group.rows ? gridWeight(group.rows) : rowWeight(group.row)),
      0
    )
  );
}

/**
 * Splits `items` into `columnCount` columns, always adding the next item to
 * the currently shortest column (the first one, on a tie). Reading order is
 * kept left to right, then top to bottom.
 */
export function distribute(items, columnCount, weigh = () => 1) {
  const columns = Array.from({ length: columnCount }, () => ({
    items: [],
    weight: 0,
  }));

  for (const item of items) {
    const shortest = columns.reduce((best, column) =>
      column.weight < best.weight ? column : best
    );
    shortest.items.push(item);
    shortest.weight += weigh(item);
  }

  return columns.map(column => column.items);
}
