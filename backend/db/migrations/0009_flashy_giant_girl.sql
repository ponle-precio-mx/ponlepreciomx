ALTER TYPE "public"."item_status" ADD VALUE 'pending';--> statement-breakpoint
CREATE TABLE "admin_audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"actor_id" uuid,
	"target_user_id" uuid,
	"action" varchar(80) NOT NULL,
	"details" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "category_accesses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"quantity" integer NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"paused" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_publications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_id" uuid NOT NULL,
	"status" "service_status" DEFAULT 'draft' NOT NULL,
	"content" jsonb NOT NULL,
	"expires_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "publication_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "approval_paused" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "items" ADD COLUMN "category_access_id" uuid;--> statement-breakpoint
ALTER TABLE "admin_audit_logs" ADD CONSTRAINT "admin_audit_logs_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_accesses" ADD CONSTRAINT "category_accesses_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "category_accesses" ADD CONSTRAINT "category_accesses_category_id_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_publications" ADD CONSTRAINT "service_publications_profile_id_service_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."service_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_admin_audit_target" ON "admin_audit_logs" USING btree ("target_user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_category_access_user_category" ON "category_accesses" USING btree ("user_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_service_publication_profile" ON "service_publications" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "idx_service_publication_expiry" ON "service_publications" USING btree ("expires_at");--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_category_access_id_category_accesses_id_fk" FOREIGN KEY ("category_access_id") REFERENCES "public"."category_accesses"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_items_publication_expiry" ON "items" USING btree ("publication_expires_at");