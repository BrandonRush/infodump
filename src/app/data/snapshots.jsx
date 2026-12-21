const data = [
  {
    name: 'Snapshot',
    display: 'snapshot',
    value: () => ({}),
    keywords: ['Compare', 'Save', 'Export', 'Download', 'Diff', 'Changes'],
    // (Its panel has a long summary, which the estimate counts as a row.)
    weight: 2.9,
    snapshot: false,
  },
];

const snapshotsPanel = {
  title: 'Snapshots',
  summary:
    'Save everything on this page as a file. Later, load it to see what changed, such as after turning on a VPN. The file includes your IP address.',
  icon: <i className="icon mr-2 ion-md-swap" />,
  snapshot: false,
  data,
};

export default snapshotsPanel;
