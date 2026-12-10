// Contenido de las guías (tours) de la app.
// Cada paso apunta a un elemento con data-tour="..." en la vista. Si un paso no tiene `ancla`,
// se muestra centrado en pantalla. Los textos aceptan HTML simple (<em>, <strong>, <br>).
// Para editar textos no hace falta tocar la lógica (TourManager.tsx).

import { MARCA } from '@/lib/brand';

export type TourId =
  | 'inicio'
  | 'dashboard'
  | 'clientes'
  | 'mascotas'
  | 'productos'
  | 'ventas'
  | 'pagos'
  | 'turnos'
  | 'recordatorios'
  | 'mensajes-rapidos'
  | 'configuracion';

export interface PasoTour {
  /** Valor del atributo data-tour del elemento a resaltar. Sin ancla = popover centrado. */
  ancla?: string;
  titulo: string;
  texto: string;
  lado?: 'top' | 'right' | 'bottom' | 'left';
}

export interface Tour {
  pasos: PasoTour[];
  /**
   * Si el elemento de un paso no está visible (ej. sidebar cerrado en el celular):
   * true → se muestra igual, centrado; false → el paso se omite.
   */
  centrarSiNoHayAncla?: boolean;
}

export const TOURS: Record<TourId, Tour> = {
  inicio: {
    centrarSiNoHayAncla: true,
    pasos: [
      {
        titulo: `¡Bienvenido/a a ${MARCA.nombre}!`,
        texto:
          'En un minuto te mostramos para qué sirve cada sección. Podés cerrar la guía cuando quieras y volver a verla desde el botón <strong>?</strong> de arriba a la derecha.',
      },
      {
        ancla: 'nav-dashboard',
        lado: 'right',
        titulo: 'Dashboard',
        texto: 'Tu resumen del día: turnos de hoy, próximos recordatorios, cuánto te deben y cómo vienen las ventas.',
      },
      {
        ancla: 'nav-clientes',
        lado: 'right',
        titulo: 'Clientes',
        texto:
          'Los dueños de las mascotas. Cada ficha junta sus mascotas, lo que deben y sus recordatorios.<br><em>Ej: Laura Gómez, dueña de Firulais y Mishi.</em>',
      },
      {
        ancla: 'nav-mascotas',
        lado: 'right',
        titulo: 'Mascotas',
        texto:
          'La historia clínica de cada paciente: consultas con peso, temperatura y archivos (análisis, radiografías), vacunas y desparasitaciones.',
      },
      {
        ancla: 'nav-productos',
        lado: 'right',
        titulo: 'Productos',
        texto:
          'Tu inventario de petshop, farmacia y medicamentos. Te avisa cuando algo baja del stock ideal.<br><em>Ej: quedan 2 pipetas y lo ideal son 10 → hay que reponer.</em>',
      },
      {
        ancla: 'nav-ventas',
        lado: 'right',
        titulo: 'Ventas',
        texto:
          'Registrá lo que vendés: productos del inventario o ítems sueltos como <em>"Baño y corte"</em>. Descuenta el stock solo y, si no te pagan todo, lo anota como deuda.',
      },
      {
        ancla: 'nav-pagos',
        lado: 'right',
        titulo: 'Pagos',
        texto:
          'Quién te debe y cuánto. Registrá pagos parciales y copiá el estado de cuenta listo para mandar por WhatsApp.',
      },
      {
        ancla: 'nav-turnos',
        lado: 'right',
        titulo: 'Turnos',
        texto: 'La agenda de la clínica, por día, semana o mes. Desde un turno generás la consulta directamente.',
      },
      {
        ancla: 'nav-recordatorios',
        lado: 'right',
        titulo: 'Recordatorios',
        texto:
          'Para no olvidarte de llamar a nadie.<br><em>Ej: "Refuerzo antirrábica de Firulais" para dentro de 1 año.</em>',
      },
      {
        ancla: 'nav-mensajes-rapidos',
        lado: 'right',
        titulo: 'Mensajes rápidos',
        texto:
          'Los textos que mandás seguido, guardados para copiar y pegar en WhatsApp.<br><em>Ej: "¡Hola! A tu mascota le toca la vacuna anual. ¿Coordinamos un turno?"</em>',
      },
      {
        ancla: 'nav-configuracion',
        lado: 'right',
        titulo: 'Configuración',
        texto: 'Los datos de tu clínica, tu color de marca, tu alias para cobrar, los recargos por débito y crédito, y tu contraseña.',
      },
      {
        ancla: 'ayuda',
        lado: 'bottom',
        titulo: '¿Dudas?',
        texto:
          'Desde acá podés volver a ver esta guía o la de la sección en la que estés. La primera vez que entres a cada sección vas a ver una guía cortita. ¡A trabajar!',
      },
    ],
  },

  dashboard: {
    pasos: [
      {
        ancla: 'dash-metricas',
        titulo: 'Tus números de un vistazo',
        texto: 'Clientes y mascotas registrados, recordatorios pendientes y cuánto te deben en total.',
      },
      {
        ancla: 'dash-agenda',
        titulo: 'Lo de hoy',
        texto:
          'Los turnos del día y los próximos recordatorios. Ideal para mirar a primera hora.<br><em>Ej: "10:30 — Control de Luna".</em>',
      },
      {
        ancla: 'dash-graficos',
        lado: 'top',
        titulo: 'Cómo viene el negocio',
        texto: 'Ventas por mes, lo facturado contra lo cobrado y qué especies atendés más. Se arman solos con lo que cargás.',
      },
    ],
  },

  clientes: {
    pasos: [
      {
        ancla: 'clientes-nuevo',
        lado: 'left',
        titulo: 'Cargá un cliente',
        texto: 'Con nombre, apellido y teléfono alcanza. Después le agregás sus mascotas desde su ficha.',
      },
      {
        ancla: 'clientes-buscar',
        titulo: 'Encontralo rápido',
        texto: 'Buscá por nombre, apellido o teléfono.<br><em>Ej: "gomez laura" o "351 555".</em>',
      },
      {
        ancla: 'clientes-tabla',
        lado: 'top',
        titulo: 'La ficha del cliente',
        texto:
          'Entrá a un cliente para ver sus mascotas y lo que debe, y para registrarle pagos, recordatorios o una venta.',
      },
    ],
  },

  mascotas: {
    pasos: [
      {
        ancla: 'mascotas-buscar',
        titulo: 'Todos tus pacientes',
        texto:
          'Buscá por nombre de la mascota o del dueño. Las mascotas nuevas se agregan desde la ficha de su dueño, en <strong>Clientes</strong>.',
      },
      {
        ancla: 'mascotas-tabla',
        lado: 'top',
        titulo: 'La historia clínica',
        texto:
          'Abrí una mascota para cargar consultas (con fecha, hora, peso, temperatura y un archivo como un análisis), vacunas y desparasitaciones. Desde una consulta podés dejar programado un recordatorio.',
      },
    ],
  },

  productos: {
    pasos: [
      {
        ancla: 'productos-nuevo',
        lado: 'left',
        titulo: 'Tu inventario',
        texto:
          'Cargá alimentos, farmacia y medicamentos con su precio y stock. Acepta decimales.<br><em>Ej: 250,5 ml de un inyectable que vendés fraccionado.</em>',
      },
      {
        ancla: 'productos-buscar',
        titulo: 'Buscar',
        texto: 'Por nombre o por código (SKU).',
      },
      {
        ancla: 'productos-tabla',
        lado: 'top',
        titulo: 'Stock ideal',
        texto:
          'Si un producto baja de su stock ideal queda marcado para reponer. El stock se descuenta solo con cada venta y vuelve si anulás la venta.',
      },
    ],
  },

  ventas: {
    pasos: [
      {
        ancla: 'ventas-nueva',
        lado: 'left',
        titulo: 'Registrar una venta',
        texto:
          'Sumá productos del inventario o ítems sueltos (<em>"Baño y corte"</em>), elegí el método de pago y aplicá un descuento si querés. Los recargos por débito y crédito los definís vos en Configuración. Si el cliente no paga todo, queda como deuda.',
      },
      {
        ancla: 'ventas-buscar',
        titulo: 'Buscar',
        texto: 'Encontrá ventas por cliente.',
      },
      {
        ancla: 'ventas-tabla',
        lado: 'top',
        titulo: 'Cobrar después',
        texto: 'Las ventas impagas tienen un botón para registrar el pago cuando el cliente vuelve.',
      },
    ],
  },

  pagos: {
    pasos: [
      {
        ancla: 'pagos-tabs',
        titulo: 'Quién te debe',
        texto:
          'En <strong>Clientes con saldo</strong> ves a cada deudor con su total; en <strong>Todos los pagos</strong>, cada ítem por separado.',
      },
      {
        ancla: 'pagos-buscar',
        titulo: 'Buscar',
        texto: 'Por nombre, apellido o teléfono del cliente.',
      },
      {
        ancla: 'pagos-saldos',
        lado: 'top',
        titulo: 'Cobrar y avisar',
        texto:
          'Registrá pagos parciales (<em>debe $20.000 y deja $5.000</em>) y usá <strong>Copiar estado de cuenta</strong> para pegar el detalle en WhatsApp, con tu alias si lo configuraste.',
      },
    ],
  },

  turnos: {
    pasos: [
      {
        ancla: 'turnos-nuevo',
        lado: 'left',
        titulo: 'Agendá un turno',
        texto: 'Elegí cliente, mascota y horario. Si el horario ya está ocupado, te avisa.',
      },
      {
        ancla: 'turnos-vistas',
        titulo: 'Día, semana o mes',
        texto:
          'Cambiá de vista según lo que necesites. Desde cada turno podés generar la consulta en la historia clínica y queda marcado como completado.',
      },
    ],
  },

  recordatorios: {
    pasos: [
      {
        titulo: '¿Para qué sirven los recordatorios?',
        texto:
          'Para no olvidarte de contactar a nadie.<br><em>Ej: "Refuerzo antirrábica de Firulais" dentro de 1 año, o "Control post-cirugía de Luna" en 10 días.</em><br>Los creás desde una consulta o desde la ficha del cliente.',
      },
      {
        ancla: 'recordatorios-tabs',
        titulo: 'Lo que viene',
        texto:
          'Mirá los de los próximos 7 o 30 días, marcalos como completados o reprogramalos si el dueño pide otra fecha.',
      },
    ],
  },

  'mensajes-rapidos': {
    pasos: [
      {
        titulo: 'Mensajes rápidos',
        texto:
          'Son los textos que mandás seguido, guardados para no escribirlos cada vez. Los copiás con un click y los pegás en WhatsApp.',
      },
      {
        ancla: 'mensajes-nuevo',
        lado: 'left',
        titulo: 'Creá tu primera plantilla',
        texto:
          'Ej: título <em>"Recordatorio de vacuna"</em> y texto <em>"¡Hola! Te escribimos de la veterinaria: a tu mascota le toca la vacuna anual. ¿Coordinamos un turno?"</em><br>Otras ideas: horarios de atención, cuidados post-cirugía, alias para transferir.',
      },
      {
        ancla: 'mensajes-buscar',
        titulo: 'Buscar',
        texto: 'Cuando tengas varios, encontralos por título o por contenido.',
      },
      {
        ancla: 'mensajes-lista',
        lado: 'top',
        titulo: 'Copiar y pegar',
        texto: 'Cada mensaje tiene un botón para copiarlo. Lo pegás en el chat y, si querés, le cambiás el nombre de la mascota.',
      },
    ],
  },

  configuracion: {
    pasos: [
      {
        ancla: 'config-marca',
        titulo: 'Tu color',
        texto: 'Elegí el color de tu marca: se aplica en botones, pestañas y gráficos.',
      },
      {
        ancla: 'config-cobro',
        titulo: 'Datos de cobro',
        texto: 'Si cargás tu alias o CBU, se agrega solo al final de cada estado de cuenta que mandes por WhatsApp.',
      },
      {
        ancla: 'config-recargos',
        titulo: 'Recargos',
        texto:
          'Vienen en 5% para débito y 20% para crédito. Cambialos por los que cobrás vos, o poné 0 si no cobrás recargo. Se aplican a las ventas nuevas.',
      },
      {
        ancla: 'config-seguridad',
        lado: 'top',
        titulo: 'Tu contraseña',
        texto: 'Cambiala cuando quieras desde acá.',
      },
    ],
  },
};

/** Tour que corresponde a cada ruta (las pantallas de detalle no tienen tour propio) */
export function tourDeRuta(pathname: string): TourId | null {
  const mapa: Record<string, TourId> = {
    '/': 'dashboard',
    '/clientes': 'clientes',
    '/mascotas': 'mascotas',
    '/productos': 'productos',
    '/ventas': 'ventas',
    '/pagos': 'pagos',
    '/turnos': 'turnos',
    '/recordatorios': 'recordatorios',
    '/mensajes-rapidos': 'mensajes-rapidos',
    '/configuracion': 'configuracion',
  };
  return mapa[pathname] ?? null;
}
