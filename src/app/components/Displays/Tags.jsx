import { useState } from 'react';

import StackedItem from './StackedItem';

// A tag is a string, or `{ label, title }` to say more in its tooltip (`title`).
const asTag = item =>
  item !== null && typeof item === 'object'
    ? { label: String(item.label), title: item.title }
    : { label: String(item) };

/**
 * A list as tags rather than one comma-separated paragraph. With `font` set on
 * the row, each tag is drawn in the typeface it names, and there is a box to
 * type some text to see in every one of them.
 */
export default function Tags({ data, value, copyable }) {
  const [sample, setSample] = useState('');
  const items = value.map(asTag);
  const text = data.font ? sample.trim() : '';

  const tools = data.font && (
    <input
      type="text"
      className="item-input"
      value={sample}
      onChange={event => setSample(event.target.value)}
      placeholder="Type to preview text in each font"
      aria-label="Preview text"
      maxLength={40}
      spellCheck={false}
      autoComplete="off"
    />
  );
  const family = item => ({ fontFamily: `"${item}", sans-serif` });

  return (
    <StackedItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={items.map(item => item.label).join(', ')}
      tools={tools}
    >
      <ul className="tags item-body">
        {items.map(({ label, title }, index) => (
          <li
            // Lists can repeat a name; the position keeps the keys unique.
            key={`${label}-${index}`}
            className={text ? 'tag tag-specimen' : 'tag'}
            // A symbol font draws its own name as symbols.
            data-tip={title ?? (data.font ? label : undefined)}
            style={data.font && !text ? family(label) : undefined}
          >
            {text ? (
              <>
                <span className="tag-sample" style={family(label)}>
                  {text}
                </span>
                <span className="tag-name">{label}</span>
              </>
            ) : (
              label
            )}
          </li>
        ))}
      </ul>
    </StackedItem>
  );
}
