// Since 2022 browsers report the same fixed list of built-in PDF viewers here
// (and nothing else), so this is no longer a way to see installed plugins.
const getPlugins = () => Array.from(window.navigator.plugins ?? []);

const data = [
  { name: 'Plugin Count', value: () => getPlugins().length },
  {
    name: 'Plugins',
    value: () => getPlugins().map(plugin => plugin.name),
    display: 'tags',
    weight: 4,
  },
  { name: 'pdfViewerEnabled', value: () => window.navigator.pdfViewerEnabled },
];

const pluginsPanel = {
  title: 'Plugins',
  summary:
    'Plugins reported by your browser. Modern browsers only list their built-in PDF viewer.',
  icon: <i className="icon mr-2 ion-md-flash" />,
  data,
};

export default pluginsPanel;
