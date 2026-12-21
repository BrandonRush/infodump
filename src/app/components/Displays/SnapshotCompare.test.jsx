import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { resetAsyncResults } from '../../hooks/useAsync';
import { NotificationProvider } from '../Notification/Notification';
import SnapshotCompare from './SnapshotCompare';

const current = { ip: '1.1.1.1', zone: 'America/New_York' };

const panels = () => [
  {
    title: 'Network',
    data: [
      { name: 'Heading', variant: 'header' },
      { name: 'IP Address', value: () => current.ip },
      { name: 'Same', value: 'unchanged' },
    ],
  },
  { title: 'Locale', data: [{ name: 'Time Zone', value: () => current.zone }] },
];

const renderCompare = () =>
  render(
    <NotificationProvider>
      <SnapshotCompare
        data={{ name: 'Snapshot' }}
        value={{ panels: panels() }}
      />
    </NotificationProvider>
  );

const snapshotFile = (rows, name = 'saved.json') =>
  new File(
    [
      JSON.stringify({
        app: 'infodump',
        version: 1,
        takenAt: '2026-12-01T10:00:00.000Z',
        rows,
      }),
    ],
    name,
    { type: 'application/json' }
  );

const upload = (user, file) =>
  user.upload(screen.getByLabelText('Snapshot file'), file);

