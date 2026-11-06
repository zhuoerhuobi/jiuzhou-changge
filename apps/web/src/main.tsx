import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/noto-serif-sc/400.css';
import '@fontsource/noto-serif-sc/700.css';
import '@fontsource/noto-serif-sc/900.css';
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/ma-shan-zheng/400.css';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './App';
import { DesignSamples } from './DesignSamples';

const view = new URLSearchParams(window.location.search).get('view');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {view === 'design' ? <DesignSamples /> : <App />}
  </StrictMode>,
);
