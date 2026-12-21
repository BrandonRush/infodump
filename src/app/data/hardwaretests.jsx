import { NO_SUPPORT } from '../utils/format';
import { audioContextClass } from '../utils/probes';

const hasMedia = () => Boolean(window.navigator.mediaDevices?.getUserMedia);

// A function the key test can be handed, which gives the layout map.
const getLayoutMap = () => window.navigator.keyboard?.getLayoutMap?.();

/**
 * A row that is a control rather than a reading: the display draws it, and
 * what it needs to know is whether this browser can do it at all (if not, the
 * usual "No Support" icon stands in). None of them are part of a snapshot.
 * `weight` is how many rows tall it is, to balance the columns.
 */
const probe = ({ name, display, supported, keywords, weight, value }) => ({
  name,
  display,
  value: () => (supported() ? (value?.() ?? {}) : NO_SUPPORT),
  keywords,
  weight,
  snapshot: false,
});

const data = [
  probe({
    name: 'Speaker Test',
    display: 'test-speakers',
    supported: () => audioContextClass() && 'StereoPannerNode' in window,
    keywords: ['Left', 'Right', 'Sound', 'Audio output', 'Tone'],
    weight: 1.9,
  }),
  probe({
    name: 'Microphone Test',
    display: 'test-microphone',
    supported: () => hasMedia() && audioContextClass(),
    keywords: ['Mic', 'Level', 'Audio input', 'Record'],
    weight: 2.1,
  }),
  probe({
    name: 'Camera Test',
    display: 'test-camera',
    supported: hasMedia,
    keywords: ['Webcam', 'Video', 'Preview'],
    weight: 2.1,
  }),
  probe({
    name: 'Voice Test',
    display: 'test-voices',
    supported: () =>
      'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window,
    keywords: ['Speech', 'Text to speech', 'Say'],
    weight: 1.9,
  }),
  probe({
    name: 'Gamepad Test',
    display: 'test-gamepad',
    supported: () => typeof window.navigator.getGamepads === 'function',
    keywords: ['Controller', 'Joystick', 'Buttons'],
    weight: 1.8,
  }),
  probe({
    name: 'Keyboard Test',
    display: 'test-keyboard',
    supported: () => true,
    keywords: ['Key', 'Layout'],
    weight: 3,
    value: () => ({ layout: getLayoutMap }),
  }),
  probe({
    name: 'Pointer Test',
    display: 'test-pointer',
    supported: () => true,
    keywords: [
      'Touch Test',
      'Multitouch',
      'Fingers',
      'Pen',
      'Pointer',
      'Mouse',
      'Wheel',
      'Stylus',
      'Pressure',
      'Tilt',
    ],
    weight: 4.3,
  }),
  probe({
    name: 'Screen Test',
    display: 'test-screen',
    supported: () => true,
    keywords: ['Dead pixel', 'Stuck pixel', 'Colors', 'Banding', 'Fullscreen'],
    weight: 1.9,
  }),
  probe({
    name: 'Motion Test',
    display: 'test-motion',
    supported: () =>
      'DeviceOrientationEvent' in window ||
      typeof window.navigator.vibrate === 'function',
    keywords: ['Tilt', 'Gyroscope', 'Accelerometer', 'Vibrate', 'Vibration'],
    weight: 2.2,
  }),
];

const hardwareTestsPanel = {
  title: 'Hardware Tests',
  summary:
    'Check that your speakers, microphone, camera and other hardware work. Nothing runs until you press something.',
  icon: <i className="icon mr-2 ion-md-hand" />,
  // Controls, not readings.
  snapshot: false,
  data,
};

export default hardwareTestsPanel;
