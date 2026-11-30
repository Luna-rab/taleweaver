-- カードの名前を似ている語で探すため、word_similarity を使う（docs/catalog-search.md）。
CREATE EXTENSION IF NOT EXISTS pg_trgm;
