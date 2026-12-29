import { useMemo } from "react";
import { Award } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../contexts/AuthContext";
import { useCompletedWorkouts } from "../contexts/CompletedWorkoutsContext";
import { useFavoriteExercises } from "../contexts/FavoriteExercisesContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useWeightLogs } from "../contexts/WeightLogsContext";
import { calculateEarnedBadges, badgeDefinitions } from "../helpers/badges";
import { goalFromRow, fetchGoals, type GoalRow } from "../services/goalsDb";

export function Badges() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { workouts, isLoading: workoutsLoading, isError: workoutsError } = useCompletedWorkouts();
  const { measurements, isLoading: weightsLoading, isError: weightsError } = useWeightLogs();
  const { favoriteUniqueNames, isLoading: favoritesLoading } = useFavoriteExercises();

  const goalsQuery = useQuery({
    queryKey: ["goals", user?.id ?? null],
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await fetchGoals(user!.id);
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

  const isLoading = workoutsLoading || weightsLoading || favoritesLoading || goalsQuery.isLoading;
  const hasError = workoutsError || weightsError || goalsQuery.isError;

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="mb-1 text-2xl font-semibold text-brand-dark">{t("badges_title")}</h1>
        <p className="text-brand-text-muted">{t("badges_description")}</p>
      </header>

      {isLoading ? (
        <p className="text-sm text-brand-text-muted">{t("loading")}</p>
      ) : hasError ? (
        <p role="alert" className="text-sm text-red-500">{t("badges_loadFailed")}</p>
      ) : (
        <>
          <p
            className="rounded-xl border border-brand-border bg-brand-bg-soft px-4 py-3 text-sm text-brand-text"
            role="status"
          >
            {t("badges_earnedSummary").replace("{count}", String(earnedBadges.length))}
          </p>
          {earnedBadges.length === 0 ? (
            <p className="text-sm text-brand-text-muted">{t("badges_empty")}</p>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {badgeDefinitions
                .filter((badge) => earnedBadges.includes(badge.id))
                .map((badge) => (
                  <li
                    key={badge.id}
                    className="flex gap-3 rounded-xl border border-brand-border bg-brand-bg-soft p-4"
                  >
                    <Award className="mt-0.5 h-5 w-5 shrink-0 text-brand-primary" aria-hidden />
                    <div>
                      <h2 className="font-medium text-brand-dark">{t(badge.nameKey)}</h2>
                      <p className="mt-1 text-sm text-brand-text-muted">
                        {t(badge.descriptionKey)}
                      </p>
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
