-- =============================================
-- VeteVite SaaS - Migración base
-- =============================================
-- Versión: 2.0.0 (SaaS) + subscriptions + color_primario
-- Fecha: 2026-04-02 (reconstruida 2026-12-08)
-- Descripción: Schema SaaS con multi-tenancy via user_id + RLS.
--              Aplicar con `npx supabase db reset` (local) o `npx supabase db push`.
--              ⚠️  NO ejecutar en el proyecto de la clínica original.
-- =============================================


-- =============================================
-- EXTENSIONES
-- =============================================
-- Los IDs usan gen_random_uuid() (nativo de Postgres 13+): no requiere la extensión uuid-ossp,
-- que en Supabase cloud vive en el esquema `extensions` y no está en el search_path de las migraciones.


-- =============================================
-- FUNCIÓN GENÉRICA: updated_at automático
-- SECURITY DEFINER + search_path vacío para evitar inyección de esquema.
-- =============================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- =============================================
-- TABLA: clinicas
-- Perfil de clínica — 1:1 con auth.users.
-- La fila se crea automáticamente al registrarse (trigger handle_new_user).
-- El usuario la completa durante el onboarding (nombre, teléfono, etc.).
-- =============================================
CREATE TABLE public.clinicas (
  id                    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre                TEXT,
  direccion             TEXT,
  telefono              TEXT,
  logo_url              TEXT,
  color_primario        TEXT,  -- HEX (#rrggbb); NULL = color por defecto del CSS
  onboarding_completado BOOLEAN NOT NULL DEFAULT FALSE,
  created_at            TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at            TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE public.clinicas IS 'Perfil de clínica — 1:1 con auth.users. Se completa en el onboarding.';
COMMENT ON COLUMN public.clinicas.nombre IS 'NULL hasta que el usuario complete el onboarding';

CREATE TRIGGER update_clinicas_updated_at
  BEFORE UPDATE ON public.clinicas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: clientes
-- =============================================
CREATE TABLE public.clientes (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre          VARCHAR(100) NOT NULL,
  apellido        VARCHAR(100) NOT NULL,
  telefono        VARCHAR(20)  NOT NULL,
  email           VARCHAR(255),
  direccion       TEXT,
  dni_cuit        VARCHAR(20),
  fecha_registro  TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  saldo_pendiente INTEGER NOT NULL DEFAULT 0,  -- Actualizado por trigger
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_clientes_user_id  ON public.clientes(user_id);
CREATE INDEX idx_clientes_nombre   ON public.clientes(nombre);
CREATE INDEX idx_clientes_apellido ON public.clientes(apellido);
CREATE INDEX idx_clientes_telefono ON public.clientes(telefono);

COMMENT ON TABLE public.clientes IS 'Clientes/dueños de mascotas';
COMMENT ON COLUMN public.clientes.saldo_pendiente IS 'Calculado automáticamente por trigger desde items_pago';

CREATE TRIGGER update_clientes_updated_at
  BEFORE UPDATE ON public.clientes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: mascotas
-- =============================================
CREATE TABLE public.mascotas (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cliente_id            UUID NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  nombre                VARCHAR(100) NOT NULL,
  especie               VARCHAR(50)  NOT NULL,
  raza                  VARCHAR(100) NOT NULL,
  fecha_nacimiento      DATE,
  sexo                  VARCHAR(10) CHECK (sexo IN ('Macho', 'Hembra')),
  estado                VARCHAR(20) DEFAULT 'Activo' CHECK (estado IN ('Activo', 'Fallecido')),
  otras_caracteristicas TEXT,
  created_at            TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at            TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_mascotas_user_id    ON public.mascotas(user_id);
CREATE INDEX idx_mascotas_cliente_id ON public.mascotas(cliente_id);
CREATE INDEX idx_mascotas_nombre     ON public.mascotas(nombre);
CREATE INDEX idx_mascotas_estado     ON public.mascotas(estado);

COMMENT ON TABLE public.mascotas IS 'Mascotas asociadas a clientes';

CREATE TRIGGER update_mascotas_updated_at
  BEFORE UPDATE ON public.mascotas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: historia_clinica
-- =============================================
CREATE TABLE public.historia_clinica (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mascota_id       UUID NOT NULL REFERENCES public.mascotas(id) ON DELETE CASCADE,
  fecha            TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  motivo_consulta  TEXT NOT NULL,
  peso             DECIMAL(6,2),
  temperatura      DECIMAL(4,2),
  notas            TEXT,
  veterinario      VARCHAR(255),
  archivo_adjunto  JSONB,  -- { "nombre": "...", "url": "...", "tipo": "...", "tamano": 123456 }
  created_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at       TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_historia_clinica_user_id    ON public.historia_clinica(user_id);
CREATE INDEX idx_historia_clinica_mascota_id ON public.historia_clinica(mascota_id);
CREATE INDEX idx_historia_clinica_fecha      ON public.historia_clinica(fecha DESC);

COMMENT ON TABLE public.historia_clinica IS 'Registro de consultas veterinarias';
COMMENT ON COLUMN public.historia_clinica.archivo_adjunto IS
  'Archivo adjunto opcional (PDF o imagen, max 5MB). JSON: { "nombre", "url", "tipo", "tamano" }';

CREATE TRIGGER update_historia_clinica_updated_at
  BEFORE UPDATE ON public.historia_clinica
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: items_pago
-- =============================================
CREATE TABLE public.items_pago (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cliente_id          UUID REFERENCES public.clientes(id) ON DELETE CASCADE,
  historia_clinica_id UUID REFERENCES public.historia_clinica(id) ON DELETE SET NULL,
  venta_id            UUID,  -- FK a ventas; se agrega constraint después (dependencia circular)
  descripcion         VARCHAR(500) NOT NULL,
  monto               INTEGER NOT NULL CHECK (monto > 0),
  fecha               TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  estado              VARCHAR(20) DEFAULT 'Pendiente'
                        CHECK (estado IN ('Pendiente', 'Pagado Parcial', 'Pagado')),
  monto_pagado        INTEGER NOT NULL DEFAULT 0 CHECK (monto_pagado >= 0),
  created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_items_pago_user_id     ON public.items_pago(user_id);
CREATE INDEX idx_items_pago_cliente_id  ON public.items_pago(cliente_id);
CREATE INDEX idx_items_pago_estado      ON public.items_pago(estado);
CREATE INDEX idx_items_pago_fecha       ON public.items_pago(fecha DESC);
CREATE INDEX idx_items_pago_venta_id    ON public.items_pago(venta_id);

COMMENT ON TABLE public.items_pago IS 'Items de pago/deuda de clientes';
COMMENT ON COLUMN public.items_pago.cliente_id IS 'NULL para ventas al paso sin cliente registrado';
COMMENT ON COLUMN public.items_pago.venta_id   IS 'Referencia a venta si el item fue generado por una venta';

CREATE TRIGGER update_items_pago_updated_at
  BEFORE UPDATE ON public.items_pago
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: productos
-- =============================================
CREATE TABLE public.productos (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  nombre              VARCHAR(200) NOT NULL,
  categoria           VARCHAR(20) NOT NULL CHECK (categoria IN ('PetShop', 'Farmacia', 'Medicina')),
  sku                 VARCHAR(50),
  precio_costo        INTEGER CHECK (precio_costo >= 0),  -- nullable
  precio_venta        INTEGER NOT NULL CHECK (precio_venta >= 0),
  cantidad_existente  INTEGER NOT NULL DEFAULT 0 CHECK (cantidad_existente >= 0),
  cantidad_ideal      INTEGER NOT NULL DEFAULT 0 CHECK (cantidad_ideal >= 0),
  notas               TEXT,
  created_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at          TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_productos_user_id    ON public.productos(user_id);
CREATE INDEX idx_productos_nombre     ON public.productos(nombre);
CREATE INDEX idx_productos_categoria  ON public.productos(categoria);
CREATE INDEX idx_productos_sku        ON public.productos(sku);
CREATE INDEX idx_productos_stock_bajo ON public.productos(cantidad_existente, cantidad_ideal)
  WHERE cantidad_existente < cantidad_ideal;

COMMENT ON TABLE public.productos IS 'Productos del inventario (PetShop, Farmacia, Medicina)';
COMMENT ON COLUMN public.productos.precio_costo  IS 'Precio de costo en pesos (opcional)';
COMMENT ON COLUMN public.productos.precio_venta  IS 'Precio de venta en pesos (sin decimales)';
COMMENT ON COLUMN public.productos.cantidad_ideal IS 'Stock ideal para alertas de reposición';

CREATE TRIGGER update_productos_updated_at
  BEFORE UPDATE ON public.productos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: ventas
-- =============================================
CREATE TABLE public.ventas (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cliente_id   UUID REFERENCES public.clientes(id) ON DELETE RESTRICT,
  fecha        TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  total        INTEGER NOT NULL DEFAULT 0 CHECK (total >= 0),
  estado_pago  VARCHAR(20) DEFAULT 'Pendiente'
                 CHECK (estado_pago IN ('Pendiente', 'Pagado Parcial', 'Pagado')),
  metodo_pago  VARCHAR(20) NOT NULL DEFAULT 'Contado'
                 CHECK (metodo_pago IN ('Contado', 'Débito', 'Crédito')),
  notas        TEXT,
  item_pago_id UUID REFERENCES public.items_pago(id) ON DELETE SET NULL,
  created_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at   TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_ventas_user_id      ON public.ventas(user_id);
CREATE INDEX idx_ventas_cliente_id   ON public.ventas(cliente_id);
CREATE INDEX idx_ventas_fecha        ON public.ventas(fecha DESC);
CREATE INDEX idx_ventas_estado_pago  ON public.ventas(estado_pago);
CREATE INDEX idx_ventas_item_pago_id ON public.ventas(item_pago_id);

COMMENT ON TABLE public.ventas IS 'Registro de ventas de productos a clientes';
COMMENT ON COLUMN public.ventas.cliente_id  IS 'NULL para ventas al paso sin cliente registrado';
COMMENT ON COLUMN public.ventas.total       IS 'Total final en pesos (con recargo de método de pago incluido)';
COMMENT ON COLUMN public.ventas.metodo_pago IS 'Contado (sin recargo), Débito (+5%), Crédito (+20%)';

CREATE TRIGGER update_ventas_updated_at
  BEFORE UPDATE ON public.ventas
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- FK diferida: items_pago.venta_id → ventas
-- (se agrega aquí porque ambas tablas ya existen)
-- =============================================
ALTER TABLE public.items_pago
  ADD CONSTRAINT fk_items_pago_venta
  FOREIGN KEY (venta_id) REFERENCES public.ventas(id) ON DELETE SET NULL;


-- =============================================
-- TABLA: venta_items
-- =============================================
CREATE TABLE public.venta_items (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  venta_id        UUID NOT NULL REFERENCES public.ventas(id) ON DELETE CASCADE,
  producto_id     UUID NOT NULL REFERENCES public.productos(id) ON DELETE RESTRICT,
  cantidad        INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario INTEGER NOT NULL CHECK (precio_unitario >= 0),  -- Snapshot histórico
  subtotal        INTEGER NOT NULL CHECK (subtotal >= 0),          -- cantidad * precio_unitario
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_venta_items_user_id     ON public.venta_items(user_id);
CREATE INDEX idx_venta_items_venta_id    ON public.venta_items(venta_id);
CREATE INDEX idx_venta_items_producto_id ON public.venta_items(producto_id);

COMMENT ON TABLE public.venta_items IS 'Items/productos de cada venta';
COMMENT ON COLUMN public.venta_items.precio_unitario IS 'Snapshot del precio al momento de la venta';
COMMENT ON COLUMN public.venta_items.subtotal IS 'cantidad * precio_unitario';


-- =============================================
-- TABLA: recordatorios
-- =============================================
CREATE TABLE public.recordatorios (
  id                      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                 UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  historia_clinica_id     UUID REFERENCES public.historia_clinica(id) ON DELETE SET NULL,
  mascota_id              UUID NOT NULL REFERENCES public.mascotas(id) ON DELETE CASCADE,
  cliente_id              UUID NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  titulo                  VARCHAR(200) NOT NULL,
  descripcion             TEXT,
  fecha_recordatorio      TIMESTAMP WITH TIME ZONE NOT NULL,
  es_recurrente           BOOLEAN DEFAULT FALSE,
  frecuencia_recurrencia  VARCHAR(50) CHECK (frecuencia_recurrencia IN ('Mensual', 'Anual', 'Personalizado')),
  intervalo_personalizado INTEGER,
  estado                  VARCHAR(20) DEFAULT 'Pendiente'
                            CHECK (estado IN ('Pendiente', 'Completado', 'Reprogramado', 'Cancelado')),
  creado_por              VARCHAR(255),
  fecha_creacion          TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  fecha_original          TIMESTAMP WITH TIME ZONE,
  notas_reprogramacion    TEXT,
  created_at              TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at              TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_recordatorios_user_id    ON public.recordatorios(user_id);
CREATE INDEX idx_recordatorios_mascota_id ON public.recordatorios(mascota_id);
CREATE INDEX idx_recordatorios_cliente_id ON public.recordatorios(cliente_id);
CREATE INDEX idx_recordatorios_fecha      ON public.recordatorios(fecha_recordatorio);
CREATE INDEX idx_recordatorios_estado     ON public.recordatorios(estado);

COMMENT ON TABLE public.recordatorios IS 'Recordatorios de seguimiento de mascotas';

CREATE TRIGGER update_recordatorios_updated_at
  BEFORE UPDATE ON public.recordatorios
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: vacunaciones
-- =============================================
CREATE TABLE public.vacunaciones (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mascota_id   UUID NOT NULL REFERENCES public.mascotas(id) ON DELETE CASCADE,
  fecha        DATE NOT NULL,
  tipo_vacuna  TEXT NOT NULL,
  notas        TEXT,
  created_at   TIMESTAMPTZ DEFAULT NOW(),
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_vacunaciones_user_id    ON public.vacunaciones(user_id);
CREATE INDEX idx_vacunaciones_mascota_id ON public.vacunaciones(mascota_id);
CREATE INDEX idx_vacunaciones_fecha      ON public.vacunaciones(fecha DESC);

COMMENT ON TABLE public.vacunaciones IS 'Registro histórico de vacunas aplicadas a mascotas';

CREATE TRIGGER update_vacunaciones_updated_at
  BEFORE UPDATE ON public.vacunaciones
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: desparasitaciones
-- =============================================
CREATE TABLE public.desparasitaciones (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mascota_id            UUID NOT NULL REFERENCES public.mascotas(id) ON DELETE CASCADE,
  fecha                 DATE NOT NULL,
  tipo_desparasitacion  TEXT NOT NULL,
  notas                 TEXT,
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_desparasitaciones_user_id    ON public.desparasitaciones(user_id);
CREATE INDEX idx_desparasitaciones_mascota_id ON public.desparasitaciones(mascota_id);
CREATE INDEX idx_desparasitaciones_fecha      ON public.desparasitaciones(fecha DESC);

COMMENT ON TABLE public.desparasitaciones IS 'Registro histórico de desparasitaciones aplicadas a mascotas';

CREATE TRIGGER update_desparasitaciones_updated_at
  BEFORE UPDATE ON public.desparasitaciones
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: turnos
-- =============================================
CREATE TABLE public.turnos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  cliente_id UUID NOT NULL REFERENCES public.clientes(id) ON DELETE CASCADE,
  mascota_id UUID REFERENCES public.mascotas(id) ON DELETE SET NULL,
  fecha_hora TIMESTAMP WITH TIME ZONE NOT NULL,
  tipo       TEXT NOT NULL CHECK (tipo IN ('Consulta', 'Control')),
  notas      TEXT,
  estado     TEXT NOT NULL DEFAULT 'Pendiente'
               CHECK (estado IN ('Pendiente', 'Confirmado', 'Cancelado', 'Completado', 'No se presentó')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_turnos_user_id    ON public.turnos(user_id);
CREATE INDEX idx_turnos_cliente_id ON public.turnos(cliente_id);
CREATE INDEX idx_turnos_mascota_id ON public.turnos(mascota_id);
CREATE INDEX idx_turnos_fecha_hora ON public.turnos(fecha_hora);
CREATE INDEX idx_turnos_estado     ON public.turnos(estado);

COMMENT ON TABLE public.turnos IS 'Agenda de turnos de la clínica';

CREATE TRIGGER update_turnos_updated_at
  BEFORE UPDATE ON public.turnos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- TABLA: subscriptions
-- Una fila por usuario. Se crea en trial (14 días) al registrarse.
-- Sólo la edge function mp-webhook (service role) la modifica.
-- =============================================
CREATE TABLE public.subscriptions (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id            UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  status             TEXT NOT NULL DEFAULT 'trial'
                       CHECK (status IN ('trial', 'activa', 'vencida', 'cancelada')),
  plan               TEXT CHECK (plan IN ('mensual', 'anual')),
  trial_ends_at      TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT (NOW() + INTERVAL '14 days'),
  current_period_end TIMESTAMP WITH TIME ZONE,
  mp_payment_id      TEXT,
  created_at         TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at         TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

COMMENT ON TABLE public.subscriptions IS 'Estado de suscripción por usuario (trial / MercadoPago)';

CREATE TRIGGER update_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();


-- =============================================
-- FUNCIÓN + TRIGGER: Auto-crear perfil de clínica y suscripción al registrarse
-- Se dispara al crear un usuario en auth.users.
-- Crea una fila vacía en clinicas (se completa en el onboarding)
-- y una suscripción en trial de 14 días.
-- =============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO public.clinicas (id)
  VALUES (NEW.id);

  INSERT INTO public.subscriptions (user_id, status, trial_ends_at)
  VALUES (NEW.id, 'trial', NOW() + INTERVAL '14 days');

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();


-- =============================================
-- FUNCIÓN + TRIGGER: Actualizar saldo_pendiente del cliente
-- =============================================
CREATE OR REPLACE FUNCTION public.actualizar_saldo_pendiente_cliente()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
DECLARE
  v_cliente_id UUID;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_cliente_id := OLD.cliente_id;
  ELSE
    v_cliente_id := NEW.cliente_id;
  END IF;

  -- Ignorar si no hay cliente (ventas al paso)
  IF v_cliente_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  UPDATE public.clientes
  SET saldo_pendiente = (
    SELECT COALESCE(SUM(monto - monto_pagado), 0)
    FROM public.items_pago
    WHERE cliente_id = v_cliente_id
      AND estado != 'Pagado'
  )
  WHERE id = v_cliente_id;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trigger_actualizar_saldo_cliente
  AFTER INSERT OR UPDATE OR DELETE ON public.items_pago
  FOR EACH ROW EXECUTE FUNCTION public.actualizar_saldo_pendiente_cliente();


-- =============================================
-- FUNCIÓN + TRIGGER: Descontar stock al crear venta_item
-- =============================================
CREATE OR REPLACE FUNCTION public.descontar_stock_producto()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  IF (SELECT cantidad_existente FROM public.productos WHERE id = NEW.producto_id) < NEW.cantidad THEN
    RAISE EXCEPTION 'Stock insuficiente para el producto. Stock actual: %, Cantidad solicitada: %',
      (SELECT cantidad_existente FROM public.productos WHERE id = NEW.producto_id),
      NEW.cantidad;
  END IF;

  UPDATE public.productos
  SET cantidad_existente = cantidad_existente - NEW.cantidad
  WHERE id = NEW.producto_id;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_descontar_stock
  AFTER INSERT ON public.venta_items
  FOR EACH ROW EXECUTE FUNCTION public.descontar_stock_producto();


-- =============================================
-- FUNCIÓN + TRIGGER: Restaurar stock al eliminar venta_item
-- =============================================
CREATE OR REPLACE FUNCTION public.restaurar_stock_producto()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.productos
  SET cantidad_existente = cantidad_existente + OLD.cantidad
  WHERE id = OLD.producto_id;

  RETURN OLD;
END;
$$;

CREATE TRIGGER trigger_restaurar_stock
  AFTER DELETE ON public.venta_items
  FOR EACH ROW EXECUTE FUNCTION public.restaurar_stock_producto();


-- =============================================
-- FUNCIÓN + TRIGGER: Sincronizar estado_pago entre items_pago y ventas
-- =============================================
CREATE OR REPLACE FUNCTION public.sincronizar_estado_pago_venta()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = ''
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.venta_id IS NOT NULL THEN
    UPDATE public.ventas
    SET estado_pago = NEW.estado
    WHERE id = NEW.venta_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trigger_sincronizar_estado_venta
  AFTER UPDATE OF estado, monto_pagado ON public.items_pago
  FOR EACH ROW EXECUTE FUNCTION public.sincronizar_estado_pago_venta();


-- =============================================
-- ROW LEVEL SECURITY
-- =============================================

-- clinicas (el id IS el user_id — perfil propio)
ALTER TABLE public.clinicas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "clinicas_select" ON public.clinicas FOR SELECT USING (id = auth.uid());
CREATE POLICY "clinicas_insert" ON public.clinicas FOR INSERT WITH CHECK (id = auth.uid());
CREATE POLICY "clinicas_update" ON public.clinicas FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

-- subscriptions: sólo lectura para el usuario. Las escrituras las hace
-- el trigger handle_new_user (SECURITY DEFINER) y mp-webhook (service role).
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "subscriptions_select" ON public.subscriptions FOR SELECT USING (user_id = auth.uid());

-- clientes
ALTER TABLE public.clientes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "clientes_select" ON public.clientes FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "clientes_insert" ON public.clientes FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "clientes_update" ON public.clientes FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "clientes_delete" ON public.clientes FOR DELETE USING (user_id = auth.uid());

-- mascotas
ALTER TABLE public.mascotas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mascotas_select" ON public.mascotas FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "mascotas_insert" ON public.mascotas FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "mascotas_update" ON public.mascotas FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "mascotas_delete" ON public.mascotas FOR DELETE USING (user_id = auth.uid());

-- historia_clinica
ALTER TABLE public.historia_clinica ENABLE ROW LEVEL SECURITY;
CREATE POLICY "historia_clinica_select" ON public.historia_clinica FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "historia_clinica_insert" ON public.historia_clinica FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "historia_clinica_update" ON public.historia_clinica FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "historia_clinica_delete" ON public.historia_clinica FOR DELETE USING (user_id = auth.uid());

-- items_pago
ALTER TABLE public.items_pago ENABLE ROW LEVEL SECURITY;
CREATE POLICY "items_pago_select" ON public.items_pago FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "items_pago_insert" ON public.items_pago FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "items_pago_update" ON public.items_pago FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "items_pago_delete" ON public.items_pago FOR DELETE USING (user_id = auth.uid());

-- productos
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "productos_select" ON public.productos FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "productos_insert" ON public.productos FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "productos_update" ON public.productos FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "productos_delete" ON public.productos FOR DELETE USING (user_id = auth.uid());

-- ventas
ALTER TABLE public.ventas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "ventas_select" ON public.ventas FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "ventas_insert" ON public.ventas FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "ventas_update" ON public.ventas FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "ventas_delete" ON public.ventas FOR DELETE USING (user_id = auth.uid());

-- venta_items
ALTER TABLE public.venta_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "venta_items_select" ON public.venta_items FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "venta_items_insert" ON public.venta_items FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "venta_items_update" ON public.venta_items FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "venta_items_delete" ON public.venta_items FOR DELETE USING (user_id = auth.uid());

-- recordatorios
ALTER TABLE public.recordatorios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "recordatorios_select" ON public.recordatorios FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "recordatorios_insert" ON public.recordatorios FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "recordatorios_update" ON public.recordatorios FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "recordatorios_delete" ON public.recordatorios FOR DELETE USING (user_id = auth.uid());

-- vacunaciones
ALTER TABLE public.vacunaciones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "vacunaciones_select" ON public.vacunaciones FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "vacunaciones_insert" ON public.vacunaciones FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "vacunaciones_update" ON public.vacunaciones FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "vacunaciones_delete" ON public.vacunaciones FOR DELETE USING (user_id = auth.uid());

-- desparasitaciones
ALTER TABLE public.desparasitaciones ENABLE ROW LEVEL SECURITY;
CREATE POLICY "desparasitaciones_select" ON public.desparasitaciones FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "desparasitaciones_insert" ON public.desparasitaciones FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "desparasitaciones_update" ON public.desparasitaciones FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "desparasitaciones_delete" ON public.desparasitaciones FOR DELETE USING (user_id = auth.uid());

-- turnos
ALTER TABLE public.turnos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "turnos_select" ON public.turnos FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "turnos_insert" ON public.turnos FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "turnos_update" ON public.turnos FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "turnos_delete" ON public.turnos FOR DELETE USING (user_id = auth.uid());


-- =============================================
-- VISTAS
-- WITH (security_invoker = true) hace que cada vista corra con los
-- permisos del usuario que la consulta, respetando RLS automáticamente.
-- Sin esto, las vistas bypasean RLS y exponen datos de todos los tenants.
-- =============================================

CREATE OR REPLACE VIEW public.mascotas_con_cliente
WITH (security_invoker = true) AS
SELECT
  m.*,
  c.nombre   AS cliente_nombre,
  c.apellido AS cliente_apellido,
  c.telefono AS cliente_telefono,
  c.email    AS cliente_email
FROM public.mascotas m
JOIN public.clientes c ON m.cliente_id = c.id;

CREATE OR REPLACE VIEW public.clientes_con_saldo
WITH (security_invoker = true) AS
SELECT
  c.*,
  COUNT(DISTINCT m.id)  AS total_mascotas,
  COUNT(DISTINCT ip.id) AS total_items_pendientes
FROM public.clientes c
LEFT JOIN public.mascotas m    ON c.id = m.cliente_id
LEFT JOIN public.items_pago ip ON c.id = ip.cliente_id AND ip.estado != 'Pagado'
WHERE c.saldo_pendiente > 0
GROUP BY c.id
ORDER BY c.saldo_pendiente DESC;

CREATE OR REPLACE VIEW public.recordatorios_proximos
WITH (security_invoker = true) AS
SELECT
  r.*,
  m.nombre   AS mascota_nombre,
  c.nombre   AS cliente_nombre,
  c.apellido AS cliente_apellido,
  c.telefono AS cliente_telefono
FROM public.recordatorios r
JOIN public.mascotas m ON r.mascota_id = m.id
JOIN public.clientes c ON r.cliente_id = c.id
WHERE r.estado = 'Pendiente'
  AND r.fecha_recordatorio BETWEEN NOW() AND NOW() + INTERVAL '7 days'
ORDER BY r.fecha_recordatorio ASC;

CREATE OR REPLACE VIEW public.recordatorios_pendientes
WITH (security_invoker = true) AS
SELECT
  r.*,
  m.nombre   AS mascota_nombre,
  c.nombre   AS cliente_nombre,
  c.apellido AS cliente_apellido,
  c.telefono AS cliente_telefono
FROM public.recordatorios r
JOIN public.mascotas m ON r.mascota_id = m.id
JOIN public.clientes c ON r.cliente_id = c.id
WHERE r.estado = 'Pendiente'
ORDER BY r.fecha_recordatorio ASC;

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
        'producto_nombre', pr.nombre,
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

CREATE OR REPLACE VIEW public.vacunaciones_con_mascota
WITH (security_invoker = true) AS
SELECT
  v.*,
  m.nombre     AS mascota_nombre,
  m.cliente_id
FROM public.vacunaciones v
JOIN public.mascotas m ON v.mascota_id = m.id
ORDER BY v.fecha DESC;

CREATE OR REPLACE VIEW public.desparasitaciones_con_mascota
WITH (security_invoker = true) AS
SELECT
  d.*,
  m.nombre     AS mascota_nombre,
  m.cliente_id
FROM public.desparasitaciones d
JOIN public.mascotas m ON d.mascota_id = m.id
ORDER BY d.fecha DESC;

CREATE OR REPLACE VIEW public.turnos_con_detalle
WITH (security_invoker = true) AS
SELECT
  t.id,
  t.user_id,
  t.cliente_id,
  t.mascota_id,
  t.fecha_hora,
  t.tipo,
  t.notas,
  t.estado,
  t.created_at,
  t.updated_at,
  c.nombre   AS cliente_nombre,
  c.apellido AS cliente_apellido,
  c.telefono AS cliente_telefono,
  m.nombre   AS mascota_nombre,
  m.especie  AS mascota_especie
FROM public.turnos t
JOIN public.clientes c ON t.cliente_id = c.id
LEFT JOIN public.mascotas m ON t.mascota_id = m.id;


-- =============================================
-- STORAGE: Bucket privado para archivos adjuntos
--
-- ⚠️  CAMBIO RESPECTO AL SISTEMA ORIGINAL:
--   - El bucket es PRIVADO (public: false)
--   - Las URLs de archivos son temporales (signed URLs, 1 hora)
--   - El path incluye user_id como primer segmento:
--       {user_id}/{consulta_id}/{timestamp}_{filename}
--
-- El service de historia_clinica debe actualizarse:
--   - Al subir:    storage.from('historia-clinica').upload(`${userId}/${consultaId}/...`)
--   - Al leer URL: storage.from('historia-clinica').createSignedUrl(path, 3600)
-- =============================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('historia-clinica', 'historia-clinica', false)
ON CONFLICT (id) DO NOTHING;

-- Solo usuarios autenticados pueden subir archivos a su propio folder
CREATE POLICY "storage_insert_propio"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'historia-clinica'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Solo usuarios autenticados pueden leer sus propios archivos
CREATE POLICY "storage_select_propio"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'historia-clinica'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Solo usuarios autenticados pueden eliminar sus propios archivos
CREATE POLICY "storage_delete_propio"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'historia-clinica'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

-- Solo usuarios autenticados pueden actualizar sus propios archivos
CREATE POLICY "storage_update_propio"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'historia-clinica'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'historia-clinica'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );


-- =============================================
-- FIN DEL SCHEMA
-- =============================================
