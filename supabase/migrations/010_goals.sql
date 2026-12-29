create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  type text not null check (type in ('body_weight', 'workout_count', 'exercise_performance')),
  title text not null check (char_length(trim(title)) between 1 and 80),
  starting_measurement_date date,
  target_weight_kg numeric,
  start_date date,
  end_date date,
  target_workouts integer,
  exercise_unique_name text,
  exercise_name text,
  target_exercise_weight_kg numeric,
  target_reps integer,
  created_at timestamptz not null default now(),
  constraint goals_type_fields_valid check (
    (
      type = 'body_weight'
      and starting_measurement_date is not null
      and target_weight_kg is not null
      and target_weight_kg > 0
      and start_date is null
      and end_date is null
      and target_workouts is null
      and exercise_unique_name is null
      and exercise_name is null
      and target_exercise_weight_kg is null
      and target_reps is null
    )
    or (
      type = 'workout_count'
      and starting_measurement_date is null
      and target_weight_kg is null
      and start_date is not null
      and end_date is not null
      and end_date >= start_date
      and target_workouts is not null
      and target_workouts > 0
      and exercise_unique_name is null
      and exercise_name is null
      and target_exercise_weight_kg is null
      and target_reps is null
    )
    or (
      type = 'exercise_performance'
      and starting_measurement_date is null
      and target_weight_kg is null
      and start_date is null
      and end_date is null
      and target_workouts is null
      and exercise_unique_name is not null
      and exercise_name is not null
      and target_exercise_weight_kg is not null
      and target_exercise_weight_kg > 0
      and target_reps is not null
      and target_reps > 0
    )
  )
);

create index if not exists goals_user_id_created_at_idx
  on public.goals (user_id, created_at desc);

alter table public.goals enable row level security;

create policy "goals_select_own"
  on public.goals for select
  using (auth.uid() = user_id);

create policy "goals_insert_own"
  on public.goals for insert
  with check (auth.uid() = user_id);

create policy "goals_update_own"
  on public.goals for update
  using (auth.uid() = user_id);

create policy "goals_delete_own"
  on public.goals for delete
  using (auth.uid() = user_id);
