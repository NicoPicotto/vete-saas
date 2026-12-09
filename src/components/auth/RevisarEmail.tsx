import { useEffect, useState } from 'react';
import { MailCheck } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

const ESPERA_REENVIO_S = 60;

interface RevisarEmailProps {
  email: string;
  /** Texto del encabezado: después de registrarse o al intentar entrar sin confirmar */
  motivo: 'registro' | 'sin-confirmar';
  onVolver: () => void;
  textoVolver: string;
}

/**
 * Pantalla "Revisá tu email": se muestra después del registro (la cuenta queda pendiente
 * hasta confirmar el email) o al intentar iniciar sesión sin haber confirmado.
 */
export function RevisarEmail({ email, motivo, onVolver, textoVolver }: RevisarEmailProps) {
  const { resendConfirmation } = useAuth();
  const [segundos, setSegundos] = useState(motivo === 'registro' ? ESPERA_REENVIO_S : 0);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (segundos <= 0) return;
    const id = setTimeout(() => setSegundos((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [segundos]);

  async function reenviar() {
    setEnviando(true);
    const { error } = await resendConfirmation(email);
    setEnviando(false);
    if (error) {
      toast.error('No pudimos reenviar el email. Probá de nuevo en un minuto.');
      return;
    }
    toast.success('Te reenviamos el email de confirmación');
    setSegundos(ESPERA_REENVIO_S);
  }

  return (
    <Card>
      <CardHeader className='items-center text-center'>
        <MailCheck className='h-10 w-10 text-primary' />
        <CardTitle>{motivo === 'registro' ? '¡Ya casi! Revisá tu email' : 'Falta confirmar tu email'}</CardTitle>
        <CardDescription>
          {motivo === 'registro'
            ? 'Te enviamos un enlace para activar tu cuenta a:'
            : 'Para entrar, primero confirmá tu cuenta con el enlace que te enviamos a:'}
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4 text-center'>
        <p className='font-medium break-all'>{email}</p>
        <p className='text-sm text-muted-foreground'>
          Abrí el email y tocá <strong>“Confirmar mi email”</strong>. Si no lo ves en unos minutos,
          revisá la carpeta de spam o promociones.
        </p>

        <Button variant='outline' className='w-full' onClick={reenviar} disabled={enviando || segundos > 0}>
          {enviando
            ? 'Reenviando...'
            : segundos > 0
              ? `Reenviar email (${segundos} s)`
              : 'Reenviar email'}
        </Button>

        <button
          type='button'
          onClick={onVolver}
          className='text-sm text-muted-foreground underline-offset-4 hover:underline'
        >
          {textoVolver}
        </button>
      </CardContent>
    </Card>
  );
}
