import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import Annonces from './components/Annonces'
import { installe } from './utils/horsLigne'
import './utils/grand' // avant l'affichage : pas de texte qui change de taille sous les yeux
import './utils/installation' // écoute dès le départ : le navigateur ne propose qu'une fois

installe()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <Annonces />
  </React.StrictMode>
)
