import classNames from 'classnames';

import { RISK_LEVELS } from '../../data/risk';
import { useChangeFlash } from '../../hooks/useChangeFlash';
import { useLens } from '../../hooks/useLens';
import { changeKey } from '../../utils/changeKey';
import { RISK_LABELS, RISK_MEANINGS } from '../Lens/labels';
import Sparkline from '../Sparkline/Sparkline';

/**
 * The box every row sits in. It lights up briefly when `value` changes (see
 * useChangeFlash). From the row's own data it takes: a `risk` (see
 * data/risk.js), which marks it when the tracking lens is on; `matched`,
 * which the search sets on a row it found; and a `history`, a line under it
 * showing the last minute of what it has read.
 */
export default function ItemFrame({ data, value, className, children }) {
  const flash = useChangeFlash(changeKey(value));
  const lens = useLens();
  const level =
    lens && RISK_LEVELS.includes(data?.risk) ? data.risk : undefined;

  return (
    <article
      className={classNames(
        'item',
        className,
        level && `risk-${level}`,
        data?.matched && 'item-match',
        flash
      )}
      // Added to whatever its values say when hovered (see TooltipLayer).
      data-tip-context={level && RISK_MEANINGS[level]}
    >
      {children}
      {data?.history && <Sparkline history={data.history} />}
      {level && (
        <span className="visually-hidden">
          {RISK_LABELS[level]} identifiability
        </span>
      )}
    </article>
  );
}
