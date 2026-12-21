import { NO_SUPPORT, NOT_FOUND, SUPPORTED } from './format';

const YES = { icon: 'ion-md-checkmark-circle', tone: 'status-yes' };
const NO = { icon: 'ion-md-close-circle', tone: 'status-no' };

// Values that say yes, no or "don't know" are shown as icons rather than
// words. The words stay as the icon's accessible name and tooltip, and the
// value itself is still what is copied when it is clicked.
//
// Plain true/false (the booleans browsers hand out) and the states of a
// permission (granted, denied, or prompt, meaning "will ask") are matched by
// their exact text, which is how formatValue turns them into strings.
const STATUSES = new Map([
  [
    SUPPORTED,
    { ...YES, label: SUPPORTED, meaning: 'Supported: this browser has it.' },
  ],
  [
    NO_SUPPORT,
    {
      ...NO,
      label: NO_SUPPORT,
      meaning: 'Not supported: this browser doesn’t have it.',
    },
  ],
  [
    NOT_FOUND,
    {
      icon: 'ion-md-help-circle',
      tone: 'status-unknown',
      label: NOT_FOUND,
      meaning: 'Not found: the browser doesn’t report a value for this.',
    },
  ],
  ['true', { ...YES, label: 'True', meaning: 'Yes (true).' }],
  ['false', { ...NO, label: 'False', meaning: 'No (false).' }],
  [
    'granted',
    {
      ...YES,
      label: 'Granted',
      meaning: 'Granted: this site is allowed to use it.',
    },
  ],
  [
    'denied',
    {
      ...NO,
      label: 'Denied',
      meaning: 'Denied: this site is blocked from using it.',
    },
  ],
  [
    'prompt',
    {
      icon: 'ion-md-remove-circle-outline',
      tone: 'status-ask',
      label: 'Prompt (will ask)',
      meaning:
        'Not decided yet: the browser asks the first time a site uses it.',
    },
  ],
]);

/** The icon, tone and label for a yes/no/unknown value, or undefined for anything else. */
export const statusOf = value => STATUSES.get(value);

/** An icon of its own, for things that are always a yes or a no. */
export const YES_STATUS = { ...YES, label: 'Same', meaning: 'The same.' };
export const NO_STATUS = {
  ...NO,
  label: 'Differs',
  meaning: 'Different: the two readings aren’t the same.',
};
