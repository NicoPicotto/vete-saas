import { supabase, getUserId } from '@/lib/supabase';
import type { Clinica, ClinicaFormData } from '@/lib/types';

interface ClinicaDB {
  id: string;
  nombre: string | null;
  direccion: string | null;
  telefono: string | null;
  color_primario: string | null;
  alias_transferencia: string | null;
  titular_transferencia: string | null;
  recargo_debito: number;
  recargo_credito: number;
  tours_vistos: string[] | null;
  onboarding_completado: boolean;
}

const dbToClinica = (db: ClinicaDB): Clinica => ({
  id: db.id,
  nombre: db.nombre || undefined,
  direccion: db.direccion || undefined,
  telefono: db.telefono || undefined,
  colorPrimario: db.color_primario || undefined,
  aliasTransferencia: db.alias_transferencia || undefined,
  titularTransferencia: db.titular_transferencia || undefined,
  recargoDebito: Number(db.recargo_debito ?? 0),
  recargoCredito: Number(db.recargo_credito ?? 0),
  toursVistos: db.tours_vistos ?? [],
  onboardingCompletado: db.onboarding_completado,
});

/**
 * Obtener el perfil de la clínica del usuario autenticado.
 */
export const getClinica = async (): Promise<Clinica> => {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from('clinicas')
    .select('*')
    .eq('id', userId)
    .single();

  if (error) {
    throw new Error(`Error al obtener perfil de clínica: ${error.message}`);
  }

  return dbToClinica(data as ClinicaDB);
};

/**
 * Actualizar el perfil de la clínica.
 * Si es el primer guardado (onboarding), marca onboarding_completado = true.
 */
export const updateClinica = async (formData: ClinicaFormData): Promise<Clinica> => {
  const userId = await getUserId();

  const { data, error } = await supabase
    .from('clinicas')
    .update({
      nombre: formData.nombre || null,
      direccion: formData.direccion || null,
      telefono: formData.telefono || null,
      color_primario: formData.colorPrimario || null,
      alias_transferencia: formData.aliasTransferencia || null,
      titular_transferencia: formData.titularTransferencia || null,
      recargo_debito: formData.recargoDebito,
      recargo_credito: formData.recargoCredito,
      onboarding_completado: true,
    })
    .eq('id', userId)
    .select()
    .single();

  if (error) {
    throw new Error(`Error al actualizar perfil de clínica: ${error.message}`);
  }

  return dbToClinica(data as ClinicaDB);
};

/**
 * Guardar la lista de guías (tours) que la clínica ya vio.
 * Se guarda en la base (no en el navegador) para que no reaparezcan en otro dispositivo.
 */
export const updateToursVistos = async (toursVistos: string[]): Promise<void> => {
  const userId = await getUserId();

  const { error } = await supabase
    .from('clinicas')
    .update({ tours_vistos: toursVistos })
    .eq('id', userId);

  if (error) {
    throw new Error(`Error al guardar el progreso de la guía: ${error.message}`);
  }
};
