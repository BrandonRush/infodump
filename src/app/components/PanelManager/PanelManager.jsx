import Fuse from 'fuse.js';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import {
  getAsyncResult,
  getResultsVersion,
  subscribeResults,
} from '../../hooks/useAsync';
import { useColumnCount } from '../../hooks/useColumnCount';
import { usePanelLayout } from '../../hooks/usePanelLayout';
import { queryFromUrl, searchPanels, urlWithQuery } from '../../utils/search';
import Header from '../Header/Header';
import PanelBoard from '../PanelBoard/PanelBoard';
import SearchBar from '../SearchBar/SearchBar';
import Toolbar from '../Toolbar/Toolbar';

// Tighter than Fuse's default (0.6), which matched almost every panel.
const SEARCH_OPTIONS = {
  keys: ['title', 'summary', 'data.name', 'data.keywords'],
  threshold: 0.35,
  ignoreLocation: true,
};

const subscribeNothing = () => () => {};

// Typing in a box, or a key a test is waiting for, is not for the page.
const isTyping = target =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

/**
 * The search box (up in the header, beside the site's name) and, under it,
 * every panel, open, in columns that can be rearranged by dragging. Searching
 * hides the panels that don't match instead of re-flowing them, so each panel
 * keeps its place and its state (for example a revealed canvas fingerprint).
 * It finds panels by their names and rows by what they say ("NZ" finds the
 * country, "144 Hz" the screen), and marks those rows. A link can carry the
 * query (`?q=gpu`), and `/` jumps to the box.
 */
export default function PanelManager({ panels }) {
  const [query, setQuery] = useState(() =>
    queryFromUrl(window.location.search)
  );
  const searchBox = useRef(null);
  const columnCount = Math.min(useColumnCount(), panels.length);
  const layout = usePanelLayout(panels, columnCount);
  const searching = query.trim() !== '';

  // A value that arrives while looking is looked in too.
  const arrivals = useSyncExternalStore(
    searching ? subscribeResults : subscribeNothing,
    getResultsVersion
  );

  const fuse = useMemo(() => new Fuse(panels, SEARCH_OPTIONS), [panels]);
  const found = useMemo(
    () =>
      searching
        ? searchPanels(panels, fuse, query.trim(), getAsyncResult)
        : null,
    // `arrivals` is not read, only a reason to look again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [searching, query, panels, fuse, arrivals]
  );
  const isShown = panel => !found || found.titles.has(panel.title);

  const search = next => {
    setQuery(next);
    try {
      window.history.replaceState(
        window.history.state,
        '',
        urlWithQuery(window.location.href, next)
      );
    } catch {
      // The link just won't carry it.
    }
  };

  useEffect(() => {
    const jump = event => {
      if (
        event.key !== '/' ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        isTyping(event.target)
      ) {
        return;
      }
      event.preventDefault();
      searchBox.current?.focus();
    };
    document.addEventListener('keydown', jump);
    return () => document.removeEventListener('keydown', jump);
  }, []);

  return (
    <>
      <Header>
        <SearchBar
          inputRef={searchBox}
          value={query}
          onChange={event => search(event.target.value)}
          onClear={() => search('')}
        />
      </Header>
      <main className="container">
        <Toolbar />
        {found?.titles.size === 0 && (
          <p className="no-results" role="status">
            No panels match “{query.trim()}”.
          </p>
        )}
        <PanelBoard
          panels={found?.panels ?? panels}
          columns={layout.columns}
          onChange={layout.save}
          isShown={isShown}
          locked={searching}
        />
        {layout.customized && !searching && (
          <button type="button" className="layout-reset" onClick={layout.reset}>
            Reset layout
          </button>
        )}
      </main>
    </>
  );
}
