DROP VIEW "public"."card_fronts";--> statement-breakpoint
DROP INDEX "card_edition_faces_edition_id_side_idx";--> statement-breakpoint
DROP INDEX "card_faces_card_id_side_idx";--> statement-breakpoint
ALTER TABLE "boards" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "boards" ALTER COLUMN "version" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "boards" ALTER COLUMN "created_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "boards" ALTER COLUMN "updated_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "card_edition_faces" ALTER COLUMN "collaborators" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "card_editions" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "card_faces" ALTER COLUMN "cost_is_x" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "card_sets" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "card_sets" ALTER COLUMN "version" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "cards" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "cards" ALTER COLUMN "version" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "images" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "images" ALTER COLUMN "version" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "images" ALTER COLUMN "created_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "card_edition_faces" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "card_faces" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "card_edition_faces" ADD CONSTRAINT "card_edition_faces_edition_id_side_pk" PRIMARY KEY("edition_id","side");--> statement-breakpoint
ALTER TABLE "card_faces" ADD CONSTRAINT "card_faces_card_id_side_pk" PRIMARY KEY("card_id","side");--> statement-breakpoint
CREATE VIEW "public"."card_fronts" AS (select "card_id", "side", "source_id", "slug", "name", "elements", "classes", "types", "subtypes", "cost_type", "cost_value", "cost_is_x", "level", "life", "power", "durability", "speed", "effect", "effect_raw", "source_updated_at" from "card_faces" where "card_faces"."side" = 'front');