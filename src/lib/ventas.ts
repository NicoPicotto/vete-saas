// Cálculo de recargos y descuentos de ventas.
// Los porcentajes de recargo los configura cada clínica (clinicas.recargo_debito / recargo_credito)
// y los aplica crear_venta en la base. Acá sólo se usan para la vista previa del formulario.
// No usa alias `@/` para poder reutilizarse desde código de servidor (ej. un futuro servidor MCP).

export type MetodoPagoVenta = 'Contado' | 'Débito' | 'Crédito';

/** Recargos (%) configurados por la clínica */
export interface RecargosClinica {
  recargoDebito: number;
  recargoCredito: number;
}

/** Valores por defecto de una clínica nueva (los DEFAULT de la base) */
export const RECARGOS_POR_DEFECTO: RecargosClinica = {
  recargoDebito: 5,
  recargoCredito: 20,
};

/** Porcentaje de recargo que corresponde a un método de pago */
export const porcentajeRecargo = (metodoPago: MetodoPagoVenta, recargos: RecargosClinica): number => {
  if (metodoPago === 'Débito') return recargos.recargoDebito;
  if (metodoPago === 'Crédito') return recargos.recargoCredito;
  return 0;
};

/** Porcentaje con formato argentino: 5 → "5", 3.5 → "3,5" */
export const formatPorcentaje = (porcentaje: number): string =>
  porcentaje.toLocaleString('es-AR', { maximumFractionDigits: 2 });

/** "Débito (+5%)" o "Débito (sin recargo)" */
export const etiquetaMetodoPago = (metodoPago: MetodoPagoVenta, porcentaje: number): string =>
  porcentaje > 0 ? `${metodoPago} (+${formatPorcentaje(porcentaje)}%)` : `${metodoPago} (sin recargo)`;

/**
 * Calcular monto de descuento según tipo y valor
 * Exportada para uso en UI (mostrar descuento en tiempo real)
 */
export const calcularDescuento = (subtotal: number, tipo: '$' | '%', valor: number): number => {
  if (valor <= 0) return 0;
  if (tipo === '%') return Math.round(subtotal * (valor / 100));
  return Math.round(valor);
};

/**
 * Calcular recargo a partir del porcentaje (mismo redondeo que crear_venta)
 * Exportada para uso en UI (mostrar recargo en tiempo real)
 */
export const calcularRecargo = (subtotal: number, porcentaje: number): number =>
  Math.round(subtotal * (porcentaje / 100));
