import { describe, expect, it } from 'vitest';

import { panelCollision } from './collision';

const rect = (left, top, width, height) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
  width,
  height,
});

// Two columns, 100px wide with a 20px gap, and a panel (50px tall) per slot.
const setup = layout => {
  const rects = new Map();
  const containers = [];
  layout.forEach((ids, column) => {
    const left = column * 120;
    rects.set(`column-${column}`, rect(left, 100, 100, 400));
    containers.push({ id: `column-${column}` });
    ids.forEach((id, row) => {
      rects.set(id, rect(left, 100 + row * 60, 100, 50));
      containers.push({ id });
    });
  });
  return { droppableContainers: containers, droppableRects: rects };
};

const over = (layout, pointer, extra = {}) =>
  panelCollision(
    { ...setup(layout), pointerCoordinates: pointer, ...extra },
    layout
  ).map(collision => collision.id);

const layout = [['a', 'b', 'c'], ['d', 'e'], []];

describe('panelCollision', () => {
  it('finds the panel under the pointer', () => {
    expect(over(layout, { x: 50, y: 170 })).toEqual(['b']);
    expect(over(layout, { x: 170, y: 105 })).toEqual(['d']);
  });

  it('uses the nearest panel when the pointer is between panels', () => {
    expect(over(layout, { x: 50, y: 153 })).toEqual(['a']);
    expect(over(layout, { x: 50, y: 157 })).toEqual(['b']);
  });

  it('uses the first and last panel above and below the board', () => {
    expect(over(layout, { x: 50, y: 5 })).toEqual(['a']);
    expect(over(layout, { x: 50, y: 900 })).toEqual(['c']);
  });

  it('picks the nearest column when the pointer is in the gap or beside the board', () => {
    expect(over(layout, { x: 105, y: 120 })).toEqual(['a']);
    expect(over(layout, { x: 115, y: 120 })).toEqual(['d']);
    expect(over(layout, { x: -300, y: 120 })).toEqual(['a']);
  });

  it('returns the column itself when it is empty', () => {
    const three = [['a'], ['b'], []];
    const rects = setup(three);
    rects.droppableRects.set('column-2', rect(240, 100, 100, 100));
    const result = panelCollision(
      { ...rects, pointerCoordinates: { x: 290, y: 150 } },
      three
    );
    expect(result).toEqual([{ id: 'column-2' }]);
  });

  it('is not affected by what the dragged panel overlaps, only by where the point is', () => {
    const rects = setup(layout);
    // A huge dragged rectangle covering both columns changes nothing.
    const collisionRect = rect(0, 0, 1000, 1000);
    const result = panelCollision(
      { ...rects, collisionRect, pointerCoordinates: { x: 50, y: 170 } },
      layout
    );
    expect(result).toEqual([{ id: 'b' }]);
  });

  it('gives the same column before and after the panel moves (no flip-flop)', () => {
    const pointer = { x: 105, y: 20 };
    const before = over([['a', 'b'], ['d']], pointer);
    // Same pointer, with "a" now living in the second column.
    const after = over([['b'], ['a', 'd']], pointer);
    expect(before).toEqual(['a']);
    expect(after).toEqual(['b']);
  });

  it('uses the middle of the dragged panel for keyboard drags', () => {
    const rects = setup(layout);
    const result = panelCollision(
      { ...rects, collisionRect: rect(120, 100, 100, 50) },
      layout
    );
    expect(result).toEqual([{ id: 'd' }]);
  });

  it('finds nothing when there is nothing to go on', () => {
    expect(
      panelCollision({ ...setup(layout), collisionRect: null }, layout)
    ).toEqual([]);
  });
});
