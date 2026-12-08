-- =============================================
-- Ventas y pagos: portado del sistema original (vete-vite, abril 2026)
--   - Ítem personalizado en ventas (venta_items sin producto)
--   - Descuento en ventas
--   - Cantidades decimales (ej. 0,5 ml)
--   - Datos de cobro de la clínica para el estado de cuenta
--
-- ⚠️  Las vistas se recrean con security_invoker = true (multi-tenant).
--     NO usar las definiciones de supabase-migration-decimal-quantities.sql
--     del repo original: no tienen security_invoker y expondrían datos de
--     todas las clínicas.
-- =============================================


-- ---------------------------------------------
-- 1. Ítem personalizado: venta_items sin producto del inventario
-- ---------------------------------------------
ALTER TABLE public.venta_items ALTER COLUMN producto_id DROP NOT NULL;
ALTER TABLE public.venta_items ADD COLUMN nombre TEXT;
ALTER TABLE public.venta_items
  ADD CONSTRAINT venta_items_producto_o_nombre
  CHECK (producto_id IS NOT NULL OR nombre IS NOT NULL);

COMMENT ON COLUMN public.venta_items.producto_id IS 'NULL para ítems personalizados (no descuentan stock)';
COMMENT ON COLUMN public.venta_items.nombre      IS 'Nombre del ítem personalizado (cuando producto_id es NULL)';


-- ---------------------------------------------
-- 2. Descuento en ventas (en pesos, sobre el subtotal)
-- ---------------------------------------------
ALTER TABLE public.ventas
  ADD COLUMN descuento INTEGER NOT NULL DEFAULT 0 CHECK (descuento >= 0);

COMMENT ON COLUMN public.ventas.descuento IS 'Descuento en pesos aplicado sobre el subtotal';
COMMENT ON COLUMN public.ventas.total     IS 'Total final: subtotal + recargo del método de pago - descuento';


-- ---------------------------------------------
-- 3. Cantidades decimales
--    Las vistas dependen de estas columnas: se eliminan y se recrean abajo.
--    precio_unitario e items_pago siguen en INTEGER (pesos enteros);
--    el código redondea antes de insertar.
-- ---------------------------------------------
DROP VIEW IF EXISTS public.productos_stock_bajo;
DROP VIEW IF EXISTS public.estadisticas_productos;
DROP VIEW IF EXISTS public.ventas_con_detalles;

ALTER TABLE public.productos
  ALTER COLUMN cantidad_existente TYPE NUMERIC(10,3),
  ALTER COLUMN cantidad_ideal     TYPE NUMERIC(10,3);

ALTER TABLE public.venta_items
  ALTER COLUMN cantidad TYPE NUMERIC(10,3),
  ALTER COLUMN subtotal TYPE NUMERIC(10,2);

ALTER TABLE public.ventas
  ALTER COLUMN total TYPE NUMERIC(10,2);


-- ---------------------------------------------
-- 4. Vistas (security_invoker = true para respetar RLS)
-- ---------------------------------------------
CREATE OR REPLACE VIEW public.productos_stock_bajo
WITH (security_invoker = true) AS
SELECT
  p.*,
  (p.cantidad_ideal - p.cantidad_existente) AS faltante
FROM public.productos p
WHERE p.cantidad_existente < p.cantidad_ideal
ORDER BY faltante DESC;

COMMENT ON VIEW public.productos_stock_bajo IS 'Productos con stock por debajo del ideal';

