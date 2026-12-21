import classNames from 'classnames';

import StackedItem from './StackedItem';

/**
 * The User-Agent string in its parts, each coloured for what it is for (the
 * browser stands out; what it claims for compatibility recedes). The value is
 * `{ text, tokens }` (see utils/useragent.js). Clicking copies the whole
 * string, as it does for any other row.
 */
export default function UserAgent({ data, value, copyable }) {
  const { text, tokens } = value;

  return (
    <StackedItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={text}
      className="item-useragent"
    >
      <div className="item-body">
        <div className="ua-tokens">
          {tokens.map((part, index) => (
            <span
              // The same text can appear twice; the position tells them apart.
              key={`${part.text}-${index}`}
              className={classNames('ua-token', `ua-token-${part.role}`)}
            >
              {part.text}
            </span>
          ))}
        </div>
      </div>
    </StackedItem>
  );
}
