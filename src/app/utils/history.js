// The last minute or so of a reading that keeps changing (frames per second,
// memory in use), for drawing as a line under its row. Kept by the row's
// `history` object, so a panel that is dragged to another column (and so
// mounted again) carries on from where it was.

/** How many readings are kept: one a second is a minute. */
export const MAX_SAMPLES = 60;

const stores = new WeakMap();

function storeOf(spec) {
  let store = stores.get(spec);
  if (!store) {
    store = { samples: [], listeners: new Set() };
    stores.set(spec, store);
  }
  return store;
}

/** The readings so far, oldest first. The same array until another arrives. */
export const getSamples = spec => storeOf(spec).samples;

/** Keeps a reading (anything that isn't a number is ignored). */
export function pushSample(spec, value) {
  if (!Number.isFinite(value)) return;

  const store = storeOf(spec);
  store.samples = [...store.samples, value].slice(-MAX_SAMPLES);
  store.listeners.forEach(listener => listener());
}

/** Calls `listener` whenever a reading is kept; returns what stops it. */
export function subscribeSamples(spec, listener) {
  const { listeners } = storeOf(spec);
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Forgets what a row has read. Only useful to tests. */
export function clearSamples(spec) {
  const store = storeOf(spec);
  store.samples = [];
  store.listeners.forEach(listener => listener());
}

/**
 * Points for an SVG line (`x,y x,y ...`) in a box `width` by `height`, drawn
 * from the readings: the lowest at the bottom, the highest at the top, and
 * a flat line through the middle when nothing has moved.
 */
export function sparklinePoints(samples, width, height) {
  if (samples.length < 2) return '';

  const low = Math.min(...samples);
  const range = Math.max(...samples) - low;
  const step = width / (samples.length - 1);

  return samples
    .map((sample, index) => {
      const fraction = range === 0 ? 0.5 : (sample - low) / range;
      const x = Math.round(index * step * 100) / 100;
      const y = Math.round((height - fraction * height) * 100) / 100;
      return `${x},${y}`;
    })
    .join(' ');
}
