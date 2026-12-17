import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/index.css';
import { App } from './App';
import { LocalApiProvider } from './api/LocalApiProvider';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LocalApiProvider>
      <App />
    </LocalApiProvider>
  </React.StrictMode>
);
