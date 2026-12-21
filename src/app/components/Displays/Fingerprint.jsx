import { IDENTICON_SIZE, identicon } from '../../utils/hash';
import StackedItem from './StackedItem';

/**
 * A short ID with a picture of it beside it. Two IDs that are the same give
 * the same picture, and one that has changed gives a different one, which is
 * easier to see than comparing 32 letters. The value is `{ hash }`.
 */
export default function Fingerprint({ data, value, copyable }) {
  const { hash } = value;
  const { cells, hue } = identicon(hash);

  return (
    <StackedItem data={data} value={value} copyable={copyable} copyText={hash}>
      <div className="item-body fingerprint">
        <svg
          className="identicon"
          viewBox={`0 0 ${IDENTICON_SIZE} ${IDENTICON_SIZE}`}
          role="img"
          aria-label="Picture of this fingerprint"
          data-tip="A picture drawn from the ID: the same ID always gives the same picture."
          shapeRendering="crispEdges"
          style={{ color: `hsl(${hue} 70% 68%)` }}
        >
          {cells.map((row, y) =>
            row.map(
              (filled, x) =>
                filled && (
                  <rect
                    key={`${x}-${y}`}
                    x={x}
                    y={y}
                    width="1"
                    height="1"
                    fill="currentColor"
                  />
                )
            )
          )}
        </svg>
        <code className="fingerprint-hash">{hash}</code>
      </div>
    </StackedItem>
  );
}
