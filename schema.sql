CREATE TABLE `editor_challenge` (
	`id` integer PRIMARY KEY NOT NULL,
	`nonce` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sightings` (
	`taxon` integer PRIMARY KEY NOT NULL,
	`fetched` integer NOT NULL,
	`data` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `programs` (
	`id` integer PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`checked` text NOT NULL,
	`data` text NOT NULL
);
