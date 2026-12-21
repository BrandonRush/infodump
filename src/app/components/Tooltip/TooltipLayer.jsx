import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// How long the pointer has to rest on something before its tooltip shows.
const SHOW_DELAY_MS = 300;
// The one that only says "click to copy" waits longer, like a browser's own.
const SLOW_DELAY_MS = 900;
const GAP = 8;
const EDGE = 8;

/**
 * The nearest thing at or above `node` with something to say, and what. A
 * `data-tip-context` further up (a marked row) adds its own line to it, and
 * speaks alone where there is nothing nearer.
 */
function tipOf(node) {
  if (!(node instanceof Element)) return null;

  const el = node.closest('[data-tip]');
  const text = el?.getAttribute('data-tip');
  const outer = (el ?? node).closest('[data-tip-context]');
  const context = outer?.getAttribute('data-tip-context');

  if (el && text) {
    // A tip that is only the hint to copy comes after what the row says.
    const hintOnly = el.hasAttribute('data-tip-slow');
    let said = text;
    if (context)
      said = hintOnly ? `${context}\n${text}` : `${text}\n${context}`;
    // The bare hint waits longer to show, but not when there is more.
    return { el, text: said, slow: hintOnly && !context };
  }
  return outer && context ? { el: outer, text: context, slow: false } : null;
}

// Focus that came from the keyboard, not from a click.
function focusedByKeyboard(el) {
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * The one tooltip the whole page shares. Anything with a `data-tip` gets it:
 * hovering rests for a moment, then it appears above (or below, when there is
 * no room), and focusing with the keyboard shows it at once. The first line
 * is what it says; any lines after are quieter, for a hint. `data-tip-slow`
 * marks a tip that is only a hint. Touch has no hover, so it has none.
 */
export default function TooltipLayer() {
  const id = useId();
  const [tip, setTip] = useState(null);
  const box = useRef(null);

  useEffect(() => {
    let timer = 0;
    // The thing whose tip is showing, or about to.
    let current = null;
    let visible = false;

    // Rows read themselves again while the tooltip is up: keep what it says
    // true, and let go of something that has gone.
    const watch = new MutationObserver(() => {
      const found = current?.isConnected ? tipOf(current) : null;
      if (!found) hide();
      else {
        setTip(old =>
          old && old.text !== found.text ? { ...old, text: found.text } : old
        );
      }
    });

    function hide() {
      clearTimeout(timer);
      watch.disconnect();
      current = null;
      visible = false;
      setTip(null);
    }
    const show = (found, x) => {
      current = found.el;
      visible = true;
      setTip({ ...found, x });
      watch.observe(document.body, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ['data-tip', 'data-tip-context'],
      });
    };

    const over = event => {
      // A mouse button held down is a drag, or a click being made.
      if (event.pointerType === 'touch' || event.buttons) return;

      const found = tipOf(event.target);
      if (!found) {
        if (current) hide();
        return;
      }
      if (found.el === current) return;

      clearTimeout(timer);
      current = found.el;
      const { clientX } = event;
      // Moving along from one tip to another doesn't wait again.
      if (visible && !found.slow) show(found, clientX);
      else {
        visible = false;
        setTip(null);
        timer = setTimeout(
          () => show(found, clientX),
          found.slow ? SLOW_DELAY_MS : SHOW_DELAY_MS
        );
      }
    };
    const out = event => {
      if (!event.relatedTarget) hide();
    };
    const focus = event => {
      const found = tipOf(event.target);
      if (!found || !focusedByKeyboard(event.target)) return;

      clearTimeout(timer);
      show(found, undefined);
    };
    const key = event => {
      if (event.key === 'Escape') hide();
    };

    document.addEventListener('pointerover', over);
    document.addEventListener('pointerout', out);
    document.addEventListener('pointerdown', hide);
    document.addEventListener('focusin', focus);
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', key);
    // Whatever it was pointing at has moved.
    document.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
      document.removeEventListener('pointerover', over);
      document.removeEventListener('pointerout', out);
      document.removeEventListener('pointerdown', hide);
      document.removeEventListener('focusin', focus);
      document.removeEventListener('focusout', hide);
      document.removeEventListener('keydown', key);
      document.removeEventListener('scroll', hide, true);
      window.removeEventListener('resize', hide);
    };
  }, []);

  // Placed before it is drawn, from its own size: next to the pointer, kept
  // on the screen, above what it is about unless there is no room.
  useLayoutEffect(() => {
    const node = box.current;
    if (!tip || !node) return;

    const target = tip.el.getBoundingClientRect();
    const { width, height } = node.getBoundingClientRect();
    const middle = tip.x ?? target.left + target.width / 2;
    const left = Math.max(
      EDGE,
      Math.min(middle - width / 2, window.innerWidth - width - EDGE)
    );
    const above = target.top - height - GAP;
    node.style.left = `${left}px`;
    node.style.top = `${above >= EDGE ? above : target.bottom + GAP}px`;
  }, [tip]);

  // Assistive technology reads it as the description of what it is about.
  useEffect(() => {
    const el = tip?.el;
    if (!el) return undefined;

    el.setAttribute('aria-describedby', id);
    return () => el.removeAttribute('aria-describedby');
  }, [tip, id]);

  if (!tip) return null;

  const [first, ...hints] = tip.text.split('\n');
  return createPortal(
    <div ref={box} id={id} role="tooltip" className="tooltip">
      <span className="tooltip-line">{first}</span>
      {hints.map((hint, index) => (
        <span key={`${index}-${hint}`} className="tooltip-hint">
          {hint}
        </span>
      ))}
    </div>,
    document.body
  );
}
