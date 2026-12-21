import { useNotify } from '../components/Notification/Notification';

const COPY_HINT = 'Click to copy';

/**
 * Click-to-copy. Returns `copyable(text, tip)`, the props that make an element
 * copy `text` when clicked (or activated with Enter or Space), and tell the
 * tooltip what to say: `tip` (what the value means, if anything) over a quiet
 * "Click to copy". For anything that isn't text, or when `enabled` is false,
 * it copies nothing, and only carries the `tip`.
 */
export function useCopy(enabled = true) {
  const notify = useNotify();

  const copy = async text => {
    try {
      await navigator.clipboard.writeText(text);
      notify('Copied to clipboard!');
    } catch (error) {
      console.error('Could not copy text:', error);
    }
  };

  return (text, tip) =>
    enabled && typeof text === 'string'
      ? {
          role: 'button',
          tabIndex: 0,
          'data-tip': tip ? `${tip}\n${COPY_HINT}` : COPY_HINT,
          // With nothing to say but the hint, it waits longer to appear.
          'data-tip-slow': tip ? undefined : '',
          onClick: () => copy(text),
          onKeyDown: event => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault();
              copy(text);
            }
          },
        }
      : tip
        ? { 'data-tip': tip }
        : {};
}
