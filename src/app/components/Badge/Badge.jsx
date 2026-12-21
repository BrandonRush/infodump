import classNames from 'classnames';

import { statusOf } from '../../utils/status';

/**
 * A yes/no/unknown icon (see utils/status.js), named for screen readers. Its
 * tooltip says what the icon means, or `tip` when the row can say more.
 */
export function StatusIcon({ status, tip, className }) {
  return (
    <span
      role="img"
      aria-label={status.label}
      data-tip={tip ?? status.meaning}
      className={classNames('status', status.tone, className)}
    >
      <i className={status.icon} aria-hidden="true" />
    </span>
  );
}

export default function Badge({ body, tip }) {
  const status = statusOf(body);
  if (status) {
    return (
      <StatusIcon
        status={status}
        tip={tip}
        className="item-entry item-entry-value"
      />
    );
  }

  return (
    <span className="normal-text item-entry item-entry-value">{body}</span>
  );
}
