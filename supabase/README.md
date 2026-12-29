# Supabase setup

## Profiles (required)

Run the SQL in **`migrations/001_profiles.sql`** in the Supabase Dashboard → **SQL Editor** (once per project).

This creates:

- `public.profiles` — name, weight (kg), height (cm), gender, language (`en`/`pl`), weight unit (`kg`/`lb`)
- RLS so users only read/update their own row
- Trigger on new auth users: inserts a profile row from **sign-up metadata** (`Auth` → `signUp` options)

Existing users without a row get a default profile on first app load after login.

You can clear old client keys from the browser if you like: `gym-tracker-user-profile`, `gym-tracker-weight-unit`, `gym-tracker-locale`.

## Template visibility

Run **`migrations/011_template_visibility.sql`** in the Supabase Dashboard SQL Editor
before deploying the updated app. Existing templates remain visible by default.
Hidden templates stay in the Templates page and training history but are excluded
from the new-training template picker.

## Template notes

Run **`migrations/012_template_note.sql`** in the Supabase Dashboard SQL Editor
before deploying the updated app. Notes belong to individual templates and are
shown during a workout started from that template, separately from workout notes.

## Weight logs

Run the SQL in **`migrations/009_weight_logs.sql`** in the Supabase Dashboard → **SQL Editor**.

This creates:

- `public.weight_logs` — one row per user (`user_id` → `auth.users.id`)
- `measurements` — JSON array of `{ "date": "YYYY-MM-DD", "weight_kg": number }`
- RLS so users only read/write their own row

Saving a measurement for an existing date overwrites that day’s weight. Values are stored in kilograms; the app converts for `lb` display.

## Goals

Run the SQL in **`migrations/010_goals.sql`** in the Supabase Dashboard → **SQL Editor**.

This creates `public.goals` with row-level security so each user can only read or
change their own goals. Body-weight goals store the date of the starting
measurement and a target in kilograms; progress uses the current measurements
for that date and the latest available measurement. Workout-count and exercise
performance progress are calculated from the user's saved training history.
Editing a body-weight goal keeps its starting measurement date. Changing another
goal type to body weight uses the latest measurement as the starting point.
