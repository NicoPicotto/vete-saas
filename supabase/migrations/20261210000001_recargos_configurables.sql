-- =============================================
-- Recargos por método de pago configurables por clínica
--
-- Antes: Débito +5% y Crédito +20% fijos en crear_venta y en el front.
-- Ahora: cada clínica define sus porcentajes (por defecto 5 y 20, así las
-- clínicas existentes no notan el cambio) y cada venta guarda el porcentaje
-- que se le aplicó, para que el historial no cambie si la clínica lo modifica.
-- crear_venta es la única fuente del porcentaje: el front sólo lo muestra.
-- =============================================

-- 1. Porcentajes por clínica
ALTER TABLE public.clinicas
  ADD COLUMN recargo_debito  NUMERIC(5,2) NOT NULL DEFAULT 5
    CONSTRAINT clinicas_recargo_debito_rango  CHECK (recargo_debito  BETWEEN 0 AND 100),
  ADD COLUMN recargo_credito NUMERIC(5,2) NOT NULL DEFAULT 20
    CONSTRAINT clinicas_recargo_credito_rango CHECK (recargo_credito BETWEEN 0 AND 100);

COMMENT ON COLUMN public.clinicas.recargo_debito  IS 'Recargo (%) sobre el subtotal de las ventas pagadas con débito';
COMMENT ON COLUMN public.clinicas.recargo_credito IS 'Recargo (%) sobre el subtotal de las ventas pagadas con crédito';

-- 2. Porcentaje aplicado en cada venta (las existentes usaron los valores fijos de antes)
ALTER TABLE public.ventas ADD COLUMN porcentaje_recargo NUMERIC(5,2);

UPDATE public.ventas
SET porcentaje_recargo = CASE metodo_pago WHEN 'Débito' THEN 5 WHEN 'Crédito' THEN 20 ELSE 0 END;

ALTER TABLE public.ventas
  ALTER COLUMN porcentaje_recargo SET DEFAULT 0,
  ALTER COLUMN porcentaje_recargo SET NOT NULL;

COMMENT ON COLUMN public.ventas.porcentaje_recargo IS 'Recargo (%) aplicado según el método de pago, tomado de la clínica al crear la venta';
COMMENT ON COLUMN public.ventas.metodo_pago        IS 'Contado, Débito o Crédito. El recargo aplicado está en porcentaje_recargo';
COMMENT ON COLUMN public.ventas.total              IS 'Total final: subtotal + recargo (porcentaje_recargo) - descuento';

