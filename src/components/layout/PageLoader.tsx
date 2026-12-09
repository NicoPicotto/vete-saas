import { Isotipo } from '@/components/brand/Marca';

/** Indicador mientras se descarga una sección (rutas con carga diferida) */
export function PageLoader() {
  return (
    <div className='flex h-64 items-center justify-center gap-2 text-muted-foreground'>
      <Isotipo className='h-6 w-6 animate-pulse' />
      <span className='text-sm'>Cargando...</span>
    </div>
  );
}
