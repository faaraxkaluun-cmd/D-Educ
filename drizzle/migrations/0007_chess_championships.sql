CREATE TABLE public.chess_championships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL,
 status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','closed')),
 created_by uuid NOT NULL DEFAULT auth.uid(), started_at timestamptz NOT NULL DEFAULT now(), ended_at timestamptz
);
GRANT SELECT ON public.chess_championships TO authenticated;
GRANT ALL ON public.chess_championships TO service_role;
ALTER TABLE public.chess_championships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read chess championships" ON public.chess_championships FOR SELECT TO authenticated USING (true);
CREATE UNIQUE INDEX one_active_chess_championship ON public.chess_championships(status) WHERE status = 'active';
CREATE TABLE public.chess_duels (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code text NOT NULL UNIQUE DEFAULT upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),
 championship_id uuid REFERENCES public.chess_championships(id), white_id uuid NOT NULL DEFAULT auth.uid(), black_id uuid,
 white_school text NOT NULL, black_school text, white_name text NOT NULL, black_name text,
 fen text NOT NULL DEFAULT 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', moves jsonb NOT NULL DEFAULT '[]',
 status text NOT NULL DEFAULT 'waiting' CHECK(status IN ('waiting','playing','finished','cancelled')),
 result text CHECK(result IN ('white','black','draw')), draw_offer uuid, version integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(), CHECK(white_id IS DISTINCT FROM black_id)
);
GRANT SELECT ON public.chess_duels TO authenticated;
GRANT ALL ON public.chess_duels TO service_role;
ALTER TABLE public.chess_duels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Players read own duels" ON public.chess_duels FOR SELECT TO authenticated USING(auth.uid() IN (white_id, black_id));
CREATE INDEX chess_duels_players ON public.chess_duels(white_id, black_id, created_at DESC);
CREATE TABLE public.chess_points (
 duel_id uuid NOT NULL REFERENCES public.chess_duels(id), championship_id uuid NOT NULL REFERENCES public.chess_championships(id),
 user_id uuid NOT NULL, school text NOT NULL, display_name text NOT NULL, points integer NOT NULL CHECK(points IN (1,3)), PRIMARY KEY(duel_id,user_id)
);
GRANT SELECT ON public.chess_points TO authenticated;
GRANT ALL ON public.chess_points TO service_role;
ALTER TABLE public.chess_points ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read own chess points" ON public.chess_points FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE OR REPLACE FUNCTION public.manage_chess_championship(_action text, _title text DEFAULT '') RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Action non autorisée'; END IF;
 IF _action='start' THEN
  IF length(trim(_title)) NOT BETWEEN 3 AND 100 THEN RAISE EXCEPTION 'Titre requis (3 à 100 caractères)'; END IF;
  INSERT INTO public.chess_championships(title,created_by) VALUES(trim(_title),auth.uid()) RETURNING id INTO cid;
 ELSIF _action='close' THEN
  SELECT id INTO cid FROM public.chess_championships WHERE status='active' FOR UPDATE;
  IF cid IS NULL THEN RAISE EXCEPTION 'Aucun championnat actif'; END IF;
  UPDATE public.chess_championships SET status='closed',ended_at=now() WHERE id=cid;
  UPDATE public.chess_duels SET status='cancelled',version=version+1,updated_at=now() WHERE championship_id=cid AND status IN ('waiting','playing');
 ELSE RAISE EXCEPTION 'Action invalide'; END IF;
 RETURN cid;
