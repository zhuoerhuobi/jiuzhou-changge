import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/noto-serif-sc/400.css';
import '@fontsource/noto-serif-sc/700.css';
import '@fontsource/noto-serif-sc/900.css';
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource-variable/eb-garamond/wght.css';
import 'lxgw-wenkai-screen-webfont/lxgwwenkaiscreen.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/shell.css';
import './styles/map.css';
import './styles/spine.css';
import './styles/folio.css';
import './styles/reading.css';
import './styles/pages.css';
import './styles/culture.css';
import './styles/exhibition.css';
import './styles/longform.css';
import './styles/scrollWorlds.css';
import './styles/cover.css';
import './styles/design.css';
import './styles/authoring.css';
import './styles/imports.css';
import { SessionProvider } from './lib/session';
import { App } from './app/App';
import { DesignSamples } from './features/shell/DesignSamples';

const view = new URLSearchParams(window.location.search).get('view');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {view === 'design' ? <DesignSamples /> : <SessionProvider><App /></SessionProvider>}
  </StrictMode>,
);
