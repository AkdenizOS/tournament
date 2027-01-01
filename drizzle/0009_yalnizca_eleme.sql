ALTER TABLE "matches" DROP CONSTRAINT "matches_tournament_id_stage_round_position_unique";--> statement-breakpoint
ALTER TABLE "entries" DROP COLUMN "points";--> statement-breakpoint
ALTER TABLE "matches" DROP COLUMN "stage";--> statement-breakpoint
ALTER TABLE "tournaments" DROP COLUMN "season";--> statement-breakpoint
ALTER TABLE "tournaments" DROP COLUMN "format";--> statement-breakpoint
ALTER TABLE "tournaments" DROP COLUMN "league_best_of";--> statement-breakpoint
ALTER TABLE "matches" ADD CONSTRAINT "matches_tournament_id_round_position_unique" UNIQUE("tournament_id","round","position");