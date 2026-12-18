// Mazos para el match. Los ids son fijos (de ellos sale la etiqueta ciega): no cambiarlos.
export type DeckId = 'peliculas' | 'comida';

export interface DeckItem {
  id: string;
  title: string;
  meta: string;
  emoji: string;
  note: string;
}

export interface Deck {
  id: DeckId;
  title: string;
  subtitle: string;
  emoji: string;
  items: DeckItem[];
}

type Raw = [string, string, string, string, string];
const mk = (rows: Raw[]): DeckItem[] => rows.map(([id, title, meta, emoji, note]) => ({ id, title, meta, emoji, note }));

const PELICULAS = mk([
  ['intensamente-2', 'Intensamente 2', 'Película · 2024 · Animación', '🧠', 'Riley entra a la adolescencia y llega Ansiedad.'],
  ['la-la-land', 'La La Land', 'Película · 2016 · Musical', '🎹', 'Jazz, sueños y Los Ángeles de noche.'],
  ['about-time', 'Cuestión de tiempo', 'Película · 2013 · Romance', '⏳', 'Un tipo que puede volver en el tiempo… y aprende qué importa.'],
  ['parasitos', 'Parásitos', 'Película · 2019 · Thriller', '🏚️', 'Una familia pobre se infiltra en una casa rica.'],
  ['avengers-endgame', 'Avengers: Endgame', 'Película · 2019 · Acción', '🛡️', 'El final de la saga del infinito.'],
  ['interestelar', 'Interestelar', 'Película · 2014 · Ciencia ficción', '🪐', 'Agujeros de gusano, papás e hijas y mucho llanto.'],
  ['el-conjuro', 'El conjuro', 'Película · 2013 · Terror', '👻', 'Los Warren contra una casa embrujada.'],
  ['shrek-2', 'Shrek 2', 'Película · 2004 · Comedia', '🧅', 'Conocer a los suegros, versión ogro.'],
  ['titanic', 'Titanic', 'Película · 1997 · Romance', '🚢', 'Había espacio en la puerta. Ya sabemos.'],
  ['coco', 'Coco', 'Película · 2017 · Animación', '💀', 'Día de Muertos, música y abuelos.'],
  ['top-gun-maverick', 'Top Gun: Maverick', 'Película · 2022 · Acción', '✈️', 'Aviones, lentes de sol y nostalgia.'],
  ['mamma-mia', 'Mamma Mia!', 'Película · 2008 · Musical', '🎤', 'ABBA en una isla griega.'],
  ['joker', 'Joker', 'Película · 2019 · Drama', '🃏', 'El origen del villano. Densa.'],
  ['eterno-resplandor', 'Eterno resplandor de una mente sin recuerdos', 'Película · 2004 · Romance', '🧠', 'Borrar a tu ex de la memoria. Mala idea.'],
  ['spiderverse', 'Spider-Man: A través del Spider-Verso', 'Película · 2023 · Animación', '🕷️', 'Visualmente increíble.'],
  ['orgullo-prejuicio', 'Orgullo y prejuicio', 'Película · 2005 · Romance de época', '💌', 'Darcy caminando en la neblina al amanecer.'],
  ['quiero-matar-jefe', 'Quiero matar a mi jefe', 'Película · 2011 · Comedia', '💼', 'Tres amigos y un plan pésimo.'],
  ['dune-2', 'Dune: Parte dos', 'Película · 2024 · Ciencia ficción', '🏜️', 'Arena, gusanos gigantes y profecías.'],
  ['barbie', 'Barbie', 'Película · 2023 · Comedia', '💖', 'Y Ken. Sobre todo Ken.'],
  ['oppenheimer', 'Oppenheimer', 'Película · 2023 · Drama histórico', '💥', 'Tres horas de física y conciencia.'],
  ['una-mujer-fantastica', 'Una mujer fantástica', 'Película · 2017 · Drama chileno', '🇨🇱', 'Ganadora del Óscar, filmada en Santiago.'],
  ['machuca', 'Machuca', 'Película · 2004 · Drama chileno', '🇨🇱', 'Dos niños de mundos distintos en 1973.'],
  ['sociedad-nieve', 'La sociedad de la nieve', 'Película · 2023 · Supervivencia', '🏔️', 'La tragedia de los Andes, contada por ellos.'],
  ['notebook', 'Diario de una pasión', 'Película · 2004 · Romance', '🛶', 'Lluvia, un bote y "¿qué quieres tú?".'],
  ['harry-potter', 'Harry Potter y la piedra filosofal', 'Película · 2001 · Fantasía', '⚡', 'Para empezar el maratón completo.'],
  ['toy-story', 'Toy Story', 'Película · 1995 · Animación', '🤠', 'Hay una serpiente en mi bota.'],
  ['john-wick', 'John Wick', 'Película · 2014 · Acción', '🐶', 'No toquen al perro.'],
  ['scream', 'Scream', 'Película · 1996 · Terror', '🔪', '¿Cuál es tu película de terror favorita?'],
  ['mi-villano-favorito', 'Mi villano favorito', 'Película · 2010 · Animación', '🍌', 'Minions.'],
  ['grand-budapest', 'El Gran Hotel Budapest', 'Película · 2014 · Comedia', '🏨', 'Colores pastel y un conserje legendario.'],
  ['gladiador', 'Gladiador', 'Película · 2000 · Épica', '🏛️', '¿No se están entreteniendo?'],
  ['volver-al-futuro', 'Volver al futuro', 'Película · 1985 · Ciencia ficción', '🚗', '88 millas por hora.'],
  ['amelie', 'Amélie', 'Película · 2001 · Romance', '🍮', 'París y pequeños placeres.'],
  ['hereditary', 'El legado del diablo', 'Película · 2018 · Terror', '🕯️', 'De las que no dejan dormir.'],
  ['mean-girls', 'Chicas pesadas', 'Película · 2004 · Comedia', '💅', 'Los miércoles usamos rosado.'],
  ['up', 'Up: Una aventura de altura', 'Película · 2009 · Animación', '🎈', 'Los primeros 10 minutos. Pañuelos.'],
  ['the-office', 'The Office', 'Serie · Comedia', '📎', 'Dunder Mifflin y Michael Scott.'],
  ['friends', 'Friends', 'Serie · Comedia', '☕', 'Central Perk, otra vez desde el principio.'],
  ['stranger-things', 'Stranger Things', 'Serie · Ciencia ficción', '🚲', 'Los 80, el Upside Down y Eleven.'],
  ['the-bear', 'The Bear', 'Serie · Drama', '🍝', 'Una cocina caótica en Chicago. Sí, chef.'],
  ['breaking-bad', 'Breaking Bad', 'Serie · Drama', '🧪', 'Un profe de química se pasa al otro lado.'],
  ['bridgerton', 'Bridgerton', 'Serie · Romance de época', '👒', 'Bailes, chismes y la Sra. Whistledown.'],
  ['la-casa-de-papel', 'La casa de papel', 'Serie · Acción', '🎭', 'Bella ciao.'],
  ['dark', 'Dark', 'Serie · Ciencia ficción', '🕳️', 'Viajes en el tiempo. Lleven un cuaderno.'],
  ['squid-game', 'El juego del calamar', 'Serie · Thriller', '🦑', 'Luz roja, luz verde.'],
  ['brooklyn-99', 'Brooklyn Nine-Nine', 'Serie · Comedia', '🚓', 'Noice. Toit.'],
  ['the-last-of-us', 'The Last of Us', 'Serie · Drama', '🍄', 'Hongos, apocalipsis y el episodio 3.'],
  ['wednesday', 'Merlina', 'Serie · Misterio', '🖤', 'El baile.'],
  ['succession', 'Succession', 'Serie · Drama', '💰', 'La familia más tóxica de la tele.'],
  ['modern-family', 'Modern Family', 'Serie · Comedia', '🏡', 'Tres familias, un clan.'],
  ['house-of-dragon', 'La casa del dragón', 'Serie · Fantasía', '🐉', 'Targaryens peleando entre ellos.'],
  ['one-piece', 'One Piece (live action)', 'Serie · Aventura', '🏴‍☠️', 'Luffy quiere ser el rey de los piratas.'],
  ['ted-lasso', 'Ted Lasso', 'Serie · Comedia', '⚽', 'Optimismo nivel experto.'],
  ['black-mirror', 'Black Mirror', 'Serie · Ciencia ficción', '📱', 'Ver un capítulo suelto y quedar pensando.'],
  ['gilmore-girls', 'Gilmore Girls', 'Serie · Drama', '☕', 'Café, Stars Hollow y diálogos rapidísimos.'],
  ['the-crown', 'The Crown', 'Serie · Drama histórico', '👑', 'La realeza británica, temporada a temporada.'],
  ['narcos', 'Narcos', 'Serie · Crimen', '🇨🇴', 'Pablo Escobar y la DEA.'],
  ['shogun', 'Shōgun', 'Serie · Drama histórico', '⚔️', 'Japón feudal e intrigas políticas.'],
  ['love-is-blind', 'Love Is Blind', 'Reality · Romance', '💍', 'Para comentarlo en pareja.'],
  ['masterchef', 'MasterChef', 'Reality · Cocina', '👨‍🍳', 'Y después cocinar algo juntos.'],
]);