-- 3. crear_venta: misma firma; el recargo sale de la clínica
CREATE OR REPLACE FUNCTION public.crear_venta(
  p_cliente_id    UUID,
  p_fecha         TIMESTAMP WITH TIME ZONE,
  p_metodo_pago   TEXT,
  p_descuento     INTEGER,
  p_notas         TEXT,
  p_pago_completo BOOLEAN,
  p_items         JSONB
)
RETURNS UUID
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
  v_user_id     UUID := auth.uid();
  v_venta_id    UUID;
  v_item_pago   UUID;
  v_item        JSONB;
  v_producto_id UUID;
  v_cantidad    NUMERIC;
  v_precio      INTEGER;
  v_nombre      TEXT;
  v_subtotal    NUMERIC := 0;
  v_porcentaje  NUMERIC := 0;
  v_recargo     NUMERIC;
  v_total       NUMERIC;
  v_descuento   INTEGER := COALESCE(p_descuento, 0);
  v_lineas      TEXT[] := '{}'::TEXT[];
  v_lineas_ins  JSONB := '[]'::JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No hay sesión activa';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'La venta debe tener al menos un ítem';
  END IF;

  IF p_metodo_pago NOT IN ('Contado', 'Débito', 'Crédito') THEN
    RAISE EXCEPTION 'Método de pago inválido: %', p_metodo_pago;
  END IF;

  -- Recargo configurado por la clínica (RLS: sólo la propia)
  IF p_metodo_pago <> 'Contado' THEN
    SELECT CASE p_metodo_pago WHEN 'Débito' THEN recargo_debito ELSE recargo_credito END
    INTO v_porcentaje
    FROM public.clinicas WHERE id = v_user_id;
    v_porcentaje := COALESCE(v_porcentaje, 0);
  END IF;

  -- Cliente (RLS: sólo encuentra clientes de la propia clínica)
  IF p_cliente_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.clientes WHERE id = p_cliente_id) THEN
    RAISE EXCEPTION 'Cliente no encontrado';
  END IF;

  -- 1. Validar ítems y calcular subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_cantidad := (v_item->>'cantidad')::NUMERIC;
    IF v_cantidad IS NULL OR v_cantidad <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida';
    END IF;

    v_producto_id := NULLIF(v_item->>'producto_id', '')::UUID;

    IF v_producto_id IS NOT NULL THEN
      -- RLS: sólo encuentra productos de la propia clínica
      SELECT nombre, precio_venta INTO v_nombre, v_precio
      FROM public.productos WHERE id = v_producto_id;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Producto no encontrado';
      END IF;
    ELSE
      v_nombre := NULLIF(trim(v_item->>'nombre'), '');
      v_precio := round((v_item->>'precio_unitario')::NUMERIC);
      IF v_nombre IS NULL OR v_precio IS NULL OR v_precio <= 0 THEN
        RAISE EXCEPTION 'El ítem personalizado necesita nombre y precio mayor a 0';
      END IF;
    END IF;

    v_subtotal := v_subtotal + v_cantidad * v_precio;
    v_lineas := v_lineas || (v_nombre || ' x' || trim_scale(v_cantidad)::TEXT);
    v_lineas_ins := v_lineas_ins || jsonb_build_object(
      'producto_id', v_producto_id,
      'nombre',      CASE WHEN v_producto_id IS NULL THEN v_nombre END,
      'cantidad',    v_cantidad,
      'precio',      v_precio
    );
  END LOOP;

  -- 2. Recargo, descuento y total (mismo orden que VentaForm: descuento sobre el subtotal)
  v_recargo := round(v_subtotal * v_porcentaje / 100.0);

  IF v_descuento < 0 OR v_descuento > v_subtotal + v_recargo THEN
    RAISE EXCEPTION 'El descuento no puede ser mayor que el total de la venta.';
  END IF;

  v_total := round(v_subtotal + v_recargo - v_descuento, 2);

  IF p_cliente_id IS NOT NULL AND round(v_total) <= 0 THEN
    RAISE EXCEPTION 'El total de una venta con cliente debe ser mayor a $0.';
  END IF;

  -- 3. Venta
  INSERT INTO public.ventas (user_id, cliente_id, fecha, total, descuento, metodo_pago, porcentaje_recargo, estado_pago, notas)
  VALUES (
    v_user_id, p_cliente_id, COALESCE(p_fecha, NOW()), v_total, v_descuento, p_metodo_pago, v_porcentaje,
    CASE WHEN COALESCE(p_pago_completo, FALSE) THEN 'Pagado' ELSE 'Pendiente' END,
    NULLIF(trim(p_notas), '')
  )
  RETURNING id INTO v_venta_id;

  -- 4. Ítems (trigger_descontar_stock valida y descuenta stock)
  INSERT INTO public.venta_items (user_id, venta_id, producto_id, nombre, cantidad, precio_unitario, subtotal)
  SELECT
    v_user_id, v_venta_id,
    (l->>'producto_id')::UUID,
    l->>'nombre',
    (l->>'cantidad')::NUMERIC,
    (l->>'precio')::INTEGER,
    round((l->>'cantidad')::NUMERIC * (l->>'precio')::INTEGER, 2)
  FROM jsonb_array_elements(v_lineas_ins) AS l;

  -- 5. Deuda del cliente (las ventas al paso no generan items_pago)
  IF p_cliente_id IS NOT NULL THEN
    INSERT INTO public.items_pago (user_id, cliente_id, venta_id, descripcion, monto, fecha, estado, monto_pagado)
    VALUES (
      v_user_id, p_cliente_id, v_venta_id,
      left('Venta: ' || array_to_string(v_lineas, ', '), 500),
      round(v_total)::INTEGER,
      COALESCE(p_fecha, NOW()),
      CASE WHEN COALESCE(p_pago_completo, FALSE) THEN 'Pagado' ELSE 'Pendiente' END,
      CASE WHEN COALESCE(p_pago_completo, FALSE) THEN round(v_total)::INTEGER ELSE 0 END
    )
    RETURNING id INTO v_item_pago;

    UPDATE public.ventas SET item_pago_id = v_item_pago WHERE id = v_venta_id;
  END IF;

  RETURN v_venta_id;
END;
$$;

REVOKE ALL ON FUNCTION public.crear_venta(UUID, TIMESTAMP WITH TIME ZONE, TEXT, INTEGER, TEXT, BOOLEAN, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crear_venta(UUID, TIMESTAMP WITH TIME ZONE, TEXT, INTEGER, TEXT, BOOLEAN, JSONB) TO authenticated;
