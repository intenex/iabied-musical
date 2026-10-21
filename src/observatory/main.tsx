import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './observatory.css';
import './optical-theme.css';
import './spectral-theme.css';

createRoot(document.getElementById('root')!).render(<App />);
