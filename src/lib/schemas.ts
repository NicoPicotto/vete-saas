// ============================================
// ZOD SCHEMAS PARA VALIDACIÓN DE FORMULARIOS
// ============================================

import { z } from 'zod';

// ============================================
// CLIENTE SCHEMA
// ============================================

export const clienteSchema = z.object({
  nombre: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(50, 'El nombre no puede exceder 50 caracteres'),
  apellido: z
    .string()
    .min(2, 'El apellido debe tener al menos 2 caracteres')
    .max(50, 'El apellido no puede exceder 50 caracteres'),
  telefono: z
    .string()
    .min(8, 'El teléfono debe tener al menos 8 caracteres')
    .max(20, 'El teléfono no puede exceder 20 caracteres'),
  email: z
    .string()
    .email('Email inválido')
    .optional()
    .or(z.literal('')),
  direccion: z
    .string()
    .max(200, 'La dirección no puede exceder 200 caracteres')
    .optional()
    .or(z.literal('')),
  dniCuit: z
    .string()
    .max(15, 'El DNI/CUIT no puede exceder 15 caracteres')
    .optional()
    .or(z.literal('')),
});

export type ClienteFormValues = z.infer<typeof clienteSchema>;

// ============================================
// MASCOTA SCHEMA
// ============================================

export const mascotaSchema = z.object({
  nombre: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(50, 'El nombre no puede exceder 50 caracteres'),
  especie: z.enum(['Perro', 'Gato', 'Exótico', 'Ave', 'Roedor', 'Reptil', 'Otro']),
  raza: z
    .string()
    .min(2, 'La raza debe tener al menos 2 caracteres')
    .max(50, 'La raza no puede exceder 50 caracteres'),
  fechaNacimiento: z.date().optional(),
  sexo: z.enum(['Macho', 'Hembra']),
  estado: z.enum(['Activo', 'Fallecido']),
  otrasCaracteristicas: z
    .string()
    .max(500, 'Las características no pueden exceder 500 caracteres')
    .optional()
    .or(z.literal('')),
});

export type MascotaFormValues = z.infer<typeof mascotaSchema>;

// ============================================
// VACUNACION SCHEMA
// ============================================

export const vacunacionSchema = z.object({
  fecha: z.date(),
  tipoVacuna: z
    .string()
    .min(2, 'El tipo de vacuna debe tener al menos 2 caracteres')
    .max(200, 'El tipo de vacuna no puede exceder 200 caracteres'),
  notas: z
    .string()
    .max(500, 'Las notas no pueden exceder 500 caracteres')
    .optional()
    .or(z.literal('')),
});

export type VacunacionFormValues = z.infer<typeof vacunacionSchema>;

// ============================================
// DESPARASITACION SCHEMA
// ============================================

export const desparasitacionSchema = z.object({
  fecha: z.date(),
  tipoDesparasitacion: z
    .string()
    .min(2, 'El tipo de desparasitación debe tener al menos 2 caracteres')
    .max(200, 'El tipo de desparasitación no puede exceder 200 caracteres'),
  notas: z
    .string()
    .max(500, 'Las notas no pueden exceder 500 caracteres')
    .optional()
    .or(z.literal('')),
});

export type DesparasitacionFormValues = z.infer<typeof desparasitacionSchema>;

// ============================================
// HISTORIA CLINICA SCHEMA
// ============================================

export const historiaClinicaSchema = z.object({
  fecha: z.date(),
  hora: z.string().min(1, 'Debes ingresar la hora de la consulta'),
  motivoConsulta: z
    .string()
    .min(3, 'El motivo debe tener al menos 3 caracteres'),
  peso: z
    .number()
    .positive('El peso debe ser positivo')
    .max(1000, 'El peso parece excesivo')
    .optional()
    .or(z.nan().transform(() => undefined)), // Convierte NaN a undefined
  temperatura: z
    .number()
    .min(30, 'La temperatura parece muy baja')
    .max(45, 'La temperatura parece muy alta')
    .optional()
    .or(z.nan().transform(() => undefined)), // Convierte NaN a undefined
  vacunasAplicadas: z.array(z.string()).optional(),
  notas: z
    .string()
    .max(2000, 'Las notas no pueden exceder 2000 caracteres')
    .optional()
    .or(z.literal('')),
  veterinario: z
    .string()
    .max(100, 'El nombre del veterinario no puede exceder 100 caracteres')
    .optional()
    .or(z.literal('')),
});

