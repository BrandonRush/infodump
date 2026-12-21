import { NO_SUPPORT, withUnit } from '../utils/format';
import { yesNo } from '../utils/tips';
import { matches, onceUntilRefresh, pickMedia } from './client';
import { framesPerSecond } from './history';
import { onEvent, onMedia, onWindow } from './live';

const { screen } = window;

const size = (width, height) => `${width} x ${height}`;

const getColorGamut = () =>
  pickMedia('color-gamut', ['rec2020', 'p3', 'srgb']) ?? NO_SUPPORT;

const GAMUT_NAMES = { srgb: 'sRGB', p3: 'P3', rec2020: 'Rec. 2020' };

/**
 * What the screen does with color on one line ("30-bit · P3 · HDR"): how many
 * bits a pixel has, the widest range of colors it can show, and whether it
 * does high dynamic range. `gamut` is for the bars drawn under it.
 */
function getColor() {
  const gamut = getColorGamut();
  const known = gamut === NO_SUPPORT ? undefined : gamut;
  const text = [
    withUnit(screen.colorDepth, '-bit'),
    known && (GAMUT_NAMES[known] ?? known),
    matches('(dynamic-range: high)') ? 'HDR' : undefined,
  ]
    .filter(Boolean)
    .join(' · ');
  return text ? { text, gamut: known } : NO_SUPPORT;
}

/** The screen's orientation, and how to draw it: wide or tall, upside down or not. */
function getOrientation() {
  const { orientation } = screen;
  if (!orientation) return NO_SUPPORT;

  return {
    text: `${orientation.type} (${orientation.angle}°)`,
    shape: orientation.type.startsWith('portrait') ? 'portrait' : 'landscape',
    flipped: orientation.type.endsWith('secondary'),
  };
}

const finite = (value, fallback = 0) =>
  Number.isFinite(value) ? value : fallback;

/**
 * The screen, the part of it apps can use, the browser window and the page in
 * it, each with a size and (but for the screen) a position, for drawing to
 * scale. Where the page sits inside the window is a guess from the space the
 * window's frame takes up.
 */
function getScreenSizes() {
  if (!(screen.width > 0 && screen.height > 0)) return undefined;

  const left = finite(window.screenX ?? window.screenLeft);
  const top = finite(window.screenY ?? window.screenTop);
  const frameSide = Math.max(0, (window.outerWidth - window.innerWidth) / 2);
  const frameTop = Math.max(
    0,
    window.outerHeight - window.innerHeight - frameSide
  );

  return {
    screen: { width: screen.width, height: screen.height },
    available: {
      width: screen.availWidth,
      height: screen.availHeight,
      left: finite(screen.availLeft),
      top: finite(screen.availTop),
    },
    window: {
      width: window.outerWidth,
      height: window.outerHeight,
      left,
      top,
    },
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      left: left + frameSide,
      top: top + frameTop,
    },
  };
}

/** The screen's size in its own pixels, and how many of them make up one of the page's. */
const getNativeResolution = () => {
  const ratio = window.devicePixelRatio || 1;
  const pixels = size(
    Math.round(screen.width * ratio),
    Math.round(screen.height * ratio)
  );
  return { text: `${pixels} · ${Number(ratio.toFixed(2))}×`, ratio };
};

// Displays come in a few standard rates; frame timing jitter shouldn't turn a
// 144 Hz panel into "149 Hz".
const STANDARD_RATES = [
  24, 30, 48, 50, 60, 75, 90, 100, 120, 144, 165, 240, 360,
];

function snapRate(hz) {
  const nearest = STANDARD_RATES.reduce((best, rate) =>
    Math.abs(rate - hz) < Math.abs(best - hz) ? rate : best
  );
  return Math.abs(nearest - hz) / nearest <= 0.05 ? nearest : Math.round(hz);
}

/**
 * Estimates the refresh rate from how often the browser asks to draw a frame.
 * The shortest ordinary frame gap is used, so a few slow frames while the page
 * is still loading don't pull the answer down. (A hidden tab doesn't draw, so
 * this simply waits until it can.)
 */
