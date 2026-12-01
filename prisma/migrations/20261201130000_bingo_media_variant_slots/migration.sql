BEGIN;
-- Registry slots include digits (for example pixel_stage_2_image).
-- No asset, printed card, matching version or game state is rewritten.
ALTER TABLE pubquiz.bingo_matching_assets DROP CONSTRAINT bingo_matching_assets_variant_check;
ALTER TABLE pubquiz.bingo_matching_assets ADD CONSTRAINT bingo_matching_assets_variant_check
 CHECK (variant ~ '^[a-z_][a-z0-9_]{0,79}$');
COMMIT;
