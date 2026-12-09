-- =============================================================================
-- Clínica de DEMO para capturas de pantalla (landing).  ⚠️ SÓLO BASE LOCAL.
--   npm run demo:seed   →   login: demo@hocico.ar / hocico-demo
-- Idempotente: borra la demo anterior y la vuelve a crear.
-- Fechas relativas a hoy (hora Argentina): turnos de hoy, últimos 6 meses de ventas.
-- Los datos de negocio se cargan COMO el usuario demo (RLS, triggers y crear_venta reales).
-- =============================================================================
\set ON_ERROR_STOP on
\set QUIET on
BEGIN;

-- Se ejecuta sólo dentro del contenedor local (npm run demo:seed → docker exec supabase_db_...).

-- Hora local Argentina → timestamptz.  ar(-3, '10:30') = hace 3 días a las 10:30
CREATE FUNCTION pg_temp.ar(dias INT, hora TEXT) RETURNS TIMESTAMPTZ LANGUAGE sql AS $$
  SELECT ((now() AT TIME ZONE 'America/Argentina/Buenos_Aires')::date + dias + hora::time)
         AT TIME ZONE 'America/Argentina/Buenos_Aires'
$$;

-- ---------- 1. Limpiar demo anterior ----------
DO $$
DECLARE v_id UUID := (SELECT id FROM auth.users WHERE email = 'demo@hocico.ar');
BEGIN
  IF v_id IS NOT NULL THEN
    DELETE FROM public.venta_items WHERE user_id = v_id;
    DELETE FROM public.ventas      WHERE user_id = v_id;
    DELETE FROM auth.users         WHERE id = v_id;   -- el resto cae en cascada
  END IF;
END $$;

-- ---------- 2. Usuario demo (auth) ----------
INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change)
VALUES ('00000000-0000-0000-0000-000000000000', 'de000000-0000-4000-8000-000000000001',
  'authenticated', 'authenticated', 'demo@hocico.ar', extensions.crypt('hocico-demo', extensions.gen_salt('bf')),
  now(), '{"provider":"email","providers":["email"]}', '{}', now() - interval '200 days', now(), '', '', '', '');

