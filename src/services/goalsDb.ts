import type { PostgrestError } from "@supabase/supabase-js";
import type { Goal, GoalType } from "../helpers/goals";
import { supabase } from "./supabaseClient";

export type GoalRow = {
  id: string;
  type: GoalType;
  title: string;
  starting_measurement_date: string | null;
  target_weight_kg: number | null;
  start_date: string | null;
  end_date: string | null;
  target_workouts: number | null;
  exercise_unique_name: string | null;
  exercise_name: string | null;
  target_exercise_weight_kg: number | null;
  target_reps: number | null;
};

export type GoalInsert = Omit<GoalRow, "id"> & { user_id: string };
export type GoalUpdate = Omit<GoalInsert, "user_id">;

export function goalFromRow(row: GoalRow): Goal {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    startingMeasurementDate: row.starting_measurement_date,
    targetWeightKg: row.target_weight_kg,
    startDate: row.start_date,
    endDate: row.end_date,
    targetWorkouts: row.target_workouts,
    exerciseUniqueName: row.exercise_unique_name,
    exerciseName: row.exercise_name,
    targetExerciseWeightKg: row.target_exercise_weight_kg,
    targetReps: row.target_reps,
  };
}

export async function fetchGoals(userId: string) {
  return supabase
    .from("goals")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
}

export async function insertGoal(goal: GoalInsert): Promise<{
  data: GoalRow | null;
  error: PostgrestError | null;
}> {
  const { data, error } = await supabase
    .from("goals")
    .insert(goal)
    .select("*")
    .single();
  return { data: (data as GoalRow | null) ?? null, error };
}

export async function deleteGoalById(userId: string, id: string) {
  return supabase.from("goals").delete().eq("user_id", userId).eq("id", id);
}

export async function updateGoalById(userId: string, id: string, goal: GoalUpdate) {
  return supabase.from("goals").update(goal).eq("user_id", userId).eq("id", id).select("id").single();
}
