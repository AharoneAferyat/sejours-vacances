// Pourquoi l'IA n'a pas répondu, dit simplement. Le mot entre parenthèses aide à dépanner.
export const PANNES_IA = {
  EXEMPLE: "C'est un séjour exemple : l'IA t'attend dans le tien, une fois ton compte créé.",
  LIMITE_JOUR: "Tu as utilisé toutes tes demandes à l'IA pour aujourd'hui (30). Reviens demain.",
  CONNEXION: 'Ta connexion a expiré. Recharge la page puis réessaie.',
  SANS_CLE: "L'IA n'est pas branchée sur le site : il manque sa clé Google. (SANS_CLE)",
  CLE: "Google refuse la clé de l'IA du site : il faut la remplacer. (CLE)",
  VERIFICATION: "Google demande une vérification avant de laisser marcher l'IA du site. (VERIFICATION)",
  QUOTA: "L'IA a trop servi pour le moment. Réessaie dans une minute, ou demain si ça continue. (QUOTA)",
  LENT: "L'IA met trop de temps à répondre. Réessaie avec moins de choses à la fois. (LENT)",
  FOND: "L'IA n'a pas démarré sur le serveur. Réessaie dans une minute. (FOND)",
  OCCUPE: "L'IA est débordée. Réessaie dans une minute. (OCCUPE)",
}
export const panneIA = code => PANNES_IA[code] || `L'IA n'a pas pu répondre. Réessaie dans une minute. (${code || 'SERVEUR'})`
