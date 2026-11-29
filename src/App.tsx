import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Calendar, ChevronLeft, ChevronRight, Moon, ScanBarcode, Sun, User as UserIcon } from 'lucide-react';
import {
  addDaysISO,
  BUILT_IN_FOODS,
  createSeededHistory,
  DEFAULT_USER_PROFILE,
  formatLocalDateISO,
} from './data/foodDatabase';
import {
  EnergyUnit,
  FoodItem,
  LoggedEntry,
  MealType,
  NavTab,
  ProgressCheckIn,
  UserProfile,
} from './types/nutrition';
import {
  calculateTargets,
  generatePersonalizedInsights,
  getSmartFoodMatches,
  summarizeDay,
} from './utils/nutritionEngine';
import { auth, googleProvider } from './firebase';
import {
  CloudAccountMetadata,
  createCloudCustomFood,
  createCloudEntry,
  createCloudProgressLog,
  deleteCloudEntry,
  deleteCloudProgressLog,
  registerOrLoadUserAccount,
  setCloudHydration,
  subscribeUserAccount,
  subscribeUserCustomFoods,
  subscribeUserEntries,
  subscribeUserHydration,
  subscribeUserProgressLogs,
  updateCloudEntryServings,
  updateCloudProfile,
} from './services/firestoreSync';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { FoodLogView } from './components/FoodLogView';
import { InsightsView } from './components/InsightsView';
import { TrendsView } from './components/TrendsView';
import { FoodLibraryView } from './components/FoodLibraryView';
import { GoalProfileView } from './components/GoalProfileView';
import { AccountProgressView } from './components/AccountProgressView';
import { LogFoodModal, LogModalMode } from './components/LogFoodModal';
import { CalvinChatWidget } from './components/CalvinChatWidget';

