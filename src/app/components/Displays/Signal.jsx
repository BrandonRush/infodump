import InlineItem from './InlineItem';

const BARS = [1, 2, 3, 4];

/**
 * Signal bars for how good the connection is, and what it measures. The value
 * is `{ level, text }`: how many of the four bars are lit, and what to say
 * beside them.
 */
export default function Signal({ data, value, copyable }) {
  const { level, text } = value;

  return (
    <InlineItem data={data} value={value} copyable={copyable} copyText={text}>
      <span
        className="signal"
        role="img"
        aria-label={`${level} of ${BARS.length} bars`}
        data-tip={`${level} of ${BARS.length} bars: a rating of the connection from the type the browser reports.`}
      >
        {BARS.map(bar => (
          <i
            key={bar}
            className={bar <= level ? 'signal-bar signal-bar-on' : 'signal-bar'}
            style={{ height: `${bar * 25}%` }}
          />
        ))}
      </span>
      {text}
    </InlineItem>
  );
}
