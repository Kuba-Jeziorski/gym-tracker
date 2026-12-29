import type { Goal } from "./goals.ts";
import { calculateGoalProgress } from "./goals.ts";
import type { StoredWorkout } from "../data/workoutStorage";
import type { WeightMeasurement } from "./weightMeasurements";

export type BadgeId =
  | "first_workout"
  | "workouts_10"
  | "workouts_25"
  | "workouts_50"
  | "workouts_100"
  | "triple_week"
  | "streak_4_weeks"
  | "streak_12_weeks"
  | "exercises_10"
  | "exercises_25"
  | "exercises_50"
  | "bench_60"
  | "bench_100"
  | "squat_100"
  | "deadlift_100"
  | "personal_progress"
  | "personal_progress_3"
  | "favorite_5"
  | "templates_5"
  | "template_10"
  | "weight_check_in"
  | "goal_created"
  | "goals_1"
  | "goals_2"
  | "goals_5"
  | "goals_10"
  | "goals_25"
  | "goals_50"
  | "goals_100"
  | "volume_1000"
  | "volume_10000"
  | "volume_25000"
  | "volume_100000"
  | "volume_500000"
  | "volume_1000000";

export type BadgeDefinition = {
  id: BadgeId;
  nameKey: string;
  descriptionKey: string;
};

export function getNewlyEarnedBadges(
  previouslyEarned: ReadonlySet<BadgeId>,
  currentlyEarned: readonly BadgeId[],
): BadgeId[] {
  return currentlyEarned.filter((id) => !previouslyEarned.has(id));
}

export const badgeDefinitions: BadgeDefinition[] = [
  { id: "first_workout", nameKey: "badges_name_first_workout", descriptionKey: "badges_description_first_workout" },
  { id: "workouts_10", nameKey: "badges_name_workouts_10", descriptionKey: "badges_description_workouts_10" },
  { id: "workouts_25", nameKey: "badges_name_workouts_25", descriptionKey: "badges_description_workouts_25" },
  { id: "workouts_50", nameKey: "badges_name_workouts_50", descriptionKey: "badges_description_workouts_50" },
  { id: "workouts_100", nameKey: "badges_name_workouts_100", descriptionKey: "badges_description_workouts_100" },
  { id: "triple_week", nameKey: "badges_name_triple_week", descriptionKey: "badges_description_triple_week" },
  { id: "streak_4_weeks", nameKey: "badges_name_streak_4_weeks", descriptionKey: "badges_description_streak_4_weeks" },
  { id: "streak_12_weeks", nameKey: "badges_name_streak_12_weeks", descriptionKey: "badges_description_streak_12_weeks" },
  { id: "exercises_10", nameKey: "badges_name_exercises_10", descriptionKey: "badges_description_exercises_10" },
  { id: "exercises_25", nameKey: "badges_name_exercises_25", descriptionKey: "badges_description_exercises_25" },
  { id: "exercises_50", nameKey: "badges_name_exercises_50", descriptionKey: "badges_description_exercises_50" },
  { id: "bench_60", nameKey: "badges_name_bench_60", descriptionKey: "badges_description_bench_60" },
  { id: "bench_100", nameKey: "badges_name_bench_100", descriptionKey: "badges_description_bench_100" },
  { id: "squat_100", nameKey: "badges_name_squat_100", descriptionKey: "badges_description_squat_100" },
  { id: "deadlift_100", nameKey: "badges_name_deadlift_100", descriptionKey: "badges_description_deadlift_100" },
  { id: "personal_progress", nameKey: "badges_name_personal_progress", descriptionKey: "badges_description_personal_progress" },
  { id: "personal_progress_3", nameKey: "badges_name_personal_progress_3", descriptionKey: "badges_description_personal_progress_3" },
  { id: "favorite_5", nameKey: "badges_name_favorite_5", descriptionKey: "badges_description_favorite_5" },
  { id: "templates_5", nameKey: "badges_name_templates_5", descriptionKey: "badges_description_templates_5" },
  { id: "template_10", nameKey: "badges_name_template_10", descriptionKey: "badges_description_template_10" },
  { id: "weight_check_in", nameKey: "badges_name_weight_check_in", descriptionKey: "badges_description_weight_check_in" },
  { id: "goal_created", nameKey: "badges_name_goal_created", descriptionKey: "badges_description_goal_created" },
  { id: "goals_1", nameKey: "badges_name_goals_1", descriptionKey: "badges_description_goals_1" },
  { id: "goals_2", nameKey: "badges_name_goals_2", descriptionKey: "badges_description_goals_2" },
  { id: "goals_5", nameKey: "badges_name_goals_5", descriptionKey: "badges_description_goals_5" },
  { id: "goals_10", nameKey: "badges_name_goals_10", descriptionKey: "badges_description_goals_10" },
  { id: "goals_25", nameKey: "badges_name_goals_25", descriptionKey: "badges_description_goals_25" },
  { id: "goals_50", nameKey: "badges_name_goals_50", descriptionKey: "badges_description_goals_50" },
  { id: "goals_100", nameKey: "badges_name_goals_100", descriptionKey: "badges_description_goals_100" },
  { id: "volume_1000", nameKey: "badges_name_volume_1000", descriptionKey: "badges_description_volume_1000" },
  { id: "volume_10000", nameKey: "badges_name_volume_10000", descriptionKey: "badges_description_volume_10000" },
  { id: "volume_25000", nameKey: "badges_name_volume_25000", descriptionKey: "badges_description_volume_25000" },
  { id: "volume_100000", nameKey: "badges_name_volume_100000", descriptionKey: "badges_description_volume_100000" },
  { id: "volume_500000", nameKey: "badges_name_volume_500000", descriptionKey: "badges_description_volume_500000" },
  { id: "volume_1000000", nameKey: "badges_name_volume_1000000", descriptionKey: "badges_description_volume_1000000" },
];

