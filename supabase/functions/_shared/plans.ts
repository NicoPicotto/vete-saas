// Planes de suscripción — única fuente de precios para create-preference y mp-webhook.
// Si cambian los precios, actualizar también la landing y BillingView.
export const PLANS = {
  mensual: { title: 'Hocico - Plan Mensual', unit_price: 36000 },
  anual:   { title: 'Hocico - Plan Anual',   unit_price: 360000 },
} as const;

export type PlanId = keyof typeof PLANS;

export const isPlanId = (value: unknown): value is PlanId =>
  typeof value === 'string' && value in PLANS;
