import { useState } from 'react'
import Icon from './Icon'

export default function BottomNav({ tab, setTab, onOpenVoyageurs, onOpenGlobalBudget, invitations, isAdmin, onOpenAdmin, onSignOut, userEmail }) {
  const [showMore, setShowMore] = useState(false)
  const displayUser = userEmail?.includes('@') ? userEmail.split('@')[0] : userEmail?.slice(0,12)

  const go = (t) => { setTab(t); setShowMore(false) }

  return (
    <>
      <nav className="bottom-nav">
        <button className={`bn-item${tab==='dashboard'?' active':''}`} onClick={()=>go('dashboard')}>
          <span className="bn-icon"><Icon name="dashboard" size={22} /></span>Accueil
        </button>
        <button className={`bn-item${tab==='planning'?' active':''}`} onClick={()=>go('planning')}>
          <span className="bn-icon"><Icon name="planning" size={22} /></span>Planning
        </button>
        <button className={`bn-item${tab==='budget'?' active':''}`} onClick={()=>go('budget')}>
          <span className="bn-icon"><Icon name="budget" size={22} /></span>Budget
        </button>
        <button className="bn-item" onClick={()=>setShowMore(true)}>
          <span className="bn-icon"><Icon name="plus" size={22} />{!!invitations && <i className="q9-pastille" aria-label="Invitation reçue" />}</span>Plus
        </button>
      </nav>

      {showMore && (
        <div className="bn-sheet-overlay" onClick={e=>e.target===e.currentTarget&&setShowMore(false)}>
          <div className="bn-sheet">
            <div className="bn-sheet-handle"/>
            {displayUser && (
              <div style={{padding:'.5rem 1.1rem .65rem',borderBottom:'1px solid var(--border)',marginBottom:'.25rem'}}>
                <div style={{fontSize:'.85rem',fontWeight:600}}>{displayUser}</div>
                <div style={{fontSize: '.8rem',color:'var(--text-muted)'}}>Connecté</div>
              </div>
            )}
            <button className="bn-sheet-item" onClick={()=>go('infos')}><span><Icon name="infos" size={22} /></span>Infos du séjour</button>
            <button className="bn-sheet-item" onClick={()=>go('valise')}><span><Icon name="valise" size={22} /></span>Valise</button>
            <button className="bn-sheet-item" onClick={()=>go('sac')}><span><Icon name="sac" size={22} /></span>Sac à dos</button>
            <button className="bn-sheet-item" onClick={()=>go('ai')}><span><Icon name="ai" size={22} /></span>IA Activités</button>
            {onOpenVoyageurs && <button className="bn-sheet-item" onClick={()=>{onOpenVoyageurs();setShowMore(false)}}><span><Icon name="voyageurs" size={22} /></span>Voyageurs</button>}
            {onOpenGlobalBudget && <button className="bn-sheet-item" onClick={()=>{onOpenGlobalBudget();setShowMore(false)}}><span><Icon name="globalbudget" size={22} /></span>Budget global</button>}
            <button className="bn-sheet-item" onClick={()=>go('compte')}><span><Icon name="compte" size={22} /></span>Mon compte{invitations ? ` (${invitations})` : ''}</button>
            <button className="bn-sheet-item" onClick={()=>go('faq')}><span><Icon name="faq" size={22} /></span>Aide & FAQ</button>
            {isAdmin && <button className="bn-sheet-item" style={{color:'var(--amber)'}} onClick={()=>go('admin')}><span><Icon name="admin" size={22} /></span>Administration</button>}
            {onSignOut && <button className="bn-sheet-item" style={{color:'var(--red)',borderTop:'1px solid var(--border)',marginTop:'.25rem'}} onClick={()=>{setShowMore(false);onSignOut()}}><span><Icon name="sortie" size={22} /></span>Déconnexion</button>}
          </div>
        </div>
      )}
    </>
  )
}
