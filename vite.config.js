import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { anglais } from './langues.js'

// « Grands caractères » : chaque taille de texte écrite dans les fichiers CSS est multipliée par --texte
// (ou --titres pour les grands titres, qui grandissent moins). Les deux valent 1 en temps normal.
// Les tailles en em et en rem suivent déjà : la taille de base de la page grandit aussi.
// Un clamp peut contenir un min() ou un max() : on prend jusqu'à SA parenthèse fermante
const TAILLE = /clamp\((?:[^()]|\([^()]*\))*\)|\b[\d.]+px\b/
const agrandit = v => v.replace(TAILLE, t => {
  const px = parseFloat(t)
  return `calc(${t} * var(${t.startsWith('clamp') || px >= 26 ? '--titres' : '--texte'}, 1))`
})
export const grandsCaracteres = {
  postcssPlugin: 'wagon9-grands-caracteres',
  Declaration(d) {
    if ((d.prop !== 'font-size' && d.prop !== 'font') || d.value.includes('--t') && d.value.includes('calc(')) return
    const v = agrandit(d.value)
    if (v !== d.value) d.value = v
  },
}

export default defineConfig({
  plugins: [anglais(), react()],
  css: { postcss: { plugins: [grandsCaracteres] } },
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      output: {
        manualChunks: {
          'firebase': ['firebase/app', 'firebase/firestore'],
          'react-vendor': ['react', 'react-dom'],
        }
      }
    }
  }
})
