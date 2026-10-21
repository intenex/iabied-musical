import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { installRoomRecovery } from './room-recovery.ts';
import './observatory.css';
import './optical-theme.css';
import './spectral-theme.css';

const removeRecovery = installRoomRecovery(import.meta.url);
if (import.meta.hot) import.meta.hot.dispose(removeRecovery);
createRoot(document.getElementById('root')!).render(<App />);
