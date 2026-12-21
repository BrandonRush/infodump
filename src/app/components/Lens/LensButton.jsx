import { setLens, useLens } from '../../hooks/useLens';

/** Turns on the marks that show which values help a site recognise you. */
export default function LensButton() {
  const on = useLens();

  return (
    <button
      type="button"
      className="chip-button"
      aria-pressed={on}
      data-tip="Mark the values that help sites recognise you."
      onClick={() => setLens(!on)}
    >
      <i className="ion-md-finger-print" aria-hidden="true" />
      Fingerprint
    </button>
  );
}
