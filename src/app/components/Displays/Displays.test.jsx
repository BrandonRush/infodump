import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { describeFont } from '../../utils/fonts';
import { NO_SUPPORT, SUPPORTED } from '../../utils/format';
import { hash128, identicon } from '../../utils/hash';
import { tokenizeUserAgent } from '../../utils/useragent';
import ChipGrid from './ChipGrid';
import Fingerprint from './Fingerprint';
import FontCheck from './FontCheck';
import GpuName from './GpuName';
import { canDisplay } from './index';
import Meter from './Meter';
import SameAs from './SameAs';
import ScreenSizes from './ScreenSizes';
import Tags from './Tags';
import Timeline from './Timeline';
import UserAgent from './UserAgent';

// Clicking to copy is covered with the rows themselves; here it is a no-op.
const copyable = () => ({});

describe('canDisplay', () => {
  it('accepts objects and lists with something in them', () => {
    expect(canDisplay({ a: 1 })).toBe(true);
    expect(canDisplay(['a'])).toBe(true);
  });

  it('rejects the plain answers a display cannot draw', () => {
    expect(canDisplay(undefined)).toBe(false);
    expect(canDisplay(null)).toBe(false);
    expect(canDisplay('Not Found')).toBe(false);
    expect(canDisplay([])).toBe(false);
    expect(canDisplay(<span />)).toBe(false);
  });
});

describe('Meter', () => {
  const renderMeter = (value, name = 'Usage') =>
    render(<Meter data={{ name }} value={value} copyable={copyable} />);

  it('reports how full it is to assistive technology', () => {
    renderMeter({ fraction: 0.42, text: '42 MB of 100 MB' });

    const meter = screen.getByRole('meter', { name: 'Usage' });
    expect(meter).toHaveAttribute('aria-valuenow', '42');
    expect(meter).toHaveAttribute('aria-valuetext', '42 MB of 100 MB');
    expect(meter.firstChild).toHaveStyle({ width: '42%' });
  });

  it('keeps the fraction between empty and full', () => {
    const { unmount } = renderMeter({ fraction: 7, text: 'over' });
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '100');
    unmount();

    renderMeter({ fraction: -1, text: 'under' });
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '0');
  });

  it('shows a sliver when there is something in there, but not when empty', () => {
    const { unmount } = renderMeter({ fraction: 0.001, text: 'tiny' });
    expect(screen.getByRole('meter').firstChild).toHaveStyle({ width: '1.5%' });
    unmount();

    renderMeter({ fraction: 0, text: 'none' });
    expect(screen.getByRole('meter').firstChild).toHaveStyle({ width: '0%' });
  });

  it('colours a warning, and only a warning', () => {
    const { unmount } = renderMeter({ fraction: 0.9, text: '90%', warn: true });
    expect(screen.getByRole('meter')).toHaveClass('meter-warn');
    unmount();

    renderMeter({ fraction: 0.9, text: '90%' });
    expect(screen.getByRole('meter')).not.toHaveClass('meter-warn');
  });

  it('adds the note, with its icon, to the text and to what is read out', () => {
    const { container } = renderMeter(
      { fraction: 0.5, text: '50%', note: 'Charging', icon: 'ion-md-flash' },
      'Battery'
    );

    expect(screen.getByText('Charging')).toBeInTheDocument();
    expect(container.querySelector('.ion-md-flash')).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute(
      'aria-valuetext',
      '50%, Charging'
    );
  });

  it('has no note when it has nothing to add', () => {
    const { container } = renderMeter({ fraction: 0.5, text: '50%' });
    expect(container.querySelector('.meter-note')).not.toBeInTheDocument();
  });
});

