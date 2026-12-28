'use client';

import { useMemo } from 'react';
import { Cake } from 'lucide-react';

interface BirthdayEntry {
  name: string;
  month: number; // 1-12
  day: number;   // 1-31
  label: string;
}

/**
 * Only month and day are stored/rendered — NO birth years and NO ages
 * are ever fetched from the database or sent to the browser.
 */
const BIRTHDAYS: BirthdayEntry[] = [
  { name: 'Mini', month: 10, day: 14, label: '14 Oct · Mini' },
  { name: 'Vasu', month: 10, day: 17, label: '17 Oct · Vasu' },
];

function getDaysUntil(month: number, day: number): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), month - 1, day);
  if (next.getTime() < today.getTime()) {
    next = new Date(now.getFullYear() + 1, month - 1, day);
  }
  return Math.round((next.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default function FriendshipCounter() {
  const { upcoming, isToday } = useMemo(() => {
    const withDays = BIRTHDAYS.map((b) => ({
      ...b,
      days: getDaysUntil(b.month, b.day),
    })).sort((a, b) => a.days - b.days);

    return {
      upcoming: withDays[0],
      isToday: withDays[0].days === 0,
    };
  }, []);

  return (
    <section
      aria-label="Upcoming birthdays"
      className="rounded-2xl bg-[var(--ice)] border border-[var(--sky)]/25 px-6 py-6 sm:px-8 sm:py-7 flex flex-col sm:flex-row sm:items-center justify-between gap-5"
    >
      {/* Left: Shared dates */}
      <div className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.2em] text-[var(--deep-blue)] font-medium">
          <Cake className="w-3.5 h-3.5" />
          <span>Birthdays</span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-lg sm:text-xl font-serif font-medium text-foreground">
          <span>14 Oct · Mini</span>
          <span className="text-[var(--deep-blue)]/45 font-sans text-sm" aria-hidden="true">
            /
          </span>
          <span>17 Oct · Vasu</span>
        </div>
      </div>

      {/* Right: Countdown to next birthday */}
      <div className="sm:text-right border-t sm:border-t-0 pt-4 sm:pt-0 border-[var(--sky)]/25">
        {isToday ? (
          <p className="text-base sm:text-lg font-serif font-medium text-[var(--deep-blue)]">
            Happy Birthday, {upcoming.name}
          </p>
        ) : (
          <div className="flex sm:flex-col items-baseline sm:items-end gap-2 sm:gap-0.5">
            <span className="text-2xl sm:text-3xl font-serif font-medium text-foreground tabular-nums leading-none">
              {upcoming.days} {upcoming.days === 1 ? 'day' : 'days'}
            </span>
            <span className="text-xs text-[var(--deep-blue)] font-medium">
              until {upcoming.name}&apos;s birthday
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
