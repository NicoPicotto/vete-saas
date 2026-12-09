// Capturas reales de la app para la landing.
//   1. npx supabase start && npm run demo:seed   (clínica de demo en la base LOCAL)
//   2. npm run demo:capturas                     (levanta la app y saca las fotos)
// Salida: scripts/demo/capturas/*.png (desktop 1440×900 @2x)
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SALIDA = path.join(RAIZ, 'scripts/demo/capturas');
const PUERTO = 5180;
const DEMO = { email: 'demo@hocico.ar', password: 'hocico-demo' };

// IDs de la demo, leídos de la base local
function consultar(sql) {
  return execFileSync('docker', ['exec', 'supabase_db_veterinaria-saas', 'psql', '-U', 'postgres', '-tAc', sql])
    .toString().trim();
}
const DEMO_USER = 'de000000-0000-4000-8000-000000000001';
const firulaisId = consultar(`select id from mascotas where user_id='${DEMO_USER}' and nombre='Firulais'`);
const ventaId = consultar(`select id from ventas where user_id='${DEMO_USER}' and notas='Post-quirúrgico de Firulais'`);
if (!firulaisId || !ventaId) {
  console.error('No encuentro la clínica de demo. Corré primero: npm run demo:seed');
  process.exit(1);
}

// Qué capturar: archivo, ruta y una acción opcional antes de la foto
const PANTALLAS = [
  { archivo: 'dashboard', ruta: '/', esperar: '[data-tour="dash-graficos"] svg', alto: 1160 },
  { archivo: 'turnos-semana', ruta: '/turnos', esperar: '[data-tour="turnos-vistas"]',
    antes: (p) => p.getByRole('tab', { name: /semana/i }).click() },
  { archivo: 'historia-clinica', ruta: `/mascotas/${firulaisId}`, esperar: 'text=Control post-quirúrgico' },
  { archivo: 'venta-detalle', ruta: `/ventas/${ventaId}`, esperar: 'text=Retiro de puntos' },
  { archivo: 'pagos-saldos', ruta: '/pagos', esperar: '[data-tour="pagos-saldos"]' },
  { archivo: 'productos', ruta: '/productos', esperar: '[data-tour="productos-tabla"]' },
];

mkdirSync(SALIDA, { recursive: true });

// 1. Levantar la app en modo desarrollo (usa .env.development.local → Supabase local)
const servidor = await createServer({ root: RAIZ, mode: 'development', server: { port: PUERTO, strictPort: true }, logLevel: 'warn' });
await servidor.listen();
const BASE = `http://localhost:${PUERTO}`;

const navegador = await chromium.launch();
try {
  const contexto = await navegador.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    reducedMotion: 'reduce',
  });
  const pagina = await contexto.newPage();

  // 2. Login como la clínica de demo
  await pagina.goto(`${BASE}/login`);
  await pagina.fill('#email', DEMO.email);
  await pagina.fill('#password', DEMO.password);
  await pagina.click('button[type="submit"]');
  await pagina.waitForURL(`${BASE}/`, { timeout: 20000 });

  // 3. Recorrer las pantallas
  for (const s of PANTALLAS) {
    await pagina.setViewportSize({ width: 1440, height: s.alto ?? 900 });
    await pagina.goto(`${BASE}${s.ruta}`);
    await pagina.waitForSelector(s.esperar, { timeout: 20000 });
    if (s.antes) await s.antes(pagina);
    await pagina.waitForLoadState('networkidle');
    await pagina.waitForTimeout(1200); // gráficos y fuentes
    const destino = path.join(SALIDA, `${s.archivo}.png`);
    await pagina.screenshot({ path: destino });
    console.log('✓', path.relative(RAIZ, destino));
  }
} finally {
  await navegador.close();
  await servidor.close();
}