export type HistoriaClinicaFormValues = z.infer<typeof historiaClinicaSchema>;

// ============================================
// ITEM PAGO SCHEMA
// ============================================

export const itemPagoSchema = z.object({
  clienteId: z.string().min(1, 'Debes seleccionar un cliente'),
  descripcion: z
    .string()
    .min(3, 'La descripción debe tener al menos 3 caracteres')
    .max(500, 'La descripción no puede exceder 500 caracteres'),
  monto: z
    .number()
    .positive('El monto debe ser positivo')
    .max(999999999, 'El monto es excesivo'),
  fecha: z.date(),
  entregaInicial: z
    .number()
    .min(0, 'La entrega no puede ser negativa')
    .max(999999999, 'El monto es excesivo')
    .optional(),
});

export type ItemPagoFormValues = z.infer<typeof itemPagoSchema>;

// ============================================
// PAGO PARCIAL SCHEMA
// ============================================

export const pagoParcialSchema = z.object({
  monto: z
    .number()
    .positive('El monto debe ser positivo')
    .max(999999999, 'El monto es excesivo'),
  fecha: z.date(),
  notas: z
    .string()
    .max(500, 'Las notas no pueden exceder 500 caracteres')
    .optional()
    .or(z.literal('')),
});

export type PagoParcialFormValues = z.infer<typeof pagoParcialSchema>;

// ============================================
// RECORDATORIO SCHEMA
// ============================================

export const recordatorioSchema = z.object({
  mascotaId: z.string().min(1, 'Debes seleccionar una mascota'),
  titulo: z
    .string()
    .min(3, 'El título debe tener al menos 3 caracteres')
    .max(200, 'El título no puede exceder 200 caracteres'),
  descripcion: z
    .string()
    .max(1000, 'La descripción no puede exceder 1000 caracteres')
    .optional()
    .or(z.literal('')),
  fechaRecordatorio: z.date(),
});

export type RecordatorioFormValues = z.infer<typeof recordatorioSchema>;

// Schema para reprogramación
export const reprogramarRecordatorioSchema = z.object({
  fechaRecordatorio: z.date(),
  notasReprogramacion: z
    .string()
    .max(500, 'Las notas no pueden exceder 500 caracteres')
    .optional()
    .or(z.literal('')),
});

export type ReprogramarRecordatorioFormValues = z.infer<typeof reprogramarRecordatorioSchema>;

// ============================================
// PRODUCTO SCHEMA
// ============================================

export const productoSchema = z.object({
  nombre: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(200, 'El nombre no puede exceder 200 caracteres'),
  categoria: z.enum(['PetShop', 'Farmacia', 'Medicina']),
  sku: z
    .string()
    .max(50, 'El SKU no puede exceder 50 caracteres')
    .optional()
    .or(z.literal('')),
  precioCosto: z
    .number()
    .min(0, 'El precio de costo no puede ser negativo')
    .max(999999999, 'El precio es excesivo')
    .optional()
    .or(z.nan().transform(() => undefined)), // Campo vacío → undefined
  precioVenta: z
    .number()
    .positive('El precio de venta debe ser positivo')
    .max(999999999, 'El precio es excesivo'),
  cantidadExistente: z
    .number()
    .min(0, 'La cantidad no puede ser negativa')
    .max(999999, 'La cantidad es excesiva'),
  cantidadIdeal: z
    .number()
    .min(0, 'La cantidad no puede ser negativa')
    .max(999999, 'La cantidad es excesiva'),
  notas: z
    .string()
    .max(1000, 'Las notas no pueden exceder 1000 caracteres')
    .optional()
    .or(z.literal('')),
});

export type ProductoFormValues = z.infer<typeof productoSchema>;

// ============================================
// VENTA SCHEMA
// ============================================

export const ventaItemInputSchema = z.object({
  productoId: z.string().optional(), // Opcional: ausente en ítems en blanco
  nombre: z.string().optional(), // Solo para ítems en blanco
  cantidad: z
    .number()
    //.int('Debe ser un número entero')
    .positive('La cantidad debe ser positiva')
    .max(999999, 'La cantidad es excesiva'),
  precioUnitario: z
    .number()
    .min(0, 'El precio no puede ser negativo')
    .max(999999999, 'El precio es excesivo'),
});

