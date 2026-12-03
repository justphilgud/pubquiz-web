BEGIN;
-- Additive only: existing definitions, mappings, cards, media and journals stay byte-identical.
ALTER TABLE pubquiz.game_drafts ADD COLUMN archived_at timestamptz(3);
ALTER TABLE pubquiz.game_drafts ADD COLUMN is_content_workspace boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX bingo_one_content_workspace ON pubquiz.game_drafts(eventreihe_id,eventart) WHERE is_content_workspace;
ALTER TABLE pubquiz.bingo_round_templates ADD COLUMN duplicate_of uuid REFERENCES pubquiz.bingo_round_templates(id) ON DELETE RESTRICT;
CREATE TABLE pubquiz.bingo_content_assignments (
 id uuid PRIMARY KEY,
 template_id uuid NOT NULL REFERENCES pubquiz.bingo_round_templates(id) ON DELETE RESTRICT,
 game_id uuid NOT NULL REFERENCES pubquiz.game_drafts(id) ON DELETE RESTRICT,
 round_id uuid,
 template_revision integer NOT NULL CHECK(template_revision>=0),
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 detached_at timestamptz(3),
 created_at timestamptz(3) NOT NULL DEFAULT now(),
 FOREIGN KEY(round_id,game_id) REFERENCES pubquiz.bingo_rounds(id,game_id) ON DELETE RESTRICT
);
CREATE INDEX bingo_content_assignments_template_game ON pubquiz.bingo_content_assignments(template_id,game_id);
CREATE INDEX bingo_content_assignments_round ON pubquiz.bingo_content_assignments(round_id);
CREATE UNIQUE INDEX bingo_content_one_active_round ON pubquiz.bingo_content_assignments(round_id) WHERE detached_at IS NULL AND round_id IS NOT NULL;
CREATE UNIQUE INDEX bingo_content_one_evening_reference ON pubquiz.bingo_content_assignments(template_id,game_id) WHERE detached_at IS NULL AND round_id IS NULL;
CREATE TABLE pubquiz.game_public_events (
 game_id uuid PRIMARY KEY REFERENCES pubquiz.game_drafts(id) ON DELETE RESTRICT,
 visible boolean NOT NULL DEFAULT false,
 title varchar(150) NOT NULL CHECK(length(btrim(title)) BETWEEN 1 AND 150),
 description varchar(2000),venue varchar(200),public_url varchar(2048),
 ends_at timestamptz(3),cancelled boolean NOT NULL DEFAULT false,
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 updated_at timestamptz(3) NOT NULL DEFAULT now(),
 CHECK(public_url IS NULL OR public_url ~ '^https?://')
);
COMMIT;
