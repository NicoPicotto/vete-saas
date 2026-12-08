import { driver, type Driver, type DriveStep } from 'driver.js';
import 'driver.js/dist/driver.css';
import { TOURS, type TourId } from './tours';

// Envoltorio de driver.js: arma los pasos a partir de TOURS y garantiza un solo tour a la vez.

let activo: Driver | null = null;
let cierreForzado = false;

const buscar = (ancla: string) => document.querySelector(`[data-tour="${ancla}"]`);

// getClientRects() vacío = elemento oculto (display:none, sidebar cerrado en el celular, etc.)
const esVisible = (el: Element | null): el is HTMLElement => !!el && el.getClientRects().length > 0;

function armarPasos(id: TourId): DriveStep[] {
  const tour = TOURS[id];
  const pasos: DriveStep[] = [];

  for (const paso of tour.pasos) {
    const popover = { title: paso.titulo, description: paso.texto, side: paso.lado };

    if (!paso.ancla) {
      pasos.push({ popover });
      continue;
    }

    const el = buscar(paso.ancla);
    if (esVisible(el)) {
      pasos.push({ element: el, popover });
    } else if (tour.centrarSiNoHayAncla) {
      pasos.push({ popover: { ...popover, side: undefined } });
    }
    // Si no: el elemento no está (ej. una lista vacía) → se omite el paso
  }

  return pasos;
}

/** true si los elementos de la guía ya están en pantalla (la vista puede estar cargando datos) */
export function anclasListas(id: TourId): boolean {
  const tour = TOURS[id];
  if (tour.centrarSiNoHayAncla) return true;
  const anclas = tour.pasos.filter((p) => p.ancla);
  if (anclas.length === 0) return true;
  return anclas.some((p) => esVisible(buscar(p.ancla!)));
}

export const hayTourActivo = () => activo !== null;

/**
 * Arranca una guía. Devuelve false si no arrancó (ya hay otra activa o no hay pasos que mostrar).
 * `onFin` se llama cuando el usuario la termina o la cierra (no si se cierra por cambiar de pantalla).
 */
export function iniciarTour(id: TourId, onFin?: () => void): boolean {
  if (activo) return false;
  const pasos = armarPasos(id);
  if (pasos.length === 0) return false;

  cierreForzado = false;
  activo = driver({
    steps: pasos,
    showProgress: pasos.length > 1,
    progressText: '{{current}} de {{total}}',
    nextBtnText: 'Siguiente',
    prevBtnText: 'Anterior',
    doneBtnText: '¡Listo!',
    popoverClass: 'vetevite-tour',
    overlayOpacity: 0.5,
    stagePadding: 6,
    stageRadius: 8,
    smoothScroll: true,
    onDestroyed: () => {
      activo = null;
      if (!cierreForzado) onFin?.();
    },
  });
  activo.drive();
  return true;
}

/** Cierra la guía activa sin marcarla como vista (ej. el usuario cambió de pantalla) */
export function cerrarTourActivo() {
  if (!activo) return;
  cierreForzado = true;
  activo.destroy();
}