describe('Tags', () => {
  const renderTags = (value, data = {}) =>
    render(
      <Tags
        data={{ name: 'Plugins', ...data }}
        value={value}
        copyable={copyable}
      />
    );

  it('lists each entry as a tag', () => {
    renderTags(['PDF Viewer', 'Chrome PDF Viewer']);

    const tags = screen.getAllByRole('listitem');
    expect(tags.map(tag => tag.textContent)).toEqual([
      'PDF Viewer',
      'Chrome PDF Viewer',
    ]);
    expect(tags[0]).not.toHaveAttribute('style');
  });

  it('draws each tag in its own typeface for a font list', () => {
    renderTags(['Helvetica', 'Courier New'], { font: true });

    const [first, second] = screen.getAllByRole('listitem');
    expect(first).toHaveStyle({ fontFamily: '"Helvetica", sans-serif' });
    expect(second).toHaveStyle({ fontFamily: '"Courier New", sans-serif' });
  });

  it('names a font in a tooltip, since its own typeface may not spell it out', () => {
    renderTags(['Wingdings'], { font: true });
    expect(screen.getByRole('listitem')).toHaveAttribute(
      'data-tip',
      'Wingdings'
    );
  });

  it('has no tooltips on an ordinary list', () => {
    renderTags(['en-US']);
    expect(screen.getByRole('listitem')).not.toHaveAttribute('data-tip');
  });

  it('keeps a name that appears twice', () => {
    renderTags(['en', 'en']);
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('Timeline', () => {
  const entries = [
    { name: 'DNS', start: 0, end: 20, text: '20 ms' },
    { name: 'Load', start: 50, end: 200, text: '150 ms' },
  ];

  it('places each bar on one shared scale', () => {
    const { container } = render(
      <Timeline
        data={{ name: 'Load Timeline' }}
        value={entries}
        copyable={copyable}
      />
    );

    const bars = container.querySelectorAll('.timeline-bar');
    expect(bars[0]).toHaveStyle({ left: '0%', width: '10%' });
    expect(bars[1]).toHaveStyle({ left: '25%', width: '75%' });
    expect(screen.getByText('150 ms')).toBeInTheDocument();
    expect(screen.getByText('DNS')).toBeInTheDocument();
  });

  it('leaves out a stage the browser has no time for', () => {
    render(
      <Timeline
        data={{ name: 'Load Timeline' }}
        value={[...entries, { name: 'Redirect', start: NaN, end: NaN }]}
        copyable={copyable}
      />
    );

    expect(screen.queryByText('Redirect')).not.toBeInTheDocument();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('does not divide by zero when nothing took any time', () => {
    const { container } = render(
      <Timeline
        data={{ name: 'Load Timeline' }}
        value={[{ name: 'Instant', start: 0, end: 0, text: '0 ms' }]}
        copyable={copyable}
      />
    );

    expect(container.querySelector('.timeline-bar')).toHaveStyle({
      width: '0%',
    });
  });
});

describe('ScreenSizes', () => {
  const sizes = {
    screen: { width: 1920, height: 1080 },
    available: { width: 1920, height: 1040, left: 0, top: 0 },
    window: { width: 960, height: 540, left: 480, top: 270 },
    viewport: { width: 960, height: 400, left: 480, top: 410 },
  };

  const renderSizes = value =>
    render(
      <ScreenSizes
        data={{ name: 'Screen & Window' }}
        value={value}
        copyable={copyable}
      />
    );

  it('writes out every size, and the shape of the screen', () => {
    renderSizes(sizes);

    expect(screen.getByText('1920 x 1080 (16:9)')).toBeInTheDocument();
    expect(screen.getByText('1920 x 1040')).toBeInTheDocument();
    expect(screen.getByText('960 x 540')).toBeInTheDocument();
    expect(screen.getByText('960 x 400')).toBeInTheDocument();
  });

  it('draws the three inner boxes to scale', () => {
    const { container } = renderSizes(sizes);

    expect(container.querySelector('.part-window.screen-box')).toHaveStyle({
      left: '25%',
      top: '25%',
      width: '50%',
      height: '50%',
    });
    expect(container.querySelector('.screen-map')).toHaveStyle({
      aspectRatio: '1920 / 1080',
    });
  });

  it('clips a window that hangs off the screen', () => {
    const { container } = renderSizes({
      ...sizes,
      window: { width: 960, height: 540, left: 1440, top: 0 },
    });

    expect(container.querySelector('.part-window.screen-box')).toHaveStyle({
      left: '75%',
      width: '25%',
    });
  });

  it('leaves out a window that is wholly on another monitor', () => {
    const { container } = renderSizes({
      ...sizes,
      window: { width: 960, height: 540, left: 2000, top: 0 },
    });

    expect(container.querySelector('.part-window.screen-box')).toBeNull();
    // It is still written out below.
    expect(screen.getByText('960 x 540')).toBeInTheDocument();
  });

  it('says nothing about the ratio when it is not a common one', () => {
    renderSizes({ ...sizes, screen: { width: 1000, height: 700 } });
    expect(screen.getByText('1000 x 700')).toBeInTheDocument();
  });
});

describe('SameAs', () => {
  const renderSame = value =>
    render(
      <SameAs data={{ name: 'Header' }} value={value} copyable={copyable} />
    );

  it('collapses to a tick when it matches', () => {
    renderSame({ text: 'UA/1.0', other: 'UA/1.0', otherName: 'userAgent' });

    expect(screen.getByText('Same as userAgent')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Same' })).toBeInTheDocument();
    expect(screen.queryByText('UA/1.0')).not.toBeInTheDocument();
  });

  it('shows the whole text, and says so, when it differs', () => {
    renderSame({ text: 'UA/2.0', other: 'UA/1.0', otherName: 'userAgent' });

    expect(screen.getByText('UA/2.0')).toBeInTheDocument();
    expect(screen.getByText('Differs from userAgent')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Differs' })).toBeInTheDocument();
  });
});

describe('ChipGrid', () => {
  it('shows a yes or a no as an icon beside the name', () => {
    render(
      <ChipGrid
        rows={[
          { name: 'Fetch', value: SUPPORTED },
          { name: 'Bluetooth', value: NO_SUPPORT },
        ]}
      />
    );

    const chips = screen.getAllByRole('listitem');
    expect(chips[0]).toHaveClass('chip', 'chip-status-yes');
    expect(chips[0]).toHaveTextContent('Fetch');
    expect(chips[1]).toHaveClass('chip-status-no');
    expect(screen.getByRole('img', { name: NO_SUPPORT })).toBeInTheDocument();
  });

  it('reads a function value', () => {
    render(
      <ChipGrid
        rows={[
          { name: 'Lazy', value: () => true },
          { name: 'Other', value: false },
        ]}
      />
    );
    expect(screen.getByRole('img', { name: 'True' })).toBeInTheDocument();
  });

  it('writes out a value that is not a yes or a no', () => {
    render(<ChipGrid rows={[{ name: 'Mode', value: 'standalone' }]} />);
    expect(screen.getByText('standalone')).toHaveClass('chip-value');
  });

  it('waits on a test that runs on its own, then shows the answer', async () => {
    render(
      <ChipGrid
        rows={[
          {
            name: 'WebP',
            variant: 'auto',
            value: () => Promise.resolve(SUPPORTED),
          },
        ]}
      />
    );

    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole('img', { name: SUPPORTED })).toBeInTheDocument()
    );
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});

describe('Tags with a font preview', () => {
  const renderFonts = () =>
    render(
      <Tags
        data={{ name: 'Installed', font: true }}
        value={['Georgia', 'Courier New']}
        copyable={copyable}
      />
    );

  it('has a box to type in, for a list of fonts and no other', () => {
    renderFonts();
    expect(screen.getByRole('textbox', { name: 'Preview text' })).toBeVisible();

    render(
      <Tags data={{ name: 'Plugins' }} value={['PDF']} copyable={copyable} />
    );
    expect(screen.getAllByRole('textbox')).toHaveLength(1);
  });

  it('shows the typed text in each font, with the name still readable', async () => {
    const user = userEvent.setup();
    renderFonts();
    await user.type(
      screen.getByRole('textbox', { name: 'Preview text' }),
      'Hello there'
    );

    const samples = screen.getAllByText('Hello there');
    expect(samples).toHaveLength(2);
    expect(samples[0]).toHaveStyle({ fontFamily: '"Georgia", sans-serif' });
    expect(samples[1]).toHaveStyle({ fontFamily: '"Courier New", sans-serif' });
    // The name is in the ordinary font, so a symbol font can't hide it: neither
    // it nor the tag around it carries the font.
    const courier = { fontFamily: '"Courier New", sans-serif' };
    const name = screen.getByText('Courier New');
    expect(name).not.toHaveStyle(courier);
    expect(name.closest('li')).not.toHaveStyle(courier);
  });

  it('goes back to names when the box is emptied', async () => {
    const user = userEvent.setup();
    renderFonts();
    const box = screen.getByRole('textbox', { name: 'Preview text' });
    await user.type(box, 'Hi');
    await user.clear(box);

    expect(screen.queryByText('Hi')).toBeNull();
    expect(screen.getByText('Georgia')).toHaveStyle({
      fontFamily: '"Georgia", sans-serif',
    });
  });

  it('lets a space be typed (the box is not part of what a click copies)', async () => {
    const user = userEvent.setup();
    renderFonts();
    const box = screen.getByRole('textbox', { name: 'Preview text' });
    await user.type(box, 'a b');

    expect(box).toHaveValue('a b');
  });
});

describe('GpuName', () => {
  const raw =
    'ANGLE (Apple, ANGLE Metal Renderer: Apple M4 Max, Unspecified Version)';

  it('says the name, who made it and how it is driven', () => {
    render(
      <GpuName
        data={{ name: 'GPU' }}
        value={{ name: 'Apple M4 Max', vendor: 'Apple', backend: 'Metal', raw }}
        copyable={copyable}
      />
    );

    expect(screen.getByText('Apple M4 Max')).toHaveAttribute(
      'data-tip',
      `${raw}\nWhat the browser reports.`
    );
    expect(screen.getAllByRole('listitem').map(tag => tag.textContent)).toEqual(
      ['Apple', 'Metal via ANGLE']
    );
  });

  it('copes with a card that does not name its vendor or its backend', () => {
    render(
      <GpuName
        data={{ name: 'GPU' }}
        value={{ name: 'Some GPU', raw }}
        copyable={copyable}
      />
    );

    expect(screen.getAllByRole('listitem').map(tag => tag.textContent)).toEqual(
      ['ANGLE']
    );
  });
});

describe('Fingerprint', () => {
  const hash = hash128('a drawing');

  it('shows the ID with a picture of it', () => {
    const { container } = render(
      <Fingerprint
        data={{ name: 'Fingerprint' }}
        value={{ hash }}
        copyable={copyable}
      />
    );

    expect(screen.getByText(hash)).toBeVisible();
    expect(
      screen.getByRole('img', { name: 'Picture of this fingerprint' })
    ).toBeVisible();

    const filled = identicon(hash).cells.flat().filter(Boolean).length;
    expect(container.querySelectorAll('rect')).toHaveLength(filled);
  });

  it('draws the same picture for the same ID and another for another', () => {
    const picture = id => {
      const { container, unmount } = render(
        <Fingerprint
          data={{ name: 'Fingerprint' }}
          value={{ hash: id }}
          copyable={copyable}
        />
      );
      const html = container.querySelector('svg').outerHTML;
      unmount();
      return html;
    };

    expect(picture(hash)).toBe(picture(hash));
    expect(picture(hash)).not.toBe(picture(hash128('another drawing')));
  });
});

describe('UserAgent', () => {
  const text =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36';
  const value = { text, tokens: tokenizeUserAgent(text) };

  const renderAgent = (copy = copyable) =>
    render(
      <UserAgent data={{ name: 'userAgent' }} value={value} copyable={copy} />
    );

  it('shows each part of the string on its own', () => {
    renderAgent();

    for (const part of [
      'Mozilla/5.0',
      '(Macintosh; Intel Mac OS X 10_15_7)',
      'AppleWebKit/537.36',
      '(KHTML, like Gecko)',
      'Chrome/156.0.0.0',
      'Safari/537.36',
    ]) {
      expect(screen.getByText(part)).toBeVisible();
    }
  });

  it('colours each part for what it is for', () => {
    renderAgent();

    expect(screen.getByText('Chrome/156.0.0.0')).toHaveClass(
      'ua-token-browser'
    );
    expect(screen.getByText('Mozilla/5.0')).toHaveClass('ua-token-compat');
    expect(screen.getByText('(Macintosh; Intel Mac OS X 10_15_7)')).toHaveClass(
      'ua-token-platform'
    );
  });

  it('says nothing more about the parts, and has nothing to press', async () => {
    const user = userEvent.setup();
    renderAgent();

    await user.hover(screen.getByText('Mozilla/5.0'));
    await user.tab();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByText(/Netscape/)).toBeNull();
    expect(screen.queryByText(/Point at a part/)).toBeNull();
  });

  it('copies the whole string when it is clicked, when copying is on', async () => {
    const user = userEvent.setup();
    const copy = vi.fn();
    renderAgent(string => ({ onClick: () => copy(string) }));

    await user.click(screen.getByText('Chrome/156.0.0.0'));
    expect(copy).toHaveBeenCalledWith(text);
  });
});

describe('FontCheck', () => {
  // Georgia is installed; nothing else is.
  const check = text => describeFont(text, name => name === 'Georgia');
  const renderCheck = value =>
    render(
      <FontCheck data={{ name: 'Check a Font' }} value={value ?? { check }} />
    );

  it('starts with a hint', () => {
    renderCheck();
    expect(screen.getByRole('status')).toHaveTextContent(/Type a font name/);
  });

  it('says whether a font is installed, as you type', async () => {
    const user = userEvent.setup();
    renderCheck();
    const box = screen.getByRole('textbox', { name: 'Font name' });

    await user.type(box, 'Georgia');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Georgia is installed.'
    );
    expect(screen.getByRole('img', { name: 'Installed' })).toBeVisible();

    await user.clear(box);
    await user.type(box, 'Nonesuch');
    expect(screen.getByRole('status')).toHaveTextContent(
      'Nonesuch wasn’t found.'
    );
    expect(screen.getByRole('img', { name: 'Not found' })).toBeVisible();
  });

  it('knows a generic family and a browser that will not say', async () => {
    const user = userEvent.setup();
    renderCheck();
    await user.type(
      screen.getByRole('textbox', { name: 'Font name' }),
      'serif'
    );
    expect(screen.getByRole('status')).toHaveTextContent(/generic family/);

    renderCheck({ check: text => describeFont(text, null) });
    await user.type(
      screen.getAllByRole('textbox', { name: 'Font name' })[1],
      'Georgia'
    );
    expect(screen.getAllByRole('status')[1]).toHaveTextContent(
      /won’t let a page measure/
    );
  });

  it('lets a space be typed', async () => {
    const user = userEvent.setup();
    renderCheck();
    const box = screen.getByRole('textbox', { name: 'Font name' });
    await user.type(box, 'Courier New');

    expect(box).toHaveValue('Courier New');
    expect(within(screen.getByRole('status')).queryByRole('img')).toBeVisible();
  });
});