END $$;
REVOKE ALL ON FUNCTION public.manage_chess_championship(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.manage_chess_championship(text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.create_chess_duel(_school text,_name text,_ranked boolean DEFAULT false) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE cid uuid; did uuid;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_arena_open() THEN RAISE EXCEPTION 'Arène fermée'; END IF;
 IF length(trim(_school)) NOT BETWEEN 2 AND 100 OR length(trim(_name)) NOT BETWEEN 2 AND 40 THEN RAISE EXCEPTION 'Lycée et pseudonyme requis'; END IF;
 IF EXISTS(SELECT 1 FROM public.chess_duels WHERE auth.uid() IN (white_id,black_id) AND status IN ('waiting','playing')) THEN RAISE EXCEPTION 'Terminez ou annulez votre duel en cours'; END IF;
 IF _ranked THEN
  SELECT id INTO cid FROM public.chess_championships WHERE status='active' FOR SHARE;
  IF cid IS NULL THEN RAISE EXCEPTION 'Aucun championnat actif'; END IF;
 END IF;
 INSERT INTO public.chess_duels(white_school,white_name,championship_id) VALUES(trim(_school),trim(_name),cid) RETURNING id INTO did;
 RETURN did;
END $$;
REVOKE ALL ON FUNCTION public.create_chess_duel(text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_chess_duel(text,text,boolean) TO authenticated;
CREATE OR REPLACE FUNCTION public.join_chess_duel(_code text,_school text,_name text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.chess_duels;
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_arena_open() THEN RAISE EXCEPTION 'Arène fermée'; END IF;
 IF length(trim(_school)) NOT BETWEEN 2 AND 100 OR length(trim(_name)) NOT BETWEEN 2 AND 40 THEN RAISE EXCEPTION 'Lycée et pseudonyme requis'; END IF;
 SELECT * INTO d FROM public.chess_duels WHERE code=upper(trim(_code)) FOR UPDATE;
 IF d.id IS NULL OR d.status<>'waiting' OR d.created_at < now()-interval '24 hours' THEN RAISE EXCEPTION 'Code expiré ou duel indisponible'; END IF;
 IF d.white_id=auth.uid() THEN RAISE EXCEPTION 'Vous ne pouvez pas jouer contre vous-même'; END IF;
 IF EXISTS(SELECT 1 FROM public.chess_duels WHERE auth.uid() IN (white_id,black_id) AND status IN ('waiting','playing')) THEN RAISE EXCEPTION 'Terminez votre duel en cours'; END IF;
 IF d.championship_id IS NOT NULL THEN
  PERFORM 1 FROM public.chess_championships WHERE id=d.championship_id AND status='active' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Championnat clôturé'; END IF;
  IF lower(trim(_school))=lower(d.white_school) THEN RAISE EXCEPTION 'Choisissez un adversaire d’un autre lycée pour le championnat'; END IF;
 END IF;
 UPDATE public.chess_duels SET black_id=auth.uid(),black_school=trim(_school),black_name=trim(_name),status='playing',version=version+1,updated_at=now() WHERE id=d.id;
 RETURN d.id;
END $$;
REVOKE ALL ON FUNCTION public.join_chess_duel(text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.join_chess_duel(text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.commit_chess_turn(_id uuid,_actor uuid,_version integer,_fen text,_moves jsonb,_status text,_result text,_draw_offer uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE d public.chess_duels; season_active boolean:=false;
BEGIN
 SELECT * INTO d FROM public.chess_duels WHERE id=_id FOR UPDATE;
 IF d.id IS NULL OR _actor NOT IN (d.white_id,coalesce(d.black_id,d.white_id)) OR d.version<>_version OR d.status NOT IN ('waiting','playing') THEN RAISE EXCEPTION 'Le duel a changé. Actualisez la partie.'; END IF;
 IF NOT public.is_arena_open() AND _status<>'cancelled' THEN RAISE EXCEPTION 'Arène fermée'; END IF;
 IF d.championship_id IS NOT NULL THEN
  SELECT status='active' INTO season_active FROM public.chess_championships WHERE id=d.championship_id FOR SHARE;
 END IF;
 UPDATE public.chess_duels SET fen=_fen,moves=_moves,status=_status,result=_result,draw_offer=_draw_offer,version=version+1,updated_at=now() WHERE id=_id;
 IF _status='finished' AND season_active THEN
  INSERT INTO public.chess_points(duel_id,championship_id,user_id,school,display_name,points)
  SELECT d.id,d.championship_id,d.white_id,d.white_school,d.white_name,CASE WHEN _result='draw' THEN 1 ELSE 3 END WHERE _result IN ('white','draw');
  INSERT INTO public.chess_points(duel_id,championship_id,user_id,school,display_name,points)
  SELECT d.id,d.championship_id,d.black_id,d.black_school,d.black_name,CASE WHEN _result='draw' THEN 1 ELSE 3 END WHERE _result IN ('black','draw');
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.commit_chess_turn(uuid,uuid,integer,text,jsonb,text,text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.commit_chess_turn(uuid,uuid,integer,text,jsonb,text,text,uuid) TO service_role;
CREATE OR REPLACE FUNCTION public.chess_standings(_championship uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT CASE WHEN auth.uid() IS NULL THEN '{}'::jsonb ELSE jsonb_build_object(
 'schools',coalesce((SELECT jsonb_agg(x) FROM (SELECT school,sum(points) AS points,count(DISTINCT user_id) AS players FROM public.chess_points WHERE championship_id=_championship GROUP BY school ORDER BY sum(points) DESC,school) x),'[]'::jsonb),
 'players',coalesce((SELECT jsonb_agg(x) FROM (SELECT max(display_name) AS name,school,sum(points) AS points FROM public.chess_points WHERE championship_id=_championship GROUP BY user_id,school ORDER BY sum(points) DESC,max(display_name) LIMIT 5) x),'[]'::jsonb)
 ) END;
$$;
REVOKE ALL ON FUNCTION public.chess_standings(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.chess_standings(uuid) TO authenticated;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chess_duels,public.chess_championships;
