BEGIN;
-- Preserve all previously printed, final-round wildcard bindings.
ALTER TABLE pubquiz.bingo_wildcard_series ADD COLUMN scope text NOT NULL DEFAULT 'FINAL'
 CHECK (scope IN ('FINAL','NUMERIC'));
CREATE OR REPLACE FUNCTION pubquiz.bingo_wildcard_target() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w WHERE w.series_id=NEW.series_id AND
  (w.game_id<>NEW.game_id OR (w.scope='FINAL' AND w.round_id<>NEW.round_id) OR
   (w.scope='NUMERIC' AND EXISTS(SELECT 1 FROM pubquiz.bingo_rounds r WHERE r.id=NEW.round_id AND r.term_snapshot IS NOT NULL)))) THEN
  RAISE EXCEPTION 'Wildcard scope does not allow this round';
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION pubquiz.bingo_wildcard_final_round() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w WHERE w.game_id=NEW.game_id AND w.scope='FINAL' AND w.round_id<>(SELECT id FROM pubquiz.bingo_rounds WHERE game_id=NEW.game_id ORDER BY position DESC LIMIT 1)) THEN
  RAISE EXCEPTION 'Printed wildcards freeze the final round; its position must remain last';
 END IF;
 IF EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w JOIN pubquiz.bingo_round_series rs ON rs.series_id=w.series_id JOIN pubquiz.bingo_rounds r ON r.id=rs.round_id WHERE w.game_id=NEW.game_id AND
  ((w.scope='FINAL' AND rs.round_id<>w.round_id) OR (w.scope='NUMERIC' AND r.term_snapshot IS NOT NULL))) THEN
  RAISE EXCEPTION 'Wildcard has an incompatible round assignment';
 END IF;
 IF EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w JOIN pubquiz.bingo_card_series s ON s.id=w.series_id WHERE w.game_id=NEW.game_id AND w.scope='NUMERIC' AND s.print_snapshot->'terms' IS NOT NULL AND s.print_snapshot->'terms'<>'null'::jsonb) THEN
  RAISE EXCEPTION 'Numeric wildcard must have a numeric print snapshot';
 END IF;
 RETURN NEW;
END $$;
COMMIT;
