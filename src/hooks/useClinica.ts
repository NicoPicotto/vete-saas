import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Clinica, ClinicaFormData } from '@/lib/types';
import { getClinica, updateClinica, updateToursVistos } from '@/services/clinica.service';

export const clinicaKeys = {
  all: ['clinica'] as const,
};

/**
 * @param opciones.refetchOnWindowFocus volver a leer al regresar a la pestaña
 *   (ej. el formulario de venta, por si cambiaron los recargos en Configuración)
 */
export const useClinica = (opciones?: { refetchOnWindowFocus?: boolean }) => {
  return useQuery({
    queryKey: clinicaKeys.all,
    queryFn: getClinica,
    refetchOnWindowFocus: opciones?.refetchOnWindowFocus,
  });
};

export const useUpdateClinica = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: ClinicaFormData) => updateClinica(data),
    onSuccess: (updatedClinica) => {
      queryClient.setQueryData(clinicaKeys.all, updatedClinica);
      toast.success('Perfil de clínica actualizado');
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });
};

/**
 * Marcar una guía como vista. Actualiza el cache al instante (optimista) para que
 * dos guías encadenadas (ej. inicio → dashboard) no se pisen entre sí.
 */
export const useMarcarTourVisto = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (tourId: string) => {
      const actual = queryClient.getQueryData<Clinica>(clinicaKeys.all);
      const vistos = Array.from(new Set([...(actual?.toursVistos ?? []), tourId]));
      if (actual) queryClient.setQueryData<Clinica>(clinicaKeys.all, { ...actual, toursVistos: vistos });
      await updateToursVistos(vistos);
    },
    onError: () => {
      // No molestamos con un toast: en el peor caso la guía vuelve a aparecer.
      queryClient.invalidateQueries({ queryKey: clinicaKeys.all });
    },
  });
};
