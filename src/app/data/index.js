import audioPanel from './audio';
import browserPanel from './browser';
import canvasPanel from './canvas';
import consistencyPanel from './consistency';
import cssJsPanel from './cssjs';
import devicePanel from './device';
import displayPanel from './display';
import fontsPanel from './fonts';
import graphicsPanel from './graphics';
import hardwareTestsPanel from './hardwaretests';
import localePanel from './locale';
import mediaPanel from './media';
import networkPanel from './network';
import osPanel from './operatingsystem';
import performancePanel from './performance';
import permissionsPanel from './permissions';
import pluginsPanel from './plugins';
import preferencesPanel from './preferences';
import { withRisk } from './risk';
import securityPanel from './security';
import snapshotsPanel from './snapshots';
import storagePanel from './storage';
import webApisPanel from './webapis';

// The default order. How these are split between columns is decided by how
// tall each one is, and people can drag them anywhere from there.
export default withRisk([
  browserPanel,
  osPanel,
  devicePanel,
  displayPanel,
  graphicsPanel,
  networkPanel,
  performancePanel,
  localePanel,
  preferencesPanel,
  securityPanel,
  consistencyPanel,
  permissionsPanel,
  storagePanel,
  audioPanel,
  mediaPanel,
  fontsPanel,
  webApisPanel,
  cssJsPanel,
  hardwareTestsPanel,
  pluginsPanel,
  canvasPanel,
  snapshotsPanel,
]);
