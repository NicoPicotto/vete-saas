import { Navigate, Outlet } from 'react-router-dom';
import { Isotipo } from '@/components/brand/Marca';
import { useSubscription } from '@/hooks/useSubscription';

export function SubscriptionGuard() {
  const { hasAccess, isLoading } = useSubscription();

  if (isLoading) {
    return (
      <div className='flex h-screen items-center justify-center gap-2 text-muted-foreground'>
        <Isotipo className='h-6 w-6 animate-pulse' />
        <span className='text-sm'>Cargando...</span>
      </div>
    );
  }

  if (!hasAccess) {
    return <Navigate to='/billing' replace />;
  }

  return <Outlet />;
}
