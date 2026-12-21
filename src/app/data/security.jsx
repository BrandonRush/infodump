import { NO_SUPPORT } from '../utils/format';
import { meanings, yesNo } from '../utils/tips';
import { chip, flag } from './flags';

const { navigator } = window;

/** Asks whether a built-in passkey / biometric authenticator is available. */
async function getPlatformAuthenticator() {
  try {
    const available =
      await window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable?.();
    return available ?? NO_SUPPORT;
  } catch {
    return NO_SUPPORT;
  }
}

async function getPasskeyAutofill() {
  try {
    const available =
      await window.PublicKeyCredential?.isConditionalMediationAvailable?.();
    return available ?? NO_SUPPORT;
  } catch {
    return NO_SUPPORT;
  }
}

const data = [
  {
    name: 'Secure Context',
    value: () => window.isSecureContext,
    tip: yesNo(
      'The page came over HTTPS (or from this device), so the powerful features are allowed.',
      'Not secure: many features are switched off.'
    ),
  },
  { name: 'Page Protocol', value: () => window.location.protocol },
  {
    name: 'Cross-Origin Isolated',
    value: () => window.crossOriginIsolated ?? NO_SUPPORT,
  },
  {
    name: 'cookieEnabled',
    value: () => navigator.cookieEnabled,
    tip: yesNo(
      'This browser accepts cookies.',
      'This browser refuses cookies.'
    ),
  },
  {
    name: 'doNotTrack',
    value: () => navigator.doNotTrack,
    tip: meanings({
      1: 'You are asking sites not to track you. Few of them honour it.',
      0: 'You are telling sites that tracking is fine.',
      unspecified: 'You have not made a choice.',
    }),
  },
  {
    name: 'Global Privacy Control',
    value: () => navigator.globalPrivacyControl ?? NO_SUPPORT,
  },
  {
    name: 'Automation (webdriver)',
    value: () => navigator.webdriver,
    tip: yesNo(
      'The browser says a program is driving it (a test tool or a bot).',
      'Nothing says this browser is driven by a program.'
    ),
  },
  { name: 'Referrer', value: () => document.referrer },
  { name: 'Passkeys', variant: 'header' },
  flag('WebAuthn', () => window.PublicKeyCredential),
  chip({
    name: 'Platform Authenticator',
    value: getPlatformAuthenticator,
    variant: 'auto',
  }),
  chip({
    name: 'Passkey Autofill',
    value: getPasskeyAutofill,
    variant: 'auto',
  }),
  { name: 'Hardening', variant: 'header' },
  flag('Trusted Types', () => window.trustedTypes),
  flag('Credential Management', () => navigator.credentials),
];

const securityPanel = {
  title: 'Security',
  summary:
    'Privacy signals your browser sends, and the security features it has.',
  icon: <i className="icon mr-2 ion-md-lock" />,
  data,
};

export default securityPanel;
