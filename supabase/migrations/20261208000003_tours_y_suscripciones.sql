-- =============================================
-- 1. Tours de bienvenida: qué guías ya vio cada clínica
--    (se guarda en la base para que no reaparezcan en otro dispositivo)
-- =============================================
ALTER TABLE public.clinicas
  ADD COLUMN tours_vistos TEXT[] NOT NULL DEFAULT '{}';

COMMENT ON COLUMN public.clinicas.tours_vistos IS
  'Claves de los tours guiados que la clínica ya completó o salteó (ej: inicio, ventas, turnos)';


-- =============================================
-- 2. Pagos de suscripción (historial + idempotencia del webhook)
--    MercadoPago puede notificar el mismo pago varias veces:
--    el PRIMARY KEY sobre mp_payment_id garantiza que se acredite una sola vez.
-- =============================================
CREATE TABLE public.subscription_payments (
  mp_payment_id  TEXT PRIMARY KEY,
  user_id        UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan           TEXT NOT NULL CHECK (plan IN ('mensual', 'anual')),
  monto          NUMERIC(12,2) NOT NULL,
  periodo_desde  TIMESTAMP WITH TIME ZONE NOT NULL,
  periodo_hasta  TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at     TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_subscription_payments_user_id ON public.subscription_payments(user_id);

COMMENT ON TABLE public.subscription_payments IS 'Pagos de suscripción acreditados (uno por pago de MercadoPago)';

-- Sólo lectura para el usuario; las escrituras las hace activar_suscripcion() (service role)
ALTER TABLE public.subscription_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscription_payments_select" ON public.subscription_payments
  FOR SELECT USING (user_id = auth.uid());


-- =============================================
-- 3. activar_suscripcion: acredita un pago aprobado de forma atómica e idempotente.
--    El nuevo período arranca al final de lo que la clínica ya tenía pago
--    (o de su trial), así renovar antes de tiempo no hace perder días.
--    Sólo la puede ejecutar el service role (edge function mp-webhook).
-- =============================================
CREATE OR REPLACE FUNCTION public.activar_suscripcion(
  p_user_id    UUID,
  p_plan       TEXT,
  p_payment_id TEXT,
  p_monto      NUMERIC
)
RETURNS TIMESTAMP WITH TIME ZONE
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
  v_sub    public.subscriptions%ROWTYPE;
  v_desde  TIMESTAMP WITH TIME ZONE;
  v_hasta  TIMESTAMP WITH TIME ZONE;
BEGIN
  IF p_plan NOT IN ('mensual', 'anual') THEN
    RAISE EXCEPTION 'Plan inválido: %', p_plan;
  END IF;

  -- Bloquea la fila del usuario: serializa webhooks concurrentes del mismo usuario
  SELECT * INTO v_sub FROM public.subscriptions WHERE user_id = p_user_id FOR UPDATE;

  -- Idempotencia: si este pago ya se acreditó, devolver el resultado anterior
  SELECT periodo_hasta INTO v_hasta
  FROM public.subscription_payments WHERE mp_payment_id = p_payment_id;
  IF FOUND THEN
    RETURN v_hasta;
  END IF;

  -- El período nuevo arranca cuando termina lo que ya estaba cubierto
  v_desde := GREATEST(
    NOW(),
    CASE WHEN v_sub.status = 'activa' THEN COALESCE(v_sub.current_period_end, NOW()) ELSE NOW() END,
    CASE WHEN v_sub.status = 'trial'  THEN COALESCE(v_sub.trial_ends_at, NOW())     ELSE NOW() END
  );
  v_hasta := v_desde + CASE p_plan WHEN 'anual' THEN INTERVAL '12 months' ELSE INTERVAL '1 month' END;

  INSERT INTO public.subscription_payments (mp_payment_id, user_id, plan, monto, periodo_desde, periodo_hasta)
  VALUES (p_payment_id, p_user_id, p_plan, p_monto, v_desde, v_hasta);

  INSERT INTO public.subscriptions (user_id, status, plan, current_period_end, mp_payment_id)
  VALUES (p_user_id, 'activa', p_plan, v_hasta, p_payment_id)
  ON CONFLICT (user_id) DO UPDATE SET
    status             = 'activa',
    plan               = EXCLUDED.plan,
    current_period_end = EXCLUDED.current_period_end,
    mp_payment_id      = EXCLUDED.mp_payment_id;

  RETURN v_hasta;
END;
$$;

REVOKE ALL ON FUNCTION public.activar_suscripcion(UUID, TEXT, TEXT, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.activar_suscripcion(UUID, TEXT, TEXT, NUMERIC) TO service_role;
