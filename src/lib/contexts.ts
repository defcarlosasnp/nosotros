// Contextos de cifrado: amarran cada texto cifrado a su lugar (pareja, día, autor),
// así nadie puede mover una respuesta a otro día ni hacerla pasar por la de otra persona.
export const ctx = {
  answer: (coupleId: string, day: string, userId: string) => `pareja:${coupleId}:respuesta:${day}:${userId}`,
  profile: (coupleId: string, userId: string) => `pareja:${coupleId}:perfil:${userId}`,
  meta: (coupleId: string) => `pareja:${coupleId}:meta`,
};

export interface Profile {
  name: string;
}
export interface CoupleMeta {
  since?: string; // YYYY-MM-DD, desde cuándo están juntos
}
export interface AnswerBody {
  text: string;
}
