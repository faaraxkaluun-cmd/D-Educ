CREATE OR REPLACE FUNCTION public.library_subscription_is_paid(_pro_until timestamptz, _trial_until timestamptz, _at timestamptz)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT coalesce(_pro_until > _at AND (_trial_until IS NULL OR _pro_until > _trial_until), false)
$$;
REVOKE ALL ON FUNCTION public.library_subscription_is_paid(timestamptz, timestamptz, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.library_subscription_is_paid(timestamptz, timestamptz, timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_library_access()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR EXISTS (SELECT 1 FROM public.subscriptions s WHERE s.user_id = auth.uid()
      AND public.library_subscription_is_paid(s.pro_until, s.trial_until, now()))
    OR EXISTS (SELECT 1 FROM public.school_members m JOIN public.schools s ON s.id = m.school_id
      WHERE m.user_id = auth.uid() AND s.active_until > now())
  )
$$;
REVOKE ALL ON FUNCTION public.has_library_access() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.has_library_access() TO authenticated, service_role;

ALTER POLICY "read library" ON public.library_items TO authenticated USING (public.has_library_access());
ALTER POLICY "read library files" ON storage.objects TO authenticated USING (bucket_id = 'library' AND public.has_library_access());