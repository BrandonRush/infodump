import { memo, useMemo } from 'react';

import { useRefreshCount } from '../../hooks/useRefresh';
import { groupRows } from '../../utils/rows';
import ChipGrid from '../Displays/ChipGrid';
import PanelFetch from '../PanelFetch/PanelFetch';
import PanelItem from '../PanelItem/PanelItem';

function renderItem(item) {
  switch (item.variant) {
    case 'header':
      return (
        <h3 key={item.name} className="item-header">
          {item.name}
        </h3>
      );
    case 'fetch':
      return <PanelFetch key={item.name} data={item} />;
    case 'auto':
      return <PanelFetch key={item.name} auto data={item} />;
    default:
      return <PanelItem key={item.name} clickable data={item} />;
  }
}

// The rows only depend on their data (and a refresh; the ones that change
// on their own listen for that themselves), so they sit out the re-renders
// that happen on every pointer move while dragging.
export default memo(function PanelRows({ data }) {
  useRefreshCount();
  const groups = useMemo(() => groupRows(data), [data]);

  return groups.map(group =>
    group.rows ? (
      <ChipGrid key={group.rows[0].name} rows={group.rows} />
    ) : (
      renderItem(group.row)
    )
  );
});
