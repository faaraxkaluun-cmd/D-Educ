CREATE TABLE public.library_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'sujet' CHECK (kind IN ('sujet','tp')),
  title text NOT NULL,
  exam text,
  subject text NOT NULL,
  level text,
  year integer,
  description text,
  file_path text,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.library_items TO authenticated;
GRANT ALL ON public.library_items TO service_role;
ALTER TABLE public.library_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read library" ON public.library_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin manages library" ON public.library_items FOR ALL TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE POLICY "read library files" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'library');
CREATE POLICY "admin uploads library files" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'library' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "admin deletes library files" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'library' AND public.has_role(auth.uid(),'admin'));