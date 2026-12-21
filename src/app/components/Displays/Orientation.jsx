import classNames from 'classnames';

import InlineItem from './InlineItem';

/**
 * A small device turned the way the screen is: wide or tall, and upside down
 * for the "secondary" orientations (its notch is at the top, or the bottom).
 * The value is `{ text, shape: 'landscape' | 'portrait', flipped }`.
 */
export default function Orientation({ data, value, copyable }) {
  return (
    <InlineItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={value.text}
    >
      <span
        className={classNames(
          'orientation',
          `orientation-${value.shape}`,
          value.flipped && 'orientation-flipped'
        )}
        aria-hidden="true"
        data-tip={`${value.shape === 'landscape' ? 'Wide' : 'Tall'} screen${value.flipped ? ', turned the other way up' : ''}.`}
      />
      {value.text}
    </InlineItem>
  );
}