CREATE OR REPLACE VIEW public.ventas_con_detalles
WITH (security_invoker = true) AS
SELECT
  v.id,
  v.user_id,
  v.fecha,
  v.total,
  v.descuento,
  v.estado_pago,
  v.metodo_pago,
  v.notas,
  v.item_pago_id,
  v.created_at,
  c.id       AS cliente_id,
  c.nombre   AS cliente_nombre,
  c.apellido AS cliente_apellido,
  c.telefono AS cliente_telefono,
  COUNT(vi.id) AS total_items,
  COALESCE(
    json_agg(
      json_build_object(
        'id',              vi.id,
        'producto_id',     vi.producto_id,
        'producto_nombre', COALESCE(pr.nombre, vi.nombre),
        'nombre',          vi.nombre,
        'cantidad',        vi.cantidad,
        'precio_unitario', vi.precio_unitario,
        'subtotal',        vi.subtotal
      ) ORDER BY vi.created_at
    ) FILTER (WHERE vi.id IS NOT NULL),
    '[]'::json
  ) AS items
FROM public.ventas v
LEFT JOIN public.clientes c     ON v.cliente_id = c.id
LEFT JOIN public.venta_items vi ON v.id = vi.venta_id
LEFT JOIN public.productos pr   ON vi.producto_id = pr.id
GROUP BY v.id, c.id, c.nombre, c.apellido, c.telefono
ORDER BY v.fecha DESC;

COMMENT ON VIEW public.ventas_con_detalles IS 'Ventas con información de cliente e items como JSON';

CREATE OR REPLACE VIEW public.estadisticas_productos
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.nombre,
  p.categoria,
  p.cantidad_existente,
  p.cantidad_ideal,
  p.precio_venta,
  COALESCE(SUM(vi.cantidad), 0)            AS total_vendido,
  COALESCE(COUNT(DISTINCT vi.venta_id), 0) AS veces_vendido,
  COALESCE(SUM(vi.subtotal), 0)            AS ingresos_totales
FROM public.productos p
LEFT JOIN public.venta_items vi ON p.id = vi.producto_id
GROUP BY p.id, p.nombre, p.categoria, p.cantidad_existente, p.cantidad_ideal, p.precio_venta
ORDER BY total_vendido DESC;

COMMENT ON VIEW public.estadisticas_productos IS 'Estadísticas de ventas por producto';


-- ---------------------------------------------
-- 5. Triggers de stock: ignorar ítems personalizados y acotar al tenant
--    (SECURITY DEFINER bypassea RLS, por eso se filtra por user_id)
-- ---------------------------------------------
CREATE OR REPLACE FUNCTION public.descontar_stock_producto()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
  v_stock NUMERIC;
BEGIN
  -- Ítem personalizado: no hay stock que descontar
  IF NEW.producto_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT cantidad_existente INTO v_stock
  FROM public.productos
  WHERE id = NEW.producto_id AND user_id = NEW.user_id;

  IF v_stock IS NULL THEN
    RAISE EXCEPTION 'Producto no encontrado';
  END IF;

  IF v_stock < NEW.cantidad THEN
    RAISE EXCEPTION 'Stock insuficiente para el producto. Stock actual: %, Cantidad solicitada: %',
      v_stock, NEW.cantidad;
  END IF;

  UPDATE public.productos
  SET cantidad_existente = cantidad_existente - NEW.cantidad
  WHERE id = NEW.producto_id AND user_id = NEW.user_id;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.restaurar_stock_producto()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.producto_id IS NULL THEN
    RETURN OLD;
  END IF;

  UPDATE public.productos
  SET cantidad_existente = cantidad_existente + OLD.cantidad
  WHERE id = OLD.producto_id AND user_id = OLD.user_id;

  RETURN OLD;
END;
$$;


-- ---------------------------------------------
-- 6. Datos de cobro de la clínica (estado de cuenta por WhatsApp)
-- ---------------------------------------------
ALTER TABLE public.clinicas ADD COLUMN alias_transferencia   TEXT;
ALTER TABLE public.clinicas ADD COLUMN titular_transferencia TEXT;

COMMENT ON COLUMN public.clinicas.alias_transferencia   IS 'Alias/CBU/CVU que se agrega al estado de cuenta';
COMMENT ON COLUMN public.clinicas.titular_transferencia IS 'Titular de la cuenta de transferencia';
