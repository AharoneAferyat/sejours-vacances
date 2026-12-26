import nodemailer from 'nodemailer'

// L'envoi se fait depuis l'adresse Gmail du site. Sans ces deux variables, rien ne part et le site marche comme avant.
export const courrierPret = () => !!(process.env.GMAIL_ADRESSE && process.env.GMAIL_MOT_DE_PASSE)
export const facteur = () => {
  const de = process.env.GMAIL_ADRESSE.trim()
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user: de, pass: process.env.GMAIL_MOT_DE_PASSE.replace(/\s/g, '') }, pool: true, maxConnections: 3, connectionTimeout: 8000, socketTimeout: 12000 })
  return { envoie: m => t.sendMail({ from: { name: 'Wagon 9', address: de }, ...m }), ferme: () => t.close() }
}

export const SITE = () => process.env.URL || 'https://quai9.netlify.app'
const sur = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const ligne = t => String(t ?? '').replace(/[\r\n]+/g, ' ').trim()

// Un e-mail = un titre, une phrase, des parties { titre, points } et un bouton. En texte simple et en version dessinée.
export function met({ objet, titre, phrase, parties = [], bouton, pied, langue = 'fr' }) {
  const l = parties.filter(p => p.points.length), url = SITE()
  return {
    subject: ligne(objet).slice(0, 150),
    text: [titre, phrase, ...l.map(p => [p.titre, ...p.points.map(x => `- ${ligne(x)}`)].join('\n')), `${bouton}${langue === 'en' ? '' : ' '}: ${url}`, pied].filter(Boolean).join('\n\n'),
    html: `<!doctype html><html lang="${langue}"><body style="margin:0;background:#bfe0f2;font-family:Figtree,Helvetica,Arial,sans-serif;color:#1d1838">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:28px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fff;border-radius:18px;overflow:hidden">
<tr><td style="background:#d13f1f;color:#fff;padding:14px 24px;font-weight:700;font-size:16px">${langue === 'en' ? 'Trip ticket' : 'Billet de séjour'}<span style="float:right">Wagon 9</span></td></tr>
<tr><td style="padding:26px 24px 8px"><h1 style="margin:0 0 10px;font-size:30px;line-height:1.1">${sur(titre)}</h1><p style="margin:0;font-size:17px;line-height:1.5">${sur(phrase)}</p></td></tr>
${l.map(p => `<tr><td style="padding:16px 24px 0"><h2 style="margin:0 0 6px;font-size:19px">${sur(p.titre)}</h2>${p.points.map(x => `<p style="margin:0 0 6px;font-size:16px;line-height:1.45">${sur(x)}</p>`).join('')}</td></tr>`).join('\n')}
<tr><td style="padding:24px"><a href="${sur(url)}" style="display:inline-block;background:#ffc24f;color:#1d1838;padding:14px 22px;border-radius:12px;font-weight:700;font-size:17px;text-decoration:none">${sur(bouton)}</a></td></tr>
<tr><td style="border-top:2px dashed #bdb8cf;padding:16px 24px 22px;font-size:14px;line-height:1.5;color:#5b5670">${sur(pied)}</td></tr>
</table></td></tr></table></body></html>`,
  }
}
