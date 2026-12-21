import { tipFor } from '../../utils/tips';
import ItemFrame from '../ItemFrame/ItemFrame';

// For rows with controls in them, which can't be copied by clicking.
const notCopyable = (text, tip) => (tip ? { 'data-tip': tip } : {});

/**
 * A row with its value beside its name, like any other, for the displays
 * that draw something small there (some bars, a glyph) rather than plain
 * text. `copyText` is what a click copies; `below` goes underneath, across
 * the whole row (a bar).
 */
export default function InlineItem({
  data,
  value,
  copyable = notCopyable,
  copyText,
  tip,
  className,
  below,
  children,
}) {
  return (
    <ItemFrame data={data} value={value} className={className}>
      <div
        className="item-container item-container-name"
        {...copyable(data.name)}
      >
        <span className="bolder-text item-entry item-entry-name">
          {data.name}
        </span>
      </div>
      <div
        className="item-container item-container-value"
        {...copyable(copyText, tip ?? tipFor(data, value))}
      >
        <span className="normal-text item-entry item-entry-value inline-value">
          {children}
        </span>
      </div>
      {below}
    </ItemFrame>
  );
}
