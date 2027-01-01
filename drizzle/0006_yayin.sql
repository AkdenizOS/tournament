ALTER TABLE "matches" ADD COLUMN "live" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "kick_channel" text DEFAULT 'keremduz' NOT NULL;--> statement-breakpoint
ALTER TABLE "tournaments" ADD COLUMN "caster_id" text;--> statement-breakpoint
ALTER TABLE "tournaments" ADD CONSTRAINT "tournaments_caster_id_user_id_fk" FOREIGN KEY ("caster_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;