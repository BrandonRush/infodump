import classNames from 'classnames';

import InlineItem from './InlineItem';

// The colors each kind of screen can show, from the least to the most.
const GAMUTS = [
  ['srgb', 'sRGB', 'the standard range every screen can show.'],
  [
    'p3',
    'P3',
    'about a quarter more colors than sRGB, richer reds and greens.',
  ],
  ['rec2020', 'Rec. 2020', 'the widest range, used for HDR video.'],
];

/**
 * What the screen does with color, as one line ("24-bit · P3 · HDR") and,
 * under it, three bars sitting inside each other: the more of them are lit,
 * the more colors it can show. The value is `{ text, gamut? }`, where `gamut`
 * is the widest of 'srgb', 'p3' and 'rec2020' the screen covers.
 */
export default function ColorGamut({ data, value, copyable }) {
  const reach = GAMUTS.findIndex(([key]) => key === value.gamut);

  return (
    <InlineItem
      data={data}
      value={value}
      copyable={copyable}
      copyText={value.text}
      className="item-gamut"
      below={
        reach >= 0 && (
          <div
            className="gamut"
            role="img"
            aria-label={`Shows colors up to ${GAMUTS[reach][1]}`}
            data-tip={`Shows colors up to ${GAMUTS[reach][1]}: ${GAMUTS[reach][2]}`}
          >
            <span className="gamut-bars" aria-hidden="true">
              {[...GAMUTS].reverse().map(([key]) => (
                <span
                  key={key}
                  className={classNames('gamut-bar', `gamut-${key}`, {
                    'gamut-on': GAMUTS.findIndex(g => g[0] === key) <= reach,
                  })}
                />
              ))}
            </span>
            <span className="gamut-labels" aria-hidden="true">
              {GAMUTS.map(([key, label], index) => (
                <span
                  key={key}
                  className={index <= reach ? 'gamut-label-on' : undefined}
                >
                  {label}
                </span>
              ))}
            </span>
          </div>
        )
      }
    >
      {value.text}
    </InlineItem>
  );
}
