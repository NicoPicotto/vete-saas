import logotipo from '@/assets/brand/hocico-wordmark.svg';
import isotipo from '@/assets/brand/hocico-isotipo.svg';

// Reglas de marca (design system de la landing, ../vete-landing/design-system/README.md):
// - El logotipo se usa SIEMPRE desde el SVG, nunca escrito con una fuente. Ancho mínimo: 80 px.
// - El isotipo (la "h") es sólo para tamaños chicos donde la palabra no se lee (cargas, favicon).
// - Nada de huellitas ni caricaturas.

/** Logotipo de Hocico (palabra "hocico" con el punto de la i turquesa). Por defecto 36 px de alto ≈ 153 px de ancho. */
export function Logotipo({ className = 'h-9 w-auto' }: { className?: string }) {
  return <img src={logotipo} alt='Hocico' className={className} />;
}

/** Isotipo de Hocico (la "h" sobre tinta con el cuadrado turquesa). Decorativo: no lo lee el lector de pantalla. */
export function Isotipo({ className = 'h-6 w-6' }: { className?: string }) {
  return <img src={isotipo} alt='' aria-hidden='true' className={className} />;
}
