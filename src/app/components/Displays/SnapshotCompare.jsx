import { useRef, useState } from 'react';

import defaultPanels from '../../data';
import { getAsyncResult } from '../../hooks/useAsync';
import {
  compareSnapshots,
  parseSnapshot,
  snapshotFilename,
  takeSnapshot,
} from '../../utils/snapshot';
import { useNotify } from '../Notification/Notification';
import StackedItem from './StackedItem';

// A snapshot is a few kilobytes; anything much bigger is some other file.
const MAX_FILE_BYTES = 2_000_000;
// A long value (a list of fonts) would take over the panel.
const CLIP = 160;

const clip = text =>
  text === undefined
    ? '—'
    : text.length > CLIP
      ? `${text.slice(0, CLIP)}…`
      : text;

function download(filename, text) {
  const url = URL.createObjectURL(
    new Blob([text], { type: 'application/json' })
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const formatTaken = takenAt => {
  const date = new Date(takenAt);
  return Number.isNaN(date.getTime())
    ? undefined
    : date.toLocaleString(undefined, {
        dateStyle: 'medium',
        timeStyle: 'short',
      });
};

/**
 * Saves everything the page says as a file, and later compares a saved file
 * with what the page says now: which rows changed after connecting a VPN or
 * adding an extension, or how another device differs. Nothing leaves the
 * device: the file is made and read here. The value is `{ panels? }`, to
 * compare something other than the whole page.
 *
 * Only what has been read counts, so a row nobody has revealed is left out,
 * and so is anything that differs every time it is read.
 */
export default function SnapshotCompare({ data, value }) {
  const panels = value.panels ?? defaultPanels;
  const notify = useNotify();
  const picker = useRef(null);
  const [saved, setSaved] = useState(null);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  const now = () => takeSnapshot(panels, getAsyncResult);

  const save = () => {
    const snapshot = now();
    download(snapshotFilename(), JSON.stringify(snapshot, null, 2));
    notify('Snapshot saved');
  };

  const load = async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;

    try {
      if (file.size > MAX_FILE_BYTES) throw new Error('That file is too big.');
      const snapshot = parseSnapshot(await file.text());
      setSaved(snapshot);
      setResult(compareSnapshots(snapshot, now()));
      setError(null);
    } catch (problem) {
      setSaved(null);
      setResult(null);
      setError(problem.message);
    }
  };

  const clear = () => {
    setSaved(null);
    setResult(null);
    setError(null);
  };

  const taken = saved?.takenAt && formatTaken(saved.takenAt);

  return (
    <StackedItem data={data} value={value}>
      <div className="item-body">
        <div className="probe-buttons">
          <button type="button" className="probe-button" onClick={save}>
            Save snapshot
          </button>
          <button
            type="button"
            className="probe-button"
            onClick={() => picker.current.click()}
          >
            Compare with a file
          </button>
          <input
            ref={picker}
            type="file"
            accept="application/json,.json"
            className="visually-hidden"
            aria-label="Snapshot file"
            tabIndex={-1}
            onChange={load}
          />
        </div>

        {error && (
          <p className="probe-status" role="alert">
            {error}
          </p>
        )}

        {result && (
          <div className="diff">
            <p className="probe-status" role="status">
              {result.changed.length === 0
                ? 'Nothing differs from the snapshot.'
                : `${result.changed.length} ${result.changed.length === 1 ? 'value differs' : 'values differ'}`}
              {` · ${result.same} the same`}
              {taken && ` · saved ${taken}`}
            </p>
            {result.changed.length > 0 && (
              <ul className="diff-list">
                {result.changed.map(row => (
                  <li key={`${row.panel}/${row.name}`} className="diff-row">
                    <span className="diff-name">
                      {row.panel} › {row.name}
                    </span>
                    <span className="diff-saved" data-tip={row.saved}>
                      <span className="diff-label">Saved</span>{' '}
                      {clip(row.saved)}
                    </span>
                    <span className="diff-current" data-tip={row.current}>
                      <span className="diff-label">Now</span>{' '}
                      {clip(row.current)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="probe-buttons">
              <button
                type="button"
                className="probe-button"
                onClick={() => setResult(compareSnapshots(saved, now()))}
              >
                Compare again
              </button>
              <button type="button" className="probe-button" onClick={clear}>
                Clear
              </button>
            </div>
          </div>
        )}
      </div>
    </StackedItem>
  );
}
