// Sustitutos de los imports de Deno para las pruebas en Node (vitest).
export const createClient = () => {
  throw new Error('solo en Deno');
};
export default {};
