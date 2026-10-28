import { createRoot } from 'react-dom/client';
import './styles.css';
import './kit/kit.css';
import { App } from './App.tsx';
import { startRouter } from './state.ts';

startRouter();
createRoot(document.getElementById('root')!).render(<App />);
