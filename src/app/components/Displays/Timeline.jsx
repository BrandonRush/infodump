import StackedItem from './StackedItem';

/**
 * Timings as a waterfall on one shared scale. The value is a list of
 * `{ name, start, end, text }` (milliseconds; `text` is how to say the
 * time): each is a bar from its start to its end, so what happened first,
 * and how long it took, can be seen at a glance.
 */
export default function Timeline({ data, value, copyable }) {
  const entries = value.filter(
    entry => Number.isFinite(entry.start) && Number.isFinite(entry.end)
  );
  const total = Math.max(...entries.map(entry => entry.end), 0) || 1;
  const percent = ms => `${(Math.max(ms, 0) / total) * 100}%`;

  return (
    <StackedItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={entries.map(entry => `${entry.name}: ${entry.text}`).join(', ')}
    >
      <ul className="timeline item-body">
        {entries.map(entry => (
          <li key={entry.name} className="timeline-entry">
            <span className="timeline-line">
              <span className="timeline-name">{entry.name}</span>
              <span className="timeline-time">{entry.text}</span>
            </span>
            <span
              className="timeline-track"
              aria-hidden="true"
              data-tip={`${entry.name}: starts at ${Math.round(entry.start)} ms and takes ${Math.round(entry.end - entry.start)} ms.`}
            >
              <span
                className="timeline-bar"
                style={{
                  left: percent(entry.start),
                  width: percent(entry.end - entry.start),
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </StackedItem>
  );
}
