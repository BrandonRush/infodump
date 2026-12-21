import { useState } from 'react';

import { SUPPORTED } from '../../utils/format';
import { statusOf } from '../../utils/status';
import { StatusIcon } from '../Badge/Badge';
import StackedItem from './StackedItem';

const INSTALLED = { ...statusOf(SUPPORTED), label: 'Installed' };
const MISSING = { ...statusOf('false'), label: 'Not found' };
const UNKNOWN = { ...statusOf('Not Found'), label: "Can't tell" };

// Nothing here copies, so the name isn't a button either.
const notCopyable = (text, tip) => (tip ? { 'data-tip': tip } : {});

function Result({ name, status }) {
  switch (status) {
    case 'installed':
      return (
        <>
          <StatusIcon status={INSTALLED} /> {name} is installed.
        </>
      );
    case 'missing':
      return (
        <>
          <StatusIcon status={MISSING} /> {name} wasn’t found.
        </>
      );
    case 'generic':
      return <>{name} is a generic family, so every browser has it.</>;
    case 'unknown':
      return (
        <>
          <StatusIcon status={UNKNOWN} /> This browser won’t let a page measure
          fonts.
        </>
      );
    default:
      return <>Type a font name, such as Georgia or Cascadia Code.</>;
  }
}

/**
 * A box to type any font name into, to see whether it is installed. This is
 * the same test as the list above, but for a name of your choosing. The value
 * is `{ check }`, which turns the text into `{ name, status }`.
 */
export default function FontCheck({ data, value }) {
  const [text, setText] = useState('');
  const result = value.check(text);

  return (
    <StackedItem data={data} value={value} copyable={notCopyable}>
      <div className="item-body">
        <input
          type="text"
          className="item-input"
          value={text}
          onChange={event => setText(event.target.value)}
          placeholder="A font name"
          aria-label="Font name"
          maxLength={64}
          spellCheck={false}
          autoComplete="off"
        />
        <p className="font-check-result" role="status">
          <Result {...result} />
        </p>
      </div>
    </StackedItem>
  );
}
