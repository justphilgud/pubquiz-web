BEGIN;
ALTER TABLE pubquiz.bingo_round_series ADD COLUMN active_from integer, ADD COLUMN active_to integer;
ALTER TABLE pubquiz.bingo_round_series ADD CONSTRAINT bingo_reuse_range CHECK (
 (active_from IS NULL AND active_to IS NULL) OR
 (active_from IS NOT NULL AND active_to IS NOT NULL AND active_from BETWEEN 1 AND 1000 AND active_to BETWEEN active_from AND 1000)
);
ALTER TABLE pubquiz.bingo_round_series DROP CONSTRAINT bingo_round_series_series_id_game_id_fkey;
ALTER TABLE pubquiz.bingo_round_series ADD CONSTRAINT bingo_round_series_series_id_fkey FOREIGN KEY(series_id) REFERENCES pubquiz.bingo_card_series(id) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE pubquiz.bingo_event_round_cards DROP CONSTRAINT bingo_event_round_cards_series_id_game_id_fkey;
ALTER TABLE pubquiz.bingo_event_round_cards ADD CONSTRAINT bingo_event_round_cards_series_id_fkey FOREIGN KEY(series_id) REFERENCES pubquiz.bingo_card_series(id) ON DELETE RESTRICT;
CREATE OR REPLACE FUNCTION pubquiz.bingo_round_rules() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE available int;
BEGIN
  IF TG_OP='UPDATE' AND (NEW.game_id<>OLD.game_id OR NEW.id<>OLD.id) THEN
    RAISE EXCEPTION 'BINGO_ROUND_IDENTITY_IMMUTABLE' USING ERRCODE='23514';
  END IF;
  SELECT count(DISTINCT c.id) INTO available FROM pubquiz.bingo_round_series l
    JOIN pubquiz.bingo_cards c ON c.series_id=l.series_id WHERE l.round_id=NEW.id AND coalesce(right(c.public_code,3)::int,c.ordinal) BETWEEN coalesce(l.active_from,1) AND coalesce(l.active_to,2147483647);
  IF NEW.issued_count IS NOT NULL AND NEW.issued_count>available THEN
    RAISE EXCEPTION 'BINGO_ISSUED_EXCEEDS_CARDS' USING ERRCODE='23514';
  END IF;
  IF NEW.strategy='NEW' AND EXISTS (SELECT 1 FROM pubquiz.bingo_round_series l
    JOIN pubquiz.bingo_card_series s ON s.id=l.series_id WHERE l.round_id=NEW.id AND s.origin_round_id<>NEW.id) THEN
    RAISE EXCEPTION 'BINGO_STRATEGY_CONFLICT' USING ERRCODE='23514';
  END IF;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION pubquiz.bingo_assignment_rules() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE r pubquiz.bingo_rounds; available int;
BEGIN
  IF TG_OP='UPDATE' THEN RAISE EXCEPTION 'BINGO_ASSIGNMENT_IMMUTABLE' USING ERRCODE='23514'; END IF;
  IF TG_OP='DELETE' THEN
    SELECT * INTO r FROM pubquiz.bingo_rounds WHERE id=OLD.round_id FOR UPDATE;
    SELECT count(DISTINCT c.id) INTO available FROM pubquiz.bingo_round_series l JOIN pubquiz.bingo_cards c ON c.series_id=l.series_id
      WHERE l.round_id=OLD.round_id AND l.series_id<>OLD.series_id AND coalesce(right(c.public_code,3)::int,c.ordinal) BETWEEN coalesce(l.active_from,1) AND coalesce(l.active_to,2147483647);
    IF r.issued_count IS NOT NULL AND r.issued_count>available THEN RAISE EXCEPTION 'BINGO_ISSUED_EXCEEDS_CARDS' USING ERRCODE='23514'; END IF;
    RETURN OLD;
  END IF;
  SELECT * INTO r FROM pubquiz.bingo_rounds WHERE id=NEW.round_id FOR UPDATE;
  IF r.strategy='NEW' AND NOT EXISTS (SELECT 1 FROM pubquiz.bingo_card_series WHERE id=NEW.series_id AND origin_round_id=NEW.round_id) THEN
    RAISE EXCEPTION 'BINGO_STRATEGY_CONFLICT' USING ERRCODE='23514';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM pubquiz.bingo_card_series s JOIN pubquiz.game_drafts source ON source.id=s.game_id
    JOIN pubquiz.game_drafts target ON target.id=NEW.game_id
    WHERE s.id=NEW.series_id AND source.eventreihe_id=target.eventreihe_id
      AND source.eventart='BINGO' AND target.eventart='BINGO'
      AND (source.id=target.id OR NOT EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w WHERE w.series_id=s.id))
  ) THEN RAISE EXCEPTION 'BINGO_REUSE_SCOPE' USING ERRCODE='23514'; END IF;
  IF NEW.active_from IS NOT NULL AND (
    NEW.active_to IS NULL OR NEW.active_from<1 OR NEW.active_to<NEW.active_from OR
    NOT EXISTS (SELECT 1 FROM pubquiz.bingo_cards c WHERE c.series_id=NEW.series_id AND coalesce(right(c.public_code,3)::int,c.ordinal)=NEW.active_from) OR
    NOT EXISTS (SELECT 1 FROM pubquiz.bingo_cards c WHERE c.series_id=NEW.series_id AND coalesce(right(c.public_code,3)::int,c.ordinal)=NEW.active_to) OR
    EXISTS (SELECT 1 FROM pubquiz.bingo_wildcard_series w WHERE w.series_id=NEW.series_id)
  ) THEN RAISE EXCEPTION 'BINGO_REUSE_RANGE' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION pubquiz.bingo_frozen_reusable_card() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NOT EXISTS (
  SELECT 1 FROM pubquiz.bingo_round_series rs JOIN pubquiz.bingo_cards c ON c.series_id=rs.series_id
  WHERE rs.game_id=NEW.game_id AND rs.round_id=NEW.round_id AND rs.series_id=NEW.series_id AND c.id=NEW.card_id
    AND coalesce(right(c.public_code,3)::int,c.ordinal) BETWEEN coalesce(rs.active_from,1) AND coalesce(rs.active_to,2147483647)
 ) THEN RAISE EXCEPTION 'BINGO_CARD_NOT_ACTIVE' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bingo_frozen_reusable_card BEFORE INSERT ON pubquiz.bingo_event_round_cards FOR EACH ROW EXECUTE FUNCTION pubquiz.bingo_frozen_reusable_card();
CREATE FUNCTION pubquiz.bingo_reuse_game_scope() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.eventreihe_id<>OLD.eventreihe_id AND (
   EXISTS(SELECT 1 FROM pubquiz.bingo_round_series WHERE game_id=OLD.id)
   OR EXISTS(SELECT 1 FROM pubquiz.bingo_event_round_cards WHERE game_id=OLD.id)
 ) THEN RAISE EXCEPTION 'BINGO_GAME_SERIES_IMMUTABLE' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bingo_reuse_game_scope BEFORE UPDATE OF eventreihe_id ON pubquiz.game_drafts FOR EACH ROW EXECUTE FUNCTION pubquiz.bingo_reuse_game_scope();
COMMIT;
