import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

// A ordem importa: reset -> variáveis -> globais
import './styles/reset.css';
import './styles/variables.css';
import './styles/global.css';

import './utils/theme.js'; // tema escuro/claro (o index.html já aplicou o tema antes da tela aparecer)
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);