import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import ColorGamut from './ColorGamut';
import Cores from './Cores';
import Glyph from './Glyph';
import KeyboardLayout from './KeyboardLayout';
import Orientation from './Orientation';
import Pixels from './Pixels';
import Segments from './Segments';
import Signal from './Signal';
import Transport from './Transport';

const copyable = () => ({});

describe('Signal', () => {
  it('lights as many bars as the level, and says what it measures', () => {
    const { container } = render(
      <Signal
        data={{ name: 'Connection' }}
        value={{ level: 3, text: '4g · 10 Mbps · 50 ms' }}
        copyable={copyable}
      />
    );

    expect(
      screen.getByRole('img', { name: '3 of 4 bars' })
    ).toBeInTheDocument();
    expect(container.querySelectorAll('.signal-bar-on')).toHaveLength(3);
    expect(container.querySelectorAll('.signal-bar')).toHaveLength(4);
    expect(screen.getByText(/4g · 10 Mbps · 50 ms/)).toBeInTheDocument();
  });

  it('can have none lit', () => {
    const { container } = render(
      <Signal
        data={{ name: 'Connection' }}
        value={{ level: 0, text: 'Offline' }}
        copyable={copyable}
      />
    );
    expect(container.querySelectorAll('.signal-bar-on')).toHaveLength(0);
  });
});

describe('Transport', () => {
  it('has a tag for each part of the connection', () => {
    render(
      <Transport
        data={{ name: 'Transport' }}
        value={{ http: 'HTTP/2', tls: 'TLS 1.3', kex: 'X25519' }}
        copyable={copyable}
      />
    );

    for (const part of ['HTTP/2', 'TLS 1.3', 'X25519']) {
      expect(screen.getByText(part)).toBeInTheDocument();
    }
    expect(screen.queryByText('Post-quantum')).not.toBeInTheDocument();
  });

  it('adds a shield when the key exchange resists quantum computers', () => {
    render(
      <Transport
        data={{ name: 'Transport' }}
        value={{ http: 'HTTP/3', tls: 'TLS 1.3', kex: 'X25519MLKEM768' }}
        copyable={copyable}
      />
    );
    expect(screen.getByText('Post-quantum')).toBeInTheDocument();
  });

  it('leaves out a part it was not told', () => {
    const { container } = render(
      <Transport
        data={{ name: 'Transport' }}
        value={{ http: 'HTTP/2' }}
        copyable={copyable}
      />
    );
    expect(container.querySelectorAll('.tag')).toHaveLength(1);
  });
});

describe('ColorGamut', () => {
  const draw = value =>
    render(
      <ColorGamut data={{ name: 'Color' }} value={value} copyable={copyable} />
    );

  it('lights the bars up to the widest the screen covers', () => {
    const { container } = draw({ text: '24-bit · P3', gamut: 'p3' });

    expect(
      screen.getByRole('img', { name: 'Shows colors up to P3' })
    ).toBeInTheDocument();
    expect(container.querySelectorAll('.gamut-on')).toHaveLength(2);
    expect(screen.getByText('24-bit · P3')).toBeInTheDocument();
  });

  it('lights them all for the widest', () => {
    const { container } = draw({ text: 'x', gamut: 'rec2020' });
    expect(container.querySelectorAll('.gamut-on')).toHaveLength(3);
  });

  it('draws no bars when it does not know', () => {
    const { container } = draw({ text: '24-bit' });
    expect(container.querySelector('.gamut')).toBeNull();
    expect(screen.getByText('24-bit')).toBeInTheDocument();
  });
});

