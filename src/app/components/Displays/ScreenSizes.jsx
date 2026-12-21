import { aspectRatio } from '../../utils/format';
import StackedItem from './StackedItem';

const size = ({ width, height }) => `${width} x ${height}`;

/**
 * Where `box` sits on the screen, as percentages (clipped to the screen, as a
 * window on another monitor would be), or null if none of it is on this one.
 */
function place(box, screen) {
  const left = Math.max(0, box.left ?? 0);
  const top = Math.max(0, box.top ?? 0);
  const right = Math.min(screen.width, (box.left ?? 0) + box.width);
  const bottom = Math.min(screen.height, (box.top ?? 0) + box.height);
  if (right <= left || bottom <= top) return null;

  return {
    left: `${(left / screen.width) * 100}%`,
    top: `${(top / screen.height) * 100}%`,
    width: `${((right - left) / screen.width) * 100}%`,
    height: `${((bottom - top) / screen.height) * 100}%`,
  };
}

/**
 * The screen, the part of it apps can use, the browser window and the page
 * inside it, drawn nested and to scale, with each size written out below.
 * The value is `{ screen, available, window, viewport }`, each with a width
 * and height (and, but for the screen, a left and top).
 */
export default function ScreenSizes({ data, value, copyable }) {
  const { screen } = value;
  const parts = [
    ['screen', 'Screen', screen],
    ['available', 'Available', value.available],
    ['window', 'Window', value.window],
    ['viewport', 'Viewport', value.viewport],
  ];
  const ratio = aspectRatio(screen.width, screen.height);

  return (
    <StackedItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={parts
        .map(([, name, box]) => `${name}: ${size(box)}`)
        .join(', ')}
      className="item-screens"
    >
      <div className="item-body">
        <div
          className="screen-map"
          style={{
            '--ratio': screen.width / screen.height,
            aspectRatio: `${screen.width} / ${screen.height}`,
          }}
          aria-hidden="true"
        >
          {parts.slice(1).map(([key, , box]) => {
            const style = place(box, screen);
            return (
              style && (
                <span
                  key={key}
                  className={`screen-box part-${key}`}
                  style={style}
                />
              )
            );
          })}
        </div>
        <dl className="screen-legend">
          {parts.map(([key, name, box]) => (
            <div key={key} className="screen-legend-entry">
              <dt>
                <span
                  className={`screen-swatch part-${key}`}
                  aria-hidden="true"
                />
                {name}
              </dt>
              <dd>
                {size(box)}
                {key === 'screen' && ratio && ` (${ratio})`}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </StackedItem>
  );
}
