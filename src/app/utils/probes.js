// The small calculations behind the hardware tests, apart from the
// components that draw them so they can be checked on their own.

/** The audio context class, under the name older browsers gave it. */
export const audioContextClass = () =>
  window.AudioContext ?? window.webkitAudioContext;

/**
 * How loud a sound is, from 0 to 1, given the bytes of an analyser's waveform
 * (128 is silence). It is a root mean square, stretched so that talking at a
 * normal volume moves most of the bar.
 */
export function levelOf(samples) {
  if (samples.length === 0) return 0;

  let sum = 0;
  for (const sample of samples) {
    const centred = (sample - 128) / 128;
    sum += centred * centred;
  }
  return Math.min(1, Math.sqrt(sum / samples.length) * 3);
}

/** What to tell someone when a camera or microphone would not start. */
export function describeMediaError(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Permission was denied.';
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'None was found.';
    case 'NotReadableError':
    case 'AbortError':
      return 'Something else may be using it.';
    default:
      return 'It couldn’t be started.';
  }
}

/** The gamepads that are plugged in right now, as plain data. */
export function readGamepads(getGamepads = () => navigator.getGamepads?.()) {
  let pads;
  try {
    pads = getGamepads() ?? [];
  } catch {
    return [];
  }

  return [...pads].filter(Boolean).map(pad => ({
    index: pad.index,
    id: pad.id,
    buttons: [...pad.buttons].map(button => ({
      pressed: Boolean(button.pressed),
      value: button.value,
    })),
    axes: [...pad.axes].map(axis => Math.round(axis * 100) / 100),
  }));
}

/** A string that changes when anything about the pads on show does. */
export const padSignature = pads =>
  pads
    .map(
      pad =>
        `${pad.index}:${pad.id}:${pad.buttons
          .map(button => (button.pressed ? 1 : 0))
          .join('')}:${pad.axes.join(',')}`
    )
    .join('|');

const LOCATIONS = ['', 'Left', 'Right', 'Numpad'];

/**
 * What a key press says: the `key` it made, the physical `code`, which side
 * of the keyboard it was on, and (when the browser will say) what that
 * physical key types on this layout.
 */
export function describeKey(event, layoutMap) {
  const typed = layoutMap?.get?.(event.code);
  return {
    key: event.key === ' ' ? 'Space' : event.key,
    code: event.code,
    side: LOCATIONS[event.location] ?? '',
    typed: typed && typed !== event.key ? typed : undefined,
  };
}

/** Whether a key press belongs to the page's own test, not to the browser. */
export const isForTest = event =>
  event.key !== 'Tab' &&
  event.key !== 'Escape' &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.altKey;

const POINTER_BUTTONS = [
  [1, 'Left'],
  [2, 'Right'],
  [4, 'Middle'],
  [8, 'Back'],
  [16, 'Forward'],
  [32, 'Eraser'],
];

/**
 * What a pointer event says besides where it is: the mouse buttons (or a
 * pen's) held down, how hard a pen presses and how it is tilted. A finger's
 * "button" is just touching, and a mouse always reports the same pressure, so
 * those are left out.
 */
export function describePointer({
  pointerType,
  buttons = 0,
  pressure = 0,
  tiltX = 0,
  tiltY = 0,
}) {
  const parts = [];
  const held =
    pointerType === 'touch'
      ? []
      : POINTER_BUTTONS.filter(([bit]) => buttons & bit).map(
          ([, name]) => name
        );
  if (held.length > 0) parts.push(held.join(' + '));
  if (pointerType === 'pen' && pressure > 0) {
    parts.push(`Pressure ${pressure.toFixed(2)}`);
  }
  if (tiltX || tiltY) parts.push(`Tilt ${tiltX}°, ${tiltY}°`);
  return parts.join(' · ');
}

/** "Wheel down ×3" for what the wheel has done (`{ up, count }`), or '' before it has. */
export const describeWheel = wheel =>
  wheel ? `Wheel ${wheel.up ? 'up' : 'down'} ×${wheel.count}` : '';
