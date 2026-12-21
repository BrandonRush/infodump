import { createFontChecker, describeFont } from '../utils/fonts';
import { NO_SUPPORT } from '../utils/format';
import { once } from './client';
import { flag } from './flags';

// Fonts that ship with, or are commonly installed on, Windows, macOS, Linux,
// Android and iOS. A website can't list your fonts, but it can test for these.
const CANDIDATES = [
  // Windows
  'Arial',
  'Arial Black',
  'Calibri',
  'Cambria',
  'Candara',
  'Cascadia Code',
  'Cascadia Mono',
  'Century Gothic',
  'Comic Sans MS',
  'Consolas',
  'Constantia',
  'Corbel',
  'Courier New',
  'Ebrima',
  'Franklin Gothic Medium',
  'Gabriola',
  'Gadugi',
  'Georgia',
  'Impact',
  'Lucida Console',
  'Lucida Sans Unicode',
  'Malgun Gothic',
  'Meiryo',
  'Microsoft YaHei',
  'Microsoft Sans Serif',
  'MS Gothic',
  'Palatino Linotype',
  'Segoe Print',
  'Segoe Script',
  'Segoe UI',
  'Segoe UI Emoji',
  'Segoe UI Symbol',
  'SimSun',
  'Sylfaen',
  'Symbol',
  'Tahoma',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'Wingdings',
  'Yu Gothic',
  // macOS and iOS
  'American Typewriter',
  'Andale Mono',
  'Apple Chancery',
  'Apple Color Emoji',
  'Apple SD Gothic Neo',
  'Avenir',
  'Avenir Next',
  'Baskerville',
  'Big Caslon',
  'Bradley Hand',
  'Brush Script MT',
  'Chalkboard',
  'Charter',
  'Cochin',
  'Copperplate',
  'Courier',
  'Didot',
  'Futura',
  'Geneva',
  'Gill Sans',
  'Helvetica',
  'Helvetica Neue',
  'Hiragino Sans',
  'Hoefler Text',
  'Lucida Grande',
  'Marker Felt',
  'Menlo',
  'Monaco',
  'New York',
  'Optima',
  'Palatino',
  'Papyrus',
  'PingFang SC',
  'Rockwell',
  'SF Mono',
  'SF Pro',
  'Skia',
  'Snell Roundhand',
  'Zapfino',
  // Linux, Android and popular developer fonts
  'Cantarell',
  'DejaVu Sans',
  'DejaVu Sans Mono',
  'DejaVu Serif',
  'Droid Sans',
  'Droid Serif',
  'Fira Code',
  'Fira Sans',
  'Hack',
  'Inter',
  'JetBrains Mono',
  'Lato',
  'Liberation Mono',
  'Liberation Sans',
  'Liberation Serif',
  'Noto Color Emoji',
  'Noto Mono',
  'Noto Sans',
  'Noto Serif',
  'Open Sans',
  'Roboto',
  'Source Code Pro',
  'Source Sans Pro',
  'Ubuntu',
  'Ubuntu Mono',
];

// The measuring is in utils/fonts.js. It needs a canvas, so it is only set up
// when something asks, and then kept.
const getChecker = once(() =>
  createFontChecker(document.createElement('canvas').getContext?.('2d'))
);

/** Which of CANDIDATES are installed, or null where there is nothing to measure with. */
const detectFonts = once(() => {
  const check = getChecker();
  return check ? CANDIDATES.filter(name => check(name)) : null;
});

const data = [
  {
    // How many of the fonts looked for were there, as a bar.
    name: 'Fonts Found',
    value: () => {
      const found = detectFonts();
      if (!found) return NO_SUPPORT;
      return {
        fraction: found.length / CANDIDATES.length,
        text: `${found.length} of ${CANDIDATES.length}`,
      };
    },
    variant: 'auto',
    display: 'meter',
    keywords: ['Fonts Checked', 'Font Count'],
  },
  {
    name: 'Installed',
    value: () => detectFonts() ?? NO_SUPPORT,
    variant: 'auto',
    // Each name is drawn in its own typeface.
    display: 'tags',
    font: true,
    weight: 14,
  },
  flag('Local Font Access', () => 'queryLocalFonts' in window),
  {
    // Any font, not just the ones above: type a name and see.
    name: 'Check a Font',
    value: () => ({ check: text => describeFont(text, getChecker()) }),
    display: 'font-check',
    weight: 3.2,
    snapshot: false,
  },
];

const fontsPanel = {
  title: 'Fonts',
  summary:
    'Which common fonts are installed, found by measuring text. Some browsers hide this to stop fingerprinting.',
  icon: <i className="icon mr-2 ion-md-text" />,
  data,
};

export default fontsPanel;
