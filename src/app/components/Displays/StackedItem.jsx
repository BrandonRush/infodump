import classNames from 'classnames';

import { tipFor } from '../../utils/tips';
import ItemFrame from '../ItemFrame/ItemFrame';

// For rows with controls in them, which can't be copied by clicking.
const notCopyable = (text, tip) => (tip ? { 'data-tip': tip } : {});

/**
 * A row whose value is too big to sit beside its name, so it goes underneath:
 * the frame the richer displays (tags, timeline, screen sizes) share.
 * `value` is what is shown (for noticing when it changes) and `copyText` is
 * what clicking it copies; leave that out for a value with controls in it.
 * `tools` go between the name and the value, outside what a click copies.
 * Without `copyable`, nothing in the row copies.
 */
export default function StackedItem({
  data,
  value,
  copyable = notCopyable,
  copyText,
  tip,
  className,
  tools,
  children,
}) {
  return (
    <ItemFrame
      value={value}
      data={data}
      className={classNames('item-stacked', className)}
    >
      <div
        className="item-container item-container-name"
        {...copyable(data.name)}
      >
        <span className="bolder-text item-entry item-entry-name">
          {data.name}
        </span>
      </div>
      {tools && <div className="item-tools">{tools}</div>}
      <div
        className="item-container item-container-value"
        {...copyable(copyText, tip ?? tipFor(data, value))}
      >
        {children}
      </div>
    </ItemFrame>
  );
}
