// Icônes au trait de la navigation (même épaisseur, prennent la couleur du texte)
const P = {
  dashboard: 'M4 11 12 4l8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z',
  planning: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM4 11h16M8 3v5M16 3v5',
  infos: 'M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  budget: 'M4 7h15a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h12M20 11h-4a2 2 0 0 0 0 4h4',
  valise: 'M5 8h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M8 8v12M16 8v12',
  sac: 'M6 11a6 6 0 0 1 12 0v8a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1ZM9.500 5.500V4a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v1.500M9 15h6v5H9ZM9.500 10h5',
  ai: 'M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800ZM18.500 15.500l.8 2.200 2.200.8-2.200.8-.8 2.200-.8-2.200-2.200-.8 2.200-.8Z',
  voyageurs: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM3 20c0-3.500 2.500-6 6-6s6 2.500 6 6M15.500 4.300a3.500 3.500 0 0 1 0 6.400M17.500 14.500c2.200.8 3.500 2.900 3.500 5.500',
  globalbudget: 'M4 20h16M6 20v-6M11 20V9M16 20V5',
  faq: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.500 9.500a2.500 2.500 0 1 1 3.600 2.300c-.8.400-1.100.9-1.100 1.700M12 16.800v.1',
  admin: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  carnet: 'M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4ZM14 6v3M14 11v2M14 15v3',
  compte: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-4 3.500-7 8-7s8 3 8 7',
  sortie: 'M10 4H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h4M14 8l4 4-4 4M18 12H9',
  plus: 'M5 12h.1M12 12h.1M19 12h.1',
  chercher: 'M10.5 17.5a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM15.5 15.5 21 21',
  gauche: 'M14.500 5 8 12l6.500 7', droite: 'M9.500 5 16 12l-6.500 7', bas: 'M5 9l7 7 7-7',
  ajout: 'M12 5v14M5 12h14', moins: 'M5 12h14', croix: 'M6 6l12 12M18 6 6 18', valide: 'M4.500 12.500 10 18 19.500 7',
  alerte: 'M12 4 3 20h18ZM12 10v5M12 17.500v.1',
  heure: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.500 2',
  corbeille: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  crayon: 'M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19ZM13.500 7l3.500 3.500',
  separer: 'M12 21v-8M12 13 6 6M12 13l6-7M6 10V6h4M18 10V6h-4', copier: 'M9 9h11v11H9ZM15 9V4H4v11h5',
  distance: 'M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7',
  monte: 'M3 19 10 7l4 6 2-3 5 9Z', prix: 'M18 6.500A7 7 0 1 0 18 17.500M4 10.500h9M4 13.500h9',
  vetements: 'M8 4 3 7.500 5.500 11 7 10v10h10V10l1.500 1L21 7.500 16 4c-1 2-7 2-8 0Z',
  toilette: 'M8 10h8v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1ZM10 10V7h4v3M12 7V4h4M8 14h8',
  tech: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM10.500 18h3',
  rando: 'M6 4h6v8l7 3a2 2 0 0 1 1 2v2H5V6a2 2 0 0 1 1-2ZM5 16h15M9 8h3',
  nourriture: 'M12 8c-2-2-7-1.500-7 4 0 5 3 9 5 9 1 0 1-.500 2-.500s1 .500 2 .500c2 0 5-4 5-9 0-5.500-5-6-7-4ZM12 8c0-2 1-4 3-5',
  autre: 'M4 8l8-4 8 4v9l-8 4-8-4ZM4 8l8 4 8-4M12 12v9',
}
export default function Icon({ name, size = 20 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name === 'plus' ? 3.2 : 1.9} strokeLinecap="round" strokeLinejoin="round" style={{ flex: 'none', display: 'block' }}>
      <path d={P[name]} />
    </svg>
  )
}
