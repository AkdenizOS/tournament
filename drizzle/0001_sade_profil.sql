DELETE FROM "riot_challenges";--> statement-breakpoint
ALTER TABLE "riot_challenges" ADD COLUMN "current_icon_id" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "profiles" DROP COLUMN "discord";--> statement-breakpoint
ALTER TABLE "profiles" DROP COLUMN "times";