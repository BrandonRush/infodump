import { NO_SUPPORT } from '../utils/format';
import { getClientHints, getParser, onceUntilRefresh } from './client';

function getOsName() {
  const name = getParser().getOSName();
  // iPadOS identifies itself as a Mac; the only tell is a touch screen.
  if (name === 'macOS' && window.navigator.maxTouchPoints > 1) return 'iPadOS';
  return name;
}

// What browsers say on every Mac newer than this, whatever it runs: Chrome and
// Safari stop at 10.15.7, Firefox at 10.15.
const FROZEN_MACOS = ['10.15', '10.15.7'];

/**
 * The OS version, preferring User-Agent Client Hints, because the User-Agent
 * string is frozen on most platforms (Windows 11 says "Windows NT 10.0",
 * macOS says 10.15 or 10.15.7, Android says 10).
 */
const getOsInfo = onceUntilRefresh(async () => {
  const os = getParser().getOS();
  const hints = await getClientHints();
  let { version, versionName } = os;

  if (hints?.platformVersion) {
    version = hints.platformVersion.replace(/(\.0)+$/, '');
    versionName = undefined;

    if (hints.platform === 'Windows') {
      // Windows 11 reports platform version 13 and up.
      version = parseInt(hints.platformVersion, 10) >= 13 ? '11' : '10';
      versionName = version;
    }
  } else if (os.name === 'Windows' && versionName === '10') {
    // Without client hints Windows 11 is indistinguishable from Windows 10.
    versionName = '10 or 11';
  } else if (os.name === 'macOS' && FROZEN_MACOS.includes(version)) {
    version = `${version} (frozen by the browser)`;
    versionName = undefined;
  }

  return { version, versionName };
});

async function getArchitecture() {
  const hints = await getClientHints();
  if (hints?.architecture) {
    return hints.bitness
      ? `${hints.architecture} ${hints.bitness}-bit`
      : hints.architecture;
  }

  // Best effort from the User-Agent string. Apple Silicon Macs still claim
  // "Intel", and iOS reports nothing at all.
  const ua = window.navigator.userAgent;
  if (/arm64|aarch64/i.test(ua)) return 'arm 64-bit';
  if (/x86_64|x64|win64|wow64|amd64/i.test(ua)) return 'x86 64-bit';
  if (/i[3-6]86|win32/i.test(ua)) return 'x86 32-bit';
  return NO_SUPPORT;
}

function getOsArt(name = '') {
  switch (name.toUpperCase().replace(/\s/g, '')) {
    case 'WINDOWS':
    case 'WINDOWSPHONE':
      return getParser().getOS().versionName === '10'
        ? 'os/windows10.svg'
        : 'os/windows.svg';
    case 'MACOS':
    case 'IOS':
    case 'IPADOS':
      return 'os/apple.svg';
    case 'LINUX':
      return 'os/linux.svg';
    case 'ANDROID':
      return 'os/android.svg';
    case 'PLAYSTATION4':
      return 'browser/playstation.svg';
    default:
      return 'os/generic.svg';
  }
}

/**
 * The operating system, its version and the processor it runs on, on one line:
 * "macOS 27.2.1 · arm 64-bit". Windows 10 and 11 are told apart by the name
 * the version has, and any other name for a version follows it in brackets.
 */
async function getOsSummary() {
  const name = getOsName();
  const [info, architecture] = await Promise.all([
    getOsInfo(),
    getArchitecture(),
  ]);
  const { version, versionName } = info;

  let system = name;
  if (name === 'Windows' && versionName) {
    system = `${name} ${versionName}`;
  } else if (version) {
    system = [name, version].filter(Boolean).join(' ');
    if (versionName && versionName !== version) system += ` (${versionName})`;
  }

  return (
    [system, architecture === NO_SUPPORT ? undefined : architecture]
      .filter(Boolean)
      .join(' · ') || undefined
  );
}

const data = [
  {
    name: 'Operating System',
    value: getOsSummary,
    variant: 'auto',
    weight: 1.5,
    keywords: ['Version', 'Version Name', 'Architecture', 'Bitness', '64-bit'],
  },
];

const osPanel = {
  title: 'Operating System',
  summary: 'Information about your current Operating System.',
  icon: <i className="icon mr-2 ion-md-cube" />,
  // A function so the logo follows the user agent if it changes.
  art: () => getOsArt(getOsName()),
  data,
};

export default osPanel;
