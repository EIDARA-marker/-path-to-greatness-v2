import fs from "node:fs";
const migration = fs.readFileSync("supabase/migrations/20261229233000_validate_equipped_profile_items.sql", "utf8").toLowerCase();
const speakingBucket = fs.readFileSync("supabase/migrations/20261229235000_ensure_private_speaking_recordings_bucket.sql", "utf8").toLowerCase();
const required = [
  "create or replace function private.guard_profile_equipped_items()",
  "before insert or update on public.profiles",
  "public.user_inventory",
  "public.shop_items",
  "inventory.user_id = new.id",
  "inventory.quantity > 0",
  "item.category = equipped.category",
];
const missing = required.filter((value) => !migration.includes(value));
if (missing.length) {
  console.error("Profile security validation failed:");
  missing.forEach((value) => console.error("- Missing invariant: " + value));
  process.exit(1);
}
const speakingRequired = ["'speaking-recordings'", "false", "12582912", "audio/webm", "audio/ogg", "on conflict (id) do update"];
const speakingMissing = speakingRequired.filter((value) => !speakingBucket.includes(value));
if (speakingMissing.length) {
  console.error("Speaking storage validation failed:");
  speakingMissing.forEach((value) => console.error("- Missing bucket invariant: " + value));
  process.exit(1);
}
console.log("Profile and Speaking storage validation passed: equipped cosmetics must be owned; recordings bucket is private and size-limited.");
