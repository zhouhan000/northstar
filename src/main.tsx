import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from '@/App';
import { applyTheme, readThemePreference } from '@/data/storage';
import { createAppRouter } from '@/routes';
import { createStore } from '@/store';
import { version } from '../package.json';
import '@/styles/tokens.css';
import '@/styles/fonts.css';
import '@/styles/base.css';
import '@/styles/primitives.css';
import '@/styles/shell.css';
import '@/styles/settings.css';
import '@/styles/tasks.css';
import '@/styles/overview.css';
import '@/styles/records.css';

applyTheme(readThemePreference());

const root = document.getElementById('root');

if (!root) {
  throw new Error('NORTHSTAR root element is missing.');
}

createRoot(root).render(
  <StrictMode>
    <App
      store={createStore({ appVersion: version })}
      router={createAppRouter()}
    />
  </StrictMode>,
);
