DELETE FROM "riot_challenges";--> statement-breakpoint
ALTER TABLE "riot_accounts" ALTER COLUMN "verified_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "riot_accounts" ALTER COLUMN "verified_at" DROP NOT NULL;
