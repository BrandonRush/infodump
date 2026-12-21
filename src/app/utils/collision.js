import { columnId, parseColumnId } from './layout';

const distanceToRange = (value, start, end) =>
  value < start ? start - value : value > end ? value - end : 0;

/**
 * Which drop zone a dragged panel is over: a panel, or a column when that
 * column is empty. `layout` is the current arrangement (arrays of panel ids).
 *
 * The answer comes only from one point: the pointer, or for a keyboard drag
 * the middle of the dragged panel. The column is whichever one that point is
 * in (or nearest, sideways, when it is in a gap or off the board), and the
 * panel is the nearest one in that column, top to bottom.
 *
 * This matters. Moving a panel to another column reflows both columns, so a
 * rule based on how much the dragged panel overlaps things can pick the
 * other column straight afterwards, then pick this one again, and so on until
 * React gives up ("Maximum update depth exceeded"). Columns never move
 * sideways when panels do, so a column chosen from the x position can't flip.
 */
export function panelCollision(
  { droppableContainers, droppableRects, collisionRect, pointerCoordinates },
  layout
) {
  const point =
    pointerCoordinates ??
    (collisionRect && {
      x: collisionRect.left + collisionRect.width / 2,
      y: collisionRect.top + collisionRect.height / 2,
    });
  if (!point) return [];

  let column = -1;
  let nearest = Infinity;
  for (const { id } of droppableContainers) {
    const index = parseColumnId(id);
    const rect = droppableRects.get(id);
    if (index < 0 || !rect) continue;

    const distance = distanceToRange(point.x, rect.left, rect.right);
    if (distance < nearest) {
      nearest = distance;
      column = index;
    }
  }
  if (column < 0) return [];

  const members = new Set(layout[column]);
  let overId = columnId(column);
  nearest = Infinity;
  for (const { id } of droppableContainers) {
    const rect = droppableRects.get(id);
    if (!members.has(id) || !rect) continue;

    const distance = distanceToRange(point.y, rect.top, rect.bottom);
    if (distance < nearest) {
      nearest = distance;
      overId = id;
    }
  }

  return [{ id: overId }];
}