const getRefreshRate = onceUntilRefresh(
  () =>
    new Promise(resolve => {
      if (typeof window.requestAnimationFrame !== 'function') {
        resolve(NO_SUPPORT);
        return;
      }

      const stamps = [];
      const tick = now => {
        stamps.push(now);
        if (stamps.length < 40) {
          window.requestAnimationFrame(tick);
          return;
        }

        const gaps = stamps
          .slice(1)
          .map((stamp, i) => stamp - stamps[i])
          .sort((a, b) => a - b);
        const typical = gaps[Math.floor(gaps.length / 4)];
        if (!(typical > 0)) {
          resolve(undefined);
          return;
        }
        const hz = snapRate(1000 / typical);
        resolve(`${hz} Hz (${Number((1000 / hz).toFixed(1))} ms a frame)`);
      };
      window.requestAnimationFrame(tick);
    })
);

// What tells us the window is now on a different kind of display, or the
// page has been zoomed or turned.
const RESIZED = [onWindow('resize')];
const MOVED_DISPLAY = [
  onMedia(
    '(color-gamut: srgb)',
    '(color-gamut: p3)',
    '(color-gamut: rec2020)',
    '(dynamic-range: high)'
  ),
];
const TURNED = [
  onWindow('resize'),
  onEvent(() => screen.orientation, 'change'),
];

const DISPLAY_MODES = [
  'fullscreen',
  'standalone',
  'minimal-ui',
  'window-controls-overlay',
  'browser',
];

// The ones worth showing as choices; a page in the other one adds it.
const COMMON_MODES = ['fullscreen', 'standalone', 'minimal-ui', 'browser'];

// What each one means: how much of a browser there is around the page.
const MODE_TIPS = {
  fullscreen: 'The page fills the whole screen, with no browser around it.',
  standalone: 'Running as an installed app, in a window of its own.',
  'minimal-ui': 'Running as an installed app, with a few browser controls.',
  'window-controls-overlay':
    'Running as an installed app that draws into the title bar.',
  browser: 'An ordinary browser tab or window.',
};

function getDisplayMode() {
  const active = pickMedia('display-mode', DISPLAY_MODES);
  if (!active) return NO_SUPPORT;

  const options = COMMON_MODES.includes(active)
    ? COMMON_MODES
    : [...COMMON_MODES, active];
  return { active, options, tips: MODE_TIPS };
}

// (Sizes in a snapshot are written as the Native Resolution row writes them.)
const sizeOf = box => size(box.width, box.height);

const data = [
  {
    name: 'Screen & Window',
    value: getScreenSizes,
    display: 'sizes',
    weight: 8,
    keywords: ['Screen', 'Available', 'Viewport', 'Window'],
    // Sizes only; where the window happens to be on the screen isn't news.
    describe: ({ screen: whole, available, window: inWindow, viewport }) =>
      `Screen ${sizeOf(whole)}, available ${sizeOf(available)}, window ${sizeOf(inWindow)}, viewport ${sizeOf(viewport)}`,
    live: TURNED,
  },
  {
    name: 'Native Resolution',
    value: getNativeResolution,
    display: 'pixels',
    live: RESIZED,
    keywords: ['devicePixelRatio', 'Pixel Ratio', 'DPR', 'Scale', 'Retina'],
  },
  {
    name: 'Color',
    value: getColor,
    display: 'color',
    tip: value =>
      typeof value === 'object'
        ? 'Bits for each pixel, the widest range of colors it can show, and HDR if it can show extra-bright highlights.'
        : undefined,
    weight: 2,
    live: MOVED_DISPLAY,
    keywords: ['colorDepth', 'colorGamut', 'HDR', 'P3', 'sRGB', 'Bit depth'],
  },
  {
    name: 'Orientation',
    value: getOrientation,
    display: 'orientation',
    live: TURNED,
  },
  {
    name: 'Multiple Screens',
    value: () => screen.isExtended ?? NO_SUPPORT,
    tip: yesNo(
      'More than one screen is connected to this device.',
      'This device has one screen.'
    ),
    live: [onEvent(() => screen, 'change')],
  },
  {
    name: 'Display Mode',
    value: getDisplayMode,
    display: 'segments',
    weight: 2,
    live: [onMedia(...DISPLAY_MODES.map(mode => `(display-mode: ${mode})`))],
    describe: ({ active }) => active,
  },
  {
    name: 'Refresh Rate',
    value: getRefreshRate,
    variant: 'auto',
    snapshot: false,
    weight: 1.7,
    history: {
      label: 'Frames per second',
      format: value => `${Math.round(value)} fps`,
      sample: framesPerSecond(),
    },
  },
];

const displayPanel = {
  title: 'Display',
  summary: 'Your screen, window and how pixels are drawn.',
  icon: <i className="icon mr-2 ion-md-tv" />,
  data,
};

export default displayPanel;
