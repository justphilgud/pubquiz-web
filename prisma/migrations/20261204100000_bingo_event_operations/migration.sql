BEGIN;

-- Stable public aliases; every existing internal UUID and relationship stays intact.
ALTER TABLE pubquiz.game_drafts ADD COLUMN public_id SERIAL;
ALTER TABLE pubquiz.game_drafts ALTER COLUMN public_id SET NOT NULL;
CREATE UNIQUE INDEX game_drafts_public_id_key ON pubquiz.game_drafts(public_id);
ALTER TABLE pubquiz.game_drafts ADD CONSTRAINT game_drafts_public_id_positive CHECK (public_id > 0);
ALTER TABLE pubquiz.eventreihen ADD COLUMN veranstaltungsort VARCHAR(200);
ALTER TABLE pubquiz.game_public_events ADD COLUMN image_url VARCHAR(2048);

COMMIT;