beforeEach(() => {
  current.ip = '1.1.1.1';
  current.zone = 'America/New_York';
  resetAsyncResults();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('SnapshotCompare: saving', () => {
  it('downloads everything the page says, as a file', async () => {
    const blobs = [];
    URL.createObjectURL = vi.fn(blob => {
      blobs.push(blob);
      return 'blob:snapshot';
    });
    URL.revokeObjectURL = vi.fn();
    const downloads = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      function click() {
        downloads.push({ name: this.download, href: this.href });
      }
    );
    const user = userEvent.setup();
    renderCompare();

    await user.click(screen.getByRole('button', { name: 'Save snapshot' }));

    expect(downloads).toHaveLength(1);
    expect(downloads[0].name).toMatch(
      /^infodump-\d{4}-\d{2}-\d{2}-\d{4}\.json$/
    );
    expect(downloads[0].href).toBe('blob:snapshot');
    const saved = JSON.parse(await blobs[0].text());
    expect(saved).toMatchObject({
      app: 'infodump',
      version: 1,
      rows: {
        Network: { 'IP Address': '1.1.1.1', Same: 'unchanged' },
        Locale: { 'Time Zone': 'America/New_York' },
      },
    });
    expect(await screen.findByText('Snapshot saved')).toBeVisible();
  });

  it('does not save or compare anything until a button is pressed', () => {
    URL.createObjectURL = vi.fn();
    renderCompare();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('SnapshotCompare: comparing', () => {
  it('lists what is different from a saved file, and counts the rest', async () => {
    const user = userEvent.setup();
    renderCompare();

    await upload(
      user,
      snapshotFile({
        Network: { 'IP Address': '9.9.9.9', Same: 'unchanged' },
        Locale: { 'Time Zone': 'America/New_York' },
      })
    );

    const status = await screen.findByRole('status');
    expect(status).toHaveTextContent('1 value differs');
    expect(status).toHaveTextContent('2 the same');
    expect(status).toHaveTextContent(/saved /);

    const item = screen.getByText('Network › IP Address').closest('li');
    expect(within(item).getByText('9.9.9.9')).toBeVisible();
    expect(within(item).getByText('1.1.1.1')).toBeVisible();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  it('says so when nothing differs', async () => {
    const user = userEvent.setup();
    renderCompare();

    await upload(
      user,
      snapshotFile({
        Network: { 'IP Address': '1.1.1.1', Same: 'unchanged' },
        Locale: { 'Time Zone': 'America/New_York' },
      })
    );

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Nothing differs from the snapshot.'
    );
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('shows a row only one side has with a dash for the other', async () => {
    const user = userEvent.setup();
    renderCompare();

    await upload(
      user,
      snapshotFile({
        Network: {
          'IP Address': '1.1.1.1',
          Same: 'unchanged',
          Gone: 'was here',
        },
        Locale: { 'Time Zone': 'America/New_York' },
      })
    );

    const item = (await screen.findByText('Network › Gone')).closest('li');
    expect(within(item).getByText('was here')).toBeVisible();
    expect(within(item).getByText('—')).toBeVisible();
  });

  it('compares again against what the page says now', async () => {
    const user = userEvent.setup();
    renderCompare();
    await upload(
      user,
      snapshotFile({
        Network: { 'IP Address': '1.1.1.1', Same: 'unchanged' },
        Locale: { 'Time Zone': 'America/New_York' },
      })
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Nothing differs'
    );

    current.zone = 'Pacific/Auckland'; // somebody turned a VPN on
    await user.click(screen.getByRole('button', { name: 'Compare again' }));

    expect(screen.getByRole('status')).toHaveTextContent('1 value differs');
    expect(screen.getByText('Locale › Time Zone')).toBeVisible();
  });

  it('can be cleared', async () => {
    const user = userEvent.setup();
    renderCompare();
    await upload(user, snapshotFile({ Network: { 'IP Address': '9.9.9.9' } }));
    await screen.findByRole('status');

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Compare again' })).toBeNull();
  });

  it('shortens a very long value, and keeps all of it as the tooltip', async () => {
    const long = 'font, '.repeat(100);
    current.ip = long;
    const user = userEvent.setup();
    renderCompare();

    await upload(user, snapshotFile({ Network: { 'IP Address': 'short' } }));

    const row = (await screen.findByText('Network › IP Address')).closest('li');
    const now = row.querySelector('.diff-current');
    expect(now.textContent.length).toBeLessThan(long.length);
    expect(now.textContent).toMatch(/…$/);
    // (Values are written trimmed, as the page shows them.)
    expect(now).toHaveAttribute('data-tip', long.trim());
  });
});

describe('SnapshotCompare: a file that is no good', () => {
  const uploadAny = file =>
    userEvent
      .setup({ applyAccept: false })
      .upload(screen.getByLabelText('Snapshot file'), file);

  it('says what is wrong, and leaves nothing on show', async () => {
    renderCompare();

    await uploadAny(new File(['{"hello": 1}'], 'other.json'));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That isn’t an infodump snapshot.'
    );
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says so for a file that is not JSON at all', async () => {
    renderCompare();
    await uploadAny(new File(['plain text'], 'notes.txt'));
    expect(await screen.findByRole('alert')).toHaveTextContent('isn’t JSON');
  });

  it('refuses a file far bigger than a snapshot could be', async () => {
    renderCompare();
    await uploadAny(new File([new Uint8Array(2_000_001)], 'huge.json'));
    expect(await screen.findByRole('alert')).toHaveTextContent('too big');
  });

  it('forgets an earlier good comparison when a bad file follows it', async () => {
    const user = userEvent.setup({ applyAccept: false });
    renderCompare();
    await upload(user, snapshotFile({ Network: { 'IP Address': '9.9.9.9' } }));
    await screen.findByRole('status');

    await upload(user, new File(['nope'], 'bad.json'));
    await waitFor(() => expect(screen.getByRole('alert')).toBeVisible());
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByText('Network › IP Address')).toBeNull();
  });
});

describe('SnapshotCompare: what counts as the page', () => {
  it('only knows about a row that has been read, not one nobody revealed', async () => {
    const user = userEvent.setup();
    render(
      <SnapshotCompare
        data={{ name: 'Snapshot' }}
        value={{
          panels: [
            {
              title: 'P',
              data: [
                { name: 'Shown', value: 'a' },
                { name: 'Hidden', value: () => 'b', variant: 'fetch' },
              ],
            },
          ],
        }}
      />
    );

    await upload(user, snapshotFile({ P: { Shown: 'a', Hidden: 'b' } }));

    // "Hidden" is in the file but was never read on this page.
    const item = (await screen.findByText('P › Hidden')).closest('li');
    expect(within(item).getByText('—')).toBeVisible();
  });
});
