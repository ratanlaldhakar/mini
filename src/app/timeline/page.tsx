'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { supabase } from '@/utils/supabase';
import { signMediaMap } from '@/utils/media';
import AuthGate from '@/components/AuthGate';
import { Calendar, MapPin, Heart, ArrowRight } from 'lucide-react';

interface Memory {
  id: string;
  title: string;
  description: string | null;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  category: { name: string; color: string } | null;
  location: { name: string } | null;
}

function getObjectPosition(memory: Memory) {
  const pos = memory.cover_position;
  if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
    return `${pos.x}% ${pos.y}%`;
  }
  return '50% 20%';
}

function formatReadableDate(dateStr: string) {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

function TimelineContent() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [activeYear, setActiveYear] = useState<string>('all');

  useEffect(() => {
    let active = true;

    const fetchMemories = async () => {
      try {
        setLoading(true);
        let res: any = await supabase
          .from('memories')
          .select(`
            id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag,
            category:categories(name, color),
            location:locations(name)
          `)
          .order('date', { ascending: false });

        if (res.error) {
          res = await supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, favorite_flag,
              category:categories(name, color),
              location:locations(name)
            `)
            .order('date', { ascending: false });
          if (res.error) throw res.error;
        }

        if (!active) return;
        const rows = (res.data || []) as Memory[];
        setMemories(rows);

        const urlMap = await signMediaMap(rows.map((m) => m.cover_image), 'photos');
        if (active) setSignedUrls(urlMap);
      } catch (err) {
        console.error('Error fetching timeline:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchMemories();
    return () => {
      active = false;
    };
  }, []);

  const years = useMemo(
    () =>
      Array.from(new Set(memories.map((m) => m.date.split('-')[0]).filter((y) => /^\d{4}$/.test(y)))).sort((a, b) =>
        b.localeCompare(a)
      ),
    [memories]
  );

  const groupedByYear = useMemo(() => {
    const filtered =
      activeYear === 'all' ? memories : memories.filter((m) => m.date.startsWith(activeYear));
    const map = new Map<string, Memory[]>();
    for (const mem of filtered) {
      const y = mem.date.split('-')[0] || 'Other';
      const list = map.get(y);
      if (list) list.push(mem);
      else map.set(y, [mem]);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [memories, activeYear]);

  return (
    <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-20 space-y-10">
      <header className="space-y-2 text-center max-w-xl mx-auto">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[var(--deep-blue)] font-medium">
          Timeline
        </p>
        <h1 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight text-foreground">
          Our Journey
        </h1>
        <p className="text-sm text-muted-foreground">
          Every milestone in chronological order.
        </p>
      </header>

      {/* Year Filter Pills */}
      {years.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setActiveYear('all')}
            className={`min-h-[38px] px-4 rounded-full text-xs font-medium transition-colors cursor-pointer ${
              activeYear === 'all'
                ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                : 'bg-muted/70 text-muted-foreground hover:text-foreground'
            }`}
          >
            All years
          </button>
          {years.map((year) => (
            <button
              key={year}
              type="button"
              onClick={() => setActiveYear(year)}
              className={`min-h-[38px] px-4 rounded-full text-xs font-medium tabular-nums transition-colors cursor-pointer ${
                activeYear === year
                  ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                  : 'bg-muted/70 text-muted-foreground hover:text-foreground'
              }`}
            >
              {year}
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="py-16 flex flex-col items-center gap-3">
          <div className="w-6 h-6 rounded-full border-2 border-[var(--ice)] border-t-[var(--sky)] animate-spin" />
          <span className="text-xs text-muted-foreground">Loading timeline…</span>
        </div>
      ) : groupedByYear.length > 0 ? (
        <div className="relative pl-6 sm:pl-10 space-y-12 before:content-[''] before:absolute before:left-[7px] sm:before:left-[9px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[var(--sky)]/40">
          {groupedByYear.map(([year, items]) => (
            <section key={year} className="space-y-6 relative">
              <div className="relative flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="absolute -left-[24px] sm:-left-[39px] w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[var(--sky)] ring-4 ring-background"
                />
                <h2 className="text-2xl sm:text-3xl font-serif font-medium text-foreground tabular-nums">
                  {year}
                </h2>
                <span className="text-xs text-[var(--deep-blue)] font-medium tabular-nums">
                  {items.length}
                </span>
              </div>

              <div className="space-y-4">
                {items.map((memory) => {
                  const thumbSrc = memory.cover_image ? signedUrls[memory.cover_image] || null : null;
                  return (
                    <Link
                      key={memory.id}
                      href={`/memories/${memory.id}`}
                      className="album-card group rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row gap-4 sm:items-center"
                    >
                      {thumbSrc ? (
                        <div className="relative w-full sm:w-32 aspect-[4/3] sm:aspect-square rounded-xl overflow-hidden bg-muted shrink-0">
                          <Image
                            src={thumbSrc}
                            alt={memory.title}
                            fill
                            unoptimized
                            loading="lazy"
                            sizes="(max-width: 640px) 100vw, 128px"
                            style={{ objectFit: 'cover', objectPosition: getObjectPosition(memory) }}
                            className="transition-transform duration-500 group-hover:scale-[1.04]"
                          />
                        </div>
                      ) : (
                        <div className="hidden sm:flex w-32 aspect-square rounded-xl bg-muted items-center justify-center shrink-0">
                          <Heart className="w-6 h-6 text-muted-foreground/30" />
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="text-[var(--deep-blue)] font-medium tabular-nums">
                            {formatReadableDate(memory.date)}
                          </span>
                          {memory.location?.name && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {memory.location.name}
                            </span>
                          )}
                        </div>
                        <h3 className="text-lg sm:text-xl font-serif font-medium text-foreground group-hover:opacity-75 transition-opacity truncate">
                          {memory.title}
                        </h3>
                        {memory.description && (
                          <p className="text-xs sm:text-sm text-muted-foreground line-clamp-2 leading-relaxed">
                            {memory.description}
                          </p>
                        )}
                      </div>

                      <ArrowRight className="hidden sm:block w-4 h-4 text-[var(--deep-blue)] shrink-0 transition-transform group-hover:translate-x-1" />
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="album-card text-center py-14 px-6 rounded-2xl max-w-md mx-auto space-y-2">
          <Calendar className="w-7 h-7 text-[var(--sky)] mx-auto" />
          <h3 className="text-lg font-serif font-medium text-foreground">Timeline is empty</h3>
          <p className="text-xs text-muted-foreground">
            Add memories from the Admin panel to see them here.
          </p>
        </div>
      )}
    </div>
  );
}

export default function TimelinePage() {
  return (
    <AuthGate>
      <TimelineContent />
    </AuthGate>
  );
}
