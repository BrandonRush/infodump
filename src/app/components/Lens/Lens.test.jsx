import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { setLens } from '../../hooks/useLens';
import LensButton from './LensButton';
import LensLegend from './LensLegend';

describe('LensButton', () => {
  it('is off to begin with, and says what it does', () => {
    render(<LensButton />);
    expect(
      screen.getByRole('button', {
        name: 'Fingerprint',
        pressed: false,
      })
    ).toBeVisible();
  });

  it('turns the lens on and off', async () => {
    const user = userEvent.setup();
    render(<LensButton />);
    const button = screen.getByRole('button', { name: 'Fingerprint' });

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('infodump.lens')).toBe('on');

    await user.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('LensLegend', () => {
  it('says nothing while the lens is off', () => {
    const { container } = render(<LensLegend />);
    expect(container).toBeEmptyDOMElement();
  });

  it('says what the marks mean while it is on, and that it is a rough guide', () => {
    render(<LensLegend />);
    act(() => setLens(true));

    expect(screen.getByText(/a rough guide/)).toBeVisible();
    for (const level of ['High', 'Medium', 'Low']) {
      expect(screen.getByText(level)).toBeVisible();
    }
  });
});
