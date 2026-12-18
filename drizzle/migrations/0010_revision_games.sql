CREATE TABLE public.learning_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid,
  generated_by uuid,
  class_id uuid REFERENCES public.classes(id) ON DELETE CASCADE,
  resource_id uuid REFERENCES public.resources(id) ON DELETE SET NULL,
  kind text NOT NULL,
  subject text NOT NULL,
  level text NOT NULL DEFAULT '',
  chapter text NOT NULL DEFAULT '',
  title text NOT NULL,
  payload jsonb NOT NULL,
  cache_key text,
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX learning_games_cache ON public.learning_games(cache_key) WHERE owner_id IS NULL;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_games TO authenticated;
GRANT ALL ON public.learning_games TO service_role;
ALTER TABLE public.learning_games ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner manages own games" ON public.learning_games FOR ALL TO authenticated
  USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid() AND (class_id IS NULL OR is_class_teacher(class_id, auth.uid())));

CREATE TABLE public.game_plays (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  game_id uuid NOT NULL REFERENCES public.learning_games(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT '',
  score integer NOT NULL,
  correct integer NOT NULL,
  total integer NOT NULL,
  coins integer NOT NULL DEFAULT 0,
  xp integer NOT NULL DEFAULT 0,
  mistakes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX game_plays_user ON public.game_plays(user_id, created_at DESC);
CREATE INDEX game_plays_game ON public.game_plays(game_id);
GRANT SELECT ON public.game_plays TO authenticated;
GRANT ALL ON public.game_plays TO service_role;
ALTER TABLE public.game_plays ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own or own-game plays" ON public.game_plays FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR EXISTS (SELECT 1 FROM public.learning_games g WHERE g.id = game_id AND g.owner_id = auth.uid()));

CREATE TABLE public.game_profiles (
  user_id uuid PRIMARY KEY,
  display_name text NOT NULL DEFAULT '',
  xp integer NOT NULL DEFAULT 0,
  coins integer NOT NULL DEFAULT 0,
  games_played integer NOT NULL DEFAULT 0,
  badges text[] NOT NULL DEFAULT '{}',
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.game_profiles TO authenticated;
GRANT ALL ON public.game_profiles TO service_role;
ALTER TABLE public.game_profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own game profile" ON public.game_profiles FOR SELECT TO authenticated USING (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.game_leaderboard()
RETURNS TABLE(display_name text, xp integer, games_played integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT display_name, xp, games_played FROM public.game_profiles ORDER BY xp DESC LIMIT 20
$$;
REVOKE EXECUTE ON FUNCTION public.game_leaderboard() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.game_leaderboard() TO authenticated;