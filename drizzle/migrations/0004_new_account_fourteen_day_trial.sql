ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS trial_started_at timestamptz, ADD COLUMN IF NOT EXISTS trial_until timestamptz;
COMMENT ON COLUMN public.subscriptions.trial_until IS 'One-time discovery trial; paid renewals continue to use pro_until. Existing accounts are not enrolled retroactively.';
CREATE OR REPLACE FUNCTION public.grant_new_account_trial()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  IF NEW.created_at < timestamptz '2026-10-22T19:07:25Z' OR NEW.email_confirmed_at IS NULL OR NEW.is_anonymous IS TRUE THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF OLD.email_confirmed_at IS NOT NULL THEN RETURN NEW; END IF;
  END IF;
  INSERT INTO public.subscriptions (user_id, plan, pro_until, trial_started_at, trial_until)
  VALUES (NEW.id, CASE WHEN NEW.raw_user_meta_data->>'role' = 'eleve' THEN 'eleve' ELSE 'enseignant' END,
          now() + interval '14 days', now(), now() + interval '14 days')
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.grant_new_account_trial() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.grant_new_account_trial() TO service_role;
CREATE TRIGGER grant_new_account_trial_on_confirmation
AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.grant_new_account_trial();