import {
  isPostQuantum,
  transportParts,
  transportTags,
} from '../../utils/transport';
import StackedItem from './StackedItem';

function Shield() {
  return (
    <svg
      className="tag-icon"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3z" />
    </svg>
  );
}

/**
 * How the connection to the server is made, as tags: the HTTP version, the TLS
 * version, the key exchange and whether the site's name was encrypted. A key
 * exchange that mixes in a post-quantum algorithm gets a shield tag as well.
 * The value is `{ http, tls, kex, sni }`.
 */
export default function Transport({ data, value, copyable }) {
  const parts = transportParts(value);

  return (
    <StackedItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={parts.join(', ')}
    >
      <ul className="tags item-body">
        {transportTags(value).map(({ label, tip }) => (
          <li key={label} className="tag" data-tip={tip}>
            {label}
          </li>
        ))}
        {isPostQuantum(value.kex) && (
          <li
            className="tag tag-quantum"
            data-tip="Post-quantum: the key exchange is built to resist future quantum computers, which could break today’s on their own."
          >
            <Shield />
            Post-quantum
          </li>
        )}
      </ul>
    </StackedItem>
  );
}
