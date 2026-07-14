
CREATE TYPE public.estado_cita AS ENUM ('programada', 'completada', 'en_busqueda', 'cancelada');
CREATE TYPE public.estado_pago AS ENUM ('pendiente', 'pagado');

CREATE TABLE public.citas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  responsable TEXT NOT NULL,
  nombre TEXT NOT NULL,
  estado public.estado_cita NOT NULL DEFAULT 'programada',
  dni TEXT NOT NULL DEFAULT '',
  contrasena TEXT NOT NULL DEFAULT '',
  pago public.estado_pago NOT NULL DEFAULT 'pendiente',
  fechas TEXT NOT NULL DEFAULT '',
  notas TEXT NOT NULL DEFAULT '',
  telefono TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.citas TO authenticated;
GRANT ALL ON public.citas TO service_role;

ALTER TABLE public.citas ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own citas" ON public.citas
  FOR ALL TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_citas_updated_at
  BEFORE UPDATE ON public.citas
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE INDEX citas_user_id_idx ON public.citas(user_id);
