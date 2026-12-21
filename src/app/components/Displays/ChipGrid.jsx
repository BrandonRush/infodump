import classNames from 'classnames';
import { isValidElement, useState } from 'react';

import { useAsync } from '../../hooks/useAsync';
import { useChangeFlash } from '../../hooks/useChangeFlash';
import { useLiveCount } from '../../hooks/useLive';
import { formatValue, resolveValue } from '../../utils/format';
import { statusOf } from '../../utils/status';
import { tipFor } from '../../utils/tips';
import { StatusIcon } from '../Badge/Badge';
import Spinner from '../Spinner/Spinner';

// A chip says yes or no. A row can add a few words to that by answering
// `{ value, note }` ("Camera: yes, 2 of them").
const isReading = reading =>
  reading !== null &&
  typeof reading === 'object' &&
  !Array.isArray(reading) &&
  !isValidElement(reading) &&
  'value' in reading;

/**
 * One yes/no row as a pill: the icon, then the name. A permission that is
 * still waiting to be asked for (a row with a `request`) is a button that
 * asks: the browser's own prompt does the rest, and the chip follows the
 * answer. One that has been granted, and has a `test`, is a button that
 * tries it out.
 */
function Chip({ row }) {
  const isAuto = row.variant === 'auto';
  const [state, , reread] = useAsync(isAuto ? row.value : undefined, {
    live: isAuto ? row.live : undefined,
  });
  const [busy, setBusy] = useState(false);
  useLiveCount(isAuto ? undefined : row.live);
  const loading = isAuto && state.status !== 'done';
  const reading = loading
    ? undefined
    : resolveValue(isAuto ? state.value : row.value);
  const { value: said, note } = isReading(reading)
    ? reading
    : { value: reading };
  const value = loading ? undefined : formatValue(said);
  const status = statusOf(value);
  // The answer arriving isn't a change; the answer changing is.
  const flash = useChangeFlash(loading ? null : `${value}|${note ?? ''}`);
  const supported = row.canRequest?.() ?? true;

  let action;
  if (row.request && supported && value === 'prompt') {
    action = {
      label: 'Ask',
      name: `Ask for ${row.name} permission`,
      hint: 'Press to ask for permission.',
      run: row.request,
      reread: true,
    };
  } else if (row.test && supported && value === 'granted') {
    action = {
      label: 'Test',
      name: `Try ${row.name}`,
      hint: 'Press to try it.',
      run: row.test,
    };
  }

  const press = async () => {
    setBusy(true);
    try {
      await action.run();
    } finally {
      setBusy(false);
      if (action.reread) reread();
    }
  };

  const noteText = note === undefined ? undefined : String(note);
  // What the icon means (or what the row says about it), then how to press it.
  const meaning = loading
    ? undefined
    : (tipFor(row, said, note) ?? status?.meaning);
  const tip = action ? `${meaning ?? row.name}\n${action.hint}` : meaning;

  return (
    <li
      className={classNames(
        'chip',
        status && `chip-${status.tone}`,
        row.matched && 'item-match',
        flash
      )}
      data-tip={tip}
    >
      {action ? (
        <button
          type="button"
          className="chip-ask"
          disabled={busy}
          aria-label={action.name}
          onClick={press}
        >
          {busy ? <Spinner /> : <StatusIcon status={status} tip={tip} />}
          {row.name}
          <span className="chip-action">{action.label}</span>
        </button>
      ) : (
        <>
          {loading && <Spinner />}
          {status && <StatusIcon status={status} tip={tip} />}
          {row.name}
          {!loading && !status && <span className="chip-value">{value}</span>}
          {noteText && <span className="chip-value">{noteText}</span>}
        </>
      )}
    </li>
  );
}

/**
 * Rows that are only a yes or a no, packed side by side instead of one to a
 * line: a hundred of them would otherwise be most of the page.
 */
export default function ChipGrid({ rows }) {
  return (
    <ul className="chip-grid">
      {rows.map(row => (
        <Chip key={row.name} row={row} />
      ))}
    </ul>
  );
}
