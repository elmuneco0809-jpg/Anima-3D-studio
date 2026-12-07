/**
 * INFRASTRUCTURE 3.0 (#12) — Rutas de archivos de `public/` compatibles con subrutas (GitHub Pages).
 *
 * Una ruta absoluta de raíz (`'/renders/x.mp3'`) apunta a `https://usuario.github.io/renders/x.mp3` y falla cuando
 * la app vive en `https://usuario.github.io/Anima-3D-studio/`. Todas las rutas de `public/` pasan por aquí y se
 * resuelven contra `import.meta.env.BASE_URL` (`/` en desarrollo, `./` con `vite build --base ./`).
 */
function viteBaseUrl(): string {
  // En Node (pruebas) `import.meta.env` no existe; Vite sustituye la expresión en el build.
  return typeof import.meta.env !== 'undefined' && typeof import.meta.env.BASE_URL === 'string' ? import.meta.env.BASE_URL : '/';
}

export function publicAssetUrl(path: string, base: string = viteBaseUrl()): string {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)) return path; // ya es absoluta con esquema (blob:, data:, https:)
  const clean = path.replace(/^\.?\/+/, '');
  const b = base === '' ? './' : base.endsWith('/') ? base : `${base}/`;
  return `${b}${clean}`;
}
