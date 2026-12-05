import { StrictMode, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/studio-kreasi.css';
import './styles/tokens.css';
import './styles/base.css';
import App from './App';
import { MobilePreview } from './MobilePreview';
import { Landing } from './landing/Landing';
import { isSection } from './landing/useLandingMotion';

if (location.protocol !== 'file:') {
  const manifest = document.createElement('link');
  manifest.rel = 'manifest';
  manifest.href = '/mobile.webmanifest';
  document.head.append(manifest);
  const icon = document.createElement('link');
  icon.rel = 'apple-touch-icon';
  icon.href = '/app-icon-192.png';
  document.head.append(icon);
  if (
    import.meta.env.PROD &&
    'serviceWorker' in navigator &&
    window.isSecureContext
  ) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register('/app-worker.js').catch(() => {});
    });
  }
}
const devicePreview =
  window.top === window.self &&
  /^\/mobile\/?$/.test(location.pathname) &&
  !matchMedia(
    '(max-width: 760px), (pointer: coarse), (display-mode: standalone)',
  ).matches;

function watchLocation(notify: () => void) {
  window.addEventListener('hashchange', notify);
  window.addEventListener('popstate', notify);
  return () => {
    window.removeEventListener('hashchange', notify);
    window.removeEventListener('popstate', notify);
  };
}
function isLanding() {
  const hash = location.hash.slice(1);
  if (hash === '/tentang' || isSection(hash)) return true;
  if (hash) return false;
  return !/^\/mobile\/?$/.test(location.pathname) && window.top === window.self;
}
function RootView() {
  const showLanding = useSyncExternalStore(watchLocation, isLanding);
  if (devicePreview) return <MobilePreview />;
  return showLanding ? <Landing /> : <App />;
}

const root = document.getElementById('root');
if (!root) throw new Error('Elemen root tidak tersedia.');
createRoot(root).render(
  <StrictMode>
    <RootView />
  </StrictMode>,
);
