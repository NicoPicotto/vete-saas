import { MARCA } from '@/lib/brand';

// Datos del titular del servicio para Términos y Privacidad.
// Los textos son un borrador de buena fe: conviene que los revise un/a abogado/a.
export const LEGAL = {
  producto: MARCA.nombre,
  razonSocial: 'Nicolas Picotto',
  cuit: '27-33366683-4',
  domicilio: 'Pasaje Rivadavia 32, General Deheza, Provincia de Córdoba',
  jurisdiccion: 'General Deheza, Provincia de Córdoba',
  email: MARCA.email,
  ultimaActualizacion: '8 de diciembre de 2026',
  diasConservacionTrasBaja: 90,
  precios: { mensual: '$36.000', anual: '$360.000' },
} as const;
