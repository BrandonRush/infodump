import { useDroppable } from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import classNames from 'classnames';

import SortablePanel from '../Panel/SortablePanel';

/**
 * One column of panels. The column itself is a drop zone too, so a panel can
 * be dropped into an empty column, or into the space under a short one.
 */
export default function PanelColumn({ id, panels, isShown, locked, hidden }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  const empty = panels.length === 0;

  return (
    <SortableContext
      id={id}
      items={panels.map(panel => panel.title)}
      strategy={verticalListSortingStrategy}
    >
      <div
        ref={setNodeRef}
        className={classNames('panel-column', {
          'panel-column-empty': empty,
          'panel-column-over': empty && isOver,
        })}
        hidden={hidden}
      >
        {panels.map(panel => (
          <SortablePanel
            key={panel.title}
            data={panel}
            hidden={!isShown(panel)}
            disabled={locked}
          />
        ))}
      </div>
    </SortableContext>
  );
}
