import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './context/AuthContext.jsx';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster position="top-right" containerStyle={{ top: 68 }} toastOptions={{ className: '!text-sm', success: { iconTheme: { primary: '#17736a', secondary: '#fff' } } }} />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