INSERT INTO auth.identities (id, provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
VALUES (gen_random_uuid(), 'de000000-0000-4000-8000-000000000001', 'de000000-0000-4000-8000-000000000001',
  '{"sub":"de000000-0000-4000-8000-000000000001","email":"demo@hocico.ar","email_verified":true}',
  'email', now(), now(), now());

-- ---------- 3. Datos de negocio, como el usuario demo ----------
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claims', '{"sub":"de000000-0000-4000-8000-000000000001","role":"authenticated"}', true) \g /dev/null

UPDATE public.clinicas SET
  nombre = 'Veterinaria San Roque', telefono = '+54 351 555-0182', direccion = 'Av. Colón 1450, Córdoba',
  alias_transferencia = 'sanroque.vet', titular_transferencia = 'Veterinaria San Roque',
  onboarding_completado = true,
  tours_vistos = ARRAY['inicio','dashboard','clientes','mascotas','productos','ventas','pagos',
                       'turnos','recordatorios','mensajes-rapidos','configuracion']
WHERE id = auth.uid();

DO $$
DECLARE
  u UUID := auth.uid();
  -- clientes: nombre, apellido, teléfono
  cli TEXT[][] := ARRAY[
    ['Laura','Gómez','351 555-1023'], ['Martín','Sosa','351 555-2210'], ['Carolina','Ferreyra','351 555-3398'],
    ['Diego','Paz','351 555-4471'], ['Valeria','Luna','351 555-5126'], ['Javier','Molina','351 555-6684'],
    ['Florencia','Ríos','351 555-7731'], ['Pablo','Herrera','351 555-8045'], ['Lucía','Medina','351 555-9152'],
    ['Andrés','Castro','351 555-0467'], ['Sofía','Navarro','351 555-1588'], ['Gustavo','Peralta','351 555-2694']];
  -- mascotas: índice de cliente (1-based), nombre, especie, raza, sexo, edad en años
  mas TEXT[][] := ARRAY[
    ['1','Firulais','Perro','Golden Retriever','Macho','5'], ['1','Mishi','Gato','Siamés','Hembra','3'],
    ['2','Rocco','Perro','Bulldog Francés','Macho','2'],     ['3','Luna','Perro','Mestizo','Hembra','7'],
    ['3','Simba','Gato','Común europeo','Macho','4'],        ['4','Toby','Perro','Caniche','Macho','9'],
    ['5','Nala','Gato','Persa','Hembra','6'],                ['6','Bruno','Perro','Labrador','Macho','3'],
    ['7','Kiwi','Ave','Cotorra','Hembra','2'],               ['7','Lola','Perro','Beagle','Hembra','4'],
    ['8','Pancho','Perro','Mestizo','Macho','11'],           ['9','Coco','Roedor','Cobayo','Macho','1'],
    ['10','Milo','Gato','Mestizo','Macho','2'],              ['11','Uma','Perro','Border Collie','Hembra','5'],
    ['12','Tango','Perro','Ovejero Alemán','Macho','8']];
  cli_ids UUID[] := '{}';
  mas_ids UUID[] := '{}';
  mas_cli UUID[] := '{}';
  prod_ids UUID[] := '{}';
  v_id UUID; v_ip UUID; i INT; j INT; m INT;
  motivos TEXT[] := ARRAY['Control anual','Vacunación','Otitis','Gastroenteritis','Control post-quirúrgico',
                          'Dermatitis','Desparasitación','Cojera miembro posterior','Control de peso','Tos persistente'];
BEGIN
  -- Clientes
  FOR i IN 1..array_length(cli, 1) LOOP
    INSERT INTO public.clientes (user_id, nombre, apellido, telefono, email, direccion, fecha_registro)
    VALUES (u, cli[i][1], cli[i][2], cli[i][3],
            translate(lower(cli[i][1] || '.' || cli[i][2]), 'áéíóúñ', 'aeioun') || '@mail.com', 'Córdoba Capital', now() - (i * 12 || ' days')::interval)
    RETURNING id INTO v_id;
    cli_ids := cli_ids || v_id;
  END LOOP;

  -- Mascotas
  FOR i IN 1..array_length(mas, 1) LOOP
    INSERT INTO public.mascotas (user_id, cliente_id, nombre, especie, raza, sexo, fecha_nacimiento, estado)
    VALUES (u, cli_ids[mas[i][1]::INT], mas[i][2], mas[i][3], mas[i][4], mas[i][5],
            (now() - (mas[i][6]::INT * 365 + i * 17 || ' days')::interval)::date, 'Activo')
    RETURNING id INTO v_id;
    mas_ids := mas_ids || v_id;
    mas_cli := mas_cli || cli_ids[mas[i][1]::INT];
  END LOOP;

  -- Productos (nombre, categoría, precio venta, costo, stock, ideal)
  WITH p(nombre, categoria, venta, costo, stock, ideal, sku) AS (VALUES
    ('Alimento Premium Perro Adulto 15 kg','PetShop', 68500, 52000, 6, 8, 'ALI-P15'),
    ('Alimento Gato Adulto 7,5 kg','PetShop', 41200, 31000, 9, 6, 'ALI-G75'),
    ('Pipeta antipulgas 10-20 kg','Farmacia', 9800, 6500, 2, 10, 'PIP-1020'),
    ('Comprimido antiparasitario interno','Farmacia', 4200, 2600, 18, 20, 'DES-INT'),
    ('Collar antipulgas','Farmacia', 15600, 10200, 4, 6, 'COL-AP'),
    ('Vacuna antirrábica','Medicina', 12000, 7000, 25, 20, 'VAC-AR'),
    ('Vacuna séxtuple','Medicina', 18500, 11000, 3, 15, 'VAC-6X'),
    ('Amoxicilina 500 mg (blíster)','Medicina', 8900, 5100, 12, 10, 'MED-AMX'),
    ('Meloxicam inyectable (ml)','Medicina', 2100, 1100, 48.5, 30, 'MED-MLX'),
    ('Shampoo dermatológico','PetShop', 11400, 7200, 7, 5, 'PET-SHA'),
    ('Juguete mordillo','PetShop', 5300, 2900, 15, 10, 'PET-JUG'),
    ('Piedras sanitarias 4 kg','PetShop', 6900, 4300, 1, 12, 'PET-ARE'))
  , ins AS (
    INSERT INTO public.productos (user_id, nombre, categoria, precio_venta, precio_costo, cantidad_existente, cantidad_ideal, sku)
    SELECT u, nombre, categoria, venta, costo, 500, ideal, sku FROM p RETURNING id, sku)  -- stock alto para las ventas; se ajusta al final
  SELECT array_agg(id ORDER BY sku) INTO prod_ids FROM ins;
  -- prod_ids ordenado por SKU: ALI-G75, ALI-P15, COL-AP, DES-INT, MED-AMX, MED-MLX, PET-ARE, PET-JUG, PET-SHA, PIP-1020, VAC-6X, VAC-AR

  -- Historia clínica: Firulais (detallada) + consultas repartidas en 6 meses (para el gráfico por especie)
  INSERT INTO public.historia_clinica (user_id, mascota_id, fecha, motivo_consulta, peso, temperatura, notas, veterinario) VALUES
    (u, mas_ids[1], pg_temp.ar(-2, '10:30'), 'Control post-quirúrgico', 31.4, 38.6,
     'Buena evolución de la herida. Se retiran puntos. Continuar con collar isabelino 3 días más.', 'Dra. Sofía Ruiz'),
    (u, mas_ids[1], pg_temp.ar(-12, '17:00'), 'Extracción de quiste sebáceo', 31.9, 38.8,
     'Cirugía menor sin complicaciones. Se indica meloxicam 5 días y control en 10 días.', 'Dra. Sofía Ruiz'),
    (u, mas_ids[1], pg_temp.ar(-75, '09:30'), 'Vacunación', 32.1, 38.5,
     'Se aplica vacuna séxtuple anual. Sin reacciones.', 'Dr. Martín Acosta'),
    (u, mas_ids[1], pg_temp.ar(-160, '11:00'), 'Otitis', 32.6, 39.1,
     'Otitis externa en oído derecho. Limpieza y gotas óticas por 7 días.', 'Dra. Sofía Ruiz');

  -- Reparto realista: mayoría perros, después gatos, algún exótico (índices de `mas`)
  FOR i IN 1..34 LOOP
    m := (ARRAY[3,4,6,8,10,11,14,15,4,8,14,6,2,5,7,13,5,9,12,3])[1 + (i * 3) % 20];
    INSERT INTO public.historia_clinica (user_id, mascota_id, fecha, motivo_consulta, peso, temperatura, veterinario)
    VALUES (u, mas_ids[m], pg_temp.ar(-((i * 37) % 175) - 1, (9 + (i % 9)) || ':' || CASE WHEN i % 2 = 0 THEN '00' ELSE '30' END),
            motivos[1 + i % array_length(motivos, 1)], round((3 + (i * 13) % 35)::numeric, 1), 38.2 + (i % 8) / 10.0,
            CASE WHEN i % 3 = 0 THEN 'Dr. Martín Acosta' ELSE 'Dra. Sofía Ruiz' END);
  END LOOP;

  -- Vacunas y desparasitaciones (Firulais y otros)
  INSERT INTO public.vacunaciones (user_id, mascota_id, fecha, tipo_vacuna, notas) VALUES
    (u, mas_ids[1], (now() - interval '75 days')::date, 'Séxtuple', 'Refuerzo anual'),
    (u, mas_ids[1], (now() - interval '80 days')::date, 'Antirrábica', NULL),
    (u, mas_ids[1], (now() - interval '440 days')::date, 'Séxtuple', NULL),
    (u, mas_ids[3], (now() - interval '20 days')::date, 'Antirrábica', 'Primera dosis'),
    (u, mas_ids[2], (now() - interval '120 days')::date, 'Triple felina', NULL);
  INSERT INTO public.desparasitaciones (user_id, mascota_id, fecha, tipo_desparasitacion, notas) VALUES
    (u, mas_ids[1], (now() - interval '30 days')::date, 'Interna (comprimido)', 'Repetir en 3 meses'),
    (u, mas_ids[1], (now() - interval '45 days')::date, 'Externa (pipeta)', NULL),
    (u, mas_ids[2], (now() - interval '60 days')::date, 'Interna (comprimido)', NULL);

  -- Turnos: hoy, resto de la semana y algunos pasados
  INSERT INTO public.turnos (user_id, cliente_id, mascota_id, fecha_hora, tipo, estado, notas) VALUES
    (u, mas_cli[1],  mas_ids[1],  pg_temp.ar(0, '09:00'), 'Control',  'Completado', 'Control de herida'),
    (u, mas_cli[3],  mas_ids[3],  pg_temp.ar(0, '10:30'), 'Consulta', 'Confirmado', 'Vómitos desde ayer'),
    (u, mas_cli[8],  mas_ids[8],  pg_temp.ar(0, '12:00'), 'Consulta', 'Confirmado', 'Vacuna anual'),
    (u, mas_cli[14], mas_ids[14], pg_temp.ar(0, '16:30'), 'Control',  'Pendiente',  NULL),
    (u, mas_cli[6],  mas_ids[6],  pg_temp.ar(0, '18:00'), 'Consulta', 'Pendiente',  'Revisar dientes'),
    (u, mas_cli[4],  mas_ids[4],  pg_temp.ar(1, '09:30'), 'Consulta', 'Pendiente',  NULL),
    (u, mas_cli[10], mas_ids[10], pg_temp.ar(1, '17:00'), 'Control',  'Confirmado', NULL),
    (u, mas_cli[2],  mas_ids[2],  pg_temp.ar(2, '11:00'), 'Consulta', 'Pendiente',  NULL),
    (u, mas_cli[15], mas_ids[15], pg_temp.ar(3, '10:00'), 'Control',  'Pendiente',  'Control de cadera'),
    (u, mas_cli[7],  mas_ids[7],  pg_temp.ar(4, '15:30'), 'Consulta', 'Pendiente',  NULL),
    (u, mas_cli[12], mas_ids[12], pg_temp.ar(5, '10:30'), 'Consulta', 'Pendiente',  NULL),
    (u, mas_cli[5],  mas_ids[5],  pg_temp.ar(-1, '11:30'), 'Consulta', 'Completado', NULL),
    (u, mas_cli[11], mas_ids[11], pg_temp.ar(-3, '19:00'), 'Control',  'No se presentó', NULL);

  -- Recordatorios (próximos días)
  INSERT INTO public.recordatorios (user_id, mascota_id, cliente_id, titulo, descripcion, fecha_recordatorio, estado) VALUES
    (u, mas_ids[2],  mas_cli[2],  'Refuerzo vacuna triple felina', 'Llamar para coordinar turno', pg_temp.ar(1, '10:00'), 'Pendiente'),
    (u, mas_ids[6],  mas_cli[6],  'Control cardiológico de Toby', NULL, pg_temp.ar(2, '10:00'), 'Pendiente'),
    (u, mas_ids[1],  mas_cli[1],  'Desparasitación interna', 'Repetir comprimido', pg_temp.ar(4, '10:00'), 'Pendiente'),
    (u, mas_ids[8],  mas_cli[8],  'Antirrábica anual de Bruno', NULL, pg_temp.ar(6, '10:00'), 'Pendiente'),
    (u, mas_ids[15], mas_cli[15], 'Control de cadera', NULL, pg_temp.ar(12, '10:00'), 'Pendiente'),
    (u, mas_ids[1],  mas_cli[1],  'Vacuna séxtuple anual', NULL, pg_temp.ar(290, '10:00'), 'Pendiente');

  -- Ventas de los últimos 6 meses (vía crear_venta: totales, stock y deuda reales)
  FOR i IN 1..46 LOOP
    j := 1 + (i * 5) % 12;
    v_id := public.crear_venta(
      CASE WHEN i % 4 = 0 THEN NULL ELSE cli_ids[1 + (i * 7) % 12] END,
      pg_temp.ar(-((i * 23) % 178) - 1, (9 + i % 10) || ':' || CASE WHEN i % 2 = 0 THEN '15' ELSE '45' END),
      (ARRAY['Contado','Débito','Crédito'])[1 + i % 3],
      CASE WHEN i % 6 = 0 THEN 1500 ELSE 0 END,
      NULL,
      i % 4 = 0 OR i % 15 <> 0, -- las ventas al paso siempre se pagan; muy pocas con cliente quedan debiendo
      CASE WHEN i % 3 = 0 THEN
        jsonb_build_array(jsonb_build_object('producto_id', prod_ids[j], 'cantidad', 1),
                          jsonb_build_object('nombre', 'Consulta clínica', 'cantidad', 1, 'precio_unitario', 15000))
      ELSE
        jsonb_build_array(jsonb_build_object('producto_id', prod_ids[j], 'cantidad', 1 + i % 2))
      END);
  END LOOP;

  -- Venta de hoy con descuento e ítem personalizado (para mostrar el detalle)
  PERFORM public.crear_venta(cli_ids[1], pg_temp.ar(0, '09:40'), 'Débito', 2000, 'Post-quirúrgico de Firulais', false,
    jsonb_build_array(
      jsonb_build_object('producto_id', prod_ids[6], 'cantidad', 2.5),
      jsonb_build_object('nombre', 'Retiro de puntos', 'cantidad', 1, 'precio_unitario', 12000),
      jsonb_build_object('producto_id', prod_ids[2], 'cantidad', 1)));

  -- Stock final de la demo (algunos por debajo del ideal → alertas de reposición)
  UPDATE public.productos SET cantidad_existente = CASE sku
    WHEN 'ALI-P15' THEN 6 WHEN 'ALI-G75' THEN 9 WHEN 'PIP-1020' THEN 2 WHEN 'DES-INT' THEN 18
    WHEN 'COL-AP' THEN 4 WHEN 'VAC-AR' THEN 25 WHEN 'VAC-6X' THEN 3 WHEN 'MED-AMX' THEN 12
    WHEN 'MED-MLX' THEN 48.5 WHEN 'PET-SHA' THEN 7 WHEN 'PET-JUG' THEN 15 WHEN 'PET-ARE' THEN 1 END
  WHERE user_id = u;

  -- Deudas de consultas con pagos parciales (cuenta corriente)
  INSERT INTO public.items_pago (user_id, cliente_id, descripcion, monto, monto_pagado, estado, fecha) VALUES
    (u, cli_ids[1], 'Cirugía menor — extracción de quiste (Firulais)', 85000, 40000, 'Pagado Parcial', pg_temp.ar(-12, '17:30')),
    (u, cli_ids[1], 'Consulta + control post-quirúrgico (Firulais)', 18000, 0, 'Pendiente', pg_temp.ar(-2, '11:00')),
    (u, cli_ids[3], 'Ecografía abdominal (Luna)', 38000, 20000, 'Pagado Parcial', pg_temp.ar(-20, '12:00')),
    (u, cli_ids[6], 'Limpieza dental (Toby)', 55000, 0, 'Pendiente', pg_temp.ar(-35, '10:00')),
    (u, cli_ids[11], 'Internación 24 h (Uma)', 62000, 30000, 'Pagado Parcial', pg_temp.ar(-50, '19:00'));

  -- Mensajes rápidos
  INSERT INTO public.mensajes_rapidos (user_id, titulo, contenido) VALUES
    (u, 'Recordatorio de vacuna', '¡Hola! Te escribimos de Veterinaria San Roque 🐾 A tu mascota le toca la vacuna anual. ¿Querés que coordinemos un turno esta semana?'),
    (u, 'Horarios de atención', 'Atendemos de lunes a viernes de 9 a 20 h y sábados de 9 a 13 h. Urgencias: 351 555-0182.'),
    (u, 'Cuidados post-cirugía', 'Para las próximas 72 h: reposo, collar isabelino, no mojar la herida y darle la medicación indicada. Ante cualquier duda, escribinos.'),
    (u, 'Datos para transferir', 'Podés transferir al alias sanroque.vet (Veterinaria San Roque). Mandanos el comprobante por acá. ¡Gracias!');
END $$;

RESET ROLE;
COMMIT;

SELECT 'Demo lista → demo@hocico.ar / hocico-demo' AS resultado,
  (SELECT count(*) FROM public.clientes   WHERE user_id = 'de000000-0000-4000-8000-000000000001') AS clientes,
  (SELECT count(*) FROM public.mascotas   WHERE user_id = 'de000000-0000-4000-8000-000000000001') AS mascotas,
  (SELECT count(*) FROM public.ventas     WHERE user_id = 'de000000-0000-4000-8000-000000000001') AS ventas,
  (SELECT count(*) FROM public.turnos     WHERE user_id = 'de000000-0000-4000-8000-000000000001') AS turnos,
  (SELECT count(*) FROM public.historia_clinica WHERE user_id = 'de000000-0000-4000-8000-000000000001') AS consultas,
  (SELECT sum(saldo_pendiente) FROM public.clientes WHERE user_id = 'de000000-0000-4000-8000-000000000001') AS deuda_total;
