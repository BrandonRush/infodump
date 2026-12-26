import { countryFlag, formatSupport, NO_SUPPORT } from '../utils/format';
import { languageName, meanings } from '../utils/tips';
import { once, onceUntilRefresh } from './client';
import { chip, describeChip, flag } from './flags';
import { onEvent } from './live';

const media = once(() => ({
  video: document.createElement('video'),
  audio: document.createElement('audio'),
}));

/** Whether the browser says it can play `type` (a MIME type with a codec). */
function canPlay(kind, type) {
  try {
    return media()[kind].canPlayType(type) !== '';
  } catch {
    return false;
  }
}

const codec = (name, kind, type) => flag(name, () => canPlay(kind, type));

// Two tiny images, to see whether this browser can decode their format. They
// have to be sound files: a strict decoder turns down a damaged one, which
// would look like a format it can't read. (The AVIF is 1 x 1, from libavif.)
const IMAGES = {
  WebP: 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA',
  AVIF: 'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAABoAAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAEAAAABAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQAMAAAAABNjb2xybmNseAACAAIABoAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACJtZGF0EgAKCBgABggQEDQgMgwYAAooooQAALASmpg=',
};

const imageFormat = name => {
  const decode = () =>
    new Promise(resolve => {
      const image = new Image();
      image.onload = () => resolve(formatSupport(true));
      image.onerror = () => resolve(formatSupport(false));
      image.src = IMAGES[name];
    });
  return chip({ name, value: decode, variant: 'auto' });
};

/** Every media device the browser will name without asking permission. */
const getDevices = onceUntilRefresh(async () => {
  try {
    return (await window.navigator.mediaDevices?.enumerateDevices?.()) ?? null;
  } catch {
    return null;
  }
});

// Plugging something in or out makes the browser look again.
const DEVICES_CHANGED = [
  notify =>
    onEvent(
      () => window.navigator.mediaDevices,
      'devicechange'
    )(() => {
      getDevices.forget();
      notify();
    }),
];

// Without permission browsers show at most one entry per kind, and no names,
// so the best they can say is that there is one. Once a site has been
// allowed to see them, they are all listed, and can be counted.
const deviceFound = kind => async () => {
  const devices = await getDevices();
  if (!devices) return NO_SUPPORT;

  const found = devices.filter(device => device.kind === kind);
  if (found.length === 0) return { value: false, note: 'none' };
  return found.some(device => device.label)
    ? { value: true, note: found.length }
    : true;
};

const device = (name, kind) =>
  chip({
    name,
    value: deviceFound(kind),
    variant: 'auto',
    live: DEVICES_CHANGED,
    describe: describeChip,
    tip: (value, note) => {
      if (value === false) return 'None is connected.';
      if (value !== true) return undefined;
      return note === undefined
        ? 'At least one is connected. The browser keeps names and counts hidden until a site is allowed to see them.'
        : `${note} connected.`;
    },
  });

/** Text-to-speech voices; they load a moment after the page does. */
const getVoices = once(
  () =>
    new Promise(resolve => {
      const synth = window.speechSynthesis;
      if (!synth) {
        resolve(null);
        return;
      }

      const read = () => resolve(synth.getVoices());
      if (synth.getVoices().length > 0) {
        read();
        return;
      }
      synth.addEventListener?.('voiceschanged', read, { once: true });
      setTimeout(read, 1500);
    })
);

/**
 * How many voices there are, and in which languages (with the country's flag
 * where the language comes with one, as "en-GB" does). Hover a language to
 * see how many voices speak it.
 */
async function getVoiceLanguages() {
  const voices = await getVoices();
  if (!voices) return NO_SUPPORT;
  if (voices.length === 0) return 0;

  const counts = new Map();
  for (const { lang } of voices) {
    const tag = String(lang ?? '').replace('_', '-');
    if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }

  const languages = [...counts]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tag, count]) => {
      const flagged = countryFlag(tag.split('-')[1]?.toUpperCase() ?? '');
      const voices = `${count} ${count === 1 ? 'voice' : 'voices'}`;
      const name = languageName(tag);
      return {
        label: flagged ? `${flagged} ${tag}` : tag,
        title: name ? `${name}: ${voices}` : voices,
      };
    });
  return [`${voices.length} voices`, ...languages];
}

const getAutoplayPolicy = () =>
  window.navigator.getAutoplayPolicy?.('mediaelement') ?? NO_SUPPORT;

const data = [
  { name: 'Video', variant: 'header' },
  codec('H.264', 'video', 'video/mp4; codecs="avc1.42E01E"'),
  codec('H.265 (HEVC)', 'video', 'video/mp4; codecs="hvc1.1.6.L93.B0"'),
  codec('VP8', 'video', 'video/webm; codecs="vp8"'),
  codec('VP9', 'video', 'video/webm; codecs="vp09.00.10.08"'),
  codec('AV1', 'video', 'video/mp4; codecs="av01.0.05M.08"'),
  { name: 'Audio', variant: 'header' },
  codec('AAC', 'audio', 'audio/mp4; codecs="mp4a.40.2"'),
  codec('MP3', 'audio', 'audio/mpeg'),
  codec('Opus', 'audio', 'audio/webm; codecs="opus"'),
  codec('Vorbis', 'audio', 'audio/ogg; codecs="vorbis"'),
  codec('FLAC', 'audio', 'audio/flac'),
  { name: 'Images', variant: 'header' },
  imageFormat('WebP'),
  imageFormat('AVIF'),
  { name: 'Devices', variant: 'header' },
  device('Camera', 'videoinput'),
  device('Microphone', 'audioinput'),
  device('Speakers', 'audiooutput'),
  {
    name: 'Speech Voices',
    value: getVoiceLanguages,
    variant: 'auto',
    display: 'tags',
    weight: 11,
  },
  { name: 'Features', variant: 'header' },
  {
    name: 'Autoplay Policy',
    value: getAutoplayPolicy,
    tip: meanings({
      allowed: 'Pages can start playing sound on their own.',
      'allowed-muted': 'Pages can start playing on their own only when muted.',
      disallowed: 'Pages need a click or a key press before they can play.',
    }),
  },
  flag('MediaRecorder', () => 'MediaRecorder' in window),
  flag('WebCodecs', () => 'VideoDecoder' in window),
  flag(
    'Media Source',
    () => 'MediaSource' in window || 'ManagedMediaSource' in window
  ),
  flag('Picture-in-Picture', () => document.pictureInPictureEnabled),
  flag('Media Session', () => 'mediaSession' in window.navigator),
  flag('Screen Capture', () => window.navigator.mediaDevices?.getDisplayMedia),
];

const mediaPanel = {
  title: 'Media',
  summary:
    'What your browser can play, and whether it has a camera, microphone or speakers. Names and counts stay hidden until a site is given permission.',
  icon: <i className="icon mr-2 ion-md-videocam" />,
  data,
};

export default mediaPanel;
