import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/crm.css';
import './styles/surface-details.css';
import './styles/standard-depth.css';
import './styles/standard-dashboard-depth.css';
import './styles/standard-record-depth.css';
import './styles/luxe.css';
import './styles/luxe-travel.css';
import './styles/luxe-leads.css';
import './styles/luxe-dashboard.css';
import './styles/horizon.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
import './styles/voyage.css';
