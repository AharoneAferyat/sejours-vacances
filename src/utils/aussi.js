// Ce qui s'ajoute au programme d'une journée : les repas, les corvées et les voitures
import { OPTIONS } from '../options'
import { corveesDu } from './corvees'
import { repasDu } from './repas'
import { voituresDu } from './voitures'

export const aussiDu = (trip, date, moi) => [...(OPTIONS.voitures ? voituresDu(trip, date, moi) : []), ...(OPTIONS.repas ? repasDu(trip, date, moi) : []), ...(OPTIONS.corvees ? corveesDu(trip, date, moi) : [])]
