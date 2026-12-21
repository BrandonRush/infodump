import { useCallback, useEffect, useRef, useState } from 'react';

import StackedItem from './StackedItem';

// How long to wait for a first reading before deciding there is no sensor.
const WAIT_MS = 1500;
const BUZZ = [200, 100, 200];
// A tilt this far (degrees) puts the dot at the edge of its box.
const FULL_TILT = 45;

const clamp = (number, low, high) => Math.min(high, Math.max(low, number));

/**
 * For phones and tablets: a dot that follows how the device is tilted, and a
 * button that makes it buzz. Where there is no sensor (most computers) it says
 * so. The browser may ask before it shares the sensor.
 */
export default function MotionTest({ data, value }) {
  const [state, setState] = useState({ status: 'idle' });
  const [buzz, setBuzz] = useState(null);
  const dot = useRef(null);
  const readout = useRef(null);
  const session = useRef(null);
  const alive = useRef(false);
  const latest = useRef(null);

  // The dot and the numbers are moved directly, as the readings come in
  // several times a second.
  const paint = useCallback(() => {
    const reading = latest.current;
    if (!reading) return;
    const x = clamp(reading.gamma, -FULL_TILT, FULL_TILT);
    const y = clamp(reading.beta, -FULL_TILT, FULL_TILT);
    if (dot.current) {
      dot.current.style.left = `${50 + (x / FULL_TILT) * 45}%`;
      dot.current.style.top = `${50 + (y / FULL_TILT) * 45}%`;
    }
    if (readout.current) {
      readout.current.textContent = `Tilt ${Math.round(reading.gamma)}° across, ${Math.round(reading.beta)}° along`;
    }
  }, []);

  const stop = () => {
    session.current?.();
    session.current = null;
  };

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      session.current?.();
      session.current = null;
    };
  }, []);

  const start = async () => {
    setState({ status: 'starting' });
    try {
      // Some phones only share it after asking.
      const ask = window.DeviceOrientationEvent?.requestPermission;
      if (typeof ask === 'function') {
        const answer = await ask.call(window.DeviceOrientationEvent);
        if (answer !== 'granted') {
          if (alive.current) setState({ status: 'denied' });
          return;
        }
      }
      if (!alive.current) return;

      let heard = false;
      let timer;
      const hear = event => {
        if (event.beta === null && event.gamma === null) {
          // Computers send one empty reading and no more.
          stop();
          setState({ status: 'missing' });
          return;
        }
        if (!heard) {
          heard = true;
          clearTimeout(timer);
          setState({ status: 'tilting' });
        }

        latest.current = { gamma: event.gamma ?? 0, beta: event.beta ?? 0 };
        paint();
      };
      timer = setTimeout(() => {
        if (!heard) {
          stop();
          setState({ status: 'missing' });
        }
      }, WAIT_MS);

      window.addEventListener('deviceorientation', hear);
      session.current = () => {
        clearTimeout(timer);
        window.removeEventListener('deviceorientation', hear);
      };
    } catch {
      if (alive.current) setState({ status: 'missing' });
    }
  };

  const vibrate = () => {
    let buzzed = false;
    try {
      buzzed = Boolean(window.navigator.vibrate(BUZZ));
    } catch {
      // Not allowed here.
    }
    setBuzz(buzzed ? 'Buzzed.' : 'Vibration is blocked.');
  };

  const { status } = state;
  const tilting = status === 'tilting';

  // The first reading arrives before the dot has been drawn.
  useEffect(() => {
    if (tilting) paint();
  }, [tilting, paint]);
  const canTilt = 'DeviceOrientationEvent' in window;
  // Desktop browsers have the function and no motor to run it.
  const canBuzz =
    typeof window.navigator.vibrate === 'function' &&
    window.navigator.maxTouchPoints > 0;

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <div className="probe-buttons">
          {canTilt && (
            <button
              type="button"
              className="probe-button"
              disabled={status === 'starting'}
              onClick={
                status === 'starting' || tilting
                  ? () => {
                      stop();
                      latest.current = null;
                      setState({ status: 'idle' });
                    }
                  : start
              }
            >
              {tilting ? 'Stop' : 'Tilt'}
            </button>
          )}
          {canBuzz && (
            <button type="button" className="probe-button" onClick={vibrate}>
              Vibrate
            </button>
          )}
        </div>
        {tilting && (
          <div className="probe-tilt" aria-hidden="true">
            <span className="probe-tilt-dot" ref={dot} />
          </div>
        )}
        <p className="probe-status" role="status">
          {status === 'denied' && 'Permission was denied.'}
          {status === 'missing' && 'No motion sensor found.'}
          {tilting && <span ref={readout}>Tilt it.</span>}
          {!tilting && buzz}
        </p>
      </div>
    </StackedItem>
  );
}
