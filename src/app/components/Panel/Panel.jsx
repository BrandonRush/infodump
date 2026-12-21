import classNames from 'classnames';
import { useId } from 'react';

import { useRefreshCount } from '../../hooks/useRefresh';

import PanelRows from '../PanelRows/PanelRows';

const asset = path => `${import.meta.env.BASE_URL}${path}`;

// A panel's logo is a path, or a function returning one (it can follow the
// user agent, which the developer tools can change).
const artOf = data => (typeof data.art === 'function' ? data.art() : data.art);

/**
 * A one-color logo, painted in the theme's color through a mask so it suits
 * the dark background (a plain <img> would keep whatever colors the file has).
 */
function PanelArt({ art }) {
  return (
    <span
      className="panel-art"
      style={{ '--art': `url(${asset(art)})` }}
      aria-hidden="true"
    />
  );
}

function PanelHeader({ data, headingId, headerProps, handleProps }) {
  // `ref` is part of what the sortable hook hands out for the handle.
  const { ref: handleRef, ...handleAttributes } = handleProps ?? {};
  const draggable = Boolean(headerProps) && !handleAttributes.disabled;
  useRefreshCount(); // the logo is read again on a refresh
  const art = artOf(data);

  return (
    <div
      className={classNames('panel-header', {
        'panel-header-draggable': draggable,
      })}
      {...headerProps}
    >
      <h2 className="panel-title" id={headingId}>
        {data.icon}
        {data.title}
      </h2>
      {art && <PanelArt art={art} />}
      {handleProps && (
        <button
          type="button"
          className="panel-handle"
          aria-label={`Move ${data.title}`}
          data-tip={
            'Drag to move this panel.\nOr press Space, then the arrow keys.'
          }
          {...handleAttributes}
          ref={handleRef}
        >
          <i className="ion-md-move" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/**
 * One panel of rows. To make it draggable, pass what `useSortable` returns:
 * `nodeRef` and `style` for the panel itself, `headerProps` (the pointer
 * listeners, so the whole header is a grab area) and `handleProps` (the
 * keyboard-focusable grip, with its `ref`).
 */
export default function Panel({
  data,
  hidden = false,
  dragging = false,
  nodeRef,
  style,
  headerProps,
  handleProps,
}) {
  const headingId = useId();

  return (
    <section
      ref={nodeRef}
      style={style}
      className={classNames('panel', { 'panel-dragging': dragging })}
      aria-labelledby={headingId}
      hidden={hidden}
    >
      <PanelHeader
        data={data}
        headingId={headingId}
        headerProps={headerProps}
        handleProps={handleProps}
      />
      <div className="panel-body">
        <p className="panel-summary">{data.summary}</p>
        <PanelRows data={data.data} />
      </div>
    </section>
  );
}

/** Just the header of a panel, for what follows the pointer while dragging. */
export function PanelGhost({ data }) {
  const art = artOf(data);
  return (
    <div className="panel panel-ghost" aria-hidden="true">
      <div className="panel-header">
        <span className="panel-title">
          {data.icon}
          {data.title}
        </span>
        {art && <PanelArt art={art} />}
        <span className="panel-handle">
          <i className="ion-md-move" />
        </span>
      </div>
    </div>
  );
}