const STORAGE_KEYS = {
  profile: 'basal_profile_v1',
  entries: 'basal_entries_v1',
  hydration: 'basal_hydration_v1',
  customFoods: 'basal_custom_foods_v1',
  progressLogs: 'basal_progress_v1',
  unit: 'basal_unit_v1',
  theme: 'basal_theme_v1',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function formatReadableDate(dateISO: string, todayISO: string): string {
  const [y, m, d] = dateISO.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const formatted = dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (dateISO === todayISO) return `Today · ${formatted}`;
  if (dateISO === addDaysISO(todayISO, -1)) return `Yesterday · ${formatted}`;
  return formatted;
}

export default function App() {
  const todayISO = useMemo(() => formatLocalDateISO(new Date()), []);
  const seeded = useMemo(() => createSeededHistory(todayISO), [todayISO]);

  // Guest / local state
  const [profile, setProfile] = useState<UserProfile>(() =>
    readStorage(STORAGE_KEYS.profile, DEFAULT_USER_PROFILE)
  );
  const [entries, setEntries] = useState<LoggedEntry[]>(() =>
    readStorage(STORAGE_KEYS.entries, seeded.entries)
  );
  const [hydrationByDate, setHydrationByDate] = useState<Record<string, number>>(
    () => readStorage(STORAGE_KEYS.hydration, seeded.hydrationByDate)
  );
  const [customFoods, setCustomFoods] = useState<FoodItem[]>(() =>
    readStorage(STORAGE_KEYS.customFoods, [])
  );
  const [progressLogs, setProgressLogs] = useState<ProgressCheckIn[]>(() =>
    readStorage(STORAGE_KEYS.progressLogs, [
      {
        id: `local-${todayISO}`,
        date: addDaysISO(todayISO, -6),
        weightKg: DEFAULT_USER_PROFILE.weightKg + 0.6,
        note: 'Starting baseline',
      },
      {
        id: `local-mid-${todayISO}`,
        date: addDaysISO(todayISO, -3),
        weightKg: DEFAULT_USER_PROFILE.weightKg + 0.2,
        note: 'Mid-week check-in',
      },
      {
        id: `local-now-${todayISO}`,
        date: todayISO,
        weightKg: DEFAULT_USER_PROFILE.weightKg,
        note: 'Morning weigh-in',
      },
    ])
  );
  const [unit, setUnit] = useState<EnergyUnit>(() =>
    readStorage(STORAGE_KEYS.unit, DEFAULT_USER_PROFILE.preferredUnit)
  );
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    readStorage<'light' | 'dark'>(STORAGE_KEYS.theme, 'light')
  );

  // Firebase Auth & Cloud Account state
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [cloudAccount, setCloudAccount] = useState<CloudAccountMetadata | null>(
    null
  );

  // Refs to current local session data for seamless first-time account registration
  const latestLocalRef = useRef({
    profile,
    entries,
    hydrationByDate,
    customFoods,
  });
  latestLocalRef.current = {
    profile,
    entries,
    hydrationByDate,
    customFoods,
  };

  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logModalMeal, setLogModalMeal] = useState<MealType>('dinner');
  const [logModalMode, setLogModalMode] = useState<LogModalMode>('library');
  const [notice, setNotice] = useState<string | null>(null);

  // Monitor Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        setCloudAccount(null);
        return;
      }

      try {
        const snap = latestLocalRef.current;
        const result = await registerOrLoadUserAccount(
          user,
          snap.profile,
          snap.entries,
          snap.hydrationByDate,
          snap.customFoods
        );
        if (result.isNewAccount) {
          setNotice('Account registered and progress synced');
        }
      } catch (err) {
        console.error('Account registration sync error:', err);
      }
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to Firestore user collections when authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;
    const uid = authUser.uid;

    const unsubAccount = subscribeUserAccount(uid, (acc) => {
      setCloudAccount(acc);
      if (acc?.profile) {
        setProfile(acc.profile);
        setUnit(acc.profile.preferredUnit);
      }
    });
    const unsubEntries = subscribeUserEntries(uid, (list) => {
      setEntries(list);
    });
    const unsubHydration = subscribeUserHydration(uid, (map) => {
      setHydrationByDate(map);
    });
    const unsubCustomFoods = subscribeUserCustomFoods(uid, (list) => {
      setCustomFoods(list);
    });
    const unsubProgress = subscribeUserProgressLogs(uid, (logs) => {
      setProgressLogs(logs);
    });

    return () => {
      unsubAccount();
      unsubEntries();
      unsubHydration();
      unsubCustomFoods();
      unsubProgress();
    };
  }, [authReady, authUser]);

  // LocalStorage persistence for guest sessions
  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
  }, [profile, authUser]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(STORAGE_KEYS.entries, JSON.stringify(entries));
  }, [entries, authUser]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(
      STORAGE_KEYS.hydration,
      JSON.stringify(hydrationByDate)
    );
  }, [hydrationByDate, authUser]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(
      STORAGE_KEYS.customFoods,
      JSON.stringify(customFoods)
    );
  }, [customFoods, authUser]);

  useEffect(() => {
    if (authUser) return;
    localStorage.setItem(
      STORAGE_KEYS.progressLogs,
      JSON.stringify(progressLogs)
    );
  }, [progressLogs, authUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.unit, JSON.stringify(unit));
  }, [unit]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.theme, JSON.stringify(theme));
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const allFoods = useMemo(
    () => [...customFoods, ...BUILT_IN_FOODS],
    [customFoods]
  );

  const targets = useMemo(() => calculateTargets(profile), [profile]);

  const weekDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysISO(todayISO, i - 6)),
    [todayISO]
  );

  const weekSummaries = useMemo(
    () => weekDates.map((d) => summarizeDay(d, entries, hydrationByDate)),
    [weekDates, entries, hydrationByDate]
  );

  const daySummary = useMemo(
    () => summarizeDay(selectedDate, entries, hydrationByDate),
    [selectedDate, entries, hydrationByDate]
  );

  const entriesForDay = useMemo(
    () => entries.filter((e) => e.date === selectedDate),
    [entries, selectedDate]
  );

  const insights = useMemo(
    () =>
      generatePersonalizedInsights(
        daySummary,
        weekSummaries,
        profile,
        targets,
        unit
      ),
    [daySummary, weekSummaries, profile, targets, unit]
  );

  const smartMatches = useMemo(
    () => getSmartFoodMatches(allFoods, daySummary, targets, unit),
    [allFoods, daySummary, targets, unit]
  );

  async function handleSignInGoogle() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in failed or was cancelled.';
      setAuthError(msg);
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOutUser() {
    try {
      await signOut(auth);
      setNotice('Signed out');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Sign-out failed');
    }
  }

  function handleOpenLogModal(meal?: MealType, mode: LogModalMode = 'library') {
    setLogModalMeal(meal ?? (daySummary.mealKj.dinner === 0 ? 'dinner' : 'snacks'));
    setLogModalMode(mode);
    setLogModalOpen(true);
  }

  function handleAddEntry(entry: Omit<LoggedEntry, 'id'>) {
    const next: LoggedEntry = {
      ...entry,
      id: `entry-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    if (authUser) {
      void createCloudEntry(authUser.uid, next);
    } else {
      setEntries((prev) => [...prev, next]);
    }
    setNotice(`Added ${entry.name}`);
  }

  function handleQuickLogFood(
    food: FoodItem,
    servings: number,
    meal: MealType
  ) {
    const now = new Date();
    const loggedAt = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    handleAddEntry({
      date: selectedDate,
      meal,
      foodId: food.id,
      name: food.name,
      category: food.category,
      servingLabel: food.servingLabel,
      servings,
      kj: Math.round(food.kj * servings),
      protein: Math.round(food.protein * servings * 10) / 10,
      carbs: Math.round(food.carbs * servings * 10) / 10,
      fat: Math.round(food.fat * servings * 10) / 10,
      fiber: Math.round(food.fiber * servings * 10) / 10,
      sodiumMg: Math.round(food.sodiumMg * servings),
      loggedAt,
    });
  }

  function handleUpdateServings(id: string, nextServings: number) {
    const existing = entries.find((e) => e.id === id);
    if (!existing) return;
    const ratio = nextServings / Math.max(0.1, existing.servings);
    const updated: LoggedEntry = {
      ...existing,
      servings: nextServings,
      kj: Math.round(existing.kj * ratio),
      protein: Math.round(existing.protein * ratio * 10) / 10,
      carbs: Math.round(existing.carbs * ratio * 10) / 10,
      fat: Math.round(existing.fat * ratio * 10) / 10,
      fiber: Math.round(existing.fiber * ratio * 10) / 10,
      sodiumMg: Math.round(existing.sodiumMg * ratio),
    };

    if (authUser) {
      void updateCloudEntryServings(authUser.uid, updated);
    } else {
      setEntries((prev) => prev.map((e) => (e.id === id ? updated : e)));
    }
  }

  function handleDeleteEntry(id: string) {
    if (authUser) {
      void deleteCloudEntry(authUser.uid, id);
    } else {
      setEntries((prev) => prev.filter((e) => e.id !== id));
    }
    setNotice('Entry removed');
  }

  function handleSaveCustomFood(
    food: Omit<FoodItem, 'id' | 'isCustom'>
  ): FoodItem {
    const created: FoodItem = {
      ...food,
      id: `custom-${Date.now()}`,
      isCustom: true,
    };
    if (authUser) {
      void createCloudCustomFood(authUser.uid, created);
    } else {
      setCustomFoods((prev) => [created, ...prev]);
    }
    return created;
  }

  function handleAdjustWater(deltaMl: number) {
    const nextWater = Math.max(0, (hydrationByDate[selectedDate] ?? 0) + deltaMl);
    if (authUser) {
      void setCloudHydration(authUser.uid, selectedDate, nextWater);
    } else {
      setHydrationByDate((prev) => ({
        ...prev,
        [selectedDate]: nextWater,
      }));
    }
  }

  function handleUpdateProfile(next: UserProfile) {
    setProfile(next);
    if (next.preferredUnit !== profile.preferredUnit) {
      setUnit(next.preferredUnit);
    }
    if (authUser) {
      void updateCloudProfile(authUser.uid, next);
    }
  }

  function handleAddCheckIn(date: string, weightKg: number, note: string) {
    const checkIn: ProgressCheckIn = {
      id: `checkin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date,
      weightKg,
      note,
    };
    const nextProfile = { ...profile, weightKg };
    if (authUser) {
      void createCloudProgressLog(authUser.uid, checkIn);
      void updateCloudProfile(authUser.uid, nextProfile);
    } else {
      setProgressLogs((prev) =>
        [...prev, checkIn].sort((a, b) => a.date.localeCompare(b.date))
      );
      setProfile(nextProfile);
    }
    setNotice(`Recorded ${weightKg.toFixed(1)} kg check-in`);
  }

  function handleDeleteCheckIn(id: string) {
    if (authUser) {
      void deleteCloudProgressLog(authUser.uid, id);
    } else {
      setProgressLogs((prev) => prev.filter((l) => l.id !== id));
    }
    setNotice('Check-in removed');
  }

  function handleExportData() {
    const payload = {
      exportedAt: new Date().toISOString(),
      accountEmail: authUser?.email ?? null,
      profile,
      targets,
      entries,
      hydrationByDate,
      customFoods,
      progressLogs,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `basal-nutrition-ledger-${todayISO}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice('Exported JSON ledger');
  }

  function handleResetDemoData() {
    const fresh = createSeededHistory(todayISO);
    setProfile(DEFAULT_USER_PROFILE);
    setEntries(fresh.entries);
    setHydrationByDate(fresh.hydrationByDate);
    setCustomFoods([]);
    setUnit(DEFAULT_USER_PROFILE.preferredUnit);
    setSelectedDate(todayISO);
    if (authUser) {
      void updateCloudProfile(authUser.uid, DEFAULT_USER_PROFILE);
    }
    setNotice('Restored 7-day sample ledger');
  }

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F8FAFC]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        profile={profile}
        targets={targets}
        todaySummary={daySummary}
        unit={unit}
        authUser={authUser}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeTab={activeTab}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenLogModal={() => handleOpenLogModal()}
        />

        {/* Workspace Toolbar: Date Navigator + Barcode + Account + Unit + Theme Toggle */}
        <div className="border-b border-slate-200 dark:border-slate-800 bg-[#FFFFFF] dark:bg-[#0F172A] px-4 sm:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDaysISO(d, -1))}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 rounded-md transition-colors"
              aria-label="Previous day"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <div className="inline-flex items-center gap-2 px-2.5 py-1 text-sm font-medium text-[#0F172A] dark:text-[#F8FAFC] font-mono tabular-nums">
              <Calendar className="h-3.5 w-3.5 text-slate-400 dark:text-slate-500" />
              <span>{formatReadableDate(selectedDate, todayISO)}</span>
            </div>

            <button
              type="button"
              onClick={() => setSelectedDate((d) => addDaysISO(d, 1))}
              disabled={selectedDate >= todayISO}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] hover:bg-[#F8FAFC] dark:hover:bg-slate-800 disabled:opacity-35 rounded-md transition-colors"
              aria-label="Next day"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            {selectedDate !== todayISO && (
              <button
                type="button"
                onClick={() => setSelectedDate(todayISO)}
                className="ml-1 px-2.5 py-1 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 bg-[#4F46E5]/10 dark:bg-[#4F46E5]/20 hover:bg-[#4F46E5]/15 rounded-md transition-colors whitespace-nowrap"
              >
                Jump to Today
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleOpenLogModal(undefined, 'barcode')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ScanBarcode className="h-3.5 w-3.5 text-[#4F46E5] dark:text-indigo-400" />
              <span>Scan Barcode</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('account')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] dark:text-[#F8FAFC] bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="h-3.5 w-3.5 text-[#10B981]" />
              <span>
                {authUser
                  ? authUser.displayName?.split(' ')[0] || 'Account'
                  : 'Register / Sign In'}
              </span>
            </button>

            <div
              className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              role="group"
              aria-label="Energy unit toggle"
            >
              <button
                type="button"
                onClick={() => setUnit('kj')}
                className={`px-3 py-1 text-xs font-medium font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  unit === 'kj'
                    ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                kJ
              </button>
              <button
                type="button"
                onClick={() => setUnit('kcal')}
                className={`px-3 py-1 text-xs font-medium font-mono rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  unit === 'kcal'
                    ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                kcal
              </button>
            </div>

            <div
              className="flex items-center gap-1 p-1 bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg"
              role="group"
              aria-label="Theme mode toggle"
            >
              <button
                type="button"
                onClick={() => setTheme('light')}
                aria-pressed={theme === 'light'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  theme === 'light'
                    ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Sun className="h-3.5 w-3.5 text-[#F59E0B]" />
                <span>Light</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                aria-pressed={theme === 'dark'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  theme === 'dark'
                    ? 'bg-[#FFFFFF] dark:bg-[#0F172A] text-[#0F172A] dark:text-[#FFFFFF] shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-[#F8FAFC]'
                }`}
              >
                <Moon className="h-3.5 w-3.5 text-[#4F46E5] dark:text-indigo-400" />
                <span>Dark</span>
              </button>
            </div>
          </div>
        </div>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-8 pb-24 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <OverviewView
              profile={profile}
              targets={targets}
              daySummary={daySummary}
              weekSummaries={weekSummaries}
              entriesForDay={entriesForDay}
              insights={insights}
              smartMatches={smartMatches}
              unit={unit}
              onOpenLogModal={handleOpenLogModal}
              onDeleteEntry={handleDeleteEntry}
              onQuickLogFood={handleQuickLogFood}
              onAdjustWater={handleAdjustWater}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'log' && (
            <FoodLogView
              entriesForDay={entriesForDay}
              daySummary={daySummary}
              targets={targets}
              unit={unit}
              onOpenLogModal={handleOpenLogModal}
              onUpdateServings={handleUpdateServings}
              onDeleteEntry={handleDeleteEntry}
            />
          )}

          {activeTab === 'insights' && (
            <InsightsView
              profile={profile}
              targets={targets}
              daySummary={daySummary}
              insights={insights}
              smartMatches={smartMatches}
              unit={unit}
              onQuickLogFood={handleQuickLogFood}
              onNavigate={setActiveTab}
            />
          )}

          {activeTab === 'trends' && (
            <TrendsView
              weekSummaries={weekSummaries}
              entries={entries}
              progressLogs={progressLogs}
              startWeightKg={
                cloudAccount?.startWeightKg ??
                (progressLogs.length > 0 ? progressLogs[0].weightKg : profile.weightKg)
              }
              todayISO={todayISO}
              targets={targets}
              profile={profile}
              unit={unit}
              selectedDate={selectedDate}
              onSelectDate={(d) => setSelectedDate(d)}
            />
          )}

          {activeTab === 'library' && (
            <FoodLibraryView
              foods={allFoods}
              unit={unit}
              onQuickLogFood={handleQuickLogFood}
              onOpenCustomModal={() => handleOpenLogModal(undefined, 'custom')}
            />
          )}

          {activeTab === 'account' && (
            <AccountProgressView
              authUser={authUser}
              authLoading={authLoading}
              authError={authError}
              cloudAccount={cloudAccount}
              profile={profile}
              targets={targets}
              entries={entries}
              weekSummaries={weekSummaries}
              progressLogs={progressLogs}
              unit={unit}
              todayISO={todayISO}
              onSignInGoogle={handleSignInGoogle}
              onSignOutUser={handleSignOutUser}
              onAddCheckIn={handleAddCheckIn}
              onDeleteCheckIn={handleDeleteCheckIn}
            />
          )}

          {activeTab === 'profile' && (
            <GoalProfileView
              profile={profile}
              targets={targets}
              unit={unit}
              onUpdateProfile={handleUpdateProfile}
              onExportData={handleExportData}
              onResetDemoData={handleResetDemoData}
            />
          )}
        </main>
      </div>

      <LogFoodModal
        isOpen={logModalOpen}
        onClose={() => setLogModalOpen(false)}
        foods={allFoods}
        defaultMeal={logModalMeal}
        initialMode={logModalMode}
        selectedDate={selectedDate}
        unit={unit}
        onAddEntry={handleAddEntry}
        onSaveCustomFood={handleSaveCustomFood}
      />

      <CalvinChatWidget
        profile={profile}
        targets={targets}
        daySummary={daySummary}
        weekSummaries={weekSummaries}
        entriesForDay={entriesForDay}
        progressCount={progressLogs.length}
        selectedDate={selectedDate}
        unit={unit}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 left-5 lg:left-72 z-40 px-4 py-2.5 text-xs font-medium text-[#FFFFFF] bg-[#0F172A] dark:bg-[#4F46E5] border border-slate-800 dark:border-indigo-500 rounded-lg shadow-md"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
