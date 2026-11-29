import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import { LogIn, LogOut, Plus, Trash2 } from 'lucide-react';
import {
  DaySummary,
  EnergyUnit,
  LoggedEntry,
  MetabolicTargets,
  ProgressCheckIn,
  UserProfile,
} from '../types/nutrition';
import { CloudAccountMetadata } from '../services/firestoreSync';
import { formatEnergyWithUnit, GOAL_LABELS } from '../utils/nutritionEngine';
import { GoalProgressChart, StreakChart } from './MotivatorCharts';

interface AccountProgressViewProps {
  authUser: User | null;
  authLoading: boolean;
  authError: string | null;
  cloudAccount: CloudAccountMetadata | null;
  profile: UserProfile;
  targets: MetabolicTargets;
  entries: LoggedEntry[];
  weekSummaries: DaySummary[];
  progressLogs: ProgressCheckIn[];
  unit: EnergyUnit;
  todayISO: string;
  onSignInGoogle: () => void;
  onSignOutUser: () => void;
  onAddCheckIn: (date: string, weightKg: number, note: string) => void;
  onDeleteCheckIn: (id: string) => void;
}

export function AccountProgressView({
  authUser,
  authLoading,
  authError,
  cloudAccount,
  profile,
  targets,
  entries,
  weekSummaries,
  progressLogs,
  unit,
  todayISO,
  onSignInGoogle,
  onSignOutUser,
  onAddCheckIn,
  onDeleteCheckIn,
}: AccountProgressViewProps) {
  const [checkInDate, setCheckInDate] = useState(todayISO);
  const [checkInWeight, setCheckInWeight] = useState(String(profile.weightKg));
  const [checkInNote, setCheckInNote] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const sortedLogs = useMemo(
    () => [...progressLogs].sort((a, b) => a.date.localeCompare(b.date)),
    [progressLogs]
  );

  const startWeight =
    cloudAccount?.startWeightKg ??
    (sortedLogs.length > 0 ? sortedLogs[0].weightKg : profile.weightKg);
  const currentWeight =
    sortedLogs.length > 0
      ? sortedLogs[sortedLogs.length - 1].weightKg
      : profile.weightKg;
  const totalDelta = Math.round((currentWeight - startWeight) * 10) / 10;

  const plannedDelta = profile.targetWeightKg - startWeight;
  const achievedDelta = currentWeight - startWeight;
  let goalPct = 0;
  if (Math.abs(plannedDelta) < 0.2) {
    goalPct = Math.abs(currentWeight - profile.targetWeightKg) <= 0.5 ? 100 : 50;
  } else {
    goalPct = Math.max(
      0,
      Math.min(100, Math.round((achievedDelta / plannedDelta) * 100))
    );
  }

  const activeDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) set.add(e.date);
    return set;
  }, [entries]);

  const loggingStreak = useMemo(() => {
    let streak = 0;
    const [y, m, d] = todayISO.split('-').map(Number);
    const cursor = new Date(y, m - 1, d);
    for (let i = 0; i < 60; i++) {
      const iso = `${cursor.getFullYear()}-${String(
        cursor.getMonth() + 1
      ).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`;
      if (activeDatesSet.has(iso)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  }, [activeDatesSet, todayISO]);

  const loggedWeekDays = weekSummaries.filter((d) => d.entryCount > 0);
  const adherentDays = loggedWeekDays.filter(
    (d) =>
      d.totalKj >= targets.targetKj * 0.85 &&
      d.totalKj <= targets.targetKj * 1.12
  );
  const adherencePct =
    loggedWeekDays.length > 0
      ? Math.round((adherentDays.length / loggedWeekDays.length) * 100)
      : 0;

  function handleSubmitCheckIn(e: React.FormEvent) {
    e.preventDefault();
    const weightNum = Number.parseFloat(checkInWeight);
    if (Number.isNaN(weightNum) || weightNum < 25 || weightNum > 400) return;
    onAddCheckIn(
      checkInDate || todayISO,
      Math.round(weightNum * 10) / 10,
      checkInNote.trim()
    );
    setCheckInNote('');
  }

  const chartW = 700;
  const chartH = 220;
  const padL = 52;
  const padR = 24;
  const padT = 22;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const weightValues = [
    ...sortedLogs.map((l) => l.weightKg),
    profile.targetWeightKg,
    currentWeight,
  ];
  const minW = Math.floor(Math.min(...weightValues) - 1.5);
  const maxW = Math.ceil(Math.max(...weightValues) + 1.5);
  const spanW = Math.max(2, maxW - minW);

  const yForWeight = (w: number) =>
    padT + plotH - ((w - minW) / spanW) * plotH;

  const chartPoints = sortedLogs.map((log, idx) => {
    const x =
      sortedLogs.length === 1
        ? padL + plotW / 2
        : padL + (idx / (sortedLogs.length - 1)) * plotW;
    const y = yForWeight(log.weightKg);
    return { ...log, x, y };
  });

  const polylinePoints = chartPoints.map((pt) => `${pt.x},${pt.y}`).join(' ');
  const targetLineY = yForWeight(profile.targetWeightKg);

  const registeredDateLabel = cloudAccount?.createdAtIso
    ? new Date(cloudAccount.createdAtIso).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : null;

  return (
    <div className="space-y-6">
      {/* Account Registration & Cloud Sync Card */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6">
        {authUser ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {authUser.photoURL && !imgFailed ? (
                <img
                  src={authUser.photoURL}
                  alt={authUser.displayName || 'Account avatar'}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="h-12 w-12 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-[#4F46E5]/10 dark:bg-[#4F46E5]/20 border border-[#4F46E5]/30 flex items-center justify-center text-sm font-bold text-[#4F46E5] dark:text-indigo-300 shrink-0">
                  {(authUser.displayName || authUser.email || 'U')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#10B981] font-medium">
                  <span>Registered Account</span>
                  <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 font-normal">
                    {registeredDateLabel
                      ? `Member since ${registeredDateLabel}`
                      : 'Cloud sync active'}
                  </span>
                </div>
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                  {authUser.displayName || profile.name}
                </h2>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {authUser.email}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onSignOutUser}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-1 max-w-2xl">
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Guest Session · Local Browser Storage
              </div>
              <h2 className="text-lg font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                Register an Account to Track Long-Term Progress
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Sign in with Google to register your CaloriTake account, save your current meal logs and custom foods, and sync weight check-ins and goal progress across sessions and devices.
              </p>
              {authError && (
                <p className="text-xs text-[#F59E0B] pt-1">{authError}</p>
              )}
            </div>

            <button
              type="button"
              disabled={authLoading}
              onClick={onSignInGoogle}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="h-4 w-4" />
              <span>
                {authLoading ? 'Connecting...' : 'Register / Sign In with Google'}
              </span>
            </button>
          </div>
        )}
      </section>

      {/* 4-Column Progress KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl divide-y lg:divide-y-0 divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Weight Change
          </div>
          <div className="mt-1 text-xl font-bold text-[#0F172A] dark:text-[#FFFFFF] font-mono tabular-nums">
            {totalDelta > 0 ? '+' : ''}
            {totalDelta} kg
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {startWeight} kg → {currentWeight} kg
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Target Progress
          </div>
          <div className="mt-1 text-xl font-bold text-[#4F46E5] dark:text-indigo-400 font-mono tabular-nums">
            {goalPct}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            Goal weight: {profile.targetWeightKg} kg
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            Logging Streak
          </div>
          <div className="mt-1 text-xl font-bold text-[#F59E0B] font-mono tabular-nums">
            {loggingStreak} {loggingStreak === 1 ? 'day' : 'days'}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
            {activeDatesSet.size} total active days
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            7-Day Goal Adherence
          </div>
          <div className="mt-1 text-xl font-bold text-[#10B981] font-mono tabular-nums">
            {adherencePct}%
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {GOAL_LABELS[profile.goal]} · {formatEnergyWithUnit(targets.targetKj, unit)}
          </div>
        </div>
      </section>

      {/* Motivator Charts: Goal Progress & 21-Day Streak */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 items-start">
        <GoalProgressChart
          profile={profile}
          targets={targets}
          progressLogs={progressLogs}
          startWeightKg={startWeight}
          unit={unit}
          adherencePct={adherencePct}
        />
        <StreakChart
          entries={entries}
          targets={targets}
          todayISO={todayISO}
          unit={unit}
          days={21}
        />
      </div>

      {/* Weight Trajectory Chart + Log Check-In Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <section className="xl:col-span-8 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
                Weight & Progress Trajectory
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Check-ins update your active weight for automatic BMR and macro recalibration
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#10B981] font-medium">
              Target: {profile.targetWeightKg} kg
            </span>
          </div>

          {sortedLogs.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
              Record your first weight check-in on the right to begin charting your progress.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                className="w-full min-w-[460px] h-auto"
                role="img"
                aria-label="Weight trajectory line chart"
              >
                {[0, 0.25, 0.5, 0.75, 1].map((r) => {
                  const wVal = minW + r * spanW;
                  const y = padT + plotH - r * plotH;
                  return (
                    <g key={r}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        className="stroke-slate-200 dark:stroke-slate-800"
                        strokeWidth="1"
                      />
                      <text
                        x={padL - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 dark:fill-slate-500 text-[11px] font-mono"
                      >
                        {wVal.toFixed(1)}
                      </text>
                    </g>
                  );
                })}

                <line
                  x1={padL}
                  y1={targetLineY}
                  x2={chartW - padR}
                  y2={targetLineY}
                  stroke="#10B981"
                  strokeWidth="1.5"
                  strokeDasharray="5 4"
                />
                <text
                  x={chartW - padR}
                  y={targetLineY - 6}
                  textAnchor="end"
                  className="fill-[#10B981] text-[10px] font-mono font-medium"
                >
                  Target {profile.targetWeightKg} kg
                </text>

                {chartPoints.length > 1 && (
                  <polyline
                    fill="none"
                    className="stroke-[#0F172A] dark:stroke-[#F8FAFC]"
                    strokeWidth="2"
                    points={polylinePoints}
                  />
                )}

                {chartPoints.map((pt) => (
                  <g key={pt.id}>
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="4.5"
                      fill="#4F46E5"
                      className="stroke-[#FFFFFF] dark:stroke-[#0F172A]"
                      strokeWidth="1.5"
                    />
                    <text
                      x={pt.x}
                      y={padT + plotH + 18}
                      textAnchor="middle"
                      className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                    >
                      {pt.date.slice(5)}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          )}
        </section>

        <section className="xl:col-span-4 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            Record Progress Check-In
          </h3>
          <form onSubmit={handleSubmitCheckIn} className="space-y-3">
            <div>
              <label
                htmlFor="checkin-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Date
              </label>
              <input
                id="checkin-date"
                type="date"
                max={todayISO}
                value={checkInDate}
                onChange={(e) => setCheckInDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            <div>
              <label
                htmlFor="checkin-weight"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Weight (kg)
              </label>
              <input
                id="checkin-weight"
                type="number"
                required
                min="25"
                max="400"
                step="0.1"
                value={checkInWeight}
                onChange={(e) => setCheckInWeight(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            <div>
              <label
                htmlFor="checkin-note"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Progress Note (optional)
              </label>
              <input
                id="checkin-note"
                type="text"
                maxLength={300}
                value={checkInNote}
                onChange={(e) => setCheckInNote(e.target.value)}
                placeholder="e.g., Morning fasted weigh-in"
                className="w-full px-3 py-2 text-sm bg-[#FFFFFF] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors"
            >
              <Plus className="h-4 w-4" />
              <span>Save Check-In</span>
            </button>
          </form>
        </section>
      </div>

      {/* Check-In History Ledger */}
      <section className="bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-base font-semibold text-[#0F172A] dark:text-[#F8FAFC]">
            Check-In History
          </h3>
        </div>
        {sortedLogs.length === 0 ? (
          <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
            No weight check-ins recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-6">Date</th>
                  <th className="py-3 px-4 text-right">Weight</th>
                  <th className="py-3 px-4 text-right">vs Start</th>
                  <th className="py-3 px-4">Note</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 text-sm">
                {[...sortedLogs].reverse().map((log) => {
                  const diff = Math.round((log.weightKg - startWeight) * 10) / 10;
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-[#F8FAFC] dark:hover:bg-slate-800/40"
                    >
                      <td className="py-3 px-6 font-mono tabular-nums text-[#0F172A] dark:text-[#F8FAFC]">
                        {log.date}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#0F172A] dark:text-[#FFFFFF]">
                        {log.weightKg.toFixed(1)} kg
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        {diff > 0 ? '+' : ''}
                        {diff.toFixed(1)} kg
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {log.note || '—'}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteCheckIn(log.id)}
                          className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-red-400 rounded transition-colors"
                          aria-label={`Delete check-in from ${log.date}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
