import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { AppErrorBoundary, StartupFailure } from './components/StartupGuard';
import { getSupabaseEnvironment } from './lib/environment';
import '@fontsource/sora/700.css';
import '@fontsource/sora/600.css';
import './styles.css';
import './living.css';

const rootElement = document.getElementById('root');

if (!rootElement) {
  throw new Error('App root element is missing.');
}

const root = ReactDOM.createRoot(rootElement);

async function startApp() {
  const environment = getSupabaseEnvironment();
  if (!environment.ok) {
    console.error(`SaveLah configuration error: ${environment.error}`);
    root.render(<StartupFailure message="The app connection is not configured correctly. Please contact the administrator." />);
    return;
  }

  try {
    const [{ default: App }, { AuthProvider }, { LanguageProvider }] = await Promise.all([
      import('./App'),
      import('./providers/AuthProvider'),
      import('./providers/LanguageProvider'),
    ]);

    root.render(
      <React.StrictMode>
        <AppErrorBoundary>
          <BrowserRouter>
            <LanguageProvider>
              <AuthProvider>
                <App />
              </AuthProvider>
            </LanguageProvider>
          </BrowserRouter>
        </AppErrorBoundary>
      </React.StrictMode>,
    );
  } catch (error) {
    console.error('SaveLah failed during startup:', error);
    root.render(<StartupFailure message="The app could not finish loading. Please try again." />);
  }
}

void startApp();

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('Service worker registration failed:', error);
    });
  });
}
