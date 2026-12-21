// cyrb128, by bryc (public domain): four 32-bit words mixed from every
// character. It is not a cryptographic hash and isn't meant to be: it only
// needs to give the same short ID for the same text, and a different one when
// a single pixel of a canvas drawing differs.
function mix(text) {
  let h1 = 1779033703;
  let h2 = 3144134277;
  let h3 = 1013904242;
  let h4 = 2773480762;

  for (let i = 0; i < text.length; i += 1) {
    const k = text.charCodeAt(i);
    h1 = h2 ^ Math.imul(h1 ^ k, 597399067);
    h2 = h3 ^ Math.imul(h2 ^ k, 2869860233);
    h3 = h4 ^ Math.imul(h3 ^ k, 951274213);
    h4 = h1 ^ Math.imul(h4 ^ k, 2716044179);
  }

  h1 = Math.imul(h3 ^ (h1 >>> 18), 597399067);
  h2 = Math.imul(h4 ^ (h2 >>> 22), 2869860233);
  h3 = Math.imul(h1 ^ (h3 >>> 17), 951274213);
  h4 = Math.imul(h2 ^ (h4 >>> 19), 2716044179);

  const mixed = h1 ^ h2 ^ h3 ^ h4;
  return [h1 ^ mixed, h2 ^ mixed, h3 ^ mixed, h4 ^ mixed].map(
    word => word >>> 0
  );
}

/** A 32-character hex ID for `text`. */
export function hash128(text) {
  return mix(String(text))
    .map(word => word.toString(16).padStart(8, '0'))
    .join('');
}

export const IDENTICON_SIZE = 8;

/**
 * A small symmetrical picture that stands for a hash (the first eight hex
 * digits choose which squares are filled; the next three, the colour), so two
 * IDs can be compared at a glance. `cells[row][column]` is true where filled.
 */
export function identicon(hash) {
  const hex = String(hash).padEnd(11, '0');
  const bits = Number.parseInt(hex.slice(0, 8), 16) || 0;
  const hue = (Number.parseInt(hex.slice(8, 11), 16) || 0) % 360;
  const half = IDENTICON_SIZE / 2;

  const cells = Array.from({ length: IDENTICON_SIZE }, (_, row) => {
    const left = Array.from(
      { length: half },
      (__, column) => ((bits >>> (row * half + column)) & 1) === 1
    );
    return [...left, ...left.toReversed()];
  });

  return { cells, hue };
}
