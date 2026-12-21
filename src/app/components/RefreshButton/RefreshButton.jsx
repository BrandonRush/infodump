import classNames from 'classnames';
import { useEffect, useRef, useState } from 'react';

import { refreshReadings, useIsReading } from '../../hooks/useRefresh';
import { useNotify } from '../Notification/Notification';

// Long enough for one turn of the icon, so a refresh that finishes instantly
// still visibly did something...
const MIN_SPIN_MS = 700;
// ...and not forever if some API never answers (or a hidden tab isn't drawing
// frames); whatever is still waiting just fills in when it can.
const MAX_SPIN_MS = 5000;

/** Reads everything on the page again, without reloading it. */
export default function RefreshButton() {
  const notify = useNotify();
  const reading = useIsReading();
  // The refresh in progress, if one has been started: has it spun for the
  // minimum time, and have we stopped waiting for slow readings?
  const [run, setRun] = useState(null);
  const timers = useRef([]);
  const wasSpinning = useRef(false);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const spinning =
    run !== null && (!run.minElapsed || (reading && !run.gaveUp));

  // Said once everything has been read again (and it is what tells screen
  // readers that something happened).
  useEffect(() => {
    if (wasSpinning.current && !spinning) notify('Readings refreshed');
    wasSpinning.current = spinning;
  }, [spinning, notify]);

  const refresh = () => {
    timers.current.forEach(clearTimeout);
    setRun({ minElapsed: false, gaveUp: false });
    timers.current = [
      setTimeout(
        () => setRun(current => current && { ...current, minElapsed: true }),
        MIN_SPIN_MS
      ),
      setTimeout(
        () => setRun(current => current && { ...current, gaveUp: true }),
        MAX_SPIN_MS
      ),
    ];
    refreshReadings();
  };

  return (
    <button
      type="button"
      className={classNames('chip-button', {
        'chip-button-spinning': spinning,
      })}
      onClick={refresh}
      aria-busy={spinning}
      data-tip="Read everything on the page again."
    >
      <i className="ion-md-refresh" aria-hidden="true" />
      Refresh
    </button>
  );
}
