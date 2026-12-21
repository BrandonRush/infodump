import { act, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { setLens } from '../../hooks/useLens';
import ItemFrame from './ItemFrame';

describe('ItemFrame flash', () => {
  const frame = value => <ItemFrame value={value}>x</ItemFrame>;

  it('lights up when the value changes, and not before', () => {
    const { container, rerender } = render(frame('a'));
    const article = () => container.querySelector('article');
    expect(article()).not.toHaveClass('changed-a');
    expect(article()).not.toHaveClass('changed-b');

    rerender(frame('a'));
    expect(article()).not.toHaveClass('changed-a');

    rerender(frame('b'));
    expect(article()).toHaveClass('changed-a');

    rerender(frame('c'));
    expect(article()).toHaveClass('changed-b');
  });

  it('sees a change inside an object', () => {
    const { container, rerender } = render(frame({ level: 0.5 }));
    rerender(frame({ level: 0.5 }));
    expect(container.querySelector('article')).not.toHaveClass('changed-a');

    rerender(frame({ level: 0.4 }));
    expect(container.querySelector('article')).toHaveClass('changed-a');
  });
});

describe('ItemFrame risk mark', () => {
  const frame = (risk, className) => (
    <ItemFrame value="x" data={{ risk }} className={className}>
      x
    </ItemFrame>
  );

  it('marks a rated row when the lens is on, and says so to screen readers', () => {
    setLens(true);
    const { container } = render(frame('high'));

    expect(container.querySelector('article')).toHaveClass('risk-high');
    expect(screen.getByText('High identifiability')).toBeInTheDocument();
  });

  it('says what the mark means when it is hovered, but only while it shows', () => {
    const { container } = render(frame('high'));
    const article = () => container.querySelector('article');
    expect(article()).not.toHaveAttribute('data-tip-context');

    act(() => setLens(true));
    expect(article().getAttribute('data-tip-context')).toMatch(
      /^High identifiability: /
    );

    act(() => setLens(false));
    expect(article()).not.toHaveAttribute('data-tip-context');
  });

  it('marks nothing while the lens is off', () => {
    const { container } = render(frame('high'));

    expect(container.querySelector('article')).not.toHaveClass('risk-high');
    expect(screen.queryByText(/identifiability/)).toBeNull();
  });

  it('follows the lens as it is turned on and off', () => {
    const { container } = render(frame('low'));
    const article = () => container.querySelector('article');
    expect(article()).not.toHaveClass('risk-low');

    act(() => setLens(true));
    expect(article()).toHaveClass('risk-low');

    act(() => setLens(false));
    expect(article()).not.toHaveClass('risk-low');
  });

  it('leaves a row with no rating, or one it does not know, alone', () => {
    setLens(true);
    const { container, rerender } = render(frame(undefined, 'other'));
    const article = () => container.querySelector('article');
    expect(article().className).not.toMatch(/risk-/);
    expect(article()).toHaveClass('other');

    rerender(frame('extreme'));
    expect(article().className).not.toMatch(/risk-/);
  });
});
