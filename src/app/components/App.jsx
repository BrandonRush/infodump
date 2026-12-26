import data from '../data';
import Footer from './Footer/Footer';
import { NotificationProvider } from './Notification/Notification';
import PanelManager from './PanelManager/PanelManager';
import TooltipLayer from './Tooltip/TooltipLayer';

export default function App() {
  return (
    <NotificationProvider>
      <PanelManager panels={data} />
      <Footer />
      <TooltipLayer />
    </NotificationProvider>
  );
}
