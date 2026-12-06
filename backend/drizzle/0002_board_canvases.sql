CREATE TABLE "board_canvases" (
	"id" uuid PRIMARY KEY NOT NULL,
	"board_id" uuid NOT NULL,
	"position" smallint NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "board_canvases" ADD CONSTRAINT "board_canvases_board_id_boards_id_fk" FOREIGN KEY ("board_id") REFERENCES "public"."boards"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "board_canvases_board_id_position_idx" ON "board_canvases" USING btree ("board_id","position");--> statement-breakpoint
-- ボードは必ず 1 つ以上のキャンバスを持つので、今あるボードに空のキャンバスを 1 つずつ作る。
-- 今の中身（ボードの id を名前にした collab のドキュメント）は引き継がない。
-- id はアプリケーションでは UUID v7 で振るが、SQL では振れないので v4 にする。キャンバスの id の順に意味はない。
INSERT INTO "board_canvases" ("id", "board_id", "position", "name")
SELECT gen_random_uuid(), "id", 0, 'キャンバス' FROM "boards";