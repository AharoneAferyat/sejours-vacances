// Les textes et liens d'une activité peuvent venir de l'IA ou d'un autre voyageur :
// on ne laisse jamais passer de code dans la page.
export const escapeHtml = (text = '') =>
  String(text).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

export const safeUrl = url => (/^https?:\/\//i.test(String(url || '').trim()) ? url : undefined)
