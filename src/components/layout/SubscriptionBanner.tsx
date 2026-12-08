import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AlarmClock, X } from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { useSubscription } from '@/hooks/useSubscription';

// Días antes del vencimiento en que empieza a mostrarse el aviso
const DIAS_AVISO_TRIAL = 5;
const DIAS_AVISO_PLAN = 7;

// El aviso se puede cerrar, pero vuelve al día siguiente (MercadoPago no renueva solo)
const claveCerrado = () => `aviso-vencimiento-cerrado:${new Date().toDateString()}`;

function leerCerrado(): boolean {
  try {
    return localStorage.getItem(claveCerrado()) === '1';
  } catch {
    return false;
  }
}

export function SubscriptionBanner() {
  const { pathname } = useLocation();
  const { subscription, hasAccess, accesoHasta, diasParaVencer } = useSubscription();
  const [cerrado, setCerrado] = useState(leerCerrado);

  if (!hasAccess || !subscription || !accesoHasta || diasParaVencer === null) return null;
  if (cerrado || pathname === '/billing') return null;

  const esTrial = subscription.status === 'trial';
  const umbral = esTrial ? DIAS_AVISO_TRIAL : DIAS_AVISO_PLAN;
  if (diasParaVencer > umbral) return null;

  const cuando =
    diasParaVencer <= 1
      ? 'mañana'
      : `en ${diasParaVencer} días (${format(accesoHasta, "d 'de' MMMM", { locale: es })})`;

  const mensaje = esTrial
    ? `Tu prueba gratuita termina ${cuando}. Elegí un plan para seguir sin interrupciones: los días de prueba que te queden se suman.`
    : `Tu plan vence ${cuando}. Podés renovarlo ahora: los días que te quedan no se pierden.`;

  const cerrar = () => {
    try {
      localStorage.setItem(claveCerrado(), '1');
    } catch {
      // sin almacenamiento: se cierra sólo por esta sesión
    }
    setCerrado(true);
  };

  const urgente = diasParaVencer <= 2;

  return (
    <div
      role='status'
      className={`flex items-center gap-3 border-b px-4 py-2 text-sm ${
        urgente ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-foreground'
      }`}
    >
      <AlarmClock className='h-4 w-4 shrink-0' />
      <p className='flex-1'>{mensaje}</p>
      <Button asChild size='sm' variant={urgente ? 'destructive' : 'default'}>
        <Link to='/billing'>{esTrial ? 'Ver planes' : 'Renovar'}</Link>
      </Button>
      <Button size='icon' variant='ghost' className='h-7 w-7' onClick={cerrar} aria-label='Cerrar aviso'>
        <X className='h-4 w-4' />
      </Button>
    </div>
  );
}
