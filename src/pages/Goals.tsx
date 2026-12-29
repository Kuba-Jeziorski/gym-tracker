import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { ConfirmModal } from "../components/ConfirmModal";
import { Select } from "../components/Select";
import { useAuth } from "../contexts/AuthContext";
import { useCompletedWorkouts } from "../contexts/CompletedWorkoutsContext";
import { useCustomExercises } from "../contexts/CustomExercisesContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useWeightLogs } from "../contexts/WeightLogsContext";
import { useWeightUnit } from "../contexts/WeightUnitContext";
import { calculateGoalProgress, type Goal } from "../helpers/goals";
import { formatWeightDate } from "../helpers/weightMeasurements";
import { kgToLb, lbToKg } from "../helpers/weightConversion";
import { goalFromRow, fetchGoals, insertGoal, updateGoalById, deleteGoalById, type GoalUpdate, type GoalRow } from "../services/goalsDb";
import { cn } from "../lib/utils";

type GoalFormType = Goal["type"];

function displayWeight(kg: number, unit: "kg" | "lb"): string {
  const value = unit === "lb" ? kgToLb(kg) : kg;
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function weightForInput(kg: number | null, unit: "kg" | "lb"): string {
  if (kg == null) return "";
  const value = unit === "lb" ? kgToLb(kg) : kg;
  return String(Math.round(value * 100000) / 100000);
}

function parseWeightInput(value: string, unit: "kg" | "lb"): number | null {
  const parsed = Number(value.replace(",", "."));
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  const kg = unit === "lb" ? lbToKg(parsed) : parsed;
  const rounded = Math.round(kg * 100) / 100;
  return rounded > 0 ? rounded : null;
}

function formatGoalValue(value: number, type: GoalFormType, unit: "kg" | "lb", t: (key: string) => string): string {
  if (type === "workout_count") return String(value);
  return `${displayWeight(value, unit)} ${t(unit === "kg" ? "unit_kg" : "unit_lb")}`;
}

export function Goals() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { weightUnit } = useWeightUnit();
  const { measurements, isLoading: weightsLoading, isError: weightsError } = useWeightLogs();
  const { workouts, isLoading: workoutsLoading, isError: workoutsError } = useCompletedWorkouts();
  const { allExercises, isLoading: exercisesLoading, isError: exercisesError } = useCustomExercises();
  const queryClient = useQueryClient();
  const userId = user?.id ?? null;

  const goalsQuery = useQuery({
    queryKey: ["goals", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await fetchGoals(userId!);
      if (error) throw error;
      return ((data ?? []) as GoalRow[]).map(goalFromRow);
    },
  });
  const goals = goalsQuery.data ?? [];
  const saveMutation = useMutation({
    mutationFn: async ({ goal, id }: { goal: GoalUpdate; id: string | null }) => {
      if (!userId) throw new Error("Cannot save a goal without an authenticated user.");
      const { error } = id
        ? await updateGoalById(userId, id, goal)
        : await insertGoal({ ...goal, user_id: userId });
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["goals", userId] });
    },
  });
  const deleteMutation = useMutation({
    mutationFn: async (goalId: string) => {
      if (!userId) throw new Error("Cannot delete a goal without an authenticated user.");
      const { error } = await deleteGoalById(userId, goalId);
      if (error) throw error;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["goals", userId] });
    },
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalType, setGoalType] = useState<GoalFormType>("body_weight");
  const [title, setTitle] = useState("");
  const [targetWeight, setTargetWeight] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [targetWorkouts, setTargetWorkouts] = useState("");
  const [exerciseUniqueName, setExerciseUniqueName] = useState("");
  const [targetExerciseWeight, setTargetExerciseWeight] = useState("");
  const [targetReps, setTargetReps] = useState("");
  const [formError, setFormError] = useState("");
  const [formSaving, setFormSaving] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Goal | null>(null);
  const [deleteError, setDeleteError] = useState("");

  const selectedGoal = goals.find((goal) => goal.id === selectedGoalId) ?? null;
  const latestMeasurement = useMemo(
    () => [...measurements].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null,
    [measurements],
  );
  const selectedProgress = selectedGoal
    ? calculateGoalProgress(selectedGoal, workouts, measurements)
    : null;
  const progressByGoal = useMemo(
    () => new Map(goals.map((goal) => [
      goal.id,
      calculateGoalProgress(goal, workouts, measurements),
    ])),
    [goals, workouts, measurements],
  );
  const achievedCount = [...progressByGoal.values()].filter((item) => item.status === "achieved").length;
  const activeGoals = goals.filter((goal) => progressByGoal.get(goal.id)?.status !== "achieved");
  const completedGoals = goals.filter((goal) => progressByGoal.get(goal.id)?.status === "achieved");
  const sourceDataLoading = weightsLoading || workoutsLoading || exercisesLoading;
  const sourceDataError = weightsError || workoutsError || exercisesError;
  const weightUnitLabel = t(weightUnit === "kg" ? "unit_kg" : "unit_lb");
  const formStartingMeasurement = editingGoal?.type === "body_weight" && goalType === "body_weight"
    ? measurements.find((item) => item.date === editingGoal.startingMeasurementDate) ?? null
    : latestMeasurement;
  const exerciseOptions = allExercises
    .filter((item) => item.weight && item.reps)
    .map((exercise) => ({
      value: exercise.unique_name,
      label: exercise.unique_name.startsWith("custom_") ? exercise.name : t(exercise.unique_name),
    }));
  if (
    editingGoal?.type === "exercise_performance" &&
    editingGoal.exerciseUniqueName &&
    !exerciseOptions.some((option) => option.value === editingGoal.exerciseUniqueName)
  ) {
    exerciseOptions.push({
      value: editingGoal.exerciseUniqueName,
      label: `${editingGoal.exerciseName ?? editingGoal.exerciseUniqueName} (${t("goals_exerciseUnavailable")})`,
    });
  }

  useEffect(() => {
    if (!formOpen && !selectedGoal && !deleteTarget) return;
    const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]');
    const dialog = dialogs[dialogs.length - 1];
    if (!dialog) return;
    const returnFocus = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const getFocusable = () =>
      [...dialog.querySelectorAll<HTMLElement>(
        'button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
      )].filter((element) => element.tabIndex >= 0);
    if (!dialog.contains(document.activeElement)) getFocusable()[0]?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (event.target instanceof HTMLElement && event.target.getAttribute("aria-expanded") === "true") return;
        event.preventDefault();
        if (deleteTarget) setDeleteTarget(null);
        else if (formOpen) setFormOpen(false);
        else setSelectedGoalId(null);
        return;
      }
      if (event.key === "Tab") {
        const focusable = getFocusable();
        if (focusable.length === 0) {
          event.preventDefault();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (returnFocus?.isConnected) returnFocus.focus();
    };
  }, [formOpen, selectedGoalId, deleteTarget]);

  const resetForm = () => {
    setEditingGoal(null);
    setGoalType("body_weight");
    setTitle("");
    setTargetWeight("");
    setStartDate("");
    setEndDate("");
    setTargetWorkouts("");
    setExerciseUniqueName("");
    setTargetExerciseWeight("");
    setTargetReps("");
    setFormError("");
  };

  const handleEdit = (goal: Goal) => {
    setEditingGoal(goal);
    setGoalType(goal.type);
    setTitle(goal.title);
    setTargetWeight(weightForInput(goal.targetWeightKg, weightUnit));
    setStartDate(goal.startDate ?? "");
    setEndDate(goal.endDate ?? "");
    setTargetWorkouts(goal.targetWorkouts?.toString() ?? "");
    setExerciseUniqueName(goal.exerciseUniqueName ?? "");
    setTargetExerciseWeight(weightForInput(goal.targetExerciseWeightKg, weightUnit));
    setTargetReps(goal.targetReps?.toString() ?? "");
    setFormError("");
    setSelectedGoalId(null);
    setFormOpen(true);
  };

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const cleanTitle = title.trim();
    if (!cleanTitle || cleanTitle.length > 80) {
      setFormError(t("goals_invalidTitle"));
      return;
    }

    const payload: GoalUpdate = {
      type: goalType,
      title: cleanTitle,
      starting_measurement_date: null,
      target_weight_kg: null,
      start_date: null,
      end_date: null,
      target_workouts: null,
      exercise_unique_name: null,
      exercise_name: null,
      target_exercise_weight_kg: null,
      target_reps: null,
    };

    if (goalType === "body_weight") {
      const existingBodyGoal = editingGoal?.type === "body_weight" ? editingGoal : null;
      const target = existingBodyGoal && targetWeight === weightForInput(existingBodyGoal.targetWeightKg, weightUnit)
        ? existingBodyGoal.targetWeightKg
        : parseWeightInput(targetWeight, weightUnit);
      const startingDate = existingBodyGoal?.startingMeasurementDate ?? latestMeasurement?.date;
      if (!startingDate || target == null || (
        target === formStartingMeasurement?.weightKg && target !== existingBodyGoal?.targetWeightKg
      )) {
        setFormError(t("goals_invalidBodyWeight"));
        return;
      }
      payload.starting_measurement_date = startingDate;
      payload.target_weight_kg = target;
    } else if (goalType === "workout_count") {
      const count = Number(targetWorkouts);
      if (!startDate || !endDate || endDate < startDate || !Number.isInteger(count) || count < 1) {
        setFormError(t("goals_invalidWorkoutCount"));
        return;
      }
      payload.start_date = startDate;
      payload.end_date = endDate;
      payload.target_workouts = count;
    } else {
      const exercise = allExercises.find((item) => item.unique_name === exerciseUniqueName);
      const existingExerciseGoal = editingGoal?.type === "exercise_performance" ? editingGoal : null;
      const target = existingExerciseGoal && targetExerciseWeight === weightForInput(existingExerciseGoal.targetExerciseWeightKg, weightUnit)
        ? existingExerciseGoal.targetExerciseWeightKg
        : parseWeightInput(targetExerciseWeight, weightUnit);
      const reps = Number(targetReps);
      const unchangedUnavailable = (!exercise || !exercise.weight || !exercise.reps) && exerciseUniqueName !== "" &&
        exerciseUniqueName === existingExerciseGoal?.exerciseUniqueName;
      if ((!unchangedUnavailable && (!exercise || !exercise.weight || !exercise.reps)) || target == null || !Number.isInteger(reps) || reps < 1) {
        setFormError(t("goals_invalidPerformance"));
        return;
      }
      payload.exercise_unique_name = exerciseUniqueName;
      payload.exercise_name = exercise
        ? exercise.unique_name.startsWith("custom_") ? exercise.name : t(exercise.unique_name)
        : existingExerciseGoal?.exerciseName ?? exerciseUniqueName;
      payload.target_exercise_weight_kg = target;
      payload.target_reps = reps;
    }

    setFormSaving(true);
    try {
      await saveMutation.mutateAsync({ goal: payload, id: editingGoal?.id ?? null });
      resetForm();
      setFormOpen(false);
    } catch {
      setFormError(t("goals_saveFailed"));
    } finally {
      setFormSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError("");
    try {
      await deleteMutation.mutateAsync(deleteTarget.id);
      setSelectedGoalId(null);
      setDeleteTarget(null);
    } catch {
      setDeleteError(t("goals_deleteFailed"));
      setDeleteTarget(null);
    }
  };

  const titleForGoal = (goal: Goal) =>
    goal.title || t("goals_untitled");

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="mb-1 text-2xl font-semibold text-brand-dark">{t("goals_title")}</h1>
          <p className="text-brand-text-muted">{t("goals_description")}</p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetForm();
            setFormOpen(true);
          }}
          className="rounded-lg bg-brand-primary px-4 py-2.5 text-sm font-medium text-brand-bg transition-colors hover:bg-brand-primary-hover"
        >
          {t("goals_add")}
        </button>
      </header>

      {goalsQuery.isLoading ? (
        <p className="text-sm text-brand-text-muted">{t("loading")}</p>
      ) : goalsQuery.isError ? (
        <p role="alert" className="text-sm text-red-500">{t("goals_loadFailed")}</p>
      ) : (
        <>
          {sourceDataError && <p role="alert" className="text-sm text-amber-700">{t("goals_sourceLoadFailed")}</p>}
          <section className="rounded-xl border border-brand-border bg-brand-bg-soft px-4 py-3">
            <p className="text-sm text-brand-text">
              {t("goals_achievedSummary").replace("{achieved}", String(achievedCount)).replace("{total}", String(goals.length))}
            </p>
          </section>
          {goals.length === 0 && <p className="text-sm text-brand-text-muted">{t("goals_empty")}</p>}
          {[
            { key: "active", title: t("goals_active"), items: activeGoals, empty: t("goals_noActive") },
            { key: "completed", title: t("goals_completed"), items: completedGoals, empty: t("goals_noCompleted") },
          ].map((group) => (
            <section key={group.key} aria-labelledby={`goals-${group.key}-title`}>
              <h2 id={`goals-${group.key}-title`} className="mb-3 text-lg font-medium text-brand-dark">{group.title}</h2>
              {group.key === "active" && activeGoals.some((goal) => {
                const status = progressByGoal.get(goal.id)?.status;
                return status === "expired" || status === "missing";
              }) && <p className="mb-3 text-sm text-brand-text-muted">{t("goals_unfinishedHint")}</p>}
              {group.items.length === 0 ? (
                <p className="text-sm text-brand-text-muted">{group.empty}</p>
              ) : (
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {group.items.map((goal) => {
                    const progress = progressByGoal.get(goal.id);
                    const percent = progress?.percent ?? 0;
                    return (
                      <li key={goal.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedGoalId(goal.id)}
                          aria-haspopup="dialog"
                          className="w-full rounded-xl border border-brand-border bg-brand-bg-soft px-4 py-4 text-left transition-colors hover:border-brand-primary/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-primary"
                        >
                          <span className="block truncate text-sm font-medium text-brand-dark">{titleForGoal(goal)}</span>
                          <span
                            role="progressbar"
                            aria-label={titleForGoal(goal)}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={Math.round(percent)}
                            className="mt-3 block h-1.5 overflow-hidden rounded-full bg-brand-border"
                          >
                            <span
                              className="block h-full rounded-full bg-brand-primary transition-[width]"
                              style={{ width: `${percent}%` }}
                            />
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ))}
        </>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4" role="dialog" aria-modal="true" aria-labelledby="goal-form-title">
          <button type="button" tabIndex={-1} className="absolute inset-0 bg-black/60" aria-label={t("goals_close")} onClick={() => setFormOpen(false)} />
          <form onSubmit={(event) => void handleSave(event)} className="relative my-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-brand-border bg-brand-bg-soft p-5 shadow-lg sm:p-6">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h2 id="goal-form-title" className="text-lg font-semibold text-brand-dark">{t(editingGoal ? "goals_editTitle" : "goals_newTitle")}</h2>
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg p-2 text-brand-text-muted hover:bg-brand-bg hover:text-brand-text" aria-label={t("goals_close")}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <div className="flex flex-col gap-4">
              <div>
                <label htmlFor="goal-type" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_type")}</label>
                <Select
                  inputId="goal-type"
                  value={goalType}
                  onChange={(value) => {
                    if (value === "body_weight" || value === "workout_count" || value === "exercise_performance") setGoalType(value);
                  }}
                  options={[
                    { value: "body_weight", label: t("goals_typeBodyWeight") },
                    { value: "workout_count", label: t("goals_typeWorkoutCount") },
                    { value: "exercise_performance", label: t("goals_typeExercisePerformance") },
                  ]}
                  isClearable={false}
                  className="min-w-0 w-full"
                />
              </div>
              <div>
                <label htmlFor="goal-title" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_titleLabel")}</label>
                <input id="goal-title" autoFocus maxLength={80} required value={title} onChange={(event) => setTitle(event.target.value)} className="h-11 w-full rounded-lg border border-brand-border bg-brand-bg px-3 text-brand-text" />
              </div>

              {goalType === "body_weight" && (
                <div className="flex flex-col gap-3">
                  <div>
                    <label htmlFor="goal-target-weight" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_targetWeight")}</label>
                    <div className="flex items-center gap-2">
                      <input id="goal-target-weight" type="number" inputMode="decimal" min="0.01" step="any" required value={targetWeight} onChange={(event) => setTargetWeight(event.target.value)} className="h-11 w-36 rounded-lg border border-brand-border bg-brand-bg px-3 text-brand-text" />
                      <span className="text-sm text-brand-text-muted">{weightUnitLabel}</span>
                    </div>
                  </div>
                  {weightsLoading ? (
                    <p className="text-sm text-brand-text-muted">{t("loading")}</p>
                  ) : formStartingMeasurement ? (
                    <p className="text-sm text-brand-text-muted">
                      {t("goals_startingMeasurement")}: {displayWeight(formStartingMeasurement.weightKg, weightUnit)} {weightUnitLabel} · {formatWeightDate(formStartingMeasurement.date)}
                    </p>
                  ) : (
                    <p className="text-sm text-amber-700">{t(editingGoal?.type === "body_weight" ? "goals_measurementMissing" : "goals_needWeightMeasurement")}</p>
                  )}
                  <p className="text-sm text-brand-text-muted">{t("goals_privateHint")}</p>
                </div>
              )}

              {goalType === "workout_count" && (
                <>
                  <div>
                    <label htmlFor="goal-start-date" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_startDate")}</label>
                    <input id="goal-start-date" type="date" required value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-11 w-full rounded-lg border border-brand-border bg-brand-bg px-3 text-brand-text" />
                  </div>
                  <div>
                    <label htmlFor="goal-end-date" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_endDate")}</label>
                    <input id="goal-end-date" type="date" min={startDate || undefined} required value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-11 w-full rounded-lg border border-brand-border bg-brand-bg px-3 text-brand-text" />
                  </div>
                  <div>
                    <label htmlFor="goal-workout-count" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_workoutTarget")}</label>
                    <input id="goal-workout-count" type="number" min="1" step="1" required value={targetWorkouts} onChange={(event) => setTargetWorkouts(event.target.value)} className="h-11 w-36 rounded-lg border border-brand-border bg-brand-bg px-3 text-brand-text" />
                  </div>
                </>
              )}

              {goalType === "exercise_performance" && (
                <>
                  <div>
                    <label htmlFor="goal-exercise" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_exercise")}</label>
                    <Select
                      inputId="goal-exercise"
                      value={exerciseUniqueName}
                      onChange={setExerciseUniqueName}
                      options={exerciseOptions}
                      placeholder={t("goals_selectExercise")}
                      isClearable={false}
                      className="min-w-0 w-full"
                    />
                  </div>
                  <div>
                    <label htmlFor="goal-exercise-weight" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_targetWeight")}</label>
                    <div className="flex items-center gap-2">
                      <input id="goal-exercise-weight" type="number" inputMode="decimal" min="0.01" step="any" required value={targetExerciseWeight} onChange={(event) => setTargetExerciseWeight(event.target.value)} className="h-11 w-36 rounded-lg border border-brand-border bg-brand-bg px-3 text-brand-text" />
                      <span className="text-sm text-brand-text-muted">{weightUnitLabel}</span>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="goal-reps" className="mb-1.5 block text-sm font-medium text-brand-text-muted">{t("goals_targetReps")}</label>
                    <input id="goal-reps" type="number" min="1" step="1" required value={targetReps} onChange={(event) => setTargetReps(event.target.value)} className="h-11 w-36 rounded-lg border border-brand-border bg-brand-bg px-3 text-brand-text" />
                  </div>
                  <p className="text-sm text-brand-text-muted">{t("goals_performanceHint")}</p>
                </>
              )}
            </div>
            {sourceDataError && <p role="alert" className="mt-4 text-sm text-amber-700">{t("goals_sourceLoadFailed")}</p>}
            {formError && <p role="alert" className="mt-4 text-sm text-red-500">{formError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setFormOpen(false)} className="rounded-lg border border-brand-border px-4 py-2 text-sm font-medium text-brand-text-muted hover:bg-brand-bg">{t("weight_cancel")}</button>
              <button type="submit" disabled={formSaving || sourceDataLoading || sourceDataError || (goalType === "body_weight" && !latestMeasurement && editingGoal?.type !== "body_weight")} className={cn("rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-brand-bg hover:bg-brand-primary-hover", (formSaving || sourceDataLoading || sourceDataError) && "pointer-events-none opacity-70")}>
                {formSaving ? t("loading") : t("goals_save")}
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedGoal && selectedProgress && (
        <div className="fixed inset-0 z-40 flex items-center justify-center overflow-y-auto p-4" role="dialog" aria-modal="true" aria-labelledby="goal-details-title">
          <button type="button" tabIndex={-1} className="absolute inset-0 bg-black/60" aria-label={t("goals_close")} onClick={() => setSelectedGoalId(null)} />
          <section className="relative my-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-xl border border-brand-border bg-brand-bg-soft p-5 shadow-lg sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 id="goal-details-title" className="text-lg font-semibold text-brand-dark">{titleForGoal(selectedGoal)}</h2>
                <p className="mt-1 text-sm text-brand-text-muted">{t(`goals_status_${selectedProgress.status}`)}</p>
              </div>
              <button type="button" onClick={() => setSelectedGoalId(null)} className="rounded-lg p-2 text-brand-text-muted hover:bg-brand-bg hover:text-brand-text" aria-label={t("goals_close")}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <p className="mb-4 text-sm text-brand-text-muted">{t(`goals_description_${selectedGoal.type}`)}</p>
            <div className="rounded-lg border border-brand-border bg-brand-bg p-4">
              <div className="flex items-baseline justify-between gap-4">
                <span className="text-sm text-brand-text-muted">{t("goals_progress")}</span>
                <span className="text-sm font-medium text-brand-dark">{selectedProgress.percent.toFixed(0)}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand-border">
                <div className="h-full rounded-full bg-brand-primary" style={{ width: `${selectedProgress.percent}%` }} />
              </div>
              <p className="mt-3 text-sm text-brand-text">
                {selectedProgress.status === "missing"
                  ? t("goals_measurementMissing")
                  : selectedProgress.currentValue == null
                    ? t("goals_noMatchingData")
                    : selectedGoal.type === "workout_count"
                      ? `${formatGoalValue(selectedProgress.currentValue, selectedGoal.type, weightUnit, t)} / ${formatGoalValue(selectedProgress.targetValue, selectedGoal.type, weightUnit, t)} ${t("goals_workoutsUnit")}`
                      : `${formatGoalValue(selectedProgress.currentValue, selectedGoal.type, weightUnit, t)} / ${formatGoalValue(selectedProgress.targetValue, selectedGoal.type, weightUnit, t)}`}
              </p>
            </div>

            {selectedGoal.type === "body_weight" && (
              <div className="mt-4 space-y-2 text-sm text-brand-text">
                {(() => {
                  const baseline = measurements.find((item) => item.date === selectedGoal.startingMeasurementDate);
                  const latest = [...measurements].sort((a, b) => b.date.localeCompare(a.date))[0] ?? null;
                  return (
                    <>
                      <p>{t("goals_startingMeasurement")}: {baseline ? `${displayWeight(baseline.weightKg, weightUnit)} ${weightUnitLabel} · ${formatWeightDate(baseline.date)}` : t("goals_measurementMissing")}</p>
                      <p>{t("goals_latestMeasurement")}: {latest ? `${displayWeight(latest.weightKg, weightUnit)} ${weightUnitLabel} · ${formatWeightDate(latest.date)}` : t("goals_measurementMissing")}</p>
                      {selectedProgress.isStale && <p role="status" className="text-amber-700">{t("goals_staleMeasurement")}</p>}
                    </>
                  );
                })()}
              </div>
            )}
            {selectedGoal.type === "workout_count" && (
              <div className="mt-4 space-y-2 text-sm text-brand-text">
                <p>{t("goals_period")}: {formatWeightDate(selectedGoal.startDate ?? "")} – {formatWeightDate(selectedGoal.endDate ?? "")}</p>
                {selectedProgress.status === "expired" && <p role="status" className="text-amber-700">{t("goals_periodEnded")}</p>}
              </div>
            )}
            {selectedGoal.type === "exercise_performance" && (
              <div className="mt-4 space-y-2 text-sm text-brand-text">
                <p>{t("goals_exercise")}: {selectedGoal.exerciseName ?? selectedGoal.exerciseUniqueName}</p>
                <p>{t("goals_targetReps")}: {selectedGoal.targetReps}</p>
                <p className="text-brand-text-muted">{t("goals_performanceHint")}</p>
              </div>
            )}
            <div className="mt-6 flex justify-between gap-3">
              <button type="button" onClick={() => setDeleteTarget(selectedGoal)} className="rounded-lg border border-brand-border px-4 py-2 text-sm font-medium text-red-600 hover:bg-brand-bg">{t("goals_delete")}</button>
              <div className="flex gap-3">
                <button type="button" onClick={() => handleEdit(selectedGoal)} className="rounded-lg border border-brand-border px-4 py-2 text-sm font-medium text-brand-text-muted hover:bg-brand-bg">{t("goals_edit")}</button>
                <button type="button" onClick={() => setSelectedGoalId(null)} className="rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-brand-bg hover:bg-brand-primary-hover">{t("goals_close")}</button>
              </div>
            </div>
          </section>
        </div>
      )}

      {deleteError && <p role="alert" className="text-sm text-red-500">{deleteError}</p>}
      <ConfirmModal
        open={deleteTarget != null}
        title={t("goals_deleteTitle")}
        message={t("goals_deleteMessage")}
        confirmLabel={t("goals_delete")}
        cancelLabel={t("weight_cancel")}
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
