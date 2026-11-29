import React, { useEffect, useRef, useState } from 'react';
import { Loader2, RotateCcw, Send, X } from 'lucide-react';
import {
  DaySummary,
  EnergyUnit,
  LoggedEntry,
  MetabolicTargets,
  UserProfile,
} from '../types/nutrition';
import { formatEnergyWithUnit, GOAL_LABELS } from '../utils/nutritionEngine';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

interface CalvinChatWidgetProps {
  profile: UserProfile;
  targets: MetabolicTargets;
  daySummary: DaySummary;
  weekSummaries: DaySummary[];
  entriesForDay: LoggedEntry[];
  progressCount: number;
  selectedDate: string;
  unit: EnergyUnit;
}

const CALVIN_LOGO_SRC = '/src/assets/images/calvin_carrot_logo_1795930563425.jpg';

function CalvinAvatar({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const [imgError, setImgError] = useState(false);
  const dim =
    size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-10 w-10' : 'h-9 w-9';

  if (imgError) {
    return (
      <div
        className={`${dim} rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 flex items-center justify-center shrink-0`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" className="h-6 w-6">
          <path d="M16 4 L13 10 L19 10 Z" fill="#10B981" />
          <path d="M11 10 L21 10 L16 28 Z" fill="#F59E0B" />
          <rect x="11" y="13" width="4" height="3" fill="#0F172A" />
          <rect x="17" y="13" width="4" height="3" fill="#0F172A" />
          <rect x="15" y="14" width="2" height="1" fill="#0F172A" />
        </svg>
      </div>
    );
  }

  return (
    <img
      src={CALVIN_LOGO_SRC}
      alt="Calvin the carrot wearing pixelated glasses"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${dim} rounded-lg object-cover border border-slate-200 dark:border-slate-700 bg-[#FFFFFF] shrink-0`}
    />
  );
}

const QUICK_PROMPTS = [
  'What should I eat with my remaining budget today?',
  'How does my protein intake look right now?',
  'Review my 7-day average against my goal',
];

export function CalvinChatWidget({
  profile,
  targets,
  daySummary,
  weekSummaries,
  entriesForDay,
  progressCount,
  selectedDate,
  unit,
}: CalvinChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'calvin-welcome',
      role: 'model',
      text: `Hi ${profile.name.split(' ')[0] || 'there'} — I'm Calvin. Ask me anything about your ${formatEnergyWithUnit(
        targets.targetKj,
        unit
      )} daily budget, macro pacing, or meal ideas for ${GOAL_LABELS[profile.goal]}.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen]);

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setErrorMsg(null);
    setLoading(true);

    const loggedDays = weekSummaries.filter((d) => d.entryCount > 0);
    const weekAverageKj =
      loggedDays.length > 0
        ? Math.round(
            loggedDays.reduce((sum, d) => sum + d.totalKj, 0) / loggedDays.length
          )
        : 0;

    try {
      const response = await fetch('/api/calvin/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: nextHistory
            .filter((m) => m.id !== 'calvin-welcome')
            .map((m) => ({ role: m.role, text: m.text })),
          context: {
            unit,
            selectedDate,
            profile: {
              name: profile.name,
              goal: GOAL_LABELS[profile.goal],
              weightKg: profile.weightKg,
              targetWeightKg: profile.targetWeightKg,
              dietPreference: profile.dietPreference,
            },
            targets: {
              bmrKj: targets.bmrKj,
              tdeeKj: targets.tdeeKj,
              targetKj: targets.targetKj,
              proteinG: targets.proteinG,
              carbsG: targets.carbsG,
              fatG: targets.fatG,
              fiberG: targets.fiberG,
              waterMl: targets.waterMl,
            },
            daySummary: {
              totalKj: daySummary.totalKj,
              totalProtein: daySummary.totalProtein,
              totalCarbs: daySummary.totalCarbs,
              totalFat: daySummary.totalFat,
              totalFiber: daySummary.totalFiber,
              totalSodiumMg: daySummary.totalSodiumMg,
              waterMl: daySummary.waterMl,
              entryCount: daySummary.entryCount,
            },
            weekAverageKj,
            recentEntries: entriesForDay.map((e) => ({
              name: e.name,
              meal: e.meal,
              kj: e.kj,
              protein: e.protein,
            })),
            progressCount,
          },
        }),
      });

      const payload = (await response.json()) as {
        reply?: string;
        error?: string;
      };

      if (!response.ok || !payload.reply) {
        throw new Error(
          payload.error || `Request failed with status ${response.status}`
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `calvin-${Date.now()}`,
          role: 'model',
          text: payload.reply!,
        },
      ]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Could not reach Calvin right now.'
      );
    } finally {
      setLoading(false);
    }
  }

  function handleResetChat() {
    setMessages([
      {
        id: 'calvin-welcome',
        role: 'model',
        text: `Hi ${profile.name.split(' ')[0] || 'there'} — I'm Calvin. Ask me anything about your ${formatEnergyWithUnit(
          targets.targetKj,
          unit
        )} daily budget, macro pacing, or meal ideas for ${GOAL_LABELS[profile.goal]}.`,
      },
    ]);
    setErrorMsg(null);
  }

  return (
    <div className="fixed bottom-5 right-5 z-40">
      {!isOpen ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="inline-flex items-center gap-2.5 pl-2 pr-4 py-2 bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 hover:border-[#4F46E5] dark:hover:border-indigo-400 rounded-xl shadow-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]"
          aria-label="Open Calvin nutrition chatbot"
        >
          <CalvinAvatar size="sm" />
          <span className="text-sm font-semibold text-[#0F172A] dark:text-[#F8FAFC] whitespace-nowrap">
            Ask Calvin
          </span>
        </button>
      ) : (
        <div
          className="w-[390px] max-w-[calc(100vw-2rem)] h-[540px] max-h-[80vh] bg-[#FFFFFF] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xl flex flex-col overflow-hidden"
          role="dialog"
          aria-label="Calvin Nutrition Chatbot"
        >
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-slate-900/70 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <CalvinAvatar size="md" />
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-[#0F172A] dark:text-[#FFFFFF] truncate">
                  Calvin
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Nutrition & Energy Coach
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetChat}
                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] rounded-md transition-colors"
                aria-label="Reset conversation"
                title="Clear conversation"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-[#0F172A] dark:hover:text-[#FFFFFF] rounded-md transition-colors"
                aria-label="Close Calvin chat"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Message List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#FFFFFF] dark:bg-[#0F172A]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-2.5 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'model' && <CalvinAvatar size="sm" />}
                <div
                  className={`max-w-[82%] px-3.5 py-2.5 rounded-xl text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#4F46E5] text-[#FFFFFF]'
                      : 'bg-[#F8FAFC] dark:bg-slate-800 text-[#0F172A] dark:text-[#F8FAFC] border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {messages.length === 1 && !loading && (
              <div className="pt-1 space-y-1.5">
                <div className="text-xs text-slate-400 dark:text-slate-500">
                  Suggested questions
                </div>
                <div className="flex flex-col gap-1.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void sendMessage(q)}
                      className="text-left px-3 py-2 text-xs font-medium text-[#4F46E5] dark:text-indigo-300 bg-[#4F46E5]/8 dark:bg-[#4F46E5]/15 hover:bg-[#4F46E5]/15 rounded-lg transition-colors"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loading && (
              <div className="flex items-center gap-2.5">
                <CalvinAvatar size="sm" />
                <div className="px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400 inline-flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4F46E5] dark:text-indigo-400" />
                  <span>Calvin is thinking...</span>
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 text-xs text-[#F59E0B] bg-[#F59E0B]/10 border border-[#F59E0B]/30 rounded-lg">
                {errorMsg}
              </div>
            )}

            <div ref={scrollEndRef} />
          </div>

          {/* Input Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage(input);
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-[#FFFFFF] dark:bg-[#0F172A] flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask Calvin about meals, kJ, macros..."
              disabled={loading}
              className="flex-1 px-3 py-2 text-sm bg-[#F8FAFC] dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-[#0F172A] dark:text-[#F8FAFC] placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send message to Calvin"
              className="p-2.5 text-[#FFFFFF] bg-[#4F46E5] hover:bg-indigo-700 disabled:opacity-40 rounded-lg transition-colors shrink-0"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
