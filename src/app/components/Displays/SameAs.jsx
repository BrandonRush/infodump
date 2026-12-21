import classNames from 'classnames';

import { NO_STATUS, YES_STATUS } from '../../utils/status';
import { StatusIcon } from '../Badge/Badge';
import ItemFrame from '../ItemFrame/ItemFrame';
import StackedItem from './StackedItem';

/**
 * A long value that is usually a copy of another one (the User-Agent the
 * server saw, against the one the browser reports). The value is
 * `{ text, other, otherName }`. When they match it collapses to a tick and
 * "Same as userAgent"; when they don't, the whole text is shown with a cross
 * saying it differs, because that is worth noticing.
 */
export default function SameAs({ data, value, copyable }) {
  const { text, other, otherName } = value;

  if (text === other) {
    return (
      <ItemFrame value={value} data={data}>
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
          {...copyable(text)}
        >
          <span className="normal-text item-entry item-entry-value same-as">
            <StatusIcon status={YES_STATUS} tip={`The same as ${otherName}.`} />
            Same as {otherName}
          </span>
        </div>
      </ItemFrame>
    );
  }

  return (
    <StackedItem data={data} value={value} copyable={copyable} copyText={text}>
      <div className="item-body">
        <span className="normal-text same-as-text">{text}</span>
        <span className={classNames('same-as', 'same-as-differs')}>
          <StatusIcon status={NO_STATUS} tip={`Different from ${otherName}.`} />
          Differs from {otherName}
        </span>
      </div>
    </StackedItem>
  );
}
