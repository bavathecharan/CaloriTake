import React from 'react';
import {
  Activity,
  BarChart3,
  BookOpen,
  ClipboardList,
  Compass,
  SlidersHorizontal,
  TrendingUp,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DaySummary,
  EnergyUnit,
  MetabolicTargets,
  NavTab,
  UserProfile,
} from '../types/nutrition';
import {
  formatEnergyValue,
  GOAL_LABELS,
} from '../utils/nutritionEngine';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  profile: UserProfile;
  targets: MetabolicTargets;
  todaySummary: DaySummary;
  unit: EnergyUnit;
  authUser: User | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: Activity },
  { id: 'log', label: 'Daily Ledger', icon: ClipboardList },
  { id: 'insights', label: 'Nutrition Insights', icon: Compass },
  { id: 'trends', label: '7-Day Trends', icon: BarChart3 },
  { id: 'library', label: 'Food Library', icon: BookOpen },
  { id: 'account', label: 'Progress & Account', icon: TrendingUp },
  { id: 'profile', label: 'Goal & Profile', icon: SlidersHorizontal },
];

export function Sidebar({
  activeTab,
  onSelectTab,
  profile,
  targets,
  todaySummary,
  unit,
  authUser,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pct =
    targets.targetKj > 0
      ? Math.min(100, Math.round((todaySummary.totalKj / targets.targetKj) * 100))
      : 0;
  const remainingKj = targets.targetKj - todaySummary.totalKj;
  const isOver = remainingKj < 0;

  const [logoFailed, setLogoFailed] = React.useState(false);

  const content = (
    <div className="flex h-full flex-col justify-between bg-[#FFFFFF] dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800">
      <div>
        <div className="flex h-16 items-center justify-between px-6 border-b border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => {
              onSelectTab('overview');
              onCloseMobile();
            }}
            className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#FFFFFF] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] rounded"
          >
            {!logoFailed ? (
              <img
                src="/assets/aistudio/logo_493af96c.png"
                alt="CaloriTake logo"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-8 w-8 rounded-lg object-contain bg-[#F8FAFC] border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
              />
            ) : (
              <span className="h-8 w-8 rounded-lg bg-[#4F46E5]/10 border border-[#4F46E5]/30 flex items-center justify-center text-xs font-bold text-[#4F46E5] shrink-0">
                C
              </span>
            )}
            <span>CaloriTake</span>
          </button>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-2 -mr-2 text-slate-500 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="px-3 py-5 space-y-1" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] ${
                  active
                    ? 'bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-[#FFFFFF] font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-[#F8FAFC] dark:hover:bg-slate-800/60 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active
                      ? 'text-[#4F46E5] dark:text-indigo-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-medium text-slate-500 dark:text-slate-400">
            Selected day
          </span>
          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 font-medium">
            {pct}%
          </span>
        </div>

        <div className="h-1.5 w-full bg-[#F8FAFC] dark:bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-200 ${
              isOver ? 'bg-[#F59E0B]' : 'bg-[#4F46E5]'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-baseline justify-between text-xs font-mono tabular-nums">
          <span className="text-[#0F172A] dark:text-[#F8FAFC] font-medium">
            {formatEnergyValue(todaySummary.totalKj, unit)} {unit}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            / {formatEnergyValue(targets.targetKj, unit)} {unit}
          </span>
        </div>

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <div className="font-medium text-[#0F172A] dark:text-[#F8FAFC] truncate">
            {authUser?.displayName || profile.name}
          </div>
          <div className="truncate">{GOAL_LABELS[profile.goal]}</div>
          <button
            type="button"
            onClick={() => {
              onSelectTab('account');
              onCloseMobile();
            }}
            className="text-left text-xs font-medium text-[#4F46E5] dark:text-indigo-400 hover:underline transition-colors"
          >
            {authUser ? 'Account synced' : 'Sign in / Register account'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {content}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#0F172A]/40 dark:bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative w-64 max-w-full h-full z-10">{content}</div>
        </div>
      )}
    </>
  );
}
