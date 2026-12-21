import { hash128 } from '../utils/hash';
import { once } from './client';
import { flag } from './flags';

function getFingerprint() {
  const context = document.createElement('canvas').getContext?.('2d');
  if (!context) return undefined;

  const text = 'CANVAS_FINGERPRINT';

  context.textBaseline = 'top';
  context.font = "14px 'Arial'";
  context.textBaseline = 'alphabetic';
  context.fillStyle = '#f60';
  context.fillRect(125, 1, 62, 20);
  context.fillStyle = '#069';
  context.fillText(text, 2, 15);
  context.fillStyle = 'rgba(102, 204, 0, 0.7)';
  context.fillText(text, 4, 17);

  return context.canvas.toDataURL();
}

const getFingerprintOnce = once(getFingerprint);

function supportsFormat(mime) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    // Browsers fall back to PNG for formats they cannot encode.
    return canvas.toDataURL(mime).startsWith(`data:${mime}`);
  } catch (error) {
    console.error(error);
    return false;
  }
}

const getFingerprintImage = () => {
  const src = getFingerprintOnce();
  return src ? <img alt="Canvas fingerprint." src={src} /> : undefined;
};

// The drawing as a short ID, which is what can be compared from one visit (or
// browser) to the next: the data it comes from is thousands of characters.
const getFingerprintHash = () => {
  const data = getFingerprintOnce();
  return data ? { hash: hash128(data) } : undefined;
};

const data = [
  flag('Canvas Support', () =>
    document.createElement('canvas').getContext?.('2d')
  ),
  flag('toDataURL (jpeg)', () => supportsFormat('image/jpeg')),
  flag('toDataURL (png)', () => supportsFormat('image/png')),
  flag('toDataURL (webp)', () => supportsFormat('image/webp')),
  { name: 'Fingerprint Image', value: getFingerprintImage, weight: 5 },
  {
    name: 'Fingerprint',
    value: getFingerprintHash,
    variant: 'fetch',
    text: 'Reveal',
    display: 'hash',
    weight: 2,
  },
];

const canvasPanel = {
  title: 'Canvas',
  summary: 'All Canvas API data that is detected.',
  icon: <i className="icon mr-2 ion-md-color-palette" />,
  data,
};

export default canvasPanel;