describe('Pixels', () => {
  const draw = value =>
    render(
      <Pixels
        data={{ name: 'Native Resolution' }}
        value={value}
        copyable={copyable}
      />
    );

  it('draws the ratio of screen pixels to page pixels', () => {
    const { container } = draw({ text: '3024 x 1964 · 2×', ratio: 2 });
    expect(
      container.querySelector('.pixel-grid').style.getPropertyValue('--ratio')
    ).toBe('2');
    expect(screen.getByText('3024 x 1964 · 2×')).toBeInTheDocument();
  });

  it('draws one to one when the ratio is nonsense', () => {
    for (const ratio of [undefined, 0, -1, NaN]) {
      const { container, unmount } = draw({ text: 'x', ratio });
      expect(
        container.querySelector('.pixel-grid').style.getPropertyValue('--ratio')
      ).toBe('1');
      unmount();
    }
  });
});

describe('Orientation', () => {
  const draw = value =>
    render(
      <Orientation
        data={{ name: 'Orientation' }}
        value={value}
        copyable={copyable}
      />
    );

  it('is wide for landscape and tall for portrait', () => {
    const { container, unmount } = draw({
      text: 'landscape-primary',
      shape: 'landscape',
    });
    expect(container.querySelector('.orientation-landscape')).not.toBeNull();
    expect(container.querySelector('.orientation-flipped')).toBeNull();
    unmount();

    const portrait = draw({
      text: 'portrait-secondary',
      shape: 'portrait',
      flipped: true,
    });
    expect(
      portrait.container.querySelector('.orientation-portrait')
    ).not.toBeNull();
    expect(
      portrait.container.querySelector('.orientation-flipped')
    ).not.toBeNull();
    expect(screen.getByText('portrait-secondary')).toBeInTheDocument();
  });
});

describe('Segments', () => {
  it('lights the one that is current', () => {
    const { container } = render(
      <Segments
        data={{ name: 'Display Mode' }}
        value={{
          options: ['fullscreen', 'standalone', 'minimal-ui', 'browser'],
          active: 'browser',
        }}
        copyable={copyable}
      />
    );

    expect(
      screen.getByRole('img', { name: 'Display Mode: browser' })
    ).toBeInTheDocument();
    expect(container.querySelectorAll('.segment')).toHaveLength(4);
    const on = container.querySelectorAll('.segment-on');
    expect(on).toHaveLength(1);
    expect(on[0]).toHaveTextContent('browser');
  });
});

describe('Cores', () => {
  const draw = (count, text = `${count} cores`) =>
    render(
      <Cores
        data={{ name: 'Logical Cores' }}
        value={{ count, text }}
        copyable={copyable}
      />
    );

  it('draws a square for each core, and says how many', () => {
    const { container } = draw(8);
    expect(container.querySelectorAll('.core')).toHaveLength(8);
    expect(screen.getByText('8 cores')).toBeInTheDocument();
  });

  it('stops at sixty-four squares, and still says the number', () => {
    const { container } = draw(128);
    expect(container.querySelectorAll('.core')).toHaveLength(64);
    expect(screen.getByText('128 cores')).toBeInTheDocument();
  });
});

describe('Glyph', () => {
  it('puts a picture before the word', () => {
    const { container } = render(
      <Glyph
        data={{ name: 'Type' }}
        value={{ text: 'Laptop', icon: 'ion-md-laptop' }}
        copyable={copyable}
      />
    );
    expect(container.querySelector('.glyph.ion-md-laptop')).not.toBeNull();
    expect(screen.getByText('Laptop')).toBeInTheDocument();
  });
});

describe('KeyboardLayout', () => {
  it('names the layout and draws its top two rows', () => {
    const { container } = render(
      <KeyboardLayout
        data={{ name: 'Keyboard Layout' }}
        value={{
          text: 'QWERTY',
          rows: [
            ['q', 'w', 'e'],
            ['a', 's', 'd'],
          ],
        }}
        copyable={copyable}
      />
    );

    expect(screen.getByText('QWERTY')).toBeInTheDocument();
    expect(container.querySelectorAll('.keys-row')).toHaveLength(2);
    expect(
      [...container.querySelectorAll('.keycap')].map(key => key.textContent)
    ).toEqual(['q', 'w', 'e', 'a', 's', 'd']);
  });
});
