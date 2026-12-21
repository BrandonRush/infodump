import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { pushSample } from '../../utils/history';
import Sparkline from './Sparkline';

/** A reading that can be fed by hand, and that says when it has been stopped. */
function makeHistory() {
  const stop = vi.fn();
  let push;
  const history = {
    label: 'Latency',
    format: value => `${value} ms`,
    sample: vi.fn(emit => {
      push = emit;
      return stop;
    }),
  };
  return { history, stop, feed: value => act(() => push(value)) };
}

describe('Sparkline', () => {
  it('starts reading when it appears, and shows nothing until it has two readings', () => {
    const { history, feed } = makeHistory();
    const { container } = render(<Sparkline history={history} />);

    expect(history.sample).toHaveBeenCalledTimes(1);
    expect(container).toBeEmptyDOMElement();

    feed(10);
    expect(container).toBeEmptyDOMElement();
  });

  it('draws a line once there are two, and says the range', () => {
    const { history, feed } = makeHistory();
    const { container } = render(<Sparkline history={history} />);

    feed(10);
    feed(30);

    const line = screen.getByRole('img', {
      name: 'Latency, last 2 seconds: 10 ms to 30 ms',
    });
    expect(line).toBeInTheDocument();
    expect(
      container.querySelector('polyline').getAttribute('points')
    ).toBeTruthy();
  });

  it('stops reading when it goes', () => {
    const { history, stop } = makeHistory();
    const { unmount } = render(<Sparkline history={history} />);

    expect(stop).not.toHaveBeenCalled();
    unmount();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('shows what was read before it appeared, as when its panel is dragged to another column', () => {
    const { history } = makeHistory();
    pushSample(history, 1);
    pushSample(history, 2);

    render(<Sparkline history={history} />);
    expect(
      screen.getByRole('img', { name: /Latency, last 2 seconds/ })
    ).toBeInTheDocument();
  });

  it('says plain numbers when it is not told how to format them', () => {
    const { history, feed } = makeHistory();
    delete history.format;
    render(<Sparkline history={history} />);
    feed(1);
    feed(2);
    expect(
      screen.getByRole('img', { name: 'Latency, last 2 seconds: 1 to 2' })
    ).toBeInTheDocument();
  });
});
