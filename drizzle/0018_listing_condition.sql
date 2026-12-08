CREATE TYPE listing_condition AS ENUM ('new', 'like_new', 'used', 'refurbished');
--> statement-breakpoint
ALTER TABLE listings ADD COLUMN condition listing_condition NOT NULL DEFAULT 'used';
