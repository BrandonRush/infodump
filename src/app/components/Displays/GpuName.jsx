import StackedItem from './StackedItem';

/**
 * A graphics card named the way a person would say it, with who made it and
 * how the browser is talking to it as tags. The value is
 * `{ name, vendor?, backend?, raw }` (see utils/gpu.js); the long string the
 * browser actually reports is what is copied, and shows on hover.
 */
export default function GpuName({ data, value, copyable }) {
  const { name, vendor, backend, raw } = value;
  const tags = [
    vendor && { label: vendor },
    {
      label: backend ? `${backend} via ANGLE` : 'ANGLE',
      title:
        'ANGLE is the layer Chromium browsers use to talk to your graphics driver.',
    },
  ].filter(Boolean);

  return (
    <StackedItem data={data} value={value} copyable={copyable} copyText={raw}>
      <div className="item-body">
        <span
          className="normal-text gpu-name"
          data-tip={raw ? `${raw}\nWhat the browser reports.` : undefined}
        >
          {name}
        </span>
        <ul className="tags gpu-tags">
          {tags.map(({ label, title }) => (
            <li key={label} className="tag" data-tip={title}>
              {label}
            </li>
          ))}
        </ul>
      </div>
    </StackedItem>
  );
}
