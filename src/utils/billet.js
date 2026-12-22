// Une journée est poinçonnée quand elle est passée, ou marquée comme faite
export const estPoinconne = (day, today) => !!day.date && (day.date < today || (day.date === today && !!day.validated))
