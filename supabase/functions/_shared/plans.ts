// Planes de suscripción — única fuente de precios para create-preference y mp-webhook.
// Si cambian los precios, actualizar también la landing (vete-landing) y BillingView.
export const PLANS = {
  mensual: { title: 'VeteVite - Plan Mensual', unit_price: 36000 },
  anual:   { title: 'VeteVite - Plan Anual',   unit_price: 360000 },
} as const;

export type PlanId = keyof typeof PLANS;

export const isPlanId = (value: unknown): value is PlanId =>
  typeof value === 'string' && value in PLANS;
