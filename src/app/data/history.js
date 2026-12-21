// Ways for a row to keep a short history of what it reads (see
// utils/history.js). A row lists one as `history: { label, format, sample }`;
// `sample` takes a `push` callback and returns what stops it, like the `live`
// listeners in live.js. They only run while the row is on the page, and a tab
// nobody can see is left alone.

/** Reads `read()` now and then (it may be async); only numbers are kept. */
export const poll =
  (read, everyMs = 1000) =>
  push => {
    let stopped = false;
    const take = async () => {
      if (document.hidden) return;
      try {
        const value = await read();
        if (!stopped) push(value);
      } catch {
        // Nothing to read this time.
      }
    };

    take();
    const timer = setInterval(take, everyMs);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  };

/**
 * Frames drawn per second, counted a second at a time. (A frame is only drawn
 * for a tab somebody can see, so a hidden one simply has nothing to say.)
 */
export const framesPerSecond = () => push => {
  if (typeof window.requestAnimationFrame !== 'function') return undefined;

  let frames = 0;
  let since;
  let handle;
  const tick = now => {
    since ??= now;
    frames += 1;
    if (now - since >= 1000) {
      push((frames * 1000) / (now - since));
      frames = 0;
      since = now;
    }
    handle = window.requestAnimationFrame(tick);
  };
  handle = window.requestAnimationFrame(tick);
  return () => window.cancelAnimationFrame(handle);
};
