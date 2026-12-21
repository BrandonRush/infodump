import classNames from 'classnames';

import { useCopy } from '../../hooks/useCopy';
import { useLiveCount } from '../../hooks/useLive';
import { formatValue, resolveValue } from '../../utils/format';
import { statusOf } from '../../utils/status';
import { tipFor } from '../../utils/tips';
import Badge from '../Badge/Badge';
import { canDisplay, DISPLAYS } from '../Displays';
import ItemFrame from '../ItemFrame/ItemFrame';

// Values longer than this (and anything that isn't text) go under their name
// instead of beside it.
const STACK_AT = 40;

/**
 * A name/value row. When `clickable`, clicking either column copies it. A row
 * with a `display` (see Displays) draws its value that way when it has one it
 * can draw, and as the usual text or icon when it doesn't. A row that is
 * `live` reads itself again when the browser says it has changed.
 */
export default function PanelItem({ data, clickable = false }) {
  const copyable = useCopy(clickable);
  useLiveCount(data.live);
  const raw = resolveValue(data.value);

  const Display = DISPLAYS[data.display];
  if (Display && canDisplay(raw)) {
    return <Display data={data} value={raw} copyable={copyable} />;
  }

  const value = formatValue(raw);
  // What the value means: the row's own say, or what its icon stands for.
  const props = copyable(
    value,
    tipFor(data, raw) ?? (statusOf(value)?.meaning || undefined)
  );

  return (
    <ItemFrame
      value={value}
      data={data}
      className={classNames({
        'item-stacked': typeof value !== 'string' || value.length > STACK_AT,
      })}
    >
      <div
        className="item-container item-container-name"
        {...copyable(data.name)}
      >
        <span className="bolder-text item-entry item-entry-name">
          {data.name}
        </span>
      </div>
      <div className="item-container item-container-value" {...props}>
        <Badge body={value} tip={props['data-tip']} />
      </div>
    </ItemFrame>
  );
}
