import { isValidElement } from 'react';

/**
 * A string that is the same for two values exactly when a person would see no
 * difference between them, for noticing that a row has changed. Anything that
 * can't be turned into JSON (a circular object, a React element) still gets a
 * key rather than an error.
 */
export function changeKey(value) {
  if (typeof value === 'string') return value;
  // An image is what it shows; its element is new on every read.
  if (isValidElement(value)) return String(value.props?.src ?? '');

  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}
