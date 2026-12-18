/** Texto de cada notificación según el evento (sin datos del servidor, solo el nombre local). */
export function pushText(evento: string, partner: string): { title: string; body: string; route: string } {
  switch (evento) {
    case 'respondio':
      return { title: `${partner} respondió la pregunta de hoy 👀`, body: 'Entra a ver qué dijo (o responde tú para descubrirlo).', route: '/' };
    case 'jugo':
      return { title: `${partner} jugó ¿Cuánto me conoces? 🔮`, body: '¿Quién conoce más a quién?', route: '/juegos/conoces' };
    case 'match':
      return { title: `¡Nuevo match con ${partner}! 💞`, body: 'A los dos les tinca lo mismo.', route: '/juegos' };
    case 'recuerdo':
      return { title: `${partner} agregó un recuerdo 📸`, body: 'Míralo en la línea de tiempo.', route: '/recuerdos' };
    case 'recordatorio':
      return { title: `${partner} te recuerda la pregunta de hoy 💌`, body: 'Responde y vean sus respuestas.', route: '/' };
    case 'diario':
      return { title: 'La pregunta de hoy los espera 💌', body: 'Todavía no respondes. Toma un minuto.', route: '/' };
    case 'prueba':
      return { title: 'Notificaciones activadas ✅', body: 'Así te avisaremos de lo que pase entre ustedes.', route: '/ajustes' };
    default:
      return { title: 'Nosotros', body: 'Hay novedades.', route: '/' };
  }
}
