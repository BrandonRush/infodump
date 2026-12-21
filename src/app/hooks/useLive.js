import { useEffect, useState } from 'react';

/**
 * Live updates: rows listen for the browser saying something has changed (a
 * preference, the network, the battery) and read themselves again.
 *
 * Returns a number that goes up each time something in `live` (a list of
 * subscriptions from data/live.js) says the row's value has changed, for rows
 * to read themselves again.
 */
export function useLiveCount(live) {
  const [heard, setHeard] = useState(0);

  useEffect(() => {
    if (!live?.length) return undefined;

    const bump = () => setHeard(count => count + 1);
    const stops = live.map(listen => listen(bump));
    return () => stops.forEach(stop => stop?.());
  }, [live]);

  // Only rows that listen for anything have anything to re-read.
  return live?.length ? heard : 0;
}
