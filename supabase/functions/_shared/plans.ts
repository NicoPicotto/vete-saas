// Planes de suscripción — única fuente de precios para create-preference y mp-webhook.
// Si cambian los precios, actualizar también BillingView y la landing (src/lib/precios.ts,
// que alimenta la página, los Términos y los datos estructurados).
export const PLANS = {
  mensual: { title: 'Hocico - Plan Mensual', unit_price: 36000 },
  anual:   { title: 'Hocico - Plan Anual',   unit_price: 360000 },
} as const;

export type PlanId = keyof typeof PLANS;

export const isPlanId = (value: unknown): value is PlanId =>
  typeof value === 'string' && value in PLANS;
