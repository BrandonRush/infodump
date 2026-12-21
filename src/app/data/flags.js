import { formatSupport, NO_SUPPORT } from '../utils/format';

/**
 * Marks a row that is only a yes or a no, so that a run of them is packed into
 * a grid of chips instead of one to a line (see PanelRows).
 */
export const chip = row => ({ ...row, display: 'chip' });

/**
 * How a chip's `{ value, note }` reads as text, for a snapshot: "true (2)".
 * (A row that answers with just a value needs nothing.)
 */
export const describeChip = ({ value, note }) =>
  note === undefined ? String(value) : `${value} (${note})`;

/**
 * A feature-detection row: "Supported" when `test()` is truthy, "No Support"
 * when it isn't (or when merely asking throws, as it can in locked-down
 * browsers).
 */
export const flag = (name, test) =>
  chip({
    name,
    value: () => {
      try {
        return formatSupport(test());
      } catch {
        return NO_SUPPORT;
      }
    },
  });
