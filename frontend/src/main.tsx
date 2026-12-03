import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { MarketProvider } from './context/MarketContext';
import { PrivacyProvider } from './context/PrivacyContext';
import { SoundProvider } from './context/SoundContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { TradeSheetProvider } from './context/TradeSheetContext';
import { ApiError } from './lib/api';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      refetchOnWindowFocus: true,
      // não insiste em erros do cliente (4xx)
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
    <PrivacyProvider>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ToastProvider>
          <SoundProvider>
            <AuthProvider>
              <MarketProvider>
                <TradeSheetProvider>
                  <App />
                </TradeSheetProvider>
              </MarketProvider>
            </AuthProvider>
          </SoundProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
    </PrivacyProvider>
    </ThemeProvider>
  </StrictMode>,
);
