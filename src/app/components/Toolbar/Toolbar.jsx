import LensButton from '../Lens/LensButton';
import LensLegend from '../Lens/LensLegend';
import RefreshButton from '../RefreshButton/RefreshButton';

/**
 * A row of chip-style buttons for the page as a whole, under the search box
 * (and, while the tracking lens is on, what its marks mean).
 */
export default function Toolbar() {
  return (
    <>
      <div className="toolbar" role="group" aria-label="Page tools">
        <LensButton />
        <RefreshButton />
      </div>
      <LensLegend />
    </>
  );
}
