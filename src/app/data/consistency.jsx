import {
  canvasReadsBackTrue,
  hintsFitOs,
  languagesAgree,
  platformFitsOs,
  replacedFunctions,
  softwareRenderer,
  touchFitsDevice,
  zoneFitsClock,
  zoneFitsCountry,
} from '../utils/consistency';
import { getCountryCode } from './api';
import { getClientHints, getParser } from './client';
import { agreement } from '../utils/tips';
import { chip, describeChip } from './flags';
import { getRendererName } from './graphics';
import { onNetworkSwitch, onWindow } from './live';

const { navigator } = window;

/**
 * What a check found, in the form a chip takes: a tick when the values
 * agree, a cross (with a few words on what disagreed) when they don't, and
 * a question mark when there wasn't enough to tell.
 */
const verdict = (agrees, note) => {
  if (agrees === undefined) return undefined;
  return agrees || note === undefined ? agrees : { value: false, note };
};

const timeZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;

// Functions that scripts replace to hide or change what a page sees.
const WATCHED = [
  ['toDataURL', () => HTMLCanvasElement.prototype.toDataURL],
  ['getImageData', () => CanvasRenderingContext2D.prototype.getImageData],
  ['getParameter', () => WebGLRenderingContext.prototype.getParameter],
  [
    'userAgent',
    () => Object.getOwnPropertyDescriptor(Navigator.prototype, 'userAgent').get,
  ],
  ['resolvedOptions', () => Intl.DateTimeFormat.prototype.resolvedOptions],
  ['getTimezoneOffset', () => Date.prototype.getTimezoneOffset],
];

const check = row => chip({ describe: describeChip, tip: agreement, ...row });

const data = [
  check({
    name: 'Platform fits User-Agent',
    value: () => {
      const { platform } = navigator;
      return verdict(
        platformFitsOs(platform, getParser().getOSName()),
        platform
      );
    },
  }),
  check({
    name: 'Client Hints fit User-Agent',
    value: async () => {
      const hints = await getClientHints();
      if (!hints?.platform) return undefined;
      return verdict(
        hintsFitOs(hints.platform, getParser().getOSName()),
        hints.platform
      );
    },
    variant: 'auto',
  }),
  check({
    name: 'Touch fits device type',
    value: () =>
      verdict(
        touchFitsDevice(
          getParser().getPlatformType(),
          navigator.maxTouchPoints
        ),
        'no touch'
      ),
  }),
  check({
    name: 'Time zone fits clock',
    value: () => verdict(zoneFitsClock(timeZone())),
    live: [onWindow('focus')],
  }),
  check({
    name: 'Time zone fits IP country',
    value: async () => {
      const country = await getCountryCode();
      if (!country) return undefined;
      return verdict(zoneFitsCountry(timeZone(), country), country);
    },
    variant: 'auto',
    live: [onNetworkSwitch],
  }),
  check({
    name: 'Languages agree',
    value: () =>
      verdict(languagesAgree(navigator.language, navigator.languages)),
    live: [onWindow('languagechange')],
  }),
  check({
    name: 'Hardware GPU',
    value: () => {
      const renderer = getRendererName();
      if (typeof renderer !== 'string') return undefined;
      const software = softwareRenderer(renderer);
      return verdict(!software, software);
    },
  }),
  check({
    name: 'Not automated',
    value: () => {
      if (navigator.webdriver) return { value: false, note: 'webdriver' };
      return /Headless/.test(navigator.userAgent)
        ? { value: false, note: 'headless' }
        : true;
    },
  }),
  check({
    name: 'Browser functions untouched',
    value: () => {
      const replaced = replacedFunctions(WATCHED);
      return replaced.length > 0
        ? { value: false, note: replaced.join(', ') }
        : true;
    },
  }),
  check({
    name: 'Canvas untouched',
    value: () => verdict(canvasReadsBackTrue(), 'altered'),
  }),
];

const consistencyPanel = {
  title: 'Consistency',
  summary:
    'Whether values that should agree do. A cross is something a website could notice.',
  icon: <i className="icon mr-2 ion-md-checkmark-circle-outline" />,
  data,
};

export default consistencyPanel;
