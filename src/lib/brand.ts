// Marca del producto — única fuente para nombre, bajada, dominio y contacto.
// (Las Edge Functions no pueden importar desde src/: si cambia el nombre, actualizar
//  también supabase/functions/_shared/plans.ts.)
export const MARCA = {
  nombre: 'Hocico',
  bajada: 'Gestión simple para veterinarias',
  dominio: 'hocico.ar',
  appUrl: 'https://app.hocico.ar',
  email: 'hola@hocico.ar',
  // Todo lo público (landing, Términos, Privacidad) vive en el sitio, no en la app.
  sitioUrl: 'https://hocico.ar',
  terminosUrl: 'https://hocico.ar/terminos',
  privacidadUrl: 'https://hocico.ar/privacidad',
} as const;