export const ventaSchema = z.object({
  clienteId: z.string().optional().or(z.literal('')), // Cliente opcional para ventas al paso
  fecha: z.date(),
  metodoPago: z.enum(['Contado', 'Débito', 'Crédito']), // Método de pago con recargos
  notas: z
    .string()
    .max(1000, 'Las notas no pueden exceder 1000 caracteres')
    .optional()
    .or(z.literal('')),
  items: z
    .array(ventaItemInputSchema)
    .min(1, 'Debes agregar al menos un producto a la venta'),
  pagoCompleto: z.boolean().optional(), // Si está marcado, se paga el 100% al crear
  descuento: z.number().min(0).optional(), // Monto de descuento calculado
});

export type VentaFormValues = z.infer<typeof ventaSchema>;

// ============================================
// TURNO SCHEMA
// ============================================

export const turnoSchema = z.object({
  clienteId: z.string().min(1, 'Debes seleccionar un cliente'),
  mascotaId: z.string().optional().or(z.literal('')),
  fecha: z.string().min(1, 'Debes seleccionar una fecha'), // YYYY-MM-DD
  hora: z.string().min(1, 'Debes seleccionar una hora'), // HH:MM
  tipo: z.enum(['Consulta', 'Control']),
  notas: z
    .string()
    .max(1000, 'Las notas no pueden exceder 1000 caracteres')
    .optional()
    .or(z.literal('')),
  estado: z.enum(['Pendiente', 'Confirmado', 'Cancelado', 'Completado', 'No se presentó']),
});

export type TurnoFormValues = z.infer<typeof turnoSchema>;

// ============================================
// CLINICA SCHEMA
// ============================================

const hexColor = z
  .string()
  .regex(/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/, 'Debe ser un color HEX válido (ej: #3B82F6)')
  .optional()
  .or(z.literal(''));

/** Recargo por método de pago: 0 a 100 (admite decimales, ej. 3,5) */
const porcentajeRecargo = z
  .number({ error: 'Ingresá un porcentaje (0 si no cobrás recargo)' })
  .min(0, 'No puede ser negativo')
  .max(100, 'No puede ser mayor a 100%');

export const clinicaSchema = z.object({
  nombre: z
    .string()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(100, 'El nombre no puede exceder 100 caracteres'),
  telefono: z
    .string()
    .max(20, 'El teléfono no puede exceder 20 caracteres')
    .optional()
    .or(z.literal('')),
  direccion: z
    .string()
    .max(200, 'La dirección no puede exceder 200 caracteres')
    .optional()
    .or(z.literal('')),
  colorPrimario: hexColor,
  aliasTransferencia: z
    .string()
    .max(100, 'El alias no puede exceder 100 caracteres')
    .optional()
    .or(z.literal('')),
  titularTransferencia: z
    .string()
    .max(100, 'El titular no puede exceder 100 caracteres')
    .optional()
    .or(z.literal('')),
  recargoDebito: porcentajeRecargo,
  recargoCredito: porcentajeRecargo,
});

export type ClinicaFormValues = z.infer<typeof clinicaSchema>;

// ============================================
// MENSAJE RÁPIDO SCHEMA
// ============================================

export const mensajeRapidoSchema = z.object({
  titulo: z
    .string()
    .min(1, 'El título es requerido')
    .max(100, 'El título no puede exceder 100 caracteres'),
  contenido: z
    .string()
    .min(1, 'El contenido es requerido')
    .max(2000, 'El contenido no puede exceder 2000 caracteres'),
});

export type MensajeRapidoFormValues = z.infer<typeof mensajeRapidoSchema>;

// ============================================
// CAMBIAR CONTRASEÑA (Configuración)
// ============================================

export const cambiarPasswordSchema = z
  .object({
    password: z.string().min(6, 'La contraseña debe tener al menos 6 caracteres'),
    confirmar: z.string(),
  })
  .refine((d) => d.password === d.confirmar, {
    message: 'Las contraseñas no coinciden',
    path: ['confirmar'],
  });

export type CambiarPasswordFormValues = z.infer<typeof cambiarPasswordSchema>;
