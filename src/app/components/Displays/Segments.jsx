import classNames from 'classnames';

import StackedItem from './StackedItem';

/**
 * One of a few choices, as a strip with the current one lit. The value is
 * `{ options, active, tips? }`, where `tips` says what each option means.
 */
export default function Segments({ data, value, copyable }) {
  const { options, active, tips } = value;

  return (
    <StackedItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={active}
      tip={tips?.[active]}
    >
      <ul
        className="segments item-body"
        role="img"
        aria-label={`${data.name}: ${active}`}
      >
        {options.map(option => (
          <li
            key={option}
            data-tip={tips?.[option]}
            className={classNames('segment', {
              'segment-on': option === active,
            })}
          >
            {option}
          </li>
        ))}
      </ul>
    </StackedItem>
  );
}
