import { flag } from './flags';

const { navigator } = window;

const data = [
  { name: 'Networking & Workers', variant: 'header' },
  flag('Service Workers', () => 'serviceWorker' in navigator),
  flag('Web Workers', () => typeof Worker !== 'undefined'),
  flag('Shared Workers', () => typeof SharedWorker !== 'undefined'),
  flag('WebSocket', () => typeof WebSocket !== 'undefined'),
  flag('WebTransport', () => typeof WebTransport !== 'undefined'),
  flag('Beacon', () => typeof navigator.sendBeacon === 'function'),
  flag('Push', () => 'PushManager' in window),
  flag('Notifications', () => 'Notification' in window),
  flag('Background Sync', () => 'SyncManager' in window),
  flag('BroadcastChannel', () => typeof BroadcastChannel !== 'undefined'),
  flag('Web Locks', () => Boolean(navigator.locks)),
  flag('WebAssembly', () => typeof WebAssembly === 'object'),
  { name: 'Hardware', variant: 'header' },
  flag('Geolocation', () => 'geolocation' in navigator),
  flag('Bluetooth', () => Boolean(navigator.bluetooth)),
  flag('USB', () => Boolean(navigator.usb)),
  flag('Serial', () => Boolean(navigator.serial)),
  flag('HID', () => Boolean(navigator.hid)),
  flag('MIDI', () => typeof navigator.requestMIDIAccess === 'function'),
  flag('Gamepad', () => typeof navigator.getGamepads === 'function'),
  flag('Vibration', () => typeof navigator.vibrate === 'function'),
  flag('Battery Status', () => typeof navigator.getBattery === 'function'),
  flag('Sensors', () => 'Accelerometer' in window),
  flag('Device Orientation', () => 'DeviceOrientationEvent' in window),
  flag('Screen Wake Lock', () => Boolean(navigator.wakeLock)),
  flag('Idle Detection', () => 'IdleDetector' in window),
  flag('NFC', () => 'NDEFReader' in window),
  flag('WebXR', () => Boolean(navigator.xr)),
  { name: 'Interface', variant: 'header' },
  flag('Fullscreen', () => document.fullscreenEnabled),
  flag('Pointer Lock', () => 'pointerLockElement' in document),
  flag('Clipboard', () => Boolean(navigator.clipboard)),
  flag('Web Share', () => typeof navigator.share === 'function'),
  flag('Payment Request', () => 'PaymentRequest' in window),
  flag('Badging', () => typeof navigator.setAppBadge === 'function'),
  flag('Contact Picker', () => Boolean(navigator.contacts)),
  flag('Window Management', () => 'getScreenDetails' in window),
  flag('EyeDropper', () => 'EyeDropper' in window),
  flag('Barcode Detection', () => 'BarcodeDetector' in window),
  flag(
    'Speech Recognition',
    () => 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window
  ),
  flag('Local Font Access', () => 'queryLocalFonts' in window),
  flag('Navigation API', () => 'navigation' in window),
];

const webApisPanel = {
  title: 'Web APIs',
  summary: 'Which browser features your device can use.',
  icon: <i className="icon mr-2 ion-md-construct" />,
  data,
};

export default webApisPanel;
