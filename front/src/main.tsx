import ReactDOM from 'react-dom/client';

import { App } from '@/app/components/App';
import '@/app/utils/setupMonacoEnvironment';
import { start } from '@/start/start';
import { finishSigningOut } from '~/areas/signin/doors';
import { loadTheRest } from '~/utils/soon';
import '@fontsource/dm-mono/400.css';
import '@fontsource/dm-mono/500.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import 'twenty-ui/style.css';
import 'twenty-ui/theme-light.css';
import 'twenty-ui/theme-dark.css';
import './index.css';

const renderApp = () => {
  const root = ReactDOM.createRoot(
    document.getElementById('root') ?? document.body,
  );

  root.render(<App />);
};

void finishSigningOut().then(() => {
  start();
  renderApp();
});

// The first page has what the line can carry to itself.
window.addEventListener('load', () => setTimeout(loadTheRest, 3_000));
