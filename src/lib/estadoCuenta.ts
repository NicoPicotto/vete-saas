// Genera el texto del estado de cuenta para WhatsApp.
// No usa alias `@/` y formatea con zona horaria explícita para poder reutilizarse
// desde código de servidor (ej. un futuro servidor MCP), donde la hora "local" es UTC.

const TIMEZONE = 'America/Argentina/Buenos_Aires';

const formatoFechaLarga = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: TIMEZONE,
});

const formatoFechaCorta = new Intl.DateTimeFormat('es-AR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: TIMEZONE,
});

const formatearMonto = (monto: number) => Math.round(monto).toLocaleString('es-AR');

export interface ItemEstadoCuenta {
  descripcion: string;
  fecha: Date;
  monto: number;
  montoPagado: number;
}

export interface ClienteEstadoCuenta {
  nombre: string;
  apellido: string;
  saldoPendiente: number;
}

// Datos de cobro de la clínica (se configuran en Configuración). Si no hay alias, se omite la línea.
export interface DatosCobroClinica {
  alias?: string;
  titular?: string;
}

const lineaTransferencia = (datos?: DatosCobroClinica): string => {
  const alias = datos?.alias?.trim();
  if (!alias) return '';
  const titular = datos?.titular?.trim();
  return `\n\nSi querés transferir, te paso el alias: ${alias}${titular ? ` a nombre de ${titular}` : ''}`;
};

export const generarTextoEstadoCuenta = (
  cliente: ClienteEstadoCuenta,
  itemsPendientes: ItemEstadoCuenta[],
  datosCobro?: DatosCobroClinica,
  hoy: Date = new Date()
): string => {
  const lineasItems = itemsPendientes
    .map((item) => {
      const pendiente = item.monto - item.montoPagado;
      const fecha = formatoFechaCorta.format(item.fecha);
      const pagado = item.montoPagado > 0 ? `\n   ✅ Pagado: $${formatearMonto(item.montoPagado)}` : '';
      return `• ${item.descripcion}\n   📅 Fecha: ${fecha} | Total: $${formatearMonto(item.monto)}${pagado}\n   ⏳ Pendiente: $${formatearMonto(pendiente)}`;
    })
    .join('\n\n');

  return `*Estado de Cuenta — ${cliente.nombre} ${cliente.apellido}*\n📅 ${formatoFechaLarga.format(hoy)}\n\n${lineasItems}\n\n━━━━━━━━━━━━━━━\n💰 *TOTAL ADEUDADO: $${formatearMonto(cliente.saldoPendiente)}*${lineaTransferencia(datosCobro)}`;
};
