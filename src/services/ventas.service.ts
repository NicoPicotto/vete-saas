import { supabase } from '@/lib/supabase';
import type { Venta, VentaItem, VentaFormInput } from '@/lib/types';
import { calcularDescuento, calcularRecargo } from '@/lib/ventas';

// Tipos para las tablas de Supabase (snake_case)
interface VentaDB {
  id: string;
  cliente_id: string | null; // Puede ser null para ventas al paso
  fecha: string;
  total: number;
  descuento: number;
  metodo_pago: 'Contado' | 'Débito' | 'Crédito';
  estado_pago: 'Pendiente' | 'Pagado Parcial' | 'Pagado';
  notas: string | null;
  item_pago_id: string | null;
  created_at: string;
  updated_at: string;
}

interface VentaItemDB {
  id: string;
  venta_id: string;
  producto_id: string | null; // NULL para ítems en blanco/personalizados
  nombre: string | null; // Solo para ítems en blanco
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  created_at: string;
}

// interface VentaConDetallesDB extends VentaDB {
//   cliente_nombre: string;
//   cliente_apellido: string;
//   cliente_telefono: string;
//   items?: Array<{
//     id: string;
//     producto_id: string;
//     producto_nombre: string;
//     cantidad: number;
//     precio_unitario: number;
//     subtotal: number;
//   }>;
// }

// Convertir de DB (snake_case) a TS (camelCase)
const dbToVenta = (db: VentaDB, items?: VentaItemDB[]): Venta => ({
  id: db.id,
  clienteId: db.cliente_id || undefined, // Convertir null a undefined
  fecha: new Date(db.fecha),
  total: db.total,
  descuento: db.descuento,
  metodoPago: db.metodo_pago,
  estadoPago: db.estado_pago,
  notas: db.notas || undefined,
  itemPagoId: db.item_pago_id || undefined,
  fechaCreacion: new Date(db.created_at),
  items: items ? items.map(dbToVentaItem) : undefined,
});

const dbToVentaItem = (db: VentaItemDB): VentaItem => ({
  id: db.id,
  ventaId: db.venta_id,
  productoId: db.producto_id || undefined,
  nombre: db.nombre || undefined,
  cantidad: db.cantidad,
  precioUnitario: db.precio_unitario,
  subtotal: db.subtotal,
});

/**
 * Obtener todas las ventas
 */
export const getVentas = async (): Promise<Venta[]> => {
  const { data, error } = await supabase
    .from('ventas')
    .select('*')
    .order('fecha', { ascending: false });

  if (error) {
    throw new Error(`Error al obtener ventas: ${error.message}`);
  }

  return (data as VentaDB[]).map((venta) => dbToVenta(venta));
};

/**
 * Obtener ventas por cliente
 */
export const getVentasByCliente = async (clienteId: string): Promise<Venta[]> => {
  const { data, error } = await supabase
    .from('ventas')
    .select('*')
    .eq('cliente_id', clienteId)
    .order('fecha', { ascending: false });

  if (error) {
    throw new Error(`Error al obtener ventas del cliente: ${error.message}`);
  }

  return (data as VentaDB[]).map((venta) => dbToVenta(venta));
};

/**
 * Obtener una venta por ID con sus items
 */
export const getVentaById = async (id: string): Promise<Venta> => {
  // Obtener venta
  const { data: ventaData, error: ventaError } = await supabase
    .from('ventas')
    .select('*')
    .eq('id', id)
    .single();

  if (ventaError) {
    throw new Error(`Error al obtener venta: ${ventaError.message}`);
  }

  if (!ventaData) {
    throw new Error('Venta no encontrada');
  }

  // Obtener items de la venta
  const { data: itemsData, error: itemsError } = await supabase
    .from('venta_items')
    .select('*')
    .eq('venta_id', id)
    .order('created_at', { ascending: true });

  if (itemsError) {
    throw new Error(`Error al obtener items de la venta: ${itemsError.message}`);
  }

  return dbToVenta(ventaData as VentaDB, (itemsData as VentaItemDB[]) || []);
};

// Cálculos compartidos (src/lib/ventas.ts) — re-exportados para VentaForm
export { calcularDescuento, calcularRecargo };

/**
 * Crear una nueva venta con sus items.
 * Se ejecuta en UNA transacción en la base (función crear_venta): venta, ítems (con descuento
 * de stock por trigger), deuda del cliente (items_pago) y vínculo. Si algo falla, no queda nada a medias.
 * Los precios de productos del inventario los toma la base; los cálculos coinciden con src/lib/ventas.ts.
 */
export const createVenta = async (ventaData: VentaFormInput): Promise<Venta> => {
  const { data: ventaId, error } = await supabase.rpc('crear_venta', {
    p_cliente_id: ventaData.clienteId || null,
    p_fecha: ventaData.fecha.toISOString(),
    p_metodo_pago: ventaData.metodoPago,
    p_descuento: Math.round(ventaData.descuento ?? 0),
    p_notas: ventaData.notas || null,
    p_pago_completo: ventaData.pagoCompleto ?? false,
    p_items: ventaData.items.map((item) => ({
      producto_id: item.productoId || null,
      nombre: item.nombre || null,
      cantidad: item.cantidad,
      precio_unitario: item.precioUnitario,
    })),
  });

  if (error) {
    throw new Error(`Error al crear venta: ${error.message}`);
  }

  return getVentaById(ventaId as string);
};

/**
 * Eliminar una venta
 * NOTA: Esto también elimina los items (CASCADE) y restaura el stock automáticamente (trigger)
 * El ItemPago asociado NO se elimina (ON DELETE SET NULL), solo se desvincula
 */
export const deleteVenta = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('ventas')
    .delete()
    .eq('id', id);

  if (error) {
    throw new Error(`Error al eliminar venta: ${error.message}`);
  }
};

/**
 * Obtener estadísticas de ventas (opcional, para dashboard futuro)
 */
export const getEstadisticasVentas = async () => {
  const { data, error } = await supabase
    .from('ventas')
    .select('total, estado_pago, fecha');

  if (error) {
    throw new Error(`Error al obtener estadísticas: ${error.message}`);
  }

  const ventas = data as VentaDB[];

  return {
    totalVentas: ventas.length,
    montoTotal: ventas.reduce((acc, v) => acc + v.total, 0),
    ventasPendientes: ventas.filter((v) => v.estado_pago === 'Pendiente').length,
    ventasPagadas: ventas.filter((v) => v.estado_pago === 'Pagado').length,
  };
};
