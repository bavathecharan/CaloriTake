import React from 'react';
import { Menu, Plus } from 'lucide-react';
import { NavTab } from '../types/nutrition';

interface TopBarProps {
  activeTab: NavTab;
  onOpenMobileMenu: () => void;
  onOpenLogModal: () => void;
}

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'Overview',
  log: 'Daily Ledger',
  insights: 'Nutrition Insights',
  trends: '7-Day Trends',
  library: 'Food Library',
  account: 'Progress & Account',
  profile: 'Goal & Profile',
};

export function TopBar({
  activeTab,
  onOpenMobileMenu,
  onOpenLogModal,
}: TopBarProps) {
  return (
    <header className="h-16 bg-[#FFFFFF] dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 px-4 sm:px-8 flex items-center justify-between gap-8 shrink-0">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <img
            src="/assets/aistudio/logo_493af96c.png"
            alt="CaloriTake logo"
            referrerPolicy="no-referrer"
            className="lg:hidden h-7 w-7 rounded-md object-contain bg-[#F8FAFC] border border-slate-200 dark:border-slate-700 p-0.5 shrink-0"
          />
          <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
            CaloriTake
          </span>
          <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">
            /
          </span>
          <h1 className="font-semibold text-[#0F172A] dark:text-[#F8FAFC] truncate">
            {TAB_TITLES[activeTab]}
          </h1>
        </nav>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onOpenLogModal}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0F172A]"
        >
          <Plus className="h-4 w-4" />
          <span>Log Food</span>
        </button>
      </div>
    </header>
  );
}
