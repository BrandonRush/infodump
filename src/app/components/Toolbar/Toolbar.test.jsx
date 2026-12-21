import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { setLens } from '../../hooks/useLens';
import Toolbar from './Toolbar';

describe('Toolbar', () => {
  it('is a row of chip-style buttons: the fingerprint lens, then refresh', () => {
    render(<Toolbar />);

    const row = screen.getByRole('group', { name: 'Page tools' });
    const buttons = within(row).getAllByRole('button');
    expect(buttons.map(button => button.textContent)).toEqual([
      'Fingerprint',
      'Refresh',
    ]);
    for (const button of buttons) {
      expect(button).toHaveClass('chip-button');
    }
  });

  it('has the lens off to begin with, and turns it on when pressed', async () => {
    const user = userEvent.setup();
    render(<Toolbar />);
    const lens = screen.getByRole('button', { name: 'Fingerprint' });
    expect(lens).toHaveAttribute('aria-pressed', 'false');

    await user.click(lens);
    expect(lens).toHaveAttribute('aria-pressed', 'true');
  });

  it('says what the marks mean under the buttons, while the lens is on', () => {
    render(<Toolbar />);
    expect(screen.queryByText(/a rough guide/)).not.toBeInTheDocument();

    act(() => setLens(true));
    const row = screen.getByRole('group', { name: 'Page tools' });
    expect(
      row.compareDocumentPosition(screen.getByText(/a rough guide/)) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('is not busy until refresh is pressed', () => {
    render(<Toolbar />);
    expect(screen.getByRole('button', { name: 'Refresh' })).toHaveAttribute(
      'aria-busy',
      'false'
    );
  });
});
