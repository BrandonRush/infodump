import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import StackedItem from './StackedItem';

const BARS = ['#fff', '#ff0', '#0ff', '#0f0', '#f0f', '#f00', '#00f', '#000'];

// Solid colors show a dead or stuck pixel against them; the two ramps show
// banding (a smooth blend that turns into steps).
const SCREENS = [
  ['Black', '#000'],
  ['White', '#fff'],
  ['Red', '#f00'],
  ['Green', '#0f0'],
  ['Blue', '#00f'],
  ['Gray ramp', 'linear-gradient(to right, #000, #fff)'],
  [
    'Color bars',
    `linear-gradient(to right, ${BARS.map((color, i) => `${color} ${(i * 100) / BARS.length}% ${((i + 1) * 100) / BARS.length}%`).join(', ')})`,
  ],
];

/** The page covered, edge to edge, by one color at a time. */
function Cover({ onClose }) {
  const [step, setStep] = useState(0);
  const cover = useRef(null);

  // Past the last one it is over.
  const next = () => {
    if (step >= SCREENS.length - 1) onClose();
    else setStep(step + 1);
  };

  useEffect(() => {
    const element = cover.current;
    element?.focus();
    // Whole-screen where the browser allows it; the page is covered either way.
    Promise.resolve(element?.requestFullscreen?.()).catch(() => {});

    // Leaving full screen (Escape does) ends the test.
    const left = () => {
      if (!document.fullscreenElement) onClose();
    };
    document.addEventListener('fullscreenchange', left);
    return () => {
      document.removeEventListener('fullscreenchange', left);
      if (document.fullscreenElement) {
        Promise.resolve(document.exitFullscreen?.()).catch(() => {});
      }
    };
  }, [onClose]);

  const keyDown = event => {
    switch (event.key) {
      case 'Escape':
        onClose();
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        setStep(Math.max(0, step - 1));
        break;
      case 'ArrowRight':
      case 'ArrowDown':
      case ' ':
      case 'Enter':
        next();
        break;
      default:
        return;
    }
    event.preventDefault();
  };

  const [name, background] = SCREENS[step];

  return createPortal(
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a dialog that is the whole screen, taking the keys and the clicks that move through it
    <div
      ref={cover}
      className="screen-test"
      role="dialog"
      aria-modal="true"
      aria-label="Screen test"
      tabIndex={-1}
      style={{ background }}
      onClick={next}
      onKeyDown={keyDown}
    >
      <span key={step} className="screen-test-hint">
        {name} · {step + 1} of {SCREENS.length} · click or arrow keys to change,
        Esc to leave
      </span>
    </div>,
    document.body
  );
}

/**
 * Fills the whole screen with one color after another, to find dead pixels,
 * stuck ones and uneven or banded color. Click or use the arrow keys to move
 * on; Escape leaves.
 */
export default function ScreenTest({ data, value }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <button
          type="button"
          className="probe-button"
          onClick={() => setOpen(true)}
        >
          Start
        </button>
        {open && <Cover onClose={close} />}
      </div>
    </StackedItem>
  );
}
