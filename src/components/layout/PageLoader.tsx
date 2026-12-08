import { PawPrint } from 'lucide-react';

/** Indicador mientras se descarga una sección (rutas con carga diferida) */
export function PageLoader() {
  return (
    <div className='flex h-64 items-center justify-center gap-2 text-muted-foreground'>
      <PawPrint className='h-5 w-5 animate-pulse' />
      <span className='text-sm'>Cargando...</span>
    </div>
  );
}
