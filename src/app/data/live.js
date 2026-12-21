import { forgetTrace } from './api';

// Ways for a row to hear that its value has probably changed. A row lists them
// as `live: [...]`; each is a function that takes a `notify` callback and
// returns a function that stops listening (see hooks/useLive.js). Anything the
// browser doesn't have is simply never heard from.

/** Tells you when any of the media queries starts or stops matching. */
export const onMedia =
  (...queries) =>
  notify => {
    if (typeof window.matchMedia !== 'function') return undefined;

    const lists = queries.map(query => window.matchMedia(query));
    lists.forEach(list => list.addEventListener('change', notify));
    return () =>
      lists.forEach(list => list.removeEventListener('change', notify));
  };

function attach(target, types, notify) {
  if (typeof target?.addEventListener !== 'function') return undefined;

  types.forEach(type => target.addEventListener(type, notify));
  return () => types.forEach(type => target.removeEventListener(type, notify));
}

/**
 * Tells you when `getTarget()` fires any of the events `types`. The target is
 * looked up when listening starts, and may be a promise (a battery, a
 * permission) or missing altogether (an API this browser doesn't have).
 */
export const onEvent =
  (getTarget, ...types) =>
  notify => {
    let target;
    try {
      target = getTarget();
    } catch {
      return undefined;
    }
    if (typeof target?.then !== 'function')
      return attach(target, types, notify);

    let stopped = false;
    let detach;
    target.then(
      resolved => {
        if (!stopped) detach = attach(resolved, types, notify);
      },
      () => {
        // A permission name the browser doesn't know: nothing to listen to.
      }
    );
    return () => {
      stopped = true;
      detach?.();
    };
  };

/** Tells you when an event fires on the window. */
export const onWindow = (...types) => onEvent(() => window, ...types);

/**
 * Tells you when the network has probably changed: it came back online, or
 * moved from one kind of connection to another. What the server saw of you
 * (your address, your country) is asked for again first.
 */
export const onNetworkSwitch = notify => {
  let type = window.navigator.connection?.type;
  const changed = () => {
    forgetTrace();
    notify();
  };

  const stopOnline = onWindow('online')(changed);
  const stopConnection = onEvent(
    () => window.navigator.connection,
    'change'
  )(() => {
    const now = window.navigator.connection?.type;
    if (now === type) return;
    type = now;
    changed();
  });

  return () => {
    stopOnline?.();
    stopConnection?.();
  };
};
