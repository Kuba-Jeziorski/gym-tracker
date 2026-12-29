import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "../contexts/LanguageContext";
import { useCompletedWorkouts } from "../contexts/CompletedWorkoutsContext";
import { routes } from "../routes";
import {
  countTotalSets,
  sumWorkoutsVolumeKg,
  getLongestStreakWeeks,
  groupWorkoutsByCalendarWeekDescending,
  groupWorkoutsByCalendarMonthDescending,
} from "../helpers/workoutStats";
import { PersonalBestsList } from "../components/PersonalBestsList";
import { SummaryCharts } from "../components/SummaryCharts";
import { cn } from "../lib/utils";
import { Select } from "../components/Select";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import type { StoredWorkout } from "../data/workoutStorage";
import { computePersonalBests } from "../helpers/workoutStats";

const MONTH_KEYS = [
  "month_january",
  "month_february",
  "month_march",
  "month_april",
  "month_may",
  "month_june",
  "month_july",
  "month_august",
  "month_september",
  "month_october",
  "month_november",
  "month_december",
] as const;

type SummaryLocationState = {
  section?: string;
};

type SummaryTab = "trainings" | "charts";
type PeriodKind = "quarter" | "year" | "allTime";

type PeriodRange = {
  start: Date | null;
  end: Date | null;
};

function getPeriodRange(kind: PeriodKind, offset: number): PeriodRange {
  if (kind === "allTime") return { start: null, end: null };
  const now = new Date();
  if (kind === "year") {
    const year = now.getFullYear() + offset;
    return {
      start: new Date(year, 0, 1),
      end: new Date(year + 1, 0, 1),
    };
  }
  const currentQuarter = Math.floor(now.getMonth() / 3);
  const index = currentQuarter + offset;
  const year = now.getFullYear() + Math.floor(index / 4);
  const quarter = ((index % 4) + 4) % 4;
  return {
    start: new Date(year, quarter * 3, 1),
    end: new Date(year, quarter * 3 + 3, 1),
  };
}

function filterWorkoutsByPeriod(
  workouts: StoredWorkout[],
  range: PeriodRange,
): StoredWorkout[] {
  if (!range.start || !range.end) return workouts;
  const start = range.start.getTime();
  const end = range.end.getTime();
  return workouts.filter((workout) => {
    const time = new Date(workout.completedAt).getTime();
    return time >= start && time < end;
  });
}

function formatPeriodLabel(
  kind: PeriodKind,
  offset: number,
  range: PeriodRange,
  t: (key: string) => string,
) {
  if (kind === "allTime") return t("summary_period_allTime");
  if (!range.start || !range.end) return "";
  if (kind === "year") return `${range.start.getFullYear()}`;
  const quarter = Math.floor(range.start.getMonth() / 3) + 1;
  return `${t("summary_period_quarter")} ${quarter} ${range.start.getFullYear()}${
    offset === 0 ? ` (${t("summary_period_current")})` : ""
  }`;
}

function formatDMY(d: Date) {
  return [
    d.getDate().toString().padStart(2, "0"),
    (d.getMonth() + 1).toString().padStart(2, "0"),
    d.getFullYear(),
  ].join(".");
}

function formatWeekRange(weekStartMonday: Date) {
  const end = new Date(weekStartMonday);
  end.setDate(end.getDate() + 6);
  return `${formatDMY(weekStartMonday)} – ${formatDMY(end)}`;
}

function formatVolumeKgReps(value: number) {
  if (value === 0) return "0";
  return value % 1 === 0 ? value.toString() : value.toFixed(1);
}

function formatMonthYear(
  year: number,
  monthIndex: number,
  t: (key: string) => string,
) {
  const d = new Date(year, monthIndex, 1);
  const monthName = t(MONTH_KEYS[d.getMonth()]);
  const capitalized = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  return `${capitalized} ${d.getFullYear()}`;
}

function StatCard({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl border border-brand-border bg-brand-bg-soft p-4">
      <p className="text-2xl font-semibold text-brand-dark">{value}</p>
      <p className="text-sm text-brand-text-muted">{label}</p>
    </div>
  );
}

