import type { StoredWorkout } from "../data/workoutStorage";
import type { WeightMeasurement } from "./weightMeasurements";
import { localDateInputValue } from "./weightMeasurements.ts";

export type GoalType = "body_weight" | "workout_count" | "exercise_performance";
export type GoalStatus = "active" | "achieved" | "expired" | "missing";

export type Goal = {
  id: string;
  type: GoalType;
  title: string;
  startingMeasurementDate: string | null;
  targetWeightKg: number | null;
  startDate: string | null;
  endDate: string | null;
  targetWorkouts: number | null;
  exerciseUniqueName: string | null;
  exerciseName: string | null;
  targetExerciseWeightKg: number | null;
  targetReps: number | null;
};

export type GoalProgress = {
  percent: number;
  currentValue: number | null;
  targetValue: number;
  status: GoalStatus;
  isStale: boolean;
};

const STALE_AFTER_DAYS = 30;

function parseNumber(value: string | undefined): number | null {
  if (value == null || value.trim() === "") return null;
  const parsed = Number(value.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}

function daysBetween(start: string, end: string): number {
  const [startYear, startMonth, startDay] = start.split("-").map(Number);
  const [endYear, endMonth, endDay] = end.split("-").map(Number);
  const startTime = Date.UTC(startYear, startMonth - 1, startDay);
  const endTime = Date.UTC(endYear, endMonth - 1, endDay);
  return Math.floor((endTime - startTime) / 86_400_000);
}

function isReached(current: number, target: number, baseline: number): boolean {
  return target < baseline ? current <= target : current >= target;
}

function bodyWeightProgress(
  goal: Goal,
  measurements: WeightMeasurement[],
  today: string,
): GoalProgress {
  const startingMeasurement = measurements.find(
    (item) => item.date === goal.startingMeasurementDate,
  );
  const latestMeasurement = [...measurements].sort((a, b) =>
    b.date.localeCompare(a.date),
  )[0];
  const target = goal.targetWeightKg ?? 0;
  if (
    !startingMeasurement ||
    !latestMeasurement ||
    goal.targetWeightKg == null
  ) {
    return {
      percent: 0,
      currentValue: latestMeasurement?.weightKg ?? null,
      targetValue: target,
      status: "missing",
      isStale: latestMeasurement
        ? daysBetween(latestMeasurement.date, today) > STALE_AFTER_DAYS
        : false,
    };
  }

  const baseline = startingMeasurement.weightKg;
  const isStale = daysBetween(latestMeasurement.date, today) > STALE_AFTER_DAYS;
  if (baseline === target) {
    return {
      percent: 100,
      currentValue: latestMeasurement.weightKg,
      targetValue: target,
      status: "achieved",
      isStale,
    };
  }
  const reached = isReached(latestMeasurement.weightKg, target, baseline);
  const distance = target < baseline ? baseline - target : target - baseline;
  const progress = target < baseline
    ? (baseline - latestMeasurement.weightKg) / distance
    : (latestMeasurement.weightKg - baseline) / distance;

  return {
    percent: reached ? 100 : Math.max(0, Math.min(100, progress * 100)),
    currentValue: latestMeasurement.weightKg,
    targetValue: target,
    status: reached ? "achieved" : "active",
    isStale,
  };
}

function workoutCountProgress(
  goal: Goal,
  workouts: StoredWorkout[],
  today: string,
): GoalProgress {
  const startDate = goal.startDate ?? "";
  const endDate = goal.endDate ?? "";
  const count = workouts.filter((workout) => {
    const completedDate = localDateInputValue(new Date(workout.completedAt));
    return completedDate >= startDate && completedDate <= endDate;
  }).length;
  const target = goal.targetWorkouts ?? 0;
  const achieved = count >= target;
  return {
    percent: target > 0 ? Math.min(100, (count / target) * 100) : 0,
    currentValue: count,
    targetValue: target,
    status: achieved ? "achieved" : today > endDate ? "expired" : "active",
    isStale: false,
  };
}

function exercisePerformanceProgress(
  goal: Goal,
  workouts: StoredWorkout[],
): GoalProgress {
  const targetWeight = goal.targetExerciseWeightKg ?? 0;
  const targetReps = goal.targetReps ?? 0;
  let bestWeight: number | null = null;

  for (const workout of workouts) {
    for (const exercise of workout.exercises ?? []) {
      if (exercise.exerciseUniqueName !== goal.exerciseUniqueName) continue;
      for (const set of exercise.sets ?? []) {
        const weight = parseNumber(set.weight);
        const reps = parseNumber(set.reps);
        if (weight == null || weight < 0 || reps == null || reps < targetReps) continue;
        if (bestWeight == null || weight > bestWeight) bestWeight = weight;
      }
    }
  }

  const achieved = bestWeight != null && bestWeight >= targetWeight;
  return {
    percent: bestWeight == null || targetWeight <= 0
      ? 0
      : Math.min(100, (bestWeight / targetWeight) * 100),
    currentValue: bestWeight,
    targetValue: targetWeight,
    status: achieved ? "achieved" : "active",
    isStale: false,
  };
}

export function calculateGoalProgress(
  goal: Goal,
  workouts: StoredWorkout[],
  measurements: WeightMeasurement[],
  today = localDateInputValue(),
): GoalProgress {
  if (goal.type === "body_weight") {
    return bodyWeightProgress(goal, measurements, today);
  }
  if (goal.type === "workout_count") {
    return workoutCountProgress(goal, workouts, today);
  }
  return exercisePerformanceProgress(goal, workouts);
}
