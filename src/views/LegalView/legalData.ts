import { MARCA } from '@/lib/brand';

// Datos del titular del servicio para Términos y Privacidad.
// ⚠️ Completar los campos entre corchetes antes de publicar y revisar los textos con un/a abogado/a.
export const LEGAL = {
  producto: MARCA.nombre,
  razonSocial: '[RAZÓN SOCIAL O NOMBRE DEL TITULAR]',
  cuit: '[CUIT]',
  domicilio: '[DOMICILIO LEGAL]',
  jurisdiccion: '[CIUDAD], Provincia de [PROVINCIA]',
  email: MARCA.email,
  ultimaActualizacion: '8 de diciembre de 2026',
  diasConservacionTrasBaja: 90,
  precios: { mensual: '$36.000', anual: '$360.000' },
} as const;