function parsePositiveNumber(value?: string): number | null {
  if (!value?.trim()) return null;
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function parsePositiveInteger(value?: string): number | null {
  const parsed = parsePositiveNumber(value);
  return parsed != null && Number.isInteger(parsed) ? parsed : null;
}

function loggedExercises(workouts: StoredWorkout[]): Set<string> {
  const names = new Set<string>();
  for (const workout of workouts) {
    for (const exercise of workout.exercises ?? []) {
      if (exercise.exerciseUniqueName && (exercise.sets?.length ?? 0) > 0) {
        names.add(exercise.exerciseUniqueName);
      }
    }
  }
  return names;
}

function workoutWeekKey(completedAt: string): number | null {
  const date = new Date(completedAt);
  if (!Number.isFinite(date.getTime())) return null;
  const daysSinceMonday = (date.getDay() + 6) % 7;
  const monday = Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() - daysSinceMonday,
  );
  return Math.floor(monday / 86_400_000);
}

function longestWeeklyStreak(weekKeys: number[]): number {
  const sorted = [...new Set(weekKeys)].sort((a, b) => a - b);
  let longest = 0;
  let current = 0;
  let previous: number | null = null;
  for (const key of sorted) {
    current = previous != null && key === previous + 7 ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = key;
  }
  return longest;
}

function addThresholdBadges(
  earned: Set<BadgeId>,
  value: number,
  thresholds: Array<[number, BadgeId]>,
): void {
  for (const [threshold, badge] of thresholds) {
    if (value >= threshold) earned.add(badge);
  }
}

