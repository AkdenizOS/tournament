ALTER TABLE "profiles" ADD COLUMN "showcase_champion" integer;--> statement-breakpoint
ALTER TABLE "profiles" ADD COLUMN "showcase_skin" integer DEFAULT 0 NOT NULL;