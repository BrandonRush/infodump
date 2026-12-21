import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { forgetTrace } from './api';
import { onEvent, onMedia, onNetworkSwitch, onWindow } from './live';

vi.mock('./api', () => ({ forgetTrace: vi.fn() }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('onMedia', () => {
  it('listens to every query, and stops listening to every one', () => {
    const lists = [];
    vi.stubGlobal('matchMedia', query => {
      const list = new EventTarget();
      list.query = query;
      lists.push(list);
      return list;
    });

    const notify = vi.fn();
    const stop = onMedia('(a)', '(b)')(notify);
    expect(lists.map(list => list.query)).toEqual(['(a)', '(b)']);

    lists[1].dispatchEvent(new Event('change'));
    expect(notify).toHaveBeenCalledTimes(1);

    stop();
    lists[0].dispatchEvent(new Event('change'));
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('does nothing where there are no media queries', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(onMedia('(a)')(vi.fn())).toBeUndefined();
  });
});

describe('onEvent', () => {
  it('listens to each of the events on a target it has straight away', () => {
    const target = new EventTarget();
    const notify = vi.fn();
    const stop = onEvent(() => target, 'one', 'two')(notify);

    target.dispatchEvent(new Event('one'));
    target.dispatchEvent(new Event('two'));
    target.dispatchEvent(new Event('three'));
    expect(notify).toHaveBeenCalledTimes(2);

    stop();
    target.dispatchEvent(new Event('one'));
    expect(notify).toHaveBeenCalledTimes(2);
  });

  it('waits for a target that is a promise', async () => {
    const target = new EventTarget();
    const notify = vi.fn();
    onEvent(() => Promise.resolve(target), 'change')(notify);
    await Promise.resolve();

    target.dispatchEvent(new Event('change'));
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('never attaches if it is stopped before the promise comes in', async () => {
    const target = new EventTarget();
    vi.spyOn(target, 'addEventListener');
    const stop = onEvent(() => Promise.resolve(target), 'change')(vi.fn());

    stop();
    await Promise.resolve();
    expect(target.addEventListener).not.toHaveBeenCalled();
  });

  it('lets go of a target it had attached to once it is stopped', async () => {
    const target = new EventTarget();
    const notify = vi.fn();
    const stop = onEvent(() => Promise.resolve(target), 'change')(notify);
    await Promise.resolve();

    stop();
    target.dispatchEvent(new Event('change'));
    expect(notify).not.toHaveBeenCalled();
  });

  it('shrugs off an API that is missing, throws, or turns the promise down', async () => {
    expect(onEvent(() => undefined, 'x')(vi.fn())).toBeUndefined();
    expect(
      onEvent(() => {
        throw new Error('no such thing');
      }, 'x')(vi.fn())
    ).toBeUndefined();

    const stop = onEvent(
      () => Promise.reject(new Error('unknown')),
      'x'
    )(vi.fn());
    await Promise.resolve();
    expect(() => stop()).not.toThrow();
  });
});

describe('onWindow', () => {
  it('listens on the window', () => {
    const notify = vi.fn();
    const stop = onWindow('offline')(notify);

    window.dispatchEvent(new Event('offline'));
    expect(notify).toHaveBeenCalledTimes(1);

    stop();
    window.dispatchEvent(new Event('offline'));
    expect(notify).toHaveBeenCalledTimes(1);
  });
});

describe('onNetworkSwitch', () => {
  beforeEach(() => vi.mocked(forgetTrace).mockClear());

  const withConnection = type => {
    const connection = new EventTarget();
    connection.type = type;
    Object.defineProperty(window.navigator, 'connection', {
      configurable: true,
      value: connection,
    });
    return connection;
  };
  afterEach(() => Reflect.deleteProperty(window.navigator, 'connection'));

  it('asks again for what the server saw when the network comes back', () => {
    const notify = vi.fn();
    const stop = onNetworkSwitch(notify);

    window.dispatchEvent(new Event('online'));
    expect(forgetTrace).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(1);

    stop();
    window.dispatchEvent(new Event('online'));
    expect(notify).toHaveBeenCalledTimes(1);
  });

  it('notices a change to another kind of connection, but not a change in speed', () => {
    const connection = withConnection('wifi');
    const notify = vi.fn();
    onNetworkSwitch(notify);

    connection.dispatchEvent(new Event('change'));
    expect(notify).not.toHaveBeenCalled();

    connection.type = 'cellular';
    connection.dispatchEvent(new Event('change'));
    expect(forgetTrace).toHaveBeenCalledTimes(1);
    expect(notify).toHaveBeenCalledTimes(1);

    connection.dispatchEvent(new Event('change'));
    expect(notify).toHaveBeenCalledTimes(1);
  });
});
