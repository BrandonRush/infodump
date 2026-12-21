import { NO_SUPPORT } from '../utils/format';
import { meanings, yesNo } from '../utils/tips';
import { listMedia, matches, pickMedia } from './client';
import { chip, describeChip } from './flags';
import { onMedia } from './live';

// A preference the browser doesn't know about answers "false" to every value,
// which is what NO_SUPPORT stands for.
const preference = (name, feature, values, tip) => ({
  name,
  value: () => pickMedia(feature, values) ?? NO_SUPPORT,
  tip,
  live: [onMedia(...values.map(value => `(${feature}: ${value})`))],
});

// A setting that is either on or off, as a chip: a tick when the system is
// asking for it, a cross when it isn't. `on` is the value that means "on". A
// setting with more to say than that (contrast can ask for more or less)
// says it beside the name, and one the browser doesn't know is "No Support".
const setting = (name, feature, values, on, asks) =>
  chip({
    name,
    tip: yesNo(`Yes: ${asks}`, 'No: nothing like that is asked for.'),
    value: () => {
      const picked = pickMedia(feature, values);
      if (picked === undefined) return NO_SUPPORT;
      if (!on.includes(picked)) return false;
      return on.length > 1 ? { value: true, note: picked } : true;
    },
    describe: describeChip,
    live: [onMedia(...values.map(value => `(${feature}: ${value})`))],
  });

// What a pointer's precision means, for the main one and for all of them.
const POINTERS = {
  fine: 'Precise, like a mouse or a trackpad.',
  coarse: 'Less precise, like a finger on a touchscreen.',
  none: 'No pointer at all.',
};

const data = [
  preference(
    'colorScheme',
    'prefers-color-scheme',
    ['dark', 'light'],
    meanings({
      dark: 'Your system asks for dark pages.',
      light: 'Your system asks for light pages.',
    })
  ),
  chip({
    name: 'reducedMotion',
    tip: yesNo(
      'Yes: your system asks pages to use less animation.',
      'No: nothing like that is asked for.'
    ),
    value: () => matches('(prefers-reduced-motion: reduce)') ?? NO_SUPPORT,
    live: [onMedia('(prefers-reduced-motion: reduce)')],
  }),
  setting(
    'contrast',
    'prefers-contrast',
    ['more', 'less', 'custom', 'no-preference'],
    ['more', 'less', 'custom'],
    'your system asks for more or less contrast than usual.'
  ),
  setting(
    'reducedTransparency',
    'prefers-reduced-transparency',
    ['reduce', 'no-preference'],
    ['reduce'],
    'your system asks pages to use fewer see-through effects.'
  ),
  setting(
    'reducedData',
    'prefers-reduced-data',
    ['reduce', 'no-preference'],
    ['reduce'],
    'your system asks pages to save data.'
  ),
  setting(
    'forcedColors',
    'forced-colors',
    ['active', 'none'],
    ['active'],
    'the browser is replacing the page’s colors with its own (high contrast mode).'
  ),
  setting(
    'invertedColors',
    'inverted-colors',
    ['inverted', 'none'],
    ['inverted'],
    'your system has inverted its colors.'
  ),
  { name: 'Input', variant: 'header' },
  preference(
    'pointer',
    'pointer',
    ['fine', 'coarse', 'none'],
    meanings(POINTERS)
  ),
  {
    name: 'any-pointer',
    tip: meanings(POINTERS),
    value: () => listMedia('any-pointer', ['fine', 'coarse']) ?? NO_SUPPORT,
    live: [onMedia('(any-pointer: fine)', '(any-pointer: coarse)')],
  },
  preference(
    'hover',
    'hover',
    ['hover', 'none'],
    meanings({
      hover: 'The main input can hover over things, like a mouse.',
      none: 'The main input can’t hover, like a finger on a touchscreen.',
    })
  ),
  preference(
    'any-hover',
    'any-hover',
    ['hover', 'none'],
    meanings({
      hover: 'At least one input can hover over things.',
      none: 'No input can hover over things.',
    })
  ),
  preference(
    'scripting',
    'scripting',
    ['enabled', 'initial-only', 'none'],
    meanings({
      enabled: 'JavaScript is on.',
      'initial-only':
        'JavaScript runs only while the page first loads, as when printing.',
      none: 'JavaScript is off.',
    })
  ),
];

const preferencesPanel = {
  title: 'Preferences',
  summary:
    'Accessibility and display settings that your system lets websites see.',
  icon: <i className="icon mr-2 ion-md-options" />,
  data,
};

export default preferencesPanel;
