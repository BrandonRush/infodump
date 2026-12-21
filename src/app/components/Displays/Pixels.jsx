import InlineItem from './InlineItem';

/**
 * The screen's real resolution, with a picture of how its pixels relate to the
 * page's: the little square is one CSS pixel, cut into the screen pixels that
 * make it up (1, 2 or 3 to a side, or in between when zoomed or on a
 * fractional scale). The value is `{ text, ratio }`.
 */
export default function Pixels({ data, value, copyable }) {
  const ratio =
    Number.isFinite(value.ratio) && value.ratio > 0 ? value.ratio : 1;

  return (
    <InlineItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={value.text}
    >
      <span
        className="pixel-grid"
        style={{ '--ratio': ratio }}
        aria-hidden="true"
        data-tip={`One pixel of the page is drawn with ${Number(ratio.toFixed(2))} × ${Number(ratio.toFixed(2))} pixels of the screen.`}
      />
      {value.text}
    </InlineItem>
  );
}
