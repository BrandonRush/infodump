import { useAsync } from '../../hooks/useAsync';
import PanelItem from '../PanelItem/PanelItem';
import Spinner from '../Spinner/Spinner';

/**
 * A row whose value comes from a (possibly async) function: run on mount when
 * `auto`, otherwise when the user presses the button.
 */
export default function PanelFetch({ data, auto = false }) {
  const [{ status, value }, run] = useAsync(data.value, {
    auto,
    live: data.live,
  });

  if (status === 'done') {
    // (Listening for changes is done above, not again by the row.)
    return <PanelItem clickable data={{ ...data, value, live: undefined }} />;
  }

  return (
    <div className="item nohover">
      <div className="item-container item-container-name">
        <span className="bolder-text item-entry item-entry-name">
          {data.name}
        </span>
      </div>
      <div className="item-container item-container-value item-container-button nohover">
        <span className="normal-text item-entry item-entry-value item-entry-button">
          {status === 'loading' && <Spinner />}
          {status === 'idle' && !auto && (
            <button type="button" className="button" onClick={run}>
              {data.text || 'Fetch'}
            </button>
          )}
        </span>
      </div>
    </div>
  );
}
