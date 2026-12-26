'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/utils/supabase';
import { Calendar, Clock, Sparkles } from 'lucide-react';
import confetti from 'canvas-confetti';

interface TimeElapsed {
  years: number;
  months: number;
  days: number;
}

export default function FriendshipCounter() {
  const [vasuDob, setVasuDob] = useState('2009-10-17');
  const [miniDob, setMiniDob] = useState('2009-10-14');
  const [loading, setLoading] = useState(true);
  const [vasuAge, setVasuAge] = useState<TimeElapsed | null>(null);
  const [miniAge, setMiniAge] = useState<TimeElapsed | null>(null);
  const [vasuCountdown, setVasuCountdown] = useState(0);
  const [miniCountdown, setMiniCountdown] = useState(0);
  const [isVasuBday, setIsVasuBday] = useState(false);
  const [isMiniBday, setIsMiniBday] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const { data } = await supabase
          .from('settings')
          .select('value')
          .eq('key', 'friendship_settings')
          .single();

        if (data?.value) {
          if (data.value.vasu_dob) {
            setVasuDob(data.value.vasu_dob);
          }
          if (data.value.mini_dob) {
            setMiniDob(data.value.mini_dob);
          }
        }
      } catch (err) {
        console.error('Error loading settings:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // Recalculate age & birthday stats
  useEffect(() => {
    const calculateStats = () => {
      const vasuStats = getBirthStats(vasuDob);
      const miniStats = getBirthStats(miniDob);

      setVasuAge(vasuStats.age);
      setMiniAge(miniStats.age);
      setVasuCountdown(vasuStats.daysToBday);
      setMiniCountdown(miniStats.daysToBday);
      setIsVasuBday(vasuStats.isBday);
      setIsMiniBday(miniStats.isBday);

      // Trigger confetti if it is a birthday today!
      if (vasuStats.isBday || miniStats.isBday) {
        confetti({
          particleCount: 150,
          spread: 80,
          origin: { y: 0.6 }
        });
      }
    };

    calculateStats();

    // Refresh stats every minute
    const interval = setInterval(calculateStats, 60000);
    return () => clearInterval(interval);
  }, [vasuDob, miniDob]);

  const getBirthStats = (dobString: string) => {
    const birth = new Date(dobString);
    const now = new Date();

    // 1. Calculate age
    let years = now.getFullYear() - birth.getFullYear();
    let months = now.getMonth() - birth.getMonth();
    let days = now.getDate() - birth.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonth = new Date(now.getFullYear(), now.getMonth(), 0);
      days += prevMonth.getDate();
    }

    if (months < 0) {
      years -= 1;
      months += 12;
    }

    // 2. Countdown to next birthday
    const currentYear = now.getFullYear();
    const nextBday = new Date(currentYear, birth.getMonth(), birth.getDate());

    const nowZero = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (nextBday.getTime() < nowZero.getTime()) {
      nextBday.setFullYear(currentYear + 1);
    }

    const diffTime = nextBday.getTime() - nowZero.getTime();
    const daysToBday = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    // 3. Is birthday today?
    const isBday = now.getMonth() === birth.getMonth() && now.getDate() === birth.getDate();

    return {
      age: { years, months, days },
      daysToBday: isBday ? 0 : daysToBday,
      isBday
    };
  };

  const formatDate = (dateStr: string) => {
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        return new Date(year, month, day).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
      }
      return new Date(dateStr).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  if (loading) {
    return (
      <div className="w-full max-w-5xl mx-auto p-6 rounded-3xl glass-premium animate-pulse flex items-center justify-center space-x-2.5">
        <Clock className="w-4 h-4 text-sky-500 animate-spin" />
        <span className="text-sm font-medium text-slate-500 dark:text-sky-200/70">Syncing biography metrics...</span>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto space-y-6">

      {/* 1. Birthday Celebration Banner */}
      {(isVasuBday || isMiniBday) && (
        <div className="w-full p-6 sm:p-7 rounded-3xl bg-gradient-to-r from-sky-500 via-cyan-500 to-indigo-400 text-white shadow-[0_24px_55px_-16px_rgba(14,165,233,0.45)] border border-white/40 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.28),transparent_60%)]" />
          <div className="relative z-10 flex flex-col sm:flex-row items-center justify-between gap-4 text-center sm:text-left">
            <div className="space-y-1.5">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-[10px] font-semibold uppercase tracking-[0.2em]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Birthday Celebration Active</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-serif font-semibold">
                {isVasuBday && isMiniBday ? (
                  "Double Celebration! It is Vasu & Mini's Birthday Today!"
                ) : isVasuBday ? (
                  `Happy Birthday Vasu! Vasu turns ${vasuAge?.years} today!`
                ) : (
                  `Happy Birthday Mini! Mini turns ${miniAge?.years} today!`
                )}
              </h2>
              <p className="text-xs sm:text-sm text-white/90 font-light">
                Let&apos;s celebrate another cosmic year in our digital memory universe!
              </p>
            </div>
            <button
              onClick={() => confetti({ particleCount: 90, spread: 65 })}
              className="px-5 py-2.5 bg-white text-sky-700 font-semibold rounded-full text-xs shadow-lg hover:scale-[1.03] active:scale-95 transition-all cursor-pointer"
            >
              Throw Confetti
            </button>
          </div>
        </div>
      )}

      {/* 2. Profiles Dual Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

        {/* Vasu Card */}
        <div className="glass-premium premium-card p-6 sm:p-8 rounded-3xl relative overflow-hidden group">
          <div className="absolute -top-16 -right-16 w-48 h-48 bg-sky-300/25 dark:bg-sky-400/12 rounded-full blur-3xl pointer-events-none transition-opacity duration-500 group-hover:opacity-100 opacity-75" />

          <div className="relative z-10 flex items-center justify-between gap-4 border-b border-sky-100/90 dark:border-white/10 pb-5 mb-6">
            <div className="flex items-center space-x-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-400 via-cyan-400 to-sky-600 flex items-center justify-center text-white font-serif text-2xl font-semibold shadow-[0_12px_28px_-8px_rgba(14,165,233,0.5)] border border-white/50">
                V
              </div>
              <div className="text-left">
                <h3 className="text-2xl font-serif font-semibold text-slate-900 dark:text-sky-50 leading-tight">Vasu</h3>
                <span className="text-[10px] uppercase font-medium tracking-[0.2em] text-sky-600/80 dark:text-sky-300/80">Co-Traveler</span>
              </div>
            </div>

            <div className="text-right">
              <p className="text-[9.5px] text-slate-400 dark:text-sky-200/55 uppercase font-semibold tracking-[0.18em]">Date of Birth</p>
              <p className="text-xs sm:text-[13px] font-medium text-slate-700 dark:text-sky-100 mt-0.5">{formatDate(vasuDob)}</p>
            </div>
          </div>

          <div className="relative z-10 space-y-5">
            {vasuAge && (
              <div className="space-y-1.5 text-left">
                <span className="text-[10px] text-slate-400 dark:text-sky-200/55 uppercase font-semibold tracking-[0.18em]">Current Age</span>
                <div className="flex items-baseline gap-x-3 gap-y-1 flex-wrap tabular-nums">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-semibold bg-gradient-to-br from-sky-600 to-cyan-500 dark:from-sky-200 dark:to-cyan-300 bg-clip-text text-transparent font-serif">
                      {vasuAge.years}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-sky-200/70">yrs</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-semibold text-sky-600/90 dark:text-sky-300 font-serif">
                      {vasuAge.months}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-sky-200/70">mos</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-semibold text-sky-500/90 dark:text-cyan-300 font-serif">
                      {vasuAge.days}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-sky-200/70">days</span>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-sky-100/90 dark:border-white/10 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 text-slate-500 dark:text-sky-200/70">
                <Calendar className="w-3.5 h-3.5 text-sky-500 dark:text-sky-300" />
                <span>Next Birthday</span>
              </div>

              {isVasuBday ? (
                <span className="px-3 py-1 rounded-full bg-sky-500/12 text-sky-700 dark:text-sky-200 font-semibold text-[10px] tracking-[0.14em] uppercase border border-sky-200/70 dark:border-sky-300/20">
                  Today
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-white/75 dark:bg-white/[0.06] text-slate-800 dark:text-sky-100 font-semibold text-[11px] tabular-nums border border-white/90 dark:border-white/10 shadow-sm">
                  {vasuCountdown} {vasuCountdown === 1 ? 'day' : 'days'} left
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Mini Card */}
        <div className="glass-premium premium-card p-6 sm:p-8 rounded-3xl relative overflow-hidden group">
          <div className="absolute -top-16 -right-16 w-48 h-48 bg-indigo-200/35 dark:bg-cyan-400/10 rounded-full blur-3xl pointer-events-none transition-opacity duration-500 group-hover:opacity-100 opacity-75" />

          <div className="relative z-10 flex items-center justify-between gap-4 border-b border-sky-100/90 dark:border-white/10 pb-5 mb-6">
            <div className="flex items-center space-x-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-300 via-indigo-300 to-sky-500 flex items-center justify-center text-white font-serif text-2xl font-semibold shadow-[0_12px_28px_-8px_rgba(99,155,245,0.48)] border border-white/50">
                M
              </div>
              <div className="text-left">
                <h3 className="text-2xl font-serif font-semibold text-slate-900 dark:text-sky-50 leading-tight">Mini</h3>
                <span className="text-[10px] uppercase font-medium tracking-[0.2em] text-sky-600/80 dark:text-sky-300/80">Co-Traveler</span>
              </div>
            </div>

            <div className="text-right">
              <p className="text-[9.5px] text-slate-400 dark:text-sky-200/55 uppercase font-semibold tracking-[0.18em]">Date of Birth</p>
              <p className="text-xs sm:text-[13px] font-medium text-slate-700 dark:text-sky-100 mt-0.5">{formatDate(miniDob)}</p>
            </div>
          </div>

          <div className="relative z-10 space-y-5">
            {miniAge && (
              <div className="space-y-1.5 text-left">
                <span className="text-[10px] text-slate-400 dark:text-sky-200/55 uppercase font-semibold tracking-[0.18em]">Current Age</span>
                <div className="flex items-baseline gap-x-3 gap-y-1 flex-wrap tabular-nums">
                  <div className="flex items-baseline gap-1">
                    <span className="text-4xl font-semibold bg-gradient-to-br from-sky-600 to-indigo-400 dark:from-sky-100 dark:to-indigo-300 bg-clip-text text-transparent font-serif">
                      {miniAge.years}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-sky-200/70">yrs</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-semibold text-sky-600/85 dark:text-sky-200 font-serif">
                      {miniAge.months}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-sky-200/70">mos</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-semibold text-indigo-400 dark:text-indigo-200 font-serif">
                      {miniAge.days}
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-sky-200/70">days</span>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-sky-100/90 dark:border-white/10 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2 text-slate-500 dark:text-sky-200/70">
                <Calendar className="w-3.5 h-3.5 text-indigo-400 dark:text-sky-300" />
                <span>Next Birthday</span>
              </div>

              {isMiniBday ? (
                <span className="px-3 py-1 rounded-full bg-indigo-500/12 text-indigo-700 dark:text-indigo-200 font-semibold text-[10px] tracking-[0.14em] uppercase border border-indigo-200/70 dark:border-indigo-300/20">
                  Today
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-white/75 dark:bg-white/[0.06] text-slate-800 dark:text-sky-100 font-semibold text-[11px] tabular-nums border border-white/90 dark:border-white/10 shadow-sm">
                  {miniCountdown} {miniCountdown === 1 ? 'day' : 'days'} left
                </span>
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
