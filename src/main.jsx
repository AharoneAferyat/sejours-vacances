import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import Annonces from './components/Annonces'
import './index.css'
import './landing.css'
import './theme.css'
import './appli.css'
import './champs.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Annonces />
  </React.StrictMode>
)
