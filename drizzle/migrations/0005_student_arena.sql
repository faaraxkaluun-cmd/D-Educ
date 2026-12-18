CREATE TABLE public.arena_settings (id int PRIMARY KEY DEFAULT 1 CHECK (id = 1), mode text NOT NULL DEFAULT 'weekend' CHECK (mode IN ('weekend','open','closed')), updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, UPDATE ON public.arena_settings TO authenticated;
GRANT ALL ON public.arena_settings TO service_role;
ALTER TABLE public.arena_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read arena settings" ON public.arena_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin updates arena" ON public.arena_settings FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
INSERT INTO public.arena_settings (id, mode) VALUES (1, 'weekend');

CREATE OR REPLACE FUNCTION public.is_arena_open() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT CASE s.mode WHEN 'open' THEN true WHEN 'closed' THEN false
    ELSE extract(isodow FROM (now() AT TIME ZONE 'Africa/Djibouti')) IN (5,6) END
  FROM public.arena_settings s WHERE s.id = 1
$$;

CREATE TABLE public.game_scores (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL DEFAULT auth.uid(), game text NOT NULL CHECK (game IN ('prof','clash','pieges')), school text, score int NOT NULL CHECK (score BETWEEN 0 AND 10), created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT, INSERT ON public.game_scores TO authenticated;
GRANT ALL ON public.game_scores TO service_role;
ALTER TABLE public.game_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own scores" ON public.game_scores FOR SELECT TO authenticated USING (user_id = auth.uid() OR public.has_role(auth.uid(),'admin'));
CREATE POLICY "insert own score when open" ON public.game_scores FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid() AND public.is_arena_open());

CREATE OR REPLACE FUNCTION public.school_leaderboard() RETURNS TABLE(school text, points bigint, players bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT school, sum(score)::bigint, count(DISTINCT user_id)::bigint FROM public.game_scores
  WHERE game = 'clash' AND school IS NOT NULL AND created_at > now() - interval '7 days'
  GROUP BY school ORDER BY 2 DESC LIMIT 10
$$;