export function Summary() {
  const { t } = useLanguage();
  const location = useLocation();
  const scrollSection = (location.state as SummaryLocationState | null)?.section;
  const [tab, setTab] = useState<SummaryTab>("trainings");
  const { workouts, isLoading } = useCompletedWorkouts();

  const [periodKind, setPeriodKind] = useState<PeriodKind>(
    scrollSection === "personal-bests" ? "allTime" : "quarter",
  );
  const [periodOffset, setPeriodOffset] = useState(0);
  const periodRange = useMemo(
    () => getPeriodRange(periodKind, periodOffset),
    [periodKind, periodOffset],
  );
  const periodWorkouts = useMemo(
    () => filterWorkoutsByPeriod(workouts, periodRange),
    [workouts, periodRange],
  );

  const byWeek = useMemo(
    () => groupWorkoutsByCalendarWeekDescending(periodWorkouts),
    [periodWorkouts],
  );
  const byMonth = useMemo(
    () => groupWorkoutsByCalendarMonthDescending(periodWorkouts),
    [periodWorkouts],
  );

  const periodSets = useMemo(
    () => countTotalSets(periodWorkouts),
    [periodWorkouts],
  );

  const streak = useMemo(
    () => getLongestStreakWeeks(periodWorkouts),
    [periodWorkouts],
  );
  const allTimeBests = useMemo(() => computePersonalBests(workouts), [workouts]);
  const periodBests = useMemo(
    () => computePersonalBests(periodWorkouts),
    [periodWorkouts],
  );
  const maxWeight = (bests: Map<string, { highestWeightKg: number | null }>) =>
    Math.max(0, ...Array.from(bests.values()).map((best) => best.highestWeightKg ?? 0));
  const periodMaxWeight = maxWeight(periodBests);
  const allTimeMaxWeight = maxWeight(allTimeBests);

  useEffect(() => {
    if (scrollSection !== "personal-bests") return;
    setTab("trainings");
    setPeriodKind("allTime");
    setPeriodOffset(0);
  }, [scrollSection, location.key]);

  useEffect(() => {
    if (scrollSection !== "personal-bests" || isLoading || tab !== "trainings") return;
    const el = document.getElementById("personal-bests");
    if (!(el instanceof HTMLDetailsElement)) return;
    el.open = true;
    const timer = window.setTimeout(() => {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [scrollSection, location.key, isLoading, tab]);

  const trainingsContent =
    isLoading ? (
      <p className="text-brand-text-muted text-sm">{t("loading")}</p>
    ) : periodWorkouts.length === 0 ? (
      <div className="rounded-xl border border-brand-border bg-brand-bg-soft p-5 text-sm text-brand-text-muted">
        <p>{t("summary_period_empty")}</p>
        <Link
          to={routes.workout}
          state={{ tab: "completed", dateFrom: periodRange.start?.toISOString(), dateTo: periodRange.end?.toISOString() }}
          className="mt-2 inline-block font-medium text-brand-accent hover:text-brand-primary-hover"
        >
          {t("summary_viewHistory")}
        </Link>
      </div>
    ) : (
      <>
        <section>
          <h2 className="text-lg font-medium text-brand-dark mb-3">
            {formatPeriodLabel(periodKind, periodOffset, periodRange, t)}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatCard
              value={periodWorkouts.length}
              label={t("summary_stat_trainingsPeriod")}
            />
            <StatCard value={periodSets} label={t("summary_stat_setsPeriod")} />
            <StatCard value={streak} label={t("summary_longestStreak")} />
          </div>
        </section>

        <section>
          <h2 className="text-lg font-medium text-brand-dark mb-3">
            {t("summary_records")}
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <StatCard value={periodMaxWeight} label={`${t("summary_periodBest")} (kg)`} />
            <StatCard value={allTimeMaxWeight} label={`${t("summary_allTimeRecord")} (kg)`} />
          </div>
        </section>

        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-medium text-brand-dark [&::-webkit-details-marker]:hidden">
            <h2>{t("summary_byWeek")}</h2>
            <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-3 rounded-xl border border-brand-border bg-brand-bg-soft overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-brand-border text-left text-brand-text-muted">
                  <th className="px-4 py-3 font-medium">
                    {t("summary_column_period")}
                  </th>
                  <th className="px-4 py-3 font-medium text-right w-24">
                    {t("summary_column_trainings")}
                  </th>
                  <th className="px-4 py-3 font-medium text-right w-24">
                    {t("summary_column_sets")}
                  </th>
                  <th className="px-4 py-3 font-medium text-right w-28">
                    {t("summary_column_volume")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {byWeek.slice(0, 8).map(({ weekStartMonday, workouts: wk }) => (
                  <tr
                    key={weekStartMonday.getTime()}
                    className="border-b border-brand-border last:border-0"
                  >
                    <td className="px-4 py-3 text-brand-dark">
                      {formatWeekRange(weekStartMonday)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {wk.length}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {countTotalSets(wk)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatVolumeKgReps(sumWorkoutsVolumeKg(wk))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <details className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-medium text-brand-dark [&::-webkit-details-marker]:hidden">
            <h2>{t("summary_byMonth")}</h2>
            <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-3 rounded-xl border border-brand-border bg-brand-bg-soft overflow-x-auto">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-brand-border text-left text-brand-text-muted">
                  <th className="px-4 py-3 font-medium">
                    {t("summary_column_period")}
                  </th>
                  <th className="px-4 py-3 font-medium text-right w-24">
                    {t("summary_column_trainings")}
                  </th>
                  <th className="px-4 py-3 font-medium text-right w-24">
                    {t("summary_column_sets")}
                  </th>
                  <th className="px-4 py-3 font-medium text-right w-28">
                    {t("summary_column_volume")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {byMonth.slice(0, 6).map(({ year, monthIndex, workouts: mw }) => (
                  <tr
                    key={`${year}-${monthIndex}`}
                    className="border-b border-brand-border last:border-0"
                  >
                    <td className="px-4 py-3 text-brand-dark">
                      {formatMonthYear(year, monthIndex, t)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {mw.length}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {countTotalSets(mw)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatVolumeKgReps(sumWorkoutsVolumeKg(mw))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <details id="personal-bests" className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-lg font-medium text-brand-dark [&::-webkit-details-marker]:hidden">
            <h2>{t("user_personalBestHeading")}</h2>
            <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <div className="mt-3">
            <PersonalBestsList workouts={periodWorkouts} />
          </div>
        </details>
        <Link
          to={routes.workout}
          state={{ tab: "completed", dateFrom: periodRange.start?.toISOString(), dateTo: periodRange.end?.toISOString() }}
          className="text-sm font-medium text-brand-accent hover:text-brand-primary-hover"
        >
          {t("summary_viewHistory")} →
        </Link>
      </>
    );

  return (
    <div className="flex flex-col gap-8">
      <p>
        <Link
          to={routes.dashboard}
          className={cn(
            "text-sm font-medium text-brand-accent hover:text-brand-primary-hover transition-colors",
          )}
        >
          ← {t("nav_dashboard")}
        </Link>
      </p>
      <header>
        <h1 className="text-2xl font-semibold text-brand-dark mb-1">
          {t("summary_title")}
        </h1>
        <p className="text-brand-text-muted">{t("summary_description")}</p>
      </header>

      <div className="flex flex-col gap-3 rounded-xl border border-brand-border bg-brand-bg-soft p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <label className="mb-2 block text-sm font-medium text-brand-dark" htmlFor="summary-period">
              {t("summary_period_label")}
            </label>
            <Select
              value={periodKind}
              onChange={(value) => {
                setPeriodKind(value as PeriodKind);
                setPeriodOffset(0);
              }}
              options={[
                { value: "quarter", label: t("summary_period_quarterOption") },
                { value: "year", label: t("summary_period_yearOption") },
                { value: "allTime", label: t("summary_period_allTime") },
              ]}
              className="min-w-[14rem]"
            />
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={periodKind === "allTime"} onClick={() => setPeriodOffset((value) => value - 1)} className="rounded-lg border border-brand-border p-2 text-brand-text-muted disabled:opacity-40" aria-label={t("summary_period_previous")}>
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <span className="min-w-40 text-center text-sm font-medium text-brand-dark">
              {formatPeriodLabel(periodKind, periodOffset, periodRange, t)}
            </span>
            <button type="button" disabled={periodKind === "allTime" || periodOffset >= 0} onClick={() => setPeriodOffset((value) => Math.min(0, value + 1))} className="rounded-lg border border-brand-border p-2 text-brand-text-muted disabled:opacity-40" aria-label={t("summary_period_next")}>
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </div>
        </div>
        <p className="text-xs text-brand-text-muted">
          {periodRange.start && periodRange.end
            ? `${formatDMY(periodRange.start)} – ${formatDMY(new Date(periodRange.end.getTime() - 1))}`
            : t("summary_period_allDates")}
        </p>
      </div>

      <div
        className="flex gap-1 rounded-lg border border-brand-border bg-brand-bg-soft p-1 w-fit max-w-full flex-wrap"
        role="tablist"
        aria-label={t("summary_title")}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === "trainings"}
          onClick={() => setTab("trainings")}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium transition-colors",
            tab === "trainings"
              ? "bg-brand-primary text-brand-bg"
              : "text-brand-text-muted hover:text-brand-text hover:bg-brand-bg",
          )}
        >
          {t("tab_trainings")}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "charts"}
          onClick={() => setTab("charts")}
          className={cn(
            "rounded-md px-4 py-2 text-sm font-medium transition-colors",
            tab === "charts"
              ? "bg-brand-primary text-brand-bg"
              : "text-brand-text-muted hover:text-brand-text hover:bg-brand-bg",
          )}
        >
          {t("tab_charts")}
        </button>
      </div>

      <div role="tabpanel">
        {tab === "trainings" && (
          <div className="flex flex-col gap-8">{trainingsContent}</div>
        )}
        {tab === "charts" && <SummaryCharts workouts={periodWorkouts} />}
      </div>
    </div>
  );
}
