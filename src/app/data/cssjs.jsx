import { cssSupports } from './client';
import { flag } from './flags';

const data = [
  { name: 'CSS', variant: 'header' },
  flag('Container Queries', () => cssSupports('container-type', 'inline-size')),
  flag(':has()', () => cssSupports('selector(:has(*))')),
  flag('Nesting', () => cssSupports('selector(&)')),
  flag('Subgrid', () => cssSupports('grid-template-columns', 'subgrid')),
  flag('Cascade Layers', () => typeof CSSLayerBlockRule !== 'undefined'),
  flag('@property', () => typeof CSS.registerProperty === 'function'),
  flag('color-mix()', () =>
    cssSupports('color', 'color-mix(in srgb, red, blue)')
  ),
  flag('oklch()', () => cssSupports('color', 'oklch(0.5 0.2 240)')),
  flag('Scroll-driven Animations', () =>
    cssSupports('animation-timeline', 'scroll()')
  ),
  flag('Anchor Positioning', () => cssSupports('anchor-name', '--a')),
  flag('View Transitions', () => 'startViewTransition' in document),
  flag('text-wrap: balance', () => cssSupports('text-wrap', 'balance')),
  flag(
    'backdrop-filter',
    () =>
      cssSupports('backdrop-filter', 'blur(1px)') ||
      cssSupports('-webkit-backdrop-filter', 'blur(1px)')
  ),
  flag('Popover', () => 'popover' in HTMLElement.prototype),
  { name: 'JavaScript', variant: 'header' },
  flag('BigInt', () => typeof BigInt === 'function'),
  flag('Temporal', () => typeof Temporal !== 'undefined'),
  flag('Intl.Segmenter', () => typeof Intl.Segmenter === 'function'),
  flag(
    'Iterator Helpers',
    () => typeof Iterator?.prototype?.map === 'function'
  ),
  flag('Set Methods', () => typeof Set.prototype.union === 'function'),
  flag('Object.groupBy', () => typeof Object.groupBy === 'function'),
  flag('Array.toSorted', () => typeof Array.prototype.toSorted === 'function'),
  flag(
    'Promise.withResolvers',
    () => typeof Promise.withResolvers === 'function'
  ),
  flag('structuredClone', () => typeof structuredClone === 'function'),
  flag('WeakRef', () => typeof WeakRef === 'function'),
  flag('SharedArrayBuffer', () => typeof SharedArrayBuffer === 'function'),
  flag('RegExp v flag', () => new RegExp('', 'v') instanceof RegExp),
];

const cssJsPanel = {
  title: 'CSS & JavaScript',
  summary: 'Newer language features that your browser understands.',
  icon: <i className="icon mr-2 ion-md-code-working" />,
  data,
};

export default cssJsPanel;
