import { createRoot } from 'react-dom/client';
import './styles.css';
import './kit/kit.css';
import { App } from './App.tsx';

createRoot(document.getElementById('root')!).render(<App />);
