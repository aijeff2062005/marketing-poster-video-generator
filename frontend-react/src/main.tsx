import React from 'react';
import { createRoot } from 'react-dom/client';

if (new URLSearchParams(location.search).has('legacy')) {
  import('./presentation/campaign/renderer').then(({ initialize }) => {
    initialize();
    return import('./presentation/campaign/controller');
  });
} else {
  import('./presentation/App').then(({ App }) =>
    createRoot(document.getElementById('root')!).render(<App />),
  );
}
