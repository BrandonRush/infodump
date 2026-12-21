import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import ChipGrid from './ChipGrid';

/**
 * A permission chip whose answer can be changed by hand, as the browser
 * changes it when someone answers the prompt.
 */
function permissionRow({ name = 'camera', state = 'prompt', ...extra } = {}) {
  const current = { state };
  const row = {
    name,
    display: 'chip',
    variant: 'auto',
    value: vi.fn(async () => current.state),
    request: vi.fn(async () => {}),
    ...extra,
  };
  return { row, current };
}

const grid = row => (
  <ChipGrid
    rows={[row, { name: 'other', display: 'chip', value: () => 'Supported' }]}
  />
);

describe('a permission chip that can be asked', () => {
  it('is a button that says it asks, while the answer is still "prompt"', async () => {
    const { row } = permissionRow();
    render(grid(row));

    const button = await screen.findByRole('button', {
      name: 'Ask for camera permission',
    });
    expect(button).toHaveTextContent('camera');
    expect(button).toHaveTextContent('Ask');
    // What the icon means, then how to press it.
    expect(button.closest('li')).toHaveAttribute(
      'data-tip',
      'Not decided yet: the browser asks the first time a site uses it.\nPress to ask for permission.'
    );
  });

  it('asks when pressed, and not before', async () => {
    const { row } = permissionRow();
    const user = userEvent.setup();
    render(grid(row));

    await screen.findByRole('button', { name: /Ask for camera/ });
    expect(row.request).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Ask for camera/ }));
    expect(row.request).toHaveBeenCalledTimes(1);
  });

  it('cannot be pressed twice while the prompt is open', async () => {
    const { row } = permissionRow();
    let answer;
    row.request.mockImplementation(
      () =>
        new Promise(resolve => {
          answer = resolve;
        })
    );
    const user = userEvent.setup();
    render(grid(row));

    await user.click(
      await screen.findByRole('button', { name: /Ask for camera/ })
    );
    const button = screen.getByRole('button', { name: /Ask for camera/ });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(row.request).toHaveBeenCalledTimes(1);

    await act(async () => answer());
    expect(
      screen.getByRole('button', { name: /Ask for camera/ })
    ).toBeEnabled();
  });

  it('shows the answer once it is given, and stops being a button', async () => {
    const { row, current } = permissionRow();
    row.request.mockImplementation(async () => {
      current.state = 'granted';
    });
    const user = userEvent.setup();
    render(grid(row));

    await user.click(
      await screen.findByRole('button', { name: /Ask for camera/ })
    );

    expect(await screen.findByRole('img', { name: 'Granted' })).toBeVisible();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('camera').closest('li')).toHaveClass('changed-a');
  });

  it('goes back to asking when the prompt is dismissed without an answer', async () => {
    const { row } = permissionRow();
    const user = userEvent.setup();
    render(grid(row));

    await user.click(
      await screen.findByRole('button', { name: /Ask for camera/ })
    );
    await waitFor(() => expect(row.value).toHaveBeenCalledTimes(2)); // read again
    expect(
      screen.getByRole('button', { name: /Ask for camera/ })
    ).toBeEnabled();
  });

  it.each(['granted', 'denied'])(
    'is not a button once it is %s',
    async state => {
      const { row } = permissionRow({ state });
      render(grid(row));

      await screen.findByText('camera');
      await waitFor(() =>
        expect(screen.getByText('camera').closest('li')).toHaveAttribute(
          'data-tip',
          expect.stringMatching(new RegExp(`^${state}`, 'i'))
        )
      );
      expect(screen.queryByRole('button')).toBeNull();
    }
  );

  it('is not a button when this browser could not ask anyway', async () => {
    const { row } = permissionRow({ canRequest: () => false });
    render(grid(row));

    await screen.findByText('camera');
    await waitFor(() =>
      expect(screen.getByText('camera').closest('li')).toHaveAttribute(
        'data-tip',
        'Not decided yet: the browser asks the first time a site uses it.'
      )
    );
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('is not a button for a permission that nothing can ask for', async () => {
    const { row } = permissionRow({ request: undefined });
    render(grid(row));

    await screen.findByText('camera');
    await waitFor(() =>
      expect(screen.getByText('camera').closest('li')).toHaveAttribute(
        'data-tip',
        'Not decided yet: the browser asks the first time a site uses it.'
      )
    );
    expect(screen.queryByRole('button')).toBeNull();
  });
});

describe('a chip that says a little more than yes or no', () => {
  const noted = (value, extra = {}) => (
    <ChipGrid
      rows={[
        { name: 'Camera', display: 'chip', value: () => value, ...extra },
        { name: 'other', display: 'chip', value: () => true },
      ]}
    />
  );

  it('shows the note after the name, and the tooltip says what the icon means', () => {
    render(noted({ value: true, note: 2 }));

    const chip = screen.getByText('Camera').closest('li');
    expect(chip).toHaveTextContent('Camera2');
    expect(chip.querySelector('.chip-value')).toHaveTextContent('2');
    expect(chip).toHaveAttribute('data-tip', 'Yes (true).');
    expect(chip).not.toHaveAttribute('title');
  });

  it('draws the icon for the answer, not the answer itself, when the answer is yes or no', () => {
    render(noted({ value: false, note: 'none' }));
    const chip = screen.getByText('Camera').closest('li');
    expect(chip).toHaveTextContent('none');
    expect(chip).not.toHaveTextContent('false');
  });

  it('is a plain chip when the answer has no note', () => {
    render(noted(true));
    expect(
      screen.getByText('Camera').closest('li').querySelector('.chip-value')
    ).toBeNull();
  });
});

describe('a chip that can be tried', () => {
  const tryable = (state, test) => (
    <ChipGrid
      rows={[
        {
          name: 'notifications',
          display: 'chip',
          variant: 'auto',
          value: async () => state,
          test,
        },
        { name: 'other', display: 'chip', value: () => true },
      ]}
    />
  );

  it('is a button once it has been granted, and runs the test when pressed', async () => {
    const test = vi.fn(async () => {});
    const user = userEvent.setup();
    render(tryable('granted', test));

    const button = await screen.findByRole('button', {
      name: 'Try notifications',
    });
    expect(button).toHaveTextContent('Test');
    expect(test).not.toHaveBeenCalled();

    await user.click(button);
    expect(test).toHaveBeenCalledTimes(1);
  });

  it('is only a chip until then', async () => {
    render(tryable('denied', vi.fn()));

    await waitFor(() =>
      expect(screen.getByText('notifications').closest('li')).toHaveAttribute(
        'data-tip',
        expect.stringContaining('Denied')
      )
    );
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
