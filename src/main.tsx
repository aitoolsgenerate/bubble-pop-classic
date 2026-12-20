import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register Service Worker using relative scope-safe URL for GitHub Pages compatibility
if ('serviceWorker' in navigator) {
  const isSecure =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (isSecure) {
    window.addEventListener('load', () => {
      const swUrl = new URL('./service-worker.js', window.location.href).href;
      const scopeUrl = new URL('./', window.location.href).href;

      navigator.serviceWorker
        .register(swUrl, {scope: scopeUrl})
        .then((registration) => {
          // Activate waiting worker smoothly on updates
          if (registration.waiting) {
            registration.waiting.postMessage({type: 'SKIP_WAITING'});
          }
          registration.addEventListener('updatefound', () => {
            const newWorker = registration.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                newWorker.postMessage({type: 'SKIP_WAITING'});
              }
            });
          });
        })
        .catch(() => {
          // Silent catch if browser blocks SW in restricted contexts (e.g., private iframe)
        });
    });
  }
}

createRoot(document.getElementById('root')!).render(<App />);
