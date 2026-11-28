BEGIN;
-- New optional public identity; all historical card rows keep their original codes.
ALTER TABLE pubquiz.bingo_cards ADD COLUMN public_code varchar(16) UNIQUE
 CHECK (public_code IS NULL OR public_code ~ '^[0-9]{2}-(0[1-9]|1[0-2])-[1-9]-[0-9]{2}-(00[1-9]|0[1-9][0-9]|[1-9][0-9]{2})$');
CREATE TABLE pubquiz.bingo_code_evenings (
 game_id uuid PRIMARY KEY REFERENCES pubquiz.game_drafts(id) ON DELETE RESTRICT,
 year integer NOT NULL CHECK (year BETWEEN 2000 AND 2099),
 month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
 evening integer NOT NULL CHECK (evening BETWEEN 1 AND 9),
 UNIQUE(year,month,evening)
);
CREATE TABLE pubquiz.bingo_code_rounds (
 game_id uuid NOT NULL REFERENCES pubquiz.bingo_code_evenings(game_id) ON DELETE RESTRICT,
 round_id uuid NOT NULL,
 round_number integer NOT NULL CHECK (round_number BETWEEN 0 AND 99),
 PRIMARY KEY(game_id,round_number),
 FOREIGN KEY(round_id,game_id) REFERENCES pubquiz.bingo_rounds(id,game_id) ON DELETE RESTRICT
);
CREATE TRIGGER bingo_code_evenings_immutable BEFORE UPDATE OR DELETE ON pubquiz.bingo_code_evenings FOR EACH ROW EXECUTE FUNCTION pubquiz.bingo_immutable_record();
CREATE TRIGGER bingo_code_rounds_immutable BEFORE UPDATE OR DELETE ON pubquiz.bingo_code_rounds FOR EACH ROW EXECUTE FUNCTION pubquiz.bingo_immutable_record();
CREATE FUNCTION pubquiz.bingo_public_card_identity() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE parts text[]; g uuid; r uuid;
BEGIN
 IF NEW.public_code IS NULL THEN RETURN NEW; END IF;
 parts:=string_to_array(NEW.public_code,'-');
 SELECT game_id,origin_round_id INTO g,r FROM pubquiz.bingo_card_series WHERE id=NEW.series_id;
 IF NOT EXISTS(SELECT 1 FROM pubquiz.bingo_code_evenings e JOIN pubquiz.bingo_code_rounds cr USING(game_id)
  WHERE e.game_id=g AND cr.round_id=r AND e.year=2000+parts[1]::int AND e.month=parts[2]::int
  AND e.evening=parts[3]::int AND cr.round_number=parts[4]::int) THEN
  RAISE EXCEPTION 'BINGO_PUBLIC_CARD_IDENTITY' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bingo_public_card_identity BEFORE INSERT ON pubquiz.bingo_cards FOR EACH ROW EXECUTE FUNCTION pubquiz.bingo_public_card_identity();
COMMIT;
