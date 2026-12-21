import { useState } from 'react';

import { describePointer, describeWheel } from '../../utils/probes';
import StackedItem from './StackedItem';

const START = { points: {}, most: 0, type: null, detail: '', wheel: null };

/**
 * A pad to touch, click or draw on: a dot follows each finger or pointer, and
 * it says how many are down at once and what kind of pointer it is (so you
 * can tell how many fingers the screen really follows), which mouse buttons
 * are held, how hard a pen or finger presses and how a pen is tilted, and
 * which way the mouse wheel turned.
 */
export default function PointerTest({ data, value }) {
  const [state, setState] = useState(START);

  const place = event => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  const down = event => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const { pointerId, pointerType } = event;
    const spot = place(event);
    const detail = describePointer(event);
    setState(previous => {
      const points = { ...previous.points, [pointerId]: spot };
      // A new gesture starts the count again.
      const before =
        Object.keys(previous.points).length > 0 ? previous.most : 0;
      return {
        ...previous,
        points,
        most: Math.max(before, Object.keys(points).length),
        type: pointerType,
        detail,
      };
    });
  };

  const move = event => {
    const { pointerId } = event;
    const spot = place(event);
    const detail = describePointer(event);
    setState(previous =>
      pointerId in previous.points
        ? {
            ...previous,
            points: { ...previous.points, [pointerId]: spot },
            detail,
          }
        : previous
    );
  };

  const up = event => {
    const { pointerId } = event;
    setState(previous => {
      if (!(pointerId in previous.points)) return previous;
      const points = { ...previous.points };
      delete points[pointerId];
      return { ...previous, points, detail: '' };
    });
  };

  const wheel = event => {
    setState(previous => ({
      ...previous,
      wheel: {
        up: event.deltaY < 0,
        // Turning the other way counts from one again.
        count:
          previous.wheel?.up === event.deltaY < 0
            ? previous.wheel.count + 1
            : 1,
      },
    }));
  };

  const ids = Object.keys(state.points);
  const extra = [state.detail, describeWheel(state.wheel)]
    .filter(Boolean)
    .join(' · ');

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <div
          className="probe-area probe-touch"
          role="group"
          aria-label="Pointer pad"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onWheel={wheel}
        >
          {ids.map(id => (
            <span
              key={id}
              className="probe-dot"
              style={{ left: state.points[id].x, top: state.points[id].y }}
            />
          ))}
          <span className="probe-touch-text" aria-live="polite">
            {state.most === 0
              ? 'Touch, click or scroll here.'
              : `${ids.length} down · most at once ${state.most} · ${state.type}`}
          </span>
          {extra && <span className="probe-touch-detail">{extra}</span>}
        </div>
      </div>
    </StackedItem>
  );
}
