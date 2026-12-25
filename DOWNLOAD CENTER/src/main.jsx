import { createRoot } from 'react-dom/client';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/manrope';
import App from './App.jsx';
import './styles.css';

// No right-click or long-press menu, and no pinch zoom (iOS Safari ignores the viewport setting).
for (const type of ['contextmenu', 'gesturestart']) document.addEventListener(type, (e) => e.preventDefault());

createRoot(document.getElementById('root')).render(<App />);
