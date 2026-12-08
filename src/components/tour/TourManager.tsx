import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { CircleHelp, Compass, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useClinica, useMarcarTourVisto } from '@/hooks/useClinica';
import { useSubscription } from '@/hooks/useSubscription';
import { tourDeRuta, TOURS, type TourId } from './tours';
import { anclasListas, cerrarTourActivo, iniciarTour } from './driverTour';

const DEMORA_INICIAL_MS = 700;   // deja que la vista termine de pintarse
const REINTENTO_MS = 400;        // mientras los datos de la vista cargan
const MAX_REINTENTOS = 15;       // ~6 s; si no aparece nada, se intenta en la próxima visita

/**
 * Lanza automáticamente las guías que la clínica todavía no vio:
 *  - "inicio" (recorrido general) la primera vez que entra al Dashboard
 *  - la guía de cada sección la primera vez que entra a esa sección
 * Al terminar (o cerrar) una guía se marca como vista; eso actualiza la clínica y,
 * si hay otra pendiente en la misma pantalla (inicio → dashboard), este efecto la lanza.
 */
export function TourManager() {
  const { pathname } = useLocation();
  const { data: clinica } = useClinica();
  const { hasAccess } = useSubscription();
  const { mutate: marcarVisto } = useMarcarTourVisto();

  const listo = !!clinica?.onboardingCompletado && hasAccess;
  const vistos = clinica?.toursVistos;
  const vistosKey = vistos?.join(',');

  // Cambiar de pantalla cierra la guía en curso (sin marcarla como vista)
  useEffect(() => () => cerrarTourActivo(), [pathname]);

  useEffect(() => {
    if (!listo || !vistos) return;

    const tourVista = tourDeRuta(pathname);
    let pendiente: TourId | null = null;
    if (pathname === '/' && !vistos.includes('inicio')) pendiente = 'inicio';
    else if (tourVista && !vistos.includes(tourVista)) pendiente = tourVista;
    if (!pendiente) return;

    const id = pendiente;
    let intentos = 0;
    let timer: ReturnType<typeof setTimeout>;

    const intentar = () => {
      if (!anclasListas(id) && intentos++ < MAX_REINTENTOS) {
        timer = setTimeout(intentar, REINTENTO_MS);
        return;
      }
      iniciarTour(id, () => marcarVisto(id));
    };
    timer = setTimeout(intentar, DEMORA_INICIAL_MS);

    return () => clearTimeout(timer);
    // vistosKey cambia cuando se marca una guía → permite encadenar inicio → dashboard
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, listo, vistosKey, marcarVisto]);

  return null;
}

/** Botón "?" del header: repetir la guía de la sección actual o el recorrido general */
export function AyudaButton() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const tourVista = tourDeRuta(pathname);

  const lanzar = (id: TourId) => {
    setOpen(false);
    cerrarTourActivo();
    // Esperar a que se cierre el popover antes de resaltar elementos
    setTimeout(() => iniciarTour(id), 150);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant='ghost' size='icon' aria-label='Ayuda' data-tour='ayuda'>
          <CircleHelp className='h-5 w-5' />
        </Button>
      </PopoverTrigger>
      <PopoverContent align='end' className='w-64 p-2'>
        <p className='px-2 pb-2 pt-1 text-xs font-medium text-muted-foreground'>Guías</p>
        <Button
          variant='ghost'
          className='w-full justify-start'
          disabled={!tourVista}
          onClick={() => tourVista && lanzar(tourVista)}
        >
          <MapPin className='mr-2 h-4 w-4' />
          {tourVista ? 'Guía de esta sección' : 'Esta sección no tiene guía'}
        </Button>
        <Button variant='ghost' className='w-full justify-start' onClick={() => lanzar('inicio')}>
          <Compass className='mr-2 h-4 w-4' />
          Recorrido general ({TOURS.inicio.pasos.length} pasos)
        </Button>
      </PopoverContent>
    </Popover>
  );
}
