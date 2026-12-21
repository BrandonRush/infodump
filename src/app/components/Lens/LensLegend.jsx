import { RISK_LEVELS } from '../../data/risk';
import { useLens } from '../../hooks/useLens';
import { RISK_LABELS } from './labels';

/** What the marks mean, while the lens is on. */
export default function LensLegend() {
  const on = useLens();
  if (!on) return null;

  return (
    <p className="lens-legend">
      <span>
        How much each value helps sites recognise you (a rough guide):
      </span>
      {RISK_LEVELS.map(level => (
        <span key={level} className={`lens-key lens-key-${level}`}>
          {RISK_LABELS[level]}
        </span>
      ))}
    </p>
  );
}
