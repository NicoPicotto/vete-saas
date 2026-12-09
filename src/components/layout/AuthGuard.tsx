import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Isotipo } from '@/components/brand/Marca';

export function AuthGuard() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className='flex h-screen items-center justify-center gap-2 text-muted-foreground'>
        <Isotipo className='h-6 w-6 animate-pulse' />
        <span className='text-sm'>Cargando...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to='/login' replace />;
  }

  return <Outlet />;
}
