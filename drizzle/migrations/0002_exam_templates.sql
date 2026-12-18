CREATE TABLE public.exam_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  is_national boolean NOT NULL DEFAULT false,
  title text NOT NULL,
  subject text,
  level text,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_templates TO authenticated;
GRANT ALL ON public.exam_templates TO service_role;
ALTER TABLE public.exam_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own or national" ON public.exam_templates FOR SELECT TO authenticated
  USING (is_national OR owner_id = auth.uid());
CREATE POLICY "insert own" ON public.exam_templates FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() AND (NOT is_national OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "update own" ON public.exam_templates FOR UPDATE TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid() AND (NOT is_national OR public.has_role(auth.uid(), 'admin')));
CREATE POLICY "delete own or admin" ON public.exam_templates FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));