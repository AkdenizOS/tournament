CREATE TABLE "champion_masteries" (
	"user_id" text NOT NULL,
	"champion_id" integer NOT NULL,
	"level" integer NOT NULL,
	"points" integer NOT NULL,
	"played_at" timestamp with time zone NOT NULL,
	CONSTRAINT "champion_masteries_user_id_champion_id_pk" PRIMARY KEY("user_id","champion_id")
);
--> statement-breakpoint
CREATE TABLE "played_matches" (
	"user_id" text NOT NULL,
	"match_id" text NOT NULL,
	"champion_id" integer NOT NULL,
	"queue" integer NOT NULL,
	"win" boolean NOT NULL,
	"kills" integer NOT NULL,
	"deaths" integer NOT NULL,
	"assists" integer NOT NULL,
	"cs" integer NOT NULL,
	"role" text NOT NULL,
	"seconds" integer NOT NULL,
	"played_at" timestamp with time zone NOT NULL,
	CONSTRAINT "played_matches_user_id_match_id_pk" PRIMARY KEY("user_id","match_id")
);
--> statement-breakpoint
ALTER TABLE "riot_accounts" ADD COLUMN "stats_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "champion_masteries" ADD CONSTRAINT "champion_masteries_user_id_riot_accounts_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."riot_accounts"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "played_matches" ADD CONSTRAINT "played_matches_user_id_riot_accounts_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."riot_accounts"("user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "champion_masteries_champion_id_points_index" ON "champion_masteries" USING btree ("champion_id","points");--> statement-breakpoint
CREATE INDEX "played_matches_user_id_played_at_index" ON "played_matches" USING btree ("user_id","played_at");