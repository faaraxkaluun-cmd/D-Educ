REVOKE INSERT, UPDATE ON public.progress FROM authenticated, anon;
GRANT INSERT (resource_id, student_id, completed, updated_at) ON public.progress TO authenticated;
GRANT UPDATE (completed, updated_at) ON public.progress TO authenticated;
GRANT ALL ON public.progress TO service_role;