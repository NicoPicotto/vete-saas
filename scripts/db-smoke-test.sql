\set ON_ERROR_STOP on
\set QUIET on
BEGIN;

-- ============ Setup: dos usuarios (clínicas A y B) ============
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, created_at, updated_at, raw_app_meta_data, raw_user_meta_data)
VALUES
 ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@test.com', '', now(), now(), now(), '{}', '{}'),
 ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@test.com', '', now(), now(), now(), '{}', '{}');

DO $$
BEGIN
  ASSERT (SELECT count(*) FROM public.clinicas WHERE id IN ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1')) = 2,
    'handle_new_user no creó las clínicas';
  ASSERT (SELECT count(*) FROM public.subscriptions
          WHERE status = 'trial' AND trial_ends_at BETWEEN now() + interval '13 days' AND now() + interval '15 days'
            AND user_id IN ('00000000-0000-0000-0000-0000000000a1','00000000-0000-0000-0000-0000000000b1')) = 2,
    'handle_new_user no creó la suscripción trial de 14 días';
  RAISE NOTICE 'OK 1 — registro crea clínica + suscripción trial 14 días';
END $$;

-- ============ Como clínica A ============
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000a1","role":"authenticated"}', true) \g /dev/null

INSERT INTO public.clientes (id, user_id, nombre, apellido, telefono)
VALUES ('10000000-0000-0000-0000-0000000000a1', auth.uid(), 'Ana', 'Pérez', '111');
INSERT INTO public.productos (id, user_id, nombre, categoria, precio_venta, cantidad_existente, cantidad_ideal)
VALUES ('20000000-0000-0000-0000-0000000000a1', auth.uid(), 'Ivermectina ml', 'Farmacia', 1000, 10, 20);
INSERT INTO public.mensajes_rapidos (user_id, titulo, contenido) VALUES (auth.uid(), 'Hola', 'Texto');
UPDATE public.clinicas SET alias_transferencia = 'mi.alias', titular_transferencia = 'Ana' WHERE id = auth.uid();

-- Venta: 0,5 del producto ($500) + ítem personalizado ($2000) = 2500; Débito +5% = 125; descuento 250 → 2375
INSERT INTO public.ventas (id, user_id, cliente_id, total, descuento, metodo_pago)
VALUES ('30000000-0000-0000-0000-0000000000a1', auth.uid(), '10000000-0000-0000-0000-0000000000a1', 2375, 250, 'Débito');
INSERT INTO public.venta_items (id, user_id, venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
 ('40000000-0000-0000-0000-0000000000a1', auth.uid(), '30000000-0000-0000-0000-0000000000a1', '20000000-0000-0000-0000-0000000000a1', 0.5, 1000, 500);
INSERT INTO public.venta_items (user_id, venta_id, producto_id, nombre, cantidad, precio_unitario, subtotal) VALUES
 (auth.uid(), '30000000-0000-0000-0000-0000000000a1', NULL, 'Baño y corte', 1, 2000, 2000);
INSERT INTO public.items_pago (user_id, cliente_id, venta_id, descripcion, monto)
VALUES (auth.uid(), '10000000-0000-0000-0000-0000000000a1', '30000000-0000-0000-0000-0000000000a1', 'Venta test', 2375);

DO $$
DECLARE v_items json;
BEGIN
  ASSERT (SELECT cantidad_existente FROM public.productos WHERE id = '20000000-0000-0000-0000-0000000000a1') = 9.5,
    'stock no descontó 0,5';
  RAISE NOTICE 'OK 2 — stock decimal: 10 → 9.5 (el ítem personalizado no toca stock)';

  ASSERT (SELECT saldo_pendiente FROM public.clientes WHERE id = '10000000-0000-0000-0000-0000000000a1') = 2375,
    'saldo_pendiente no se actualizó';
  RAISE NOTICE 'OK 3 — saldo del cliente actualizado por trigger (2375)';

  SELECT items INTO v_items FROM public.ventas_con_detalles WHERE id = '30000000-0000-0000-0000-0000000000a1';
  ASSERT v_items::text LIKE '%Baño y corte%' AND v_items::text LIKE '%Ivermectina ml%', 'ventas_con_detalles no muestra los nombres';
  ASSERT (SELECT descuento FROM public.ventas_con_detalles WHERE id = '30000000-0000-0000-0000-0000000000a1') = 250, 'vista sin descuento';
  RAISE NOTICE 'OK 4 — ventas_con_detalles: nombres de producto e ítem personalizado + descuento';

  ASSERT (SELECT count(*) FROM public.productos_stock_bajo) = 1, 'productos_stock_bajo';
  RAISE NOTICE 'OK 5 — productos_stock_bajo funciona con NUMERIC';
END $$;

-- Restaurar stock al borrar el ítem
DELETE FROM public.venta_items WHERE id = '40000000-0000-0000-0000-0000000000a1';
DO $$ BEGIN
  ASSERT (SELECT cantidad_existente FROM public.productos WHERE id = '20000000-0000-0000-0000-0000000000a1') = 10, 'stock no se restauró';
  RAISE NOTICE 'OK 6 — borrar ítem restaura stock (9.5 → 10)';
END $$;

-- Constraint: ítem sin producto ni nombre
DO $$ BEGIN
  BEGIN
    INSERT INTO public.venta_items (user_id, venta_id, cantidad, precio_unitario, subtotal)
    VALUES (auth.uid(), '30000000-0000-0000-0000-0000000000a1', 1, 100, 100);
    RAISE EXCEPTION 'debió fallar';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'OK 7 — rechaza ítem sin producto ni nombre';
  END;
END $$;


-- ============ crear_venta (RPC transaccional) como A ============
DO $$
DECLARE v_id UUID; v_ip RECORD;
BEGIN
  -- 0,5 × $1000 + ítem personalizado $2000 = 2500; Débito +5% = 125; descuento 250 → 2375
  v_id := public.crear_venta(
    '10000000-0000-0000-0000-0000000000a1', now(), 'Débito', 250, 'test', false,
    '[{"producto_id":"20000000-0000-0000-0000-0000000000a1","cantidad":0.5,"precio_unitario":1},
      {"producto_id":null,"nombre":"Consulta domicilio","cantidad":1,"precio_unitario":2000}]'::jsonb);
  ASSERT (SELECT total FROM public.ventas WHERE id = v_id) = 2375, 'crear_venta: total incorrecto';
  ASSERT (SELECT cantidad_existente FROM public.productos WHERE id = '20000000-0000-0000-0000-0000000000a1') = 9.5,
    'crear_venta: no descontó stock (o tomó el precio del navegador)';
  SELECT * INTO v_ip FROM public.items_pago WHERE venta_id = v_id;
  ASSERT v_ip.monto = 2375 AND v_ip.estado = 'Pendiente', 'crear_venta: items_pago incorrecto';
  ASSERT v_ip.descripcion = 'Venta: Ivermectina ml x0.5, Consulta domicilio x1', 'descripcion: ' || v_ip.descripcion;
  ASSERT (SELECT item_pago_id FROM public.ventas WHERE id = v_id) = v_ip.id, 'crear_venta: no vinculó items_pago';
  RAISE NOTICE 'OK 12 — crear_venta: total, stock, deuda y vínculo en una transacción (precio del producto desde la base)';

  BEGIN
    PERFORM public.crear_venta('10000000-0000-0000-0000-0000000000a1', now(), 'Contado', 999999, NULL, false,
      '[{"producto_id":"20000000-0000-0000-0000-0000000000a1","cantidad":1}]'::jsonb);
    RAISE EXCEPTION 'debió fallar';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'debió fallar' THEN RAISE; END IF;
    ASSERT (SELECT cantidad_existente FROM public.productos WHERE id = '20000000-0000-0000-0000-0000000000a1') = 9.5,
      'una venta fallida dejó stock descontado';
    RAISE NOTICE 'OK 13 — venta inválida (descuento > total) no deja nada a medias (%)', SQLERRM;
  END;

  UPDATE public.clinicas SET tours_vistos = array_append(tours_vistos, 'inicio') WHERE id = auth.uid();
  ASSERT (SELECT 'inicio' = ANY(tours_vistos) FROM public.clinicas WHERE id = auth.uid()), 'tours_vistos';
  RAISE NOTICE 'OK 14 — tours_vistos se guarda por clínica';
END $$;

-- ============ Recargos configurables por clínica (como A) ============
DO $$
DECLARE v_deb UUID; v_cred UUID;
BEGIN
  ASSERT (SELECT recargo_debito = 5 AND recargo_credito = 20 FROM public.clinicas WHERE id = auth.uid()),
    'una clínica nueva debería tener recargos 5/20';
  ASSERT (SELECT porcentaje_recargo FROM public.ventas
          WHERE metodo_pago = 'Débito' AND notas = 'test') = 5, 'la venta de débito no guardó el 5%';

  UPDATE public.clinicas SET recargo_debito = 10, recargo_credito = 0 WHERE id = auth.uid();
  v_deb := public.crear_venta(NULL, now(), 'Débito', 0, NULL, true,
    '[{"producto_id":null,"nombre":"Consulta","cantidad":1,"precio_unitario":1000}]'::jsonb);
  v_cred := public.crear_venta(NULL, now(), 'Crédito', 0, NULL, true,
    '[{"producto_id":null,"nombre":"Consulta","cantidad":1,"precio_unitario":1000}]'::jsonb);
  ASSERT (SELECT total = 1100 AND porcentaje_recargo = 10 FROM public.ventas WHERE id = v_deb),
    'crear_venta no usó el recargo de débito de la clínica (10%)';
  ASSERT (SELECT total = 1000 AND porcentaje_recargo = 0 FROM public.ventas WHERE id = v_cred),
    'crear_venta no usó el recargo de crédito de la clínica (0%)';
  ASSERT (SELECT porcentaje_recargo FROM public.ventas
          WHERE metodo_pago = 'Débito' AND notas = 'test') = 5, 'cambiar el recargo alteró una venta anterior';
  RAISE NOTICE 'OK 20 — crear_venta usa los recargos de la clínica y cada venta guarda el suyo';

  BEGIN
    UPDATE public.clinicas SET recargo_credito = 150 WHERE id = auth.uid();
    RAISE EXCEPTION 'debió fallar';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'OK 21 — el recargo no puede superar el 100%%';
  END;
END $$;

-- ============ Como clínica B ============
SELECT set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-0000000000b1","role":"authenticated"}', true) \g /dev/null

DO $$ BEGIN
  ASSERT (SELECT count(*) FROM public.clientes) = 0, 'B ve clientes de A';
  ASSERT (SELECT count(*) FROM public.productos) = 0, 'B ve productos de A';
  ASSERT (SELECT count(*) FROM public.ventas) = 0, 'B ve ventas de A';
  ASSERT (SELECT count(*) FROM public.venta_items) = 0, 'B ve venta_items de A';
  ASSERT (SELECT count(*) FROM public.items_pago) = 0, 'B ve items_pago de A';
  ASSERT (SELECT count(*) FROM public.mensajes_rapidos) = 0, 'B ve mensajes de A';
  ASSERT (SELECT count(*) FROM public.ventas_con_detalles) = 0, 'vista ventas_con_detalles filtra mal';
  ASSERT (SELECT count(*) FROM public.productos_stock_bajo) = 0, 'vista productos_stock_bajo filtra mal';
  ASSERT (SELECT count(*) FROM public.estadisticas_productos) = 0, 'vista estadisticas_productos filtra mal';
  ASSERT (SELECT count(*) FROM public.clientes_con_saldo) = 0, 'vista clientes_con_saldo filtra mal';
  ASSERT (SELECT count(*) FROM public.clinicas) = 1, 'B ve otras clínicas';
  ASSERT (SELECT count(*) FROM public.subscriptions) = 1, 'B ve otras suscripciones';
  RAISE NOTICE 'OK 8 — B no ve nada de A (tablas y vistas)';
END $$;

-- B no puede autoactivarse la suscripción (no hay policy de UPDATE)
UPDATE public.subscriptions SET status = 'activa', current_period_end = now() + interval '1 year';
DO $$ BEGIN
  ASSERT (SELECT status FROM public.subscriptions) = 'trial', 'B pudo modificar su suscripción';
  RAISE NOTICE 'OK 9 — el usuario no puede modificar su propia suscripción';
END $$;

-- B intenta vender un producto de A → el trigger lo rechaza
INSERT INTO public.ventas (id, user_id, total) VALUES ('30000000-0000-0000-0000-0000000000b1', auth.uid(), 100);
DO $$ BEGIN
  BEGIN
    INSERT INTO public.venta_items (user_id, venta_id, producto_id, cantidad, precio_unitario, subtotal)
    VALUES (auth.uid(), '30000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000a1', 1, 100, 100);
    RAISE EXCEPTION 'debió fallar';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'debió fallar' THEN RAISE; END IF;
    RAISE NOTICE 'OK 10 — B no puede descontar stock de un producto de A (%)', SQLERRM;
  END;
END $$;

-- B intenta insertar datos a nombre de A → RLS lo rechaza
DO $$ BEGIN
  BEGIN
    INSERT INTO public.mensajes_rapidos (user_id, titulo, contenido)
    VALUES ('00000000-0000-0000-0000-0000000000a1', 'x', 'x');
    RAISE EXCEPTION 'debió fallar';
  EXCEPTION WHEN insufficient_privilege THEN
    RAISE NOTICE 'OK 11 — RLS impide insertar con user_id de otra clínica';
  END;
END $$;


-- B no puede usar crear_venta con un producto de A ni activarse la suscripción
DO $$ BEGIN
  BEGIN
    PERFORM public.crear_venta(NULL, now(), 'Contado', 0, NULL, true,
      '[{"producto_id":"20000000-0000-0000-0000-0000000000a1","cantidad":1}]'::jsonb);
    RAISE EXCEPTION 'debió fallar';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM = 'debió fallar' THEN RAISE; END IF;
    RAISE NOTICE 'OK 15 — crear_venta no deja usar productos de otra clínica (%)', SQLERRM;
  END;
  -- (No se llama directo: la imagen local de Postgres 17.6 hace segfault con
  --  "permission denied for function" desde psql. Vía PostgREST responde 42501 sin problema.)
  ASSERT NOT has_function_privilege('authenticated', 'public.activar_suscripcion(uuid,text,text,numeric)', 'EXECUTE')
     AND NOT has_function_privilege('anon', 'public.activar_suscripcion(uuid,text,text,numeric)', 'EXECUTE')
     AND has_function_privilege('service_role', 'public.activar_suscripcion(uuid,text,text,numeric)', 'EXECUTE'),
    'permisos de activar_suscripcion incorrectos';
  ASSERT NOT has_function_privilege('anon', 'public.crear_venta(uuid,timestamptz,text,integer,text,boolean,jsonb)', 'EXECUTE'),
    'anon no debería poder crear ventas';
  RAISE NOTICE 'OK 16 — sólo el service role puede ejecutar activar_suscripcion; anon no puede crear ventas';
END $$;

RESET ROLE;

-- ============ activar_suscripcion (como service role / webhook) ============
DO $$
DECLARE v_fin1 TIMESTAMPTZ; v_fin2 TIMESTAMPTZ; v_fin3 TIMESTAMPTZ; v_trial TIMESTAMPTZ;
BEGIN
  SELECT trial_ends_at INTO v_trial FROM public.subscriptions WHERE user_id = '00000000-0000-0000-0000-0000000000a1';
  v_fin1 := public.activar_suscripcion('00000000-0000-0000-0000-0000000000a1', 'mensual', 'pay-1', 36000);
  ASSERT v_fin1 = v_trial + interval '1 month', 'pagar durante el trial debería sumar al final del trial';
  ASSERT (SELECT status FROM public.subscriptions WHERE user_id = '00000000-0000-0000-0000-0000000000a1') = 'activa', 'no activó';
  RAISE NOTICE 'OK 17 — pagar durante el trial no pierde los días de prueba';

  v_fin2 := public.activar_suscripcion('00000000-0000-0000-0000-0000000000a1', 'mensual', 'pay-1', 36000);
  ASSERT v_fin2 = v_fin1 AND (SELECT count(*) FROM public.subscription_payments WHERE mp_payment_id = 'pay-1') = 1,
    'el mismo pago se acreditó dos veces';
  RAISE NOTICE 'OK 18 — webhook repetido del mismo pago no acredita dos veces';

  v_fin3 := public.activar_suscripcion('00000000-0000-0000-0000-0000000000a1', 'anual', 'pay-2', 360000);
  ASSERT v_fin3 = v_fin1 + interval '12 months', 'renovar antes de tiempo perdió días';
  RAISE NOTICE 'OK 19 — renovar antes de vencer suma al período actual';
END $$;

ROLLBACK;
\echo '✅ Todas las pruebas pasaron (transacción revertida, la base quedó limpia)'
