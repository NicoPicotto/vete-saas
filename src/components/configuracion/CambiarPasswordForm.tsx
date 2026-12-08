import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { cambiarPasswordSchema, type CambiarPasswordFormValues } from '@/lib/schemas';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function CambiarPasswordForm() {
  const { user, updatePassword } = useAuth();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CambiarPasswordFormValues>({
    resolver: zodResolver(cambiarPasswordSchema),
    defaultValues: { password: '', confirmar: '' },
  });

  async function onSubmit({ password }: CambiarPasswordFormValues) {
    const { error } = await updatePassword(password);
    if (error) {
      toast.error(
        error.message.includes('different from the old')
          ? 'La nueva contraseña tiene que ser distinta de la actual'
          : `No se pudo cambiar la contraseña: ${error.message}`,
      );
      return;
    }
    toast.success('Contraseña actualizada');
    reset();
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className='space-y-4'>
      <div className='space-y-1'>
        <h3 className='text-sm font-medium text-muted-foreground uppercase tracking-wide'>Seguridad</h3>
        <p className='text-sm text-muted-foreground'>
          Cuenta: <span className='font-medium text-foreground'>{user?.email}</span>
        </p>
      </div>

      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        <div className='space-y-2'>
          <Label htmlFor='password'>Nueva contraseña</Label>
          <Input id='password' type='password' autoComplete='new-password' {...register('password')} />
          {errors.password && <p className='text-sm text-destructive'>{errors.password.message}</p>}
        </div>
        <div className='space-y-2'>
          <Label htmlFor='confirmar'>Repetir contraseña</Label>
          <Input id='confirmar' type='password' autoComplete='new-password' {...register('confirmar')} />
          {errors.confirmar && <p className='text-sm text-destructive'>{errors.confirmar.message}</p>}
        </div>
      </div>

      <Button type='submit' variant='outline' disabled={isSubmitting}>
        {isSubmitting ? 'Guardando...' : 'Cambiar contraseña'}
      </Button>
    </form>
  );
}
