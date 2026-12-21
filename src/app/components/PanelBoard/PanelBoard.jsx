import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { useCallback, useMemo, useState } from 'react';

import { panelCollision } from '../../utils/collision';
import {
  columnId,
  findColumn,
  moveItem,
  parseColumnId,
  sameLayout,
} from '../../utils/layout';
import { PanelGhost } from '../Panel/Panel';
import PanelColumn from './PanelColumn';

const describe = id => {
  const column = parseColumnId(id);
  return column >= 0 ? `column ${column + 1}` : id;
};

const announcements = {
  onDragStart: ({ active }) => `Picked up ${active.id}.`,
  onDragOver: ({ active, over }) =>
    over && over.id !== active.id
      ? `${active.id} is over ${describe(over.id)}.`
      : undefined,
  onDragEnd: ({ active, over }) =>
    over && over.id !== active.id
      ? `${active.id} was dropped on ${describe(over.id)}.`
      : `${active.id} was dropped.`,
  onDragCancel: ({ active }) => `Moving ${active.id} was cancelled.`,
};

/**
 * The columns of panels, and dragging panels around them.
 *
 * While a drag is in progress the arrangement lives in `draft`; it is only
 * reported through `onChange` when the panel is dropped, so a cancelled drag
 * (Escape) leaves the layout untouched. While `locked` (a search is hiding
 * panels) nothing can be dragged.
 */
export default function PanelBoard({
  panels,
  columns,
  onChange,
  isShown,
  locked,
}) {
  const [draft, setDraft] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const current = draft ?? columns;

  const byId = useMemo(
    () => new Map(panels.map(panel => [panel.title, panel])),
    [panels]
  );

  const sensors = useSensors(
    // A few pixels of travel, so a plain click on a header isn't a drag.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // See panelCollision: where the pointer is decides it, nothing else.
  const collisionDetection = useCallback(
    args => panelCollision(args, current),
    [current]
  );

  const handleDragStart = ({ active }) => {
    setActiveId(active.id);
    setDraft(columns);
  };

  // Moving between columns happens as soon as the pointer crosses over, so
  // the other column makes room. Reordering within a column is left to the
  // sortable transforms until the drop.
  const handleDragOver = ({ active, over }) => {
    if (!over || over.id === active.id) return;

    setDraft(previous => {
      const layout = previous ?? columns;
      const from = findColumn(layout, active.id);
      const overColumn = parseColumnId(over.id);
      const to = overColumn >= 0 ? overColumn : findColumn(layout, over.id);
      if (from < 0 || to < 0 || from === to) return layout;

      let index = layout[to].length;
      if (overColumn < 0) {
        const translated = active.rect.current.translated;
        const below =
          translated && translated.top > over.rect.top + over.rect.height / 2;
        index = layout[to].indexOf(over.id) + (below ? 1 : 0);
      }
      return moveItem(layout, active.id, to, index);
    });
  };

  const finish = () => {
    setActiveId(null);
    setDraft(null);
  };

  const handleDragEnd = ({ active, over }) => {
    let next = current;

    if (over && over.id !== active.id) {
      const from = findColumn(current, active.id);
      const overColumn = parseColumnId(over.id);
      const to = overColumn >= 0 ? overColumn : findColumn(current, over.id);

      // A move to another column was already applied by handleDragOver; what
      // is left is the position within the column.
      if (from >= 0 && from === to) {
        const overIndex = current[to].indexOf(over.id);
        next = moveItem(
          current,
          active.id,
          to,
          overIndex >= 0 ? overIndex : current[to].length
        );
      }
    }

    finish();
    if (!sameLayout(next, columns)) onChange(next);
  };

  const active = activeId ? byId.get(activeId) : null;

  return (
    <DndContext
      id="panels"
      sensors={sensors}
      collisionDetection={collisionDetection}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      accessibility={{ announcements }}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragEnd={handleDragEnd}
      onDragCancel={finish}
    >
      <div className="panel-columns panel-fade">
        {current.map((ids, index) => {
          const columnPanels = ids.map(id => byId.get(id));
          return (
            <PanelColumn
              key={columnId(index)}
              id={columnId(index)}
              panels={columnPanels}
              isShown={isShown}
              locked={locked}
              // While searching, a column with no match has nothing to show.
              hidden={locked && !columnPanels.some(isShown)}
            />
          );
        })}
      </div>
      <DragOverlay>{active ? <PanelGhost data={active} /> : null}</DragOverlay>
    </DndContext>
  );
}
