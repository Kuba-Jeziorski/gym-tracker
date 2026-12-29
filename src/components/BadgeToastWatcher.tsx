import { useEffect, useMemo, useRef } from "react";
import { Award, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { useAuth } from "../contexts/AuthContext";
import { useCompletedWorkouts } from "../contexts/CompletedWorkoutsContext";
import { useFavoriteExercises } from "../contexts/FavoriteExercisesContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useWeightLogs } from "../contexts/WeightLogsContext";
import {
  badgeDefinitions,
  calculateEarnedBadges,
  getNewlyEarnedBadges,
  type BadgeId,
} from "../helpers/badges";
import { goalFromRow, fetchGoals, type GoalRow } from "../services/goalsDb";

type BadgeSnapshot = {
  userId: string;
  earned: Set<BadgeId>;
};

export function BadgeToastWatcher() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { workouts, isLoading: workoutsLoading, isError: workoutsError } = useCompletedWorkouts();
  const { measurements, isLoading: weightsLoading, isError: weightsError } = useWeightLogs();
  const { favoriteUniqueNames, isLoading: favoritesLoading } = useFavoriteExercises();

  const goalsQuery = useQuery({
    queryKey: ["goals", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      if (!userId) throw new Error("Cannot load badges without an authenticated user.");
      const { data, error } = await fetchGoals(userId);
      if (error) throw error;
      return ((data ?? []) as GoalRow[]).map(goalFromRow);
    },
  });
  const goals = goalsQuery.data ?? [];
  const earnedBadges = useMemo(
    () => calculateEarnedBadges({
      workouts,
      goals,
      measurements,
      favoriteUniqueNames,
    }),
    [workouts, goals, measurements, favoriteUniqueNames],
  );
  const snapshotRef = useRef<BadgeSnapshot | null>(null);
  const isLoading = workoutsLoading || weightsLoading || favoritesLoading || goalsQuery.isLoading;
  const hasError = workoutsError || weightsError || goalsQuery.isError;

  useEffect(() => {
    if (!userId) {
      snapshotRef.current = null;
      return;
    }
    if (isLoading || hasError) return;

    const currentSnapshot = new Set(earnedBadges);
    const previousSnapshot = snapshotRef.current;
    snapshotRef.current = { userId, earned: currentSnapshot };
    if (!previousSnapshot || previousSnapshot.userId !== userId) return;

    for (const badgeId of getNewlyEarnedBadges(previousSnapshot.earned, earnedBadges)) {
      const badge = badgeDefinitions.find((item) => item.id === badgeId);
      if (!badge) continue;

      toast.custom(
        (toastItem) => (
          <div
            role="status"
            className="flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-xl border border-brand-primary/30 bg-brand-bg-soft p-4 text-brand-text shadow-xl"
          >
            <Award className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-brand-dark">{t("badges_toastHeading")}</p>
              <p className="mt-0.5 font-medium">{t(badge.nameKey)}</p>
              <p className="mt-1 text-sm text-brand-text-muted">{t(badge.descriptionKey)}</p>
            </div>
            <button
              type="button"
              onClick={() => toast.dismiss(toastItem.id)}
              className="rounded p-1 text-brand-text-muted hover:bg-brand-bg hover:text-brand-text"
              aria-label={t("badges_toastDismiss")}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ),
        { duration: 7000 },
      );
    }
  }, [earnedBadges, hasError, isLoading, t, userId]);

  return null;
}