export function calculateEarnedBadges({
  workouts,
  goals,
  measurements,
  favoriteUniqueNames,
}: {
  workouts: StoredWorkout[];
  goals: Goal[];
  measurements: WeightMeasurement[];
  favoriteUniqueNames: string[];
}): BadgeId[] {
  const earned = new Set<BadgeId>();

  addThresholdBadges(earned, workouts.length, [
    [1, "first_workout"],
    [10, "workouts_10"],
    [25, "workouts_25"],
    [50, "workouts_50"],
    [100, "workouts_100"],
  ]);

  const weekKeys = workouts
    .map((workout) => workoutWeekKey(workout.completedAt))
    .filter((key): key is number => key != null);
  const workoutsPerWeek = new Map<number, number>();
  for (const key of weekKeys) {
    workoutsPerWeek.set(key, (workoutsPerWeek.get(key) ?? 0) + 1);
  }
  if ([...workoutsPerWeek.values()].some((count) => count >= 3)) {
    earned.add("triple_week");
  }
  const streak = longestWeeklyStreak(weekKeys);
  if (streak >= 4) earned.add("streak_4_weeks");
  if (streak >= 12) earned.add("streak_12_weeks");

  const exerciseNames = loggedExercises(workouts);
  addThresholdBadges(earned, exerciseNames.size, [
    [10, "exercises_10"],
    [25, "exercises_25"],
    [50, "exercises_50"],
  ]);

  const barbellThresholds: Array<[string, number, BadgeId]> = [
    ["barbell_bench_press", 60, "bench_60"],
    ["barbell_bench_press", 100, "bench_100"],
    ["barbell_squat", 100, "squat_100"],
    ["deadlift", 100, "deadlift_100"],
  ];
  for (const workout of workouts) {
    for (const exercise of workout.exercises ?? []) {
      for (const set of exercise.sets ?? []) {
        const weight = parsePositiveNumber(set.weight);
        const reps = parsePositiveInteger(set.reps);
        if (weight == null || reps == null) continue;
        for (const [exerciseName, threshold, badge] of barbellThresholds) {
          if (exercise.exerciseUniqueName === exerciseName && weight >= threshold) {
            earned.add(badge);
          }
        }
      }
    }
  }

  const previousBestByExercise = new Map<string, number>();
  const improvedExercises = new Set<string>();
  const chronologicalWorkouts = [...workouts].sort(
    (a, b) => a.completedAt.localeCompare(b.completedAt) || a.id.localeCompare(b.id),
  );
  for (const workout of chronologicalWorkouts) {
    const workoutBests = new Map<string, number>();
    for (const exercise of workout.exercises ?? []) {
      if (!exercise.exerciseUniqueName) continue;
      for (const set of exercise.sets ?? []) {
        const weight = parsePositiveNumber(set.weight);
        if (weight == null) continue;
        const previous = workoutBests.get(exercise.exerciseUniqueName) ?? 0;
        workoutBests.set(exercise.exerciseUniqueName, Math.max(previous, weight));
      }
    }
    for (const [exerciseName, weight] of workoutBests) {
      const previousBest = previousBestByExercise.get(exerciseName);
      if (previousBest != null && weight > previousBest) {
        improvedExercises.add(exerciseName);
      }
      previousBestByExercise.set(
        exerciseName,
        Math.max(previousBest ?? 0, weight),
      );
    }
  }
  if (improvedExercises.size > 0) earned.add("personal_progress");
  if (improvedExercises.size >= 3) earned.add("personal_progress_3");

  const favoriteNames = new Set(favoriteUniqueNames);
  const completedFavoriteExercises = new Set<string>();
  const templateCounts = new Map<string, number>();
  for (const workout of workouts) {
    for (const exercise of workout.exercises ?? []) {
      if (
        favoriteNames.has(exercise.exerciseUniqueName) &&
        (exercise.sets?.length ?? 0) > 0
      ) {
        completedFavoriteExercises.add(exercise.exerciseUniqueName);
      }
    }
    const templateKey = workout.templateId?.trim()
      ? `id:${workout.templateId.trim()}`
      : workout.templateName?.trim()
        ? `name:${workout.templateName.trim().toLocaleLowerCase()}`
        : null;
    if (templateKey) {
      templateCounts.set(templateKey, (templateCounts.get(templateKey) ?? 0) + 1);
    }
  }
  if (completedFavoriteExercises.size >= 5) earned.add("favorite_5");
  if (templateCounts.size >= 5) earned.add("templates_5");
  if ([...templateCounts.values()].some((count) => count >= 10)) {
    earned.add("template_10");
  }

  if (measurements.length > 0) earned.add("weight_check_in");
  if (goals.length > 0) earned.add("goal_created");
  const completedGoals = goals.filter(
    (goal) =>
      calculateGoalProgress(goal, workouts, measurements).status === "achieved",
  ).length;
  addThresholdBadges(earned, completedGoals, [
    [1, "goals_1"],
    [2, "goals_2"],
    [5, "goals_5"],
    [10, "goals_10"],
    [25, "goals_25"],
    [50, "goals_50"],
    [100, "goals_100"],
  ]);

  let totalVolumeKg = 0;
  for (const workout of workouts) {
    for (const exercise of workout.exercises ?? []) {
      for (const set of exercise.sets ?? []) {
        const weight = parsePositiveNumber(set.weight);
        const reps = parsePositiveInteger(set.reps);
        if (weight != null && reps != null) totalVolumeKg += weight * reps;
      }
    }
  }
  addThresholdBadges(earned, totalVolumeKg, [
    [1_000, "volume_1000"],
    [10_000, "volume_10000"],
    [25_000, "volume_25000"],
    [100_000, "volume_100000"],
    [500_000, "volume_500000"],
    [1_000_000, "volume_1000000"],
  ]);

  return badgeDefinitions
    .map(({ id }) => id)
    .filter((id) => earned.has(id));
}
