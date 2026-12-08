# Hocico — Gestión simple para veterinarias

SaaS multi-clínica para veterinarias: clientes, mascotas, historia clínica, turnos, recordatorios, inventario, ventas y cobros. Cada clínica tiene sus datos aislados a nivel de base de datos (Row Level Security).

Desarrollado por **Nicolás Picoto** · [hocico.ar](https://hocico.ar)

## Stack

- **Frontend:** React 19 + TypeScript + Vite · shadcn/ui + Tailwind CSS 4 · TanStack Query · React Hook Form + Zod
- **Backend:** Supabase (Postgres + Auth + Storage + Edge Functions)
- **Pagos:** MercadoPago (Checkout Pro)
- **Guías de bienvenida:** driver.js

## Desarrollo local

Requiere Node 20+ y Docker Desktop.

```bash
npm install
npx supabase start        # levanta Supabase local (Docker)
npm run db:reset          # aplica las migraciones de supabase/migrations
npm run db:test           # pruebas de RLS, triggers y funciones SQL
npm run dev               # http://localhost:5173
```

`npm run dev` usa la base local vía `.env.development.local`:

```bash
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=<ANON_KEY de `npx supabase status -o env`>
```

El build de producción (`npm run build`) usa `.env` con el proyecto en la nube.

## Base de datos

- El schema vive en `supabase/migrations/` (fuente de verdad). Para aplicarlo en la nube: `npx supabase db push`.
- Toda tabla tiene `user_id` + RLS; toda vista usa `security_invoker = true`.
- `crear_venta` y `activar_suscripcion` son funciones SQL transaccionales.

## Edge Functions

- `create-preference`: crea el checkout de MercadoPago.
- `mp-webhook`: acredita los pagos de suscripción.

Secrets necesarios: `MP_ACCESS_TOKEN`, `APP_URL` y, opcionalmente, `MP_WEBHOOK_SECRET`. Deploy: `npx supabase functions deploy`.
