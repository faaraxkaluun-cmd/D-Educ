ALTER TABLE public.submissions ALTER COLUMN class_id DROP NOT NULL;
DROP POLICY IF EXISTS "Student insert own" ON public.submissions;
CREATE POLICY "Student insert own" ON public.submissions FOR INSERT TO authenticated
WITH CHECK (student_id = auth.uid() AND (
  (class_id IS NOT NULL AND is_class_member(class_id, auth.uid()))
  OR (class_id IS NULL AND EXISTS (SELECT 1 FROM public.resources r WHERE r.id = resource_id AND r.owner_id = auth.uid() AND r.class_id IS NULL))
));