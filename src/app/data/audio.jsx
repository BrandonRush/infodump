import { formatDuration, formatFrequency, NO_SUPPORT } from '../utils/format';
import { meanings } from '../utils/tips';
import { onceUntilRefresh } from './client';
import { flag } from './flags';

/** Reads the audio hardware's properties once, from a throwaway AudioContext. */
const getAudioInfo = onceUntilRefresh(() => {
  if (!window.AudioContext) return null;

  let context;
  try {
    context = new window.AudioContext();
    const { destination } = context;
    return {
      sampleRate: context.sampleRate,
      state: context.state,
      baseLatency: context.baseLatency,
      outputLatency: context.outputLatency,
      channelCount: destination.channelCount,
      maxChannelCount: destination.maxChannelCount,
      channelCountMode: destination.channelCountMode,
      channelInterpretation: destination.channelInterpretation,
      numberOfInputs: destination.numberOfInputs,
      numberOfOutputs: destination.numberOfOutputs,
    };
  } catch (error) {
    console.error(error);
    return null;
  } finally {
    context?.close().catch(() => {});
  }
});

const audio = key => () => getAudioInfo()?.[key] ?? NO_SUPPORT;

// Frequencies are in hertz; people say kHz.
const frequency =
  (key, divisor = 1) =>
  () => {
    const hz = getAudioInfo()?.[key];
    return Number.isFinite(hz) ? formatFrequency(hz / divisor) : NO_SUPPORT;
  };

// Latencies are reported in seconds; not every browser has them.
const latency = key => () => {
  const seconds = getAudioInfo()?.[key];
  if (!Number.isFinite(seconds)) return NO_SUPPORT;
  // A latency of exactly 0 is how browsers say they don't know yet.
  return seconds > 0 ? formatDuration(seconds * 1000) : undefined;
};

const data = [
  { name: 'sampleRate', value: frequency('sampleRate') },
  { name: 'Nyquist Frequency', value: frequency('sampleRate', 2) },
  // (Whether the browser has let it start yet; it differs from visit to visit.)
  {
    name: 'state',
    value: audio('state'),
    snapshot: false,
    tip: meanings({
      running: 'The audio system is on.',
      suspended: 'Browsers keep audio off until you interact with the page.',
      closed: 'The audio system has been shut down.',
      interrupted: 'Something else on the device, such as a call, paused it.',
    }),
  },
  { name: 'baseLatency', value: latency('baseLatency') },
  {
    name: 'outputLatency',
    value: latency('outputLatency'),
    snapshot: false,
  },
  { name: 'channelCount', value: audio('channelCount') },
  { name: 'maxChannelCount', value: audio('maxChannelCount') },
  {
    name: 'channelCountMode',
    value: audio('channelCountMode'),
    tip: meanings({
      max: 'Uses as many channels as the sound coming in has.',
      'clamped-max':
        'Uses as many as the sound coming in has, up to the channel count.',
      explicit: 'Always uses exactly the channel count.',
    }),
  },
  {
    name: 'channelCountInterpretation',
    value: audio('channelInterpretation'),
    tip: meanings({
      speakers:
        'Mixes channels the way speakers would, such as stereo to mono.',
      discrete: 'Treats every channel on its own, with no mixing.',
    }),
  },
  { name: 'numberOfInputs', value: audio('numberOfInputs') },
  { name: 'numberOfOutputs', value: audio('numberOfOutputs') },
  flag(
    'AudioWorklet',
    () => window.AudioContext && 'audioWorklet' in window.AudioContext.prototype
  ),
  flag(
    'OfflineAudioContext',
    () => window.OfflineAudioContext || window.webkitOfflineAudioContext
  ),
];

const audioPanel = {
  title: 'Audio',
  summary: 'Learn about the audio capabilities of your device.',
  icon: <i className="icon mr-2 ion-md-musical-notes" />,
  data,
};

export default audioPanel;
