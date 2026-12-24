// Endereço público de uma imagem enviada (ex.: foto de perfil).
//
// O backend serve os arquivos em  <endereço-da-api>/uploads/...  (app.js, express.static).
// A coluna usuario.imagem guarda o caminho do arquivo; aceitamos as formas mais comuns:
//   "/uploads/avatars/x.jpg"  |  "uploads/avatars/x.jpg"  |  "avatars/x.jpg"  |  URL completa.
//
// VITE_API_URL: endereço do backend (ex.: http://localhost:3000). Se vazio, usa o mesmo
// endereço do site (caso o Vite esteja com proxy também para /uploads).
const API_BASE = (import.meta.env?.VITE_API_URL ?? '').replace(/\/+$/, '');

export function imageUrl(path) {
  if (!path || typeof path !== 'string') return null;
  if (/^https?:\/\//i.test(path)) return path;

  const clean = path.replace(/^\/+/, '');
  const withPrefix = clean.startsWith('uploads/') ? clean : `uploads/${clean}`;
  return `${API_BASE}/${withPrefix}`;
}
