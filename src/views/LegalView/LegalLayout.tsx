import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { PawPrint } from 'lucide-react';
import { LEGAL } from './legalData';

// ⚠️ Datos del titular del servicio: completar en legalData.ts antes de publicar.
// Los textos son un borrador de buena fe, NO asesoramiento legal: revisarlos con un/a abogado/a.

export interface LegalSection {
  titulo: string;
  contenido: ReactNode;
}

interface LegalLayoutProps {
  titulo: string;
  intro: ReactNode;
  secciones: LegalSection[];
}

export function LegalLayout({ titulo, intro, secciones }: LegalLayoutProps) {
  return (
    <div className='min-h-screen bg-background'>
      <header className='border-b bg-card'>
        <div className='mx-auto flex max-w-3xl items-center justify-between px-6 py-4'>
          <Link to='/' className='flex items-center gap-2 font-semibold'>
            <PawPrint className='h-5 w-5 text-primary' />
            {LEGAL.producto}
          </Link>
          <nav className='flex gap-4 text-sm text-muted-foreground'>
            <Link to='/terminos' className='hover:text-foreground'>Términos</Link>
            <Link to='/privacidad' className='hover:text-foreground'>Privacidad</Link>
          </nav>
        </div>
      </header>

      <main className='mx-auto max-w-3xl px-6 py-10'>
        <h1 className='text-3xl font-bold'>{titulo}</h1>
        <p className='mt-2 text-sm text-muted-foreground'>
          Última actualización: {LEGAL.ultimaActualizacion}
        </p>
        <div className='mt-6 space-y-3 leading-relaxed text-foreground/90'>{intro}</div>

        <ol className='mt-8 space-y-8'>
          {secciones.map((s, i) => (
            <li key={s.titulo}>
              <h2 className='text-lg font-semibold'>
                {i + 1}. {s.titulo}
              </h2>
              <div className='mt-2 space-y-3 leading-relaxed text-foreground/90 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6'>
                {s.contenido}
              </div>
            </li>
          ))}
        </ol>

        <p className='mt-12 border-t pt-6 text-sm text-muted-foreground'>
          Consultas: <a className='underline' href={`mailto:${LEGAL.email}`}>{LEGAL.email}</a>
        </p>
      </main>
    </div>
  );
}
