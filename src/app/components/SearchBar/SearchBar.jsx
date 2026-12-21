export default function SearchBar({ value, onChange, onClear, inputRef }) {
  return (
    <form className="search" method="get" onSubmit={e => e.preventDefault()}>
      <label className="search-bar">
        <i className="search-icon ion-md-search" aria-hidden="true" />
        <input
          // The page is a single search box, so focusing it on load is intended.
          // eslint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          ref={inputRef}
          aria-label="Search"
          value={value}
          onChange={onChange}
          type="text"
          placeholder="Search..."
          spellCheck="false"
        />
        {value && (
          <button
            type="button"
            className="search-clear canselect"
            onClick={onClear}
            aria-label="Clear search"
            data-tip="Clear search"
          >
            <i className="ion-md-close-circle" />
          </button>
        )}
      </label>
    </form>
  );
}
