import StackedItem from './StackedItem';

/**
 * The keyboard layout's name over its top two letter rows, as the browser
 * says they type: a QWERTY, AZERTY or Dvorak keyboard looks like one. The
 * value is `{ text, rows }`, each row a list of what its keys type.
 */
export default function KeyboardLayout({ data, value, copyable }) {
  return (
    <StackedItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={value.text}
    >
      <div className="item-body">
        <span className="normal-text keys-name">{value.text}</span>
        <div className="keys" aria-hidden="true">
          {value.rows.map((row, index) => (
            <div key={index} className="keys-row">
              {row.map((key, place) => (
                <kbd key={place} className="keycap">
                  {key}
                </kbd>
              ))}
            </div>
          ))}
        </div>
      </div>
    </StackedItem>
  );
}
