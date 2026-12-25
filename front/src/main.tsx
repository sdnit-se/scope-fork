import { flushSync } from 'react-dom';
import ReactDOM from 'react-dom/client';
import { drawsWith } from 'scope';

import { App } from '@/app/components/App';
import '@/app/utils/setupMonacoEnvironment';
import { kindOf, kindsState } from '@/records/kinds';
import { readAhead } from '@/records/seen';
import { rememberFirst } from '@/start/questions';
import { start } from '@/start/start';
import { jotaiStore } from '@/ui/utilities/state/jotai/jotaiStore';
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

drawsWith(flushSync);

const renderApp = () => {
  const root = ReactDOM.createRoot(
    document.getElementById('root') ?? document.body,
  );

  root.render(<App />);
};

/** Is called when all that the first page needs has come, and not before: a start that misses something begins again. */
export const run = () =>
  void finishSigningOut().then(() => {
    start();
    renderApp();
  });

// A press on a record takes a tenth of a second, and its page is asked for when that begins.
document.addEventListener(
  'pointerdown',
  ({ target }) => {
    const [, name, id] =
      (target as Element)
        .closest?.('a')
        ?.getAttribute('href')
        ?.match(/^\/object\/(\w+)\/([\w-]{36})/) ?? [];
    const kind = name && kindOf(jotaiStore.get(kindsState), name);
    if (kind && id) void readAhead(kind, id);
  },
  { capture: true, passive: true },
);

// The first page has what the line can carry to itself.
setTimeout(() => {
  rememberFirst();
  void loadTheRest();
}, 3_000);
