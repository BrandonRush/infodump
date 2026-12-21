import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import TooltipLayer from './TooltipLayer';

const wait = ms => act(() => vi.advanceTimersByTime(ms));
const tooltip = () => screen.queryByRole('tooltip');

// (user-event waits on a timer after each step, which these fake ones never
// fire: so events are sent directly.)
const over = (element, clientX = 0) =>
  fireEvent.pointerOver(element, { pointerType: 'mouse', buttons: 0, clientX });
const out = element => fireEvent.pointerOut(element);

function setup(ui) {
  return render(
    <>
      {ui}
      <TooltipLayer />
    </>
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('the tooltip', () => {
  it('shows after the pointer has rested on something, and not before', async () => {
    setup(<button data-tip="Says hello.">Hi</button>);

    over(screen.getByRole('button'));
    await wait(299);
    expect(tooltip()).toBeNull();

    await wait(1);
    expect(tooltip()).toHaveTextContent('Says hello.');
  });

  it('goes when the pointer does', async () => {
    setup(
      <>
        <button data-tip="Says hello.">Hi</button>
        <p>Elsewhere</p>
      </>
    );

    over(screen.getByRole('button'));
    await wait(300);
    expect(tooltip()).not.toBeNull();

    out(screen.getByRole('button'));
    expect(tooltip()).toBeNull();
  });

  it('never shows for something that left before its time', async () => {
    setup(<button data-tip="Says hello.">Hi</button>);

    over(screen.getByRole('button'));
    await wait(200);
    out(screen.getByRole('button'));
    await wait(1000);

    expect(tooltip()).toBeNull();
  });

  it('is what the element is described by, for as long as it shows', async () => {
    setup(<button data-tip="Says hello.">Hi</button>);
    const button = screen.getByRole('button');

    over(button);
    expect(button).not.toHaveAttribute('aria-describedby');

    await wait(300);
    expect(button).toHaveAttribute('aria-describedby', tooltip().id);

    out(button);
    expect(button).not.toHaveAttribute('aria-describedby');
  });

  it('says the nearest thing’s tip: an icon’s own, not its container’s', async () => {
    setup(
      <div data-tip="The container.">
        <span role="img" aria-label="Icon" data-tip="The icon." />
        <span>Text</span>
      </div>
    );

    over(screen.getByRole('img'));
    await wait(300);
    expect(tooltip()).toHaveTextContent('The icon.');
    expect(tooltip()).not.toHaveTextContent('The container.');

    over(screen.getByText('Text'));
    expect(tooltip()).toHaveTextContent('The container.');
  });

  it('moves along from one tip to the next at once, once one is showing', async () => {
    setup(
      <>
        <button data-tip="First.">One</button>
        <button data-tip="Second.">Two</button>
      </>
    );

    over(screen.getByText('One'));
    await wait(300);
    over(screen.getByText('Two'));

    expect(tooltip()).toHaveTextContent('Second.');
  });

  it('puts the first line as what it says and the others as hints', async () => {
    setup(<button data-tip={'Camera is on.\nClick to copy'}>Hi</button>);

    over(screen.getByRole('button'));
    await wait(300);

    expect(tooltip().querySelector('.tooltip-line')).toHaveTextContent(
      'Camera is on.'
    );
    expect(tooltip().querySelector('.tooltip-hint')).toHaveTextContent(
      'Click to copy'
    );
  });

  it('is slower to say a plain hint', async () => {
    setup(
      <button data-tip="Click to copy" data-tip-slow="">
        Hi
      </button>
    );

    over(screen.getByRole('button'));
    await wait(300);
    expect(tooltip()).toBeNull();

    await wait(600);
    expect(tooltip()).toHaveTextContent('Click to copy');
  });

  it('adds a row’s context to what a value says, and speaks it alone where there is nothing nearer', async () => {
    setup(
      <article data-tip-context="High identifiability.">
        <b data-tip="The value.">Value</b>
        <i>Gap</i>
      </article>
    );

    over(screen.getByText('Value'));
    await wait(300);
    expect(tooltip().querySelector('.tooltip-line')).toHaveTextContent(
      'The value.'
    );
    expect(tooltip().querySelector('.tooltip-hint')).toHaveTextContent(
      'High identifiability.'
    );

    over(screen.getByText('Gap'));
    expect(tooltip()).toHaveTextContent('High identifiability.');
    expect(tooltip()).not.toHaveTextContent('The value.');
  });

  it('puts a row’s context before a value’s bare hint to copy', async () => {
    setup(
      <article data-tip-context="High identifiability.">
        <b data-tip="Click to copy" data-tip-slow="">
          Value
        </b>
      </article>
    );

    over(screen.getByText('Value'));
    // Not the slow wait of the bare hint, since there is more to say.
    await wait(300);

    expect(tooltip().querySelector('.tooltip-line')).toHaveTextContent(
      'High identifiability.'
    );
    expect(tooltip().querySelector('.tooltip-hint')).toHaveTextContent(
      'Click to copy'
    );
  });

  it('does not show for touch, or while a button is held down (a drag)', async () => {
    setup(<button data-tip="Says hello.">Hi</button>);
    const button = screen.getByRole('button');

    fireEvent.pointerOver(button, { pointerType: 'touch' });
    await wait(1000);
    expect(tooltip()).toBeNull();

    fireEvent.pointerOver(button, { pointerType: 'mouse', buttons: 1 });
    await wait(1000);
    expect(tooltip()).toBeNull();

    fireEvent.pointerOver(button, { pointerType: 'mouse', buttons: 0 });
    await wait(300);
    expect(tooltip()).not.toBeNull();
  });

  it('goes at a press, at Escape, and when the page scrolls or is resized', async () => {
    setup(<button data-tip="Says hello.">Hi</button>);
    const button = screen.getByRole('button');
    const show = async () => {
      out(button);
      over(button);
      await wait(300);
      expect(tooltip()).not.toBeNull();
    };

    await show();
    fireEvent.pointerDown(button);
    expect(tooltip()).toBeNull();

    await show();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(tooltip()).toBeNull();

    await show();
    fireEvent.scroll(document);
    expect(tooltip()).toBeNull();

    await show();
    fireEvent(window, new Event('resize'));
    expect(tooltip()).toBeNull();
  });

  it('shows at once for the keyboard, and goes when focus does', async () => {
    setup(
      <>
        <button data-tip="Says hello.">Hi</button>
        <button>Other</button>
      </>
    );
    // (jsdom can't say what the keyboard focused; a browser does.)
    const matches = Element.prototype.matches;
    const spy = vi
      .spyOn(Element.prototype, 'matches')
      .mockImplementation(function focusVisible(selector) {
        return selector === ':focus-visible' || matches.call(this, selector);
      });
    try {
      act(() => screen.getByText('Hi').focus());
      expect(tooltip()).toHaveTextContent('Says hello.');

      act(() => screen.getByText('Other').focus());
      expect(tooltip()).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it('says nothing for focus that came from a click', async () => {
    setup(<button data-tip="Says hello.">Hi</button>);
    const matches = Element.prototype.matches;
    const spy = vi
      .spyOn(Element.prototype, 'matches')
      .mockImplementation(function notVisible(selector) {
        return selector !== ':focus-visible' && matches.call(this, selector);
      });
    try {
      act(() => screen.getByText('Hi').focus());
      expect(tooltip()).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it('follows a row that reads itself again, and lets go of one that has gone', async () => {
    setup(<p>Nothing</p>);
    // (Something the page draws and then changes, outside the test's own tree.)
    const element = document.createElement('button');
    element.setAttribute('data-tip', 'One reading.');
    document.body.append(element);

    try {
      over(element);
      await wait(300);
      expect(tooltip()).toHaveTextContent('One reading.');

      await act(async () => {
        element.setAttribute('data-tip', 'Another reading.');
        await Promise.resolve();
      });
      expect(tooltip()).toHaveTextContent('Another reading.');

      await act(async () => {
        element.remove();
        await Promise.resolve();
      });
      expect(tooltip()).toBeNull();
    } finally {
      element.remove();
    }
  });

  it('is put near what it is about: above it, or below when there is no room', async () => {
    const rect = (left, top, width, height) => ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
    });
    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function place() {
        if (this.getAttribute('role') === 'tooltip') return rect(0, 0, 100, 20);
        return this.dataset.at === 'top'
          ? rect(500, 4, 40, 20)
          : rect(500, 300, 40, 20);
      });
    try {
      setup(
        <>
          <button data-tip="Low." data-at="low">
            Low
          </button>
          <button data-tip="High." data-at="top">
            High
          </button>
        </>
      );

      over(screen.getByText('Low'), 520);
      await wait(300);
      // 20 tall, and 8 clear of the top of the element at 300.
      expect(tooltip().style.top).toBe('272px');
      // Centred on the pointer (at 520), which is over the element.
      expect(tooltip().style.left).toBe('470px');

      out(screen.getByText('Low'));
      over(screen.getByText('High'));
      await wait(300);
      expect(tooltip().style.top).toBe('32px');
    } finally {
      spy.mockRestore();
    }
  });

  it('is kept on the screen', async () => {
    const spy = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function place() {
        const tip = this.getAttribute('role') === 'tooltip';
        return tip
          ? { left: 0, top: 0, width: 200, height: 20, right: 200, bottom: 20 }
          : {
              left: 0,
              top: 100,
              width: 10,
              height: 10,
              right: 10,
              bottom: 110,
            };
      });
    try {
      setup(<button data-tip="Near the edge.">Edge</button>);

      over(screen.getByRole('button'));
      await wait(300);
      expect(tooltip().style.left).toBe('8px');
    } finally {
      spy.mockRestore();
    }
  });
});
