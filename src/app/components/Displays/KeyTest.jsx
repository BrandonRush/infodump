import { useEffect, useRef, useState } from 'react';

import { describeKey, isForTest } from '../../utils/probes';
import StackedItem from './StackedItem';

/**
 * Press any key to see what the browser makes of it: the key it produced, the
 * physical key (which doesn't depend on the layout), which side it was on, and
 * what that physical key types on this layout. The value is `{ layout }`, a
 * function that gives the layout map, where the browser has one.
 *
 * Keys are kept from doing anything else while this has focus, except Tab and
 * Escape (to leave) and the browser's own shortcuts.
 */
export default function KeyTest({ data, value }) {
  const [last, setLast] = useState(null);
  const layoutMap = useRef(undefined);
  const { layout } = value;

  useEffect(() => {
    let current = true;
    Promise.resolve()
      .then(() => layout?.())
      .then(map => {
        if (current) layoutMap.current = map;
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, [layout]);

  const press = event => {
    if (!isForTest(event)) return;
    event.preventDefault();
    setLast(describeKey(event, layoutMap.current));
  };

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <button type="button" className="probe-area" onKeyDown={press}>
          <span aria-live="polite">
            {last ? (
              <>
                <kbd className="probe-key">{last.key}</kbd>
                <span className="probe-detail">
                  {[last.code, last.side, last.typed && `types ${last.typed}`]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </>
            ) : (
              'Click here, then press a key.'
            )}
          </span>
        </button>
      </div>
    </StackedItem>
  );
}
