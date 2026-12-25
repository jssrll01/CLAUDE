import { createRoot } from 'react-dom/client';
import '@fontsource-variable/newsreader/opsz.css';
import '@fontsource-variable/newsreader/opsz-italic.css';
import '@fontsource-variable/manrope';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);