const COMIDA = mk([
  ['sushi', 'Sushi', 'Delivery · Japonesa', '🍣', 'Tabla para compartir con extra de palta.'],
  ['pizza', 'Pizza', 'Delivery · Italiana', '🍕', 'Mitad y mitad para no pelear.'],
  ['completos', 'Completos', 'Picada · Chilena', '🌭', 'Italianos con harta mayo.'],
  ['chorrillana', 'Chorrillana', 'Para compartir · Chilena', '🍟', 'Papas, carne, cebolla y huevo.'],
  ['hamburguesas', 'Hamburguesas', 'Delivery · Americana', '🍔', 'Doble queso, por favor.'],
  ['empanadas', 'Empanadas de pino', 'Casera · Chilena', '🥟', 'Con aceituna (o sin, para no discutir).'],
  ['pastel-choclo', 'Pastel de choclo', 'Casera · Chilena', '🌽', 'Con azúcar encima. O no.'],
  ['tacos', 'Tacos', 'Delivery · Mexicana', '🌮', 'Al pastor con piña.'],
  ['ramen', 'Ramen', 'Restaurante · Japonesa', '🍜', 'Para un día de lluvia.'],
  ['asado', 'Asado', 'Panorama · Chilena', '🥩', 'Con choripán de entrada.'],
  ['ceviche', 'Ceviche', 'Restaurante · Peruana', '🐟', 'Con leche de tigre.'],
  ['lomo-saltado', 'Lomo saltado', 'Restaurante · Peruana', '🥘', 'Con papas fritas y arroz.'],
  ['pollo-asado', 'Pollo asado', 'Picada · Chilena', '🍗', 'Con papas fritas y ensalada chilena.'],
  ['churrasco', 'Churrasco italiano', 'Picada · Chilena', '🥪', 'En marraqueta.'],
  ['cazuela', 'Cazuela', 'Casera · Chilena', '🍲', 'Para el frío.'],
  ['pad-thai', 'Pad thai', 'Delivery · Tailandesa', '🥡', 'Con maní y limón.'],
  ['pasta', 'Pasta casera', 'Cocinar juntos · Italiana', '🍝', 'Hacer la masa entre los dos.'],
  ['shawarma', 'Shawarma', 'Delivery · Árabe', '🥙', 'Con salsa de ajo.'],
  ['poke', 'Poke bowl', 'Delivery · Saludable', '🥗', 'Salmón, arroz y palta.'],
  ['curry', 'Curry indio', 'Restaurante · India', '🍛', 'Con naan de ajo.'],
  ['arepas', 'Arepas', 'Picada · Venezolana', '🫓', 'Reina pepiada.'],
  ['sopaipillas', 'Sopaipillas', 'Para la lluvia · Chilena', '🟠', 'Pasadas o con pebre.'],
  ['mariscal', 'Paila marina', 'Restaurante · Chilena', '🦐', 'Para el bajón de domingo.'],
  ['fondue', 'Fondue de queso', 'Cocinar juntos · Suiza', '🫕', 'Cita romántica asegurada.'],
  ['dim-sum', 'Dim sum', 'Restaurante · China', '🥟', 'Muchos platitos para probar.'],
  ['chino', 'Comida china', 'Delivery · China', '🥢', 'Arrollados primavera y chapsui.'],
  ['brunch', 'Brunch', 'Panorama · Café', '🥞', 'Panqueques, huevos y café de especialidad.'],
  ['helado', 'Helado', 'Antojo', '🍦', 'Salir a caminar con un cono.'],
  ['waffles', 'Waffles', 'Antojo · Dulce', '🧇', 'Con frutillas y crema.'],
  ['once-comida', 'Once con todo', 'Casera · Chilena', '🫖', 'Marraqueta, palta, queso y té.'],
  ['sandwich-barros-luco', 'Barros Luco', 'Picada · Chilena', '🧀', 'Carne y queso derretido.'],
  ['anticuchos', 'Anticuchos', 'Fonda · Chilena', '🍢', 'Como en el 18.'],
  ['nachos', 'Nachos con todo', 'Para ver películas', '🧀', 'Guacamole, queso y jalapeños.'],
  ['mote-huesillo', 'Mote con huesillo', 'Antojo · Chilena', '🍑', 'En el cerro San Cristóbal.'],
  ['kebab', 'Kebab', 'Delivery · Turca', '🌯', 'Para después del carrete.'],
  ['risotto', 'Risotto', 'Cocinar juntos · Italiana', '🍚', 'Revolver con paciencia.'],
  ['sopa-pho', 'Pho', 'Restaurante · Vietnamita', '🍲', 'Caldo con fideos y hierbas.'],
  ['parrillada-vegetal', 'Parrillada vegetariana', 'Panorama · Saludable', '🥦', 'Choclo, zapallo italiano y champiñones.'],
  ['torta-mil-hojas', 'Torta mil hojas', 'Dulce · Chilena', '🎂', 'Con manjar, obvio.'],
  ['churros', 'Churros con manjar', 'Antojo · Dulce', '🍩', 'Recién hechos.'],
]);

export const DECKS: Record<DeckId, Deck> = {
  peliculas: { id: 'peliculas', title: 'Películas y series', subtitle: '¿Qué vemos hoy?', emoji: '🍿', items: PELICULAS },
  comida: { id: 'comida', title: 'Comida', subtitle: '¿Qué comemos?', emoji: '🍕', items: COMIDA },
};

/** Texto que se etiqueta: incluye el mazo para que el mismo id en otro mazo no coincida. */
export const tagText = (deck: DeckId, itemId: string) => `${deck}:${itemId}`;

/** Color de fondo estable por ítem. */
export function itemHue(id: string) {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}
