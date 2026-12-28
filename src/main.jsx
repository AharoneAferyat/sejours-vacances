import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { Annonces } from './ecrans/Elements'
import { installe } from './utils/appareil'

// utils/appareil règle aussi la taille du texte et guette l'installation : il doit être lu avant l'affichage
installe()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Annonces />
  </React.StrictMode>
)
