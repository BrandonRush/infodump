import { useEffect, useSyncExternalStore } from 'react';

import {
  getSamples,
  pushSample,
  sparklinePoints,
  subscribeSamples,
} from '../../utils/history';

const WIDTH = 100;
const HEIGHT = 20;

/**
 * The last minute of a row's reading as a line under it. `history` is the
 * row's `{ label, format, sample }` (see data/history.js); it starts reading
 * when the row appears and stops when it goes, and shows nothing until it has
 * two readings to join up.
 */
export default function Sparkline({ history }) {
  const samples = useSyncExternalStore(
    listener => subscribeSamples(history, listener),
    () => getSamples(history)
  );

  useEffect(
    () => history.sample(value => pushSample(history, value)),
    [history]
  );

  if (samples.length < 2) return null;

  const format = history.format ?? String;
  const label = `${history.label}, last ${samples.length} seconds: ${format(Math.min(...samples))} to ${format(Math.max(...samples))}`;

  return (
    <svg
      className="sparkline"
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      data-tip={label}
    >
      <polyline
        points={sparklinePoints(samples, WIDTH, HEIGHT)}
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
