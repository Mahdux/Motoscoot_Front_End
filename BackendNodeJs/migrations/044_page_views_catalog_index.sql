-- Speeds up the admin « Marques et modèles les plus consultés » panel
-- (src/services/catalogPopularity.js): it reads only the fiches techniques
-- pages of page_views over up to 2 years. Partial index = small, and the
-- query repeats the same predicate (path LIKE '/fiche%'). Idempotent.
CREATE INDEX IF NOT EXISTS idx_page_views_catalog_created
  ON page_views (created_at)
  WHERE path LIKE '/fiche%';
