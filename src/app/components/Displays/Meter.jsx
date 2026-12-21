import classNames from 'classnames';

import { tipFor } from '../../utils/tips';
import ItemFrame from '../ItemFrame/ItemFrame';

/**
 * "Used of total" as a bar under the usual name and value. The value is
 * `{ fraction, text, note?, icon?, warn? }`: how full it is (0 to 1), what to
 * say about it, an optional extra word with an icon class (a battery that is
 * "Charging"), and whether to colour the bar as a warning.
 */
export default function Meter({ data, value, copyable }) {
  const { fraction, text, note, icon, warn } = value;
  const percent = Math.min(1, Math.max(0, Number(fraction) || 0)) * 100;
  // Something is in there even when it is a sliver: keep it visible.
  const shown = percent > 0 ? Math.max(percent, 1.5) : 0;
  const spoken = note ? `${text}, ${note}` : text;

  return (
    <ItemFrame value={value} data={data} className="item-meter">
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
        {...copyable(spoken, tipFor(data, value))}
      >
        <span className="normal-text item-entry item-entry-value">
          {text}
          {note && (
            <span className="meter-note">
              {icon && <i className={icon} aria-hidden="true" />}
              {note}
            </span>
          )}
        </span>
      </div>
      <div
        className={classNames('meter', { 'meter-warn': warn })}
        role="meter"
        aria-label={data.name}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(percent)}
        aria-valuetext={spoken}
        data-tip={`${Math.round(percent)}%`}
      >
        <span className="meter-fill" style={{ width: `${shown}%` }} />
      </div>
    </ItemFrame>
  );
}
