
import { monCout } from '../utils/prive'

function fmt(n) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n || 0)
}

export default function GlobalBudget({ trips, uid, onClose, onOpen, inline = false }) {

  const tripStats = trips.map(t => {
    const total = monCout(t, t.voyageurs?.find(v => v.uid && v.uid === uid)?.id).total
    const budget = t.monBudget ?? t.budget ?? 0
    const pct = budget > 0 ? Math.round(total / budget * 100) : null
    return { trip: t, total, budget, pct }
  })

  const grandTotal = tripStats.reduce((s, t) => s + t.total, 0)
  const grandBudget = tripStats.reduce((s, t) => s + t.budget, 0)

  return (
    <div className={inline ? '' : 'modal-overlay'} onClick={e => !inline && e.target === e.currentTarget && onClose()}>
      <div className={inline ? '' : 'modal'} style={inline ? {} : { maxWidth: 480 }}>

        <dl className="q9-chiffres">
          <div><dd>{fmt(grandTotal)}</dd><dt>Ce que tu dépenses</dt></div>
          <div><dd>{grandBudget > 0 ? fmt(grandBudget) : '—'}</dd><dt>Ton budget prévu</dt></div>
        </dl>

        <div style={{ fontFamily: 'var(--titre)', fontSize: '1.4rem', fontWeight: 800, lineHeight: 1.1, color: 'var(--text)', marginBottom: '.5rem' }}>
          Clique sur un séjour pour voir le détail
        </div>

        {tripStats.map(({ trip, total, budget, pct }) => {
          const barColor = pct === null ? '#1c5f98' : pct >= 100 ? '#E24B4A' : pct >= 80 ? '#EF9F27' : '#1c5f98'
          return (
            <div key={trip.id} onClick={() => onOpen(trip.id)}
              style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 10, padding: '.8rem 1rem', marginBottom: '.5rem', cursor: 'pointer', transition: 'border-color .15s' }}
              onMouseOver={e => e.currentTarget.style.borderColor = 'var(--green)'}
              onMouseOut={e => e.currentTarget.style.borderColor = 'var(--border)'}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '.65rem', marginBottom: budget > 0 ? '.5rem' : 0 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: trip.color || '#0F6E56', flexShrink: 0 }} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '.88rem' }}>{trip.name}</div>
                  {trip.startDate && (
                    <div style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>
                      {new Date(trip.startDate+'T00:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short'})}
                      {' → '}
                      {new Date(trip.endDate+'T00:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short',year:'numeric'})}
                    </div>
                  )}
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '.9rem' }}>{fmt(total)}</div>
                  {budget > 0 && <div style={{ fontSize: '.8rem', color: pct >= 100 ? 'var(--red)' : 'var(--text-muted)' }}>{pct}% / {fmt(budget)}</div>}
                </div>
                <span style={{ color: 'var(--text-muted)', fontSize: '.8rem' }}>›</span>
              </div>
              {budget > 0 && (
                <div style={{ height: 5, background: 'var(--gray-light)', borderRadius: 20, overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: Math.min(pct, 100) + '%', background: barColor, borderRadius: 20 }} />
                </div>
              )}
            </div>
          )
        })}

        {!inline && <div className="modal-actions"><button className="btn btn-primary" onClick={onClose}>Fermer</button></div>}
      </div>
    </div>
  )
}
