import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

import { forgetReadings } from '../app/data/client';
import { resetAsyncResults } from '../app/hooks/useAsync';
import { setLens } from '../app/hooks/useLens';

// jsdom has no canvas or scrolling; stub them so tests don't log "not implemented".
HTMLCanvasElement.prototype.getContext = () => null;
HTMLCanvasElement.prototype.toDataURL = () => 'data:,';
window.scrollTo = vi.fn();

// jsdom's screen is 0 x 0, which a real one never is.
for (const [name, value] of Object.entries({
  width: 1920,
  height: 1080,
  availWidth: 1920,
  availHeight: 1040,
})) {
  Object.defineProperty(window.screen, name, { configurable: true, value });
}

// jsdom never loads images, so a decode check would wait forever. Browsers
// answer straight away, with an error for a format they can't read; say that.
vi.stubGlobal(
  'Image',
  class {
    set src(value) {
      this.currentSrc = value;
      queueMicrotask(() => this.onerror?.());
    }
  }
);

afterEach(() => {
  cleanup();
  localStorage.clear();
  resetAsyncResults();
  forgetReadings();
  setLens(false);
  // A search puts its query in the address (`?q=`); the next test starts clean.
  window.history.replaceState(null, '', '/');
});
