-- Each signed-in person's gift lists: one private row per user, the whole AppData as JSON.
-- updated_at is the version number devices use to detect changes made on another device.
-- Deleting the user deletes their lists (D1 enforces foreign keys).
create table "user_lists" (
  "user_id" text not null primary key references "user" ("id") on delete cascade,
  "updated_at" integer not null,
  "data" text not null
);
