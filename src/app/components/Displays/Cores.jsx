import InlineItem from './InlineItem';

// More than this are drawn as this many and a plus.
const MOST_SQUARES = 64;

/** The processor's logical cores as that many little squares. The value is `{ count, text }`. */
export default function Cores({ data, value, copyable }) {
  const shown = Math.min(value.count, MOST_SQUARES);

  return (
    <InlineItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={value.text}
    >
      <span
        className="cores"
        aria-hidden="true"
        data-tip="Each square is one logical core: a thread the processor can run at the same time."
      >
        {Array.from({ length: shown }, (_, index) => (
          // The squares are all alike, so the position is their identity.
          <i key={index} className="core" />
        ))}
      </span>
      {value.text}
    </InlineItem>
  );
}
