import InlineItem from './InlineItem';

/** A word with a picture before it. The value is `{ text, icon }`, an Ionicons class. */
export default function Glyph({ data, value, copyable }) {
  return (
    <InlineItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={value.text}
    >
      <i className={`glyph ${value.icon}`} aria-hidden="true" />
      {value.text}
    </InlineItem>
  );
}
