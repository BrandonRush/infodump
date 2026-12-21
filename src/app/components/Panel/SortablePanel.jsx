import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import Panel from './Panel';

/** A panel that can be dragged (by its header) within and between columns. */
export default function SortablePanel({ data, hidden, disabled }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: data.title, disabled });

  return (
    <Panel
      data={data}
      hidden={hidden}
      dragging={isDragging}
      nodeRef={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      headerProps={listeners}
      handleProps={{ ...attributes, ref: setActivatorNodeRef, disabled }}
    />
  );
}
