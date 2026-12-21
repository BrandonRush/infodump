import classNames from 'classnames';
import { useEffect, useState } from 'react';

import { padSignature, readGamepads } from '../../utils/probes';
import StackedItem from './StackedItem';

/**
 * Shows each connected gamepad, with a square per button that lights up while
 * it is held, and the position of each stick. Browsers keep a gamepad hidden
 * until a button is pressed on the page, so that is the first thing to do.
 *
 * It only looks at the pads while there is one: with none connected nothing
 * runs.
 */
export default function GamepadTest({ data, value }) {
  const [pads, setPads] = useState(readGamepads);

  useEffect(() => {
    let frame = 0;
    let shown = padSignature(readGamepads());

    const tick = () => {
      frame = 0;
      const next = readGamepads();
      const signature = padSignature(next);
      if (signature !== shown) {
        shown = signature;
        setPads(next);
      }
      if (next.length > 0) frame = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(tick);
    };

    window.addEventListener('gamepadconnected', wake);
    window.addEventListener('gamepaddisconnected', wake);
    wake();
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('gamepadconnected', wake);
      window.removeEventListener('gamepaddisconnected', wake);
    };
  }, []);

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        {pads.length === 0 ? (
          <p className="probe-status" role="status">
            Connect a gamepad, then press a button.
          </p>
        ) : (
          pads.map(pad => (
            <div key={pad.index} className="probe-pad">
              <p className="probe-pad-name">{pad.id}</p>
              <ul className="probe-pad-buttons" aria-label="Buttons">
                {pad.buttons.map((button, index) => (
                  <li
                    // A pad's buttons never change places.
                    key={index}
                    className={classNames('probe-pad-button', {
                      'probe-pad-button-down': button.pressed,
                    })}
                    data-tip={`Button ${index}${button.pressed ? ' (pressed)' : ''}`}
                  >
                    {index}
                  </li>
                ))}
              </ul>
              {pad.axes.length > 0 && (
                <p className="probe-detail">Sticks: {pad.axes.join(', ')}</p>
              )}
            </div>
          ))
        )}
      </div>
    </StackedItem>
  );
}
