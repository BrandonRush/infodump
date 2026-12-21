import { isValidElement } from 'react';

import CameraTest from './CameraTest';
import ColorGamut from './ColorGamut';
import Cores from './Cores';
import Fingerprint from './Fingerprint';
import FontCheck from './FontCheck';
import GamepadTest from './GamepadTest';
import Glyph from './Glyph';
import GpuName from './GpuName';
import KeyboardLayout from './KeyboardLayout';
import KeyTest from './KeyTest';
import Meter from './Meter';
import MicTest from './MicTest';
import MotionTest from './MotionTest';
import Orientation from './Orientation';
import Pixels from './Pixels';
import PointerTest from './PointerTest';
import SameAs from './SameAs';
import ScreenSizes from './ScreenSizes';
import ScreenTest from './ScreenTest';
import Segments from './Segments';
import Signal from './Signal';
import SnapshotCompare from './SnapshotCompare';
import SpeakerTest from './SpeakerTest';
import Tags from './Tags';
import Timeline from './Timeline';
import Transport from './Transport';
import UserAgent from './UserAgent';
import VoiceTest from './VoiceTest';
import WebRtcTest from './WebRtcTest';

/**
 * How a row's value can be drawn instead of as plain text, by the row's
 * `display`. (`chip` rows are grouped into a grid by PanelRows.)
 */
export const DISPLAYS = {
  meter: Meter,
  tags: Tags,
  timeline: Timeline,
  sizes: ScreenSizes,
  'same-as': SameAs,
  gpu: GpuName,
  useragent: UserAgent,
  hash: Fingerprint,
  'font-check': FontCheck,
  signal: Signal,
  transport: Transport,
  color: ColorGamut,
  pixels: Pixels,
  orientation: Orientation,
  segments: Segments,
  cores: Cores,
  glyph: Glyph,
  'keyboard-layout': KeyboardLayout,
  'test-speakers': SpeakerTest,
  'test-microphone': MicTest,
  'test-camera': CameraTest,
  'test-voices': VoiceTest,
  'test-gamepad': GamepadTest,
  'test-keyboard': KeyTest,
  'test-pointer': PointerTest,
  'test-screen': ScreenTest,
  'test-motion': MotionTest,
  'test-webrtc': WebRtcTest,
  snapshot: SnapshotCompare,
};

/**
 * Whether `value` is something a display can draw: a list or an object, not a
 * plain "No Support" or "Not Found", which are shown as their usual icons.
 */
export const canDisplay = value =>
  value !== null &&
  typeof value === 'object' &&
  !isValidElement(value) &&
  (!Array.isArray(value) || value.length > 0);
