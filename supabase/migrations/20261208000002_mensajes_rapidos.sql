-- =============================================
-- Mensajes rápidos: plantillas de texto para copiar y pegar (WhatsApp, etc.)
-- Portado del sistema original (vete-vite, abril 2026) con user_id + RLS.
-- =============================================
CREATE TABLE public.mensajes_rapidos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  titulo     VARCHAR(100)  NOT NULL,
  contenido  VARCHAR(2000) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_mensajes_rapidos_user_id ON public.mensajes_rapidos(user_id);

COMMENT ON TABLE public.mensajes_rapidos IS 'Plantillas de mensajes para copiar (WhatsApp, etc.)';

CREATE TRIGGER update_mensajes_rapidos_updated_at
  BEFORE UPDATE ON public.mensajes_rapidos
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

ALTER TABLE public.mensajes_rapidos ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mensajes_rapidos_select" ON public.mensajes_rapidos FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "mensajes_rapidos_insert" ON public.mensajes_rapidos FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "mensajes_rapidos_update" ON public.mensajes_rapidos FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "mensajes_rapidos_delete" ON public.mensajes_rapidos FOR DELETE USING (user_id = auth.uid());
