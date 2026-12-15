-- 効果文の全文検索に使う。english と同じく語形の違いを無視するが、can't・all・no などの語も捨てない（docs/catalog-search.md）。
CREATE TEXT SEARCH DICTIONARY card_text_stem (TEMPLATE = snowball, LANGUAGE = english);
--> statement-breakpoint
CREATE TEXT SEARCH CONFIGURATION card_text (COPY = english);
--> statement-breakpoint
ALTER TEXT SEARCH CONFIGURATION card_text ALTER MAPPING REPLACE english_stem WITH card_text_stem;
