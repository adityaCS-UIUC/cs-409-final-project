import { BRAND } from '@bannerly/banner';
import { BannerAssetBase } from '@bannerly/banner/react';
import { apiUrl } from './api';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import { ToastProvider } from './components/Toast';
import './styles.css';

document.title = BRAND.appName;
document.documentElement.style.setProperty('--color-orange', BRAND.ui.accent);
document.documentElement.style.setProperty('--color-navy', BRAND.ui.navy);

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 10_000 } } });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <BannerAssetBase.Provider value={apiUrl('')}><App /></BannerAssetBase.Provider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
