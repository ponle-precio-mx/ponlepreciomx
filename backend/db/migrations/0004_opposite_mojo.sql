CREATE TYPE "public"."service_status" AS ENUM('draft', 'active', 'paused');--> statement-breakpoint
CREATE TABLE "service_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "service_status" DEFAULT 'draft' NOT NULL,
	"business_name" varchar(140) NOT NULL,
	"category" varchar(120) NOT NULL,
	"headline" varchar(180),
	"description" text,
	"skills" text,
	"project_image_urls" text,
	"starting_price" numeric(10, 2),
	"pricing_unit" varchar(40) DEFAULT 'servicio' NOT NULL,
	"phone" varchar(20),
	"whatsapp" varchar(20),
	"location" varchar(200),
	"years_in_business" integer,
	"response_time" varchar(120),
	"rating_average" numeric(3, 2),
	"review_count" integer DEFAULT 0 NOT NULL,
	"top_review" text,
	"is_top_pro" boolean DEFAULT false NOT NULL,
	"in_high_demand" boolean DEFAULT false NOT NULL,
	"monthly_fee_cents" integer,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "service_profiles" ADD CONSTRAINT "service_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_service_profiles_user_id" ON "service_profiles" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_service_profiles_status" ON "service_profiles" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_service_profiles_category" ON "service_profiles" USING btree ("category");