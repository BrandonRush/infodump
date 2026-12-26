import { NO_SUPPORT } from '../utils/format';
import {
  calendarName,
  digitsIn,
  languageName,
  meanings,
  unreachable,
} from '../utils/tips';
import { getClockOffset, orUnreachable } from './api';
import { onNetworkSwitch, onWindow } from './live';

const { navigator } = window;

// The system's time zone can be changed while the page is open (and nothing
// says so), so coming back to the tab is when it is looked at again.
const RETURNED = [onWindow('focus')];
const LANGUAGE = [onWindow('languagechange')];

const resolved = () => new Intl.DateTimeFormat().resolvedOptions();

function formatOffset(minutesBehindUtc) {
  const minutes = -minutesBehindUtc; // JS counts minutes *behind* UTC
  const sign = minutes < 0 ? '-' : '+';
  const abs = Math.abs(minutes);
  const pad = n => String(n).padStart(2, '0');
  return `UTC${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`;
}

function getDaylightSaving() {
  const year = new Date().getFullYear();
  const january = new Date(year, 0, 1).getTimezoneOffset();
  const july = new Date(year, 6, 1).getTimezoneOffset();
  if (january === july) return 'Not observed';

  // The offset is smaller (further east) while daylight saving is in effect.
  const now = new Date().getTimezoneOffset();
  return now === Math.min(january, july)
    ? 'Observed (in effect)'
    : 'Observed (not in effect)';
}

const WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

function getFirstDayOfWeek() {
  const locale = new Intl.Locale(resolved().locale);
  const week = locale.getWeekInfo?.() ?? locale.weekInfo;
  return WEEKDAYS[week?.firstDay - 1] ?? NO_SUPPORT;
}

async function getClockSkew() {
  const offset = await getClockOffset();
  if (!Number.isFinite(offset)) return undefined;

  const seconds = (Math.abs(offset) / 1000).toFixed(2);
  if (seconds === '0.00') return 'In sync';
  return offset > 0 ? `${seconds} s ahead` : `${seconds} s behind`;
}

/**
 * The languages the browser asks sites for, in order of preference, and (when
 * it isn't one of them) the locale it formats numbers and dates in.
 */
function getLanguages() {
  const asked = navigator.languages?.length
    ? [...navigator.languages]
    : [navigator.language].filter(Boolean);
  const { locale } = resolved();
  // Each is a tag that says the language's name when it is hovered.
  const tag = (label, title) => (title ? { label, title } : label);
  const shown = asked.map(language => tag(language, languageName(language)));
  if (locale && !asked.includes(locale)) {
    const name = languageName(locale);
    shown.push(
      tag(
        `formats as ${locale}`,
        name && `Numbers and dates are written the way ${name} does.`
      )
    );
  }
  return shown.length ? shown : undefined;
}

const data = [
  { name: 'Time Zone', value: () => resolved().timeZone, live: RETURNED },
  {
    name: 'UTC Offset',
    value: () => formatOffset(new Date().getTimezoneOffset()),
    live: RETURNED,
  },
  { name: 'Daylight Saving', value: getDaylightSaving, live: RETURNED },
  {
    name: 'Clock vs Cloudflare',
    value: orUnreachable(getClockSkew),
    variant: 'auto',
    tip: unreachable,
    live: [onNetworkSwitch],
    snapshot: false,
  },
  {
    name: 'languages',
    value: getLanguages,
    display: 'tags',
    weight: 1.7,
    live: LANGUAGE,
    keywords: ['language', 'Locale'],
  },
  { name: 'Calendar', value: () => resolved().calendar, tip: calendarName },
  {
    name: 'Numbering System',
    value: () => resolved().numberingSystem,
    tip: system => {
      const digits = digitsIn(system);
      return digits && `Digits are written ${digits}.`;
    },
  },
  {
    name: 'Hour Cycle',
    value: () =>
      // Only reported when an hour is part of the format being resolved.
      new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions()
        .hourCycle ?? NO_SUPPORT,
    tip: meanings({
      h11: 'A 12-hour clock where the hours run 0 to 11.',
      h12: 'A 12-hour clock where the hours run 1 to 12.',
      h23: 'A 24-hour clock, 0 to 23.',
      h24: 'A 24-hour clock, 1 to 24.',
    }),
  },
  { name: 'First Day of Week', value: getFirstDayOfWeek },
  {
    name: 'Number Format',
    value: () => (1234567.89).toLocaleString(),
  },
  {
    name: 'Date Format',
    value: () => new Intl.DateTimeFormat().format(new Date(2024, 11, 31)),
  },
];

const localePanel = {
  title: 'Locale & Time',
  summary:
    'Your language, region, time zone and how your device formats things.',
  icon: <i className="icon mr-2 ion-md-globe" />,
  data,
};

export default localePanel;
