import { lazy, Suspense, type ComponentType } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import AppLayout from '@/components/layout/AppLayout';
import { AuthGuard } from '@/components/layout/AuthGuard';
import { SubscriptionGuard } from '@/components/layout/SubscriptionGuard';
import { PageLoader } from '@/components/layout/PageLoader';
// Las pantallas de auth se cargan de entrada: son lo primero que ve el usuario.
import LoginView from '@/views/AuthView/LoginView';
import RecuperarPasswordView from '@/views/AuthView/RecuperarPasswordView';
import NuevaPasswordView from '@/views/AuthView/NuevaPasswordView';
import RegisterView from '@/views/AuthView/RegisterView';

// El resto se descarga recién cuando se visita (code-splitting por ruta).
function page(loader: () => Promise<{ default: ComponentType }>) {
  const Component = lazy(loader);
  return (
    <Suspense fallback={<PageLoader />}>
      <Component />
    </Suspense>
  );
}

export const router = createBrowserRouter([
  // Rutas públicas
  { path: '/login', element: <LoginView /> },
  { path: '/register', element: <RegisterView /> },
  { path: '/recuperar-password', element: <RecuperarPasswordView /> },
  { path: '/nueva-password', element: <NuevaPasswordView /> },
  { path: '/terminos', element: page(() => import('@/views/LegalView/TerminosView')) },
  { path: '/privacidad', element: page(() => import('@/views/LegalView/PrivacidadView')) },
  // Rutas protegidas (requieren auth)
  {
    element: <AuthGuard />,
    children: [
      // Sin sidebar
      { path: '/onboarding', element: page(() => import('@/views/OnboardingView')) },
      // Con sidebar
      {
        path: '/',
        element: <AppLayout />,
        children: [
          // Siempre accesible (no requiere suscripción activa)
          { path: 'billing', element: page(() => import('@/views/BillingView')) },
          // Requiere suscripción activa
          {
            element: <SubscriptionGuard />,
            children: [
              { index: true, element: page(() => import('@/views/DashboardView')) },
              { path: 'clientes', element: page(() => import('@/views/ClientesView')) },
              { path: 'clientes/:id', element: page(() => import('@/views/ClientesView/ClienteDetail')) },
              { path: 'mascotas', element: page(() => import('@/views/MascotasView')) },
              { path: 'mascotas/:id', element: page(() => import('@/views/MascotasView/MascotaDetail')) },
              { path: 'pagos', element: page(() => import('@/views/PagosView')) },
              { path: 'recordatorios', element: page(() => import('@/views/RecordatoriosView')) },
              { path: 'turnos', element: page(() => import('@/views/TurnosView')) },
              { path: 'productos', element: page(() => import('@/views/ProductosView')) },
              { path: 'ventas', element: page(() => import('@/views/VentasView')) },
              { path: 'ventas/nueva', element: page(() => import('@/views/VentasView/NuevaVenta')) },
              { path: 'ventas/:id', element: page(() => import('@/views/VentasView/VentaDetail')) },
              { path: 'mensajes-rapidos', element: page(() => import('@/views/MensajesRapidosView')) },
              { path: 'configuracion', element: page(() => import('@/views/ConfiguracionView')) },
            ],
          },
        ],
      },
    ],
  },
]);
