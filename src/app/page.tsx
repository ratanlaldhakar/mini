'use client';

import { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import { supabase } from '@/utils/supabase';
import { signMediaMap } from '@/utils/media';
import { probeOrientationsMap, OrientationInfo } from '@/utils/imageOrientation';
import AuthGate from '@/components/AuthGate';
import FriendshipCounter from '@/components/FriendshipCounter';
import RevealPhoto from '@/components/RevealPhoto';
import { ArrowRight, MapPin, Heart, Shuffle, Play } from 'lucide-react';

interface Memory {
  id: string;
  title: string;
  description: string | null;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  location: { id: string; name: string } | null;
  category: { id: string; name: string; color: string } | null;
  memory_videos: { thumbnail_path: string | null }[];
}

function getObjPos(memory: Memory | null | undefined) {
  const pos = memory?.cover_position;
  if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
    return `${pos.x}% ${pos.y}%`;
  }
  return '50% 20%';
}

function cleanWelcomeText(raw: string | undefined | null): string {
  const fallback = 'Every memory, every laugh, every chapter together.';
  if (!raw) return fallback;
  const cleaned = raw.trim().replace(/^welcome to our\s+/i, '');
  if (!cleaned) return fallback;
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

function formatReadableDate(dateStr: string) {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        month: 'long',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

function getYear(dateStr: string): string {
  const y = dateStr.split('-')[0];
  return /^\d{4}$/.test(y) ? y : 'Other';
}

/** Joins trailing emojis to the preceding word with a non-breaking space so they never orphan on a new line. */
function keepEmojiWithLastWord(text: string): string {
  if (!text) return text;
  return text.replace(/\s+([\p{Extended_Pictographic}\uFE0F\u200D]+(?:\s+[\p{Extended_Pictographic}\uFE0F\u200D]+)*)$/u, '\u00A0$1');
}

function HomeContent() {
  const prefersReduced = useReducedMotion();

  const [memories, setMemories] = useState<Memory[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [orientations, setOrientations] = useState<Record<string, OrientationInfo>>({});
  const [heroTitle, setHeroTitle] = useState('Vasu & Mini');
  const [welcomeText, setWelcomeText] = useState('Every memory, every laugh, every chapter together.');
  const [heroRawUrl, setHeroRawUrl] = useState<string | null>(null);
  const [randomOffset, setRandomOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState<string>('');
  const [journeySlide, setJourneySlide] = useState<number>(0);
  const journeyCarouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;

    const loadHome = async () => {
      try {
        const [settingsRes, memoriesRes] = await Promise.all([
          supabase.from('settings').select('value').eq('key', 'friendship_settings').maybeSingle(),
          supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag,
              location:locations(id, name),
              category:categories(id, name, color),
              memory_videos(thumbnail_path)
            `)
            .order('date', { ascending: false }),
        ]);

        if (!active) return;

        // Read ONLY non-sensitive display copy — never DOBs or birth years
        const settingsVal = settingsRes.data?.value as
          | { hero_title?: string; welcome_message?: string; hero_image?: string }
          | undefined;

        if (settingsVal?.hero_title) setHeroTitle(settingsVal.hero_title);
        if (settingsVal?.welcome_message) {
          setWelcomeText(cleanWelcomeText(settingsVal.welcome_message));
        }

        let rawMemories: any[] | null = memoriesRes.data;
        if (memoriesRes.error) {
          const fallbackRes = await supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, favorite_flag,
              location:locations(id, name),
              category:categories(id, name, color),
              memory_videos(thumbnail_path)
            `)
            .order('date', { ascending: false });
          if (fallbackRes.error) throw fallbackRes.error;
          rawMemories = fallbackRes.data;
        }

        const formatted: Memory[] = (rawMemories || []).map((m: any) => ({
          ...m,
          memory_videos: Array.isArray(m.memory_videos) ? m.memory_videos : [],
        }));

        const chosenHero =
          settingsVal?.hero_image ||
          formatted.find((m) => m.cover_image)?.cover_image ||
          null;

        setMemories(formatted);
        setHeroRawUrl(chosenHero);

        // Sign all cover & thumbnail URLs in parallel
        const urlMap = await signMediaMap(
          [
            chosenHero,
            ...formatted.flatMap((m) => [m.cover_image, m.memory_videos[0]?.thumbnail_path]),
          ],
          'photos'
        );

        if (!active) return;
        setSignedUrls(urlMap);

        // Probe real EXIF-aware orientations in parallel
        const orientMap = await probeOrientationsMap(Object.values(urlMap));
        if (active) setOrientations(orientMap);
      } catch (err) {
        console.error('Error loading home page:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadHome();
    return () => {
      active = false;
    };
  }, []);

  const heroSrc = heroRawUrl ? signedUrls[heroRawUrl] || null : null;
  const heroOrient = heroSrc ? orientations[heroSrc]?.orientation || 'portrait' : 'portrait';

  const latestMemory = memories[0] || null;
  const latestSrc = latestMemory?.cover_image ? signedUrls[latestMemory.cover_image] || null : null;
  const latestOrient = latestSrc ? orientations[latestSrc]?.orientation || 'landscape' : 'landscape';

  // Group remaining memories year by year for "Our journey"
  const journeyByYear = useMemo(() => {
    const groups = new Map<string, Memory[]>();
    for (const mem of memories.slice(1)) {
      const yr = getYear(mem.date);
      const list = groups.get(yr);
      if (list) list.push(mem);
      else groups.set(yr, [mem]);
    }
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [memories]);

  // Keep selectedYear synced to first available year
  useEffect(() => {
    if (journeyByYear.length > 0 && !journeyByYear.some(([yr]) => yr === selectedYear)) {
      setSelectedYear(journeyByYear[0][0]);
      setJourneySlide(0);
    }
  }, [journeyByYear, selectedYear]);

  const activeYearMemories = useMemo(() => {
    const found = journeyByYear.find(([yr]) => yr === selectedYear);
    return found ? found[1] : [];
  }, [journeyByYear, selectedYear]);

  const handleJourneyScroll = () => {
    const el = journeyCarouselRef.current;
    if (!el || activeYearMemories.length === 0) return;
    const cardWidth = el.firstElementChild?.getBoundingClientRect().width || el.clientWidth * 0.82;
    const gap = 12;
    const idx = Math.round(el.scrollLeft / (cardWidth + gap));
    setJourneySlide(Math.max(0, Math.min(activeYearMemories.length - 1, idx)));
  };

  const handleSelectYear = (yr: string) => {
    setSelectedYear(yr);
    setJourneySlide(0);
    if (journeyCarouselRef.current) {
      journeyCarouselRef.current.scrollTo({ left: 0, behavior: 'smooth' });
    }
  };

  // Filmstrip photos
  const stripMemories = useMemo(
    () => memories.filter((m) => m.cover_image && signedUrls[m.cover_image]),
    [memories, signedUrls]
  );

  // "On this day" or random memory
  const spotlightPick = useMemo(() => {
    if (memories.length === 0) return null;
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const suffix = `-${mm}-${dd}`;
    const onThisDay = memories.filter((m) => m.date.endsWith(suffix));
    if (onThisDay.length > 0 && randomOffset === 0) {
      return { memory: onThisDay[0], label: 'On this day' };
    }
    const idx = (randomOffset + (memories.length > 2 ? 1 : 0)) % memories.length;
    return { memory: memories[idx], label: 'From the archive' };
  }, [memories, randomOffset]);

  const titleLines = useMemo(() => {
    const words = heroTitle.trim().split(/\s+/);
    if (words.length <= 2) return [heroTitle];
    const mid = Math.ceil(words.length / 2);
    return [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  }, [heroTitle]);

  return (
    <div className="w-full overflow-x-clip">
      {/* =================================================================== */}
      {/* 1. HERO: 100svh full-screen on mobile, split layout on desktop      */}
      {/* =================================================================== */}
      <section className="relative w-full -mt-16 sm:-mt-20">
        {/* MOBILE: Full-screen 100svh portrait hero */}
        <div className="relative lg:hidden w-full h-[100svh] min-h-[560px] overflow-hidden bg-neutral-900">
          {heroSrc ? (
            <motion.div
              initial={prefersReduced ? false : { scale: 1.07 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-0"
            >
              <Image
                src={heroSrc}
                alt={heroTitle}
                fill
                unoptimized
                priority
                sizes="100vw"
                style={{ objectFit: 'cover', objectPosition: '50% 20%' }}
              />
            </motion.div>
          ) : loading ? (
            <div className="absolute inset-0 bg-muted animate-pulse" />
          ) : null}

          <div className="absolute inset-0 bg-gradient-to-t from-black/78 via-black/22 to-black/15 pointer-events-none" />

          <div className="absolute inset-x-0 bottom-0 px-5 pb-14 pt-12 space-y-4">
            <h1 className="text-[clamp(2.15rem,9.2vw,3rem)] font-serif font-medium tracking-tight leading-[1.08] text-white">
              <span className="block overflow-hidden pb-[0.14em] -mb-[0.14em]">
                <motion.span
                  className="block whitespace-nowrap"
                  initial={prefersReduced ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.7, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                >
                  Vasu &amp; Mini&apos;s
                </motion.span>
              </span>
              <span className="block overflow-hidden pb-[0.16em] -mb-[0.16em]">
                <motion.span
                  className="block"
                  initial={prefersReduced ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.7, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  Storybook
                </motion.span>
              </span>
            </h1>
            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.32 }}
              className="text-sm text-white/85 max-w-xs leading-relaxed"
            >
              {welcomeText}
            </motion.p>
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.42 }}
              className="flex items-center gap-2.5 pt-1"
            >
              <Link
                href="/memories"
                className="min-h-[44px] px-5 rounded-full bg-white text-neutral-900 text-sm font-medium inline-flex items-center justify-center"
              >
                Explore Memories
              </Link>
              <Link
                href="/timeline"
                className="min-h-[44px] px-5 rounded-full bg-white/15 backdrop-blur-sm border border-white/30 text-white text-sm font-medium inline-flex items-center justify-center"
              >
                Timeline
              </Link>
            </motion.div>
          </div>
        </div>

        {/* DESKTOP: Editorial split layout for portrait cover (wide if landscape) */}
        <div className="hidden lg:block max-w-6xl mx-auto px-8 pt-28 pb-16">
          {heroOrient === 'landscape' ? (
            <div className="space-y-8">
              <div className="relative w-full aspect-[16/9] max-h-[620px] rounded-3xl overflow-hidden bg-muted">
                {heroSrc && (
                  <motion.div
                    initial={prefersReduced ? false : { scale: 1.05 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
                    className="w-full h-full relative"
                  >
                    <Image src={heroSrc} alt={heroTitle} fill unoptimized priority sizes="1152px" style={{ objectFit: 'cover', objectPosition: '50% 22%' }} />
                  </motion.div>
                )}
              </div>
              <div className="flex items-end justify-between gap-10">
                <div className="space-y-3 max-w-2xl">
                  <h1 className="text-6xl font-serif font-medium tracking-tight leading-[1.04] text-foreground">
                    {heroTitle}
                  </h1>
                  <p className="text-lg text-muted-foreground leading-relaxed">{welcomeText}</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <Link href="/memories" className="album-btn-primary min-h-[46px] px-7 rounded-full text-sm font-medium inline-flex items-center">
                    Explore Memories
                  </Link>
                  <Link href="/timeline" className="album-btn-secondary min-h-[46px] px-7 rounded-full text-sm font-medium inline-flex items-center">
                    Timeline
                  </Link>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-12 gap-12 items-center min-h-[76vh]">
              <div className="col-span-6 space-y-6 pr-4">
                <p className="text-[11px] uppercase tracking-[0.26em] text-[var(--deep-blue)] font-medium">
                  Friendship Memory Book
                </p>
                <h1 className="text-6xl xl:text-[4.4rem] font-serif font-medium tracking-tight leading-[1.08] text-foreground">
                  {titleLines.map((line, i) => (
                    <span key={line} className="block overflow-hidden pb-[0.18em] -mb-[0.18em]">
                      <motion.span
                        className="block"
                        initial={prefersReduced ? false : { y: '100%', opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{
                          duration: 0.75,
                          delay: 0.08 + i * 0.1,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                      >
                        {line}
                      </motion.span>
                    </span>
                  ))}
                </h1>
                <motion.p
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.3 }}
                  className="text-lg text-muted-foreground leading-relaxed max-w-md"
                >
                  {welcomeText}
                </motion.p>
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.6, delay: 0.42 }}
                  className="flex items-center gap-3 pt-2"
                >
                  <Link href="/memories" className="album-btn-primary min-h-[46px] px-7 rounded-full text-sm font-medium inline-flex items-center">
                    Explore Memories
                  </Link>
                  <Link href="/timeline" className="album-btn-secondary min-h-[46px] px-7 rounded-full text-sm font-medium inline-flex items-center">
                    Timeline
                  </Link>
                </motion.div>
              </div>

              <div className="col-span-6">
                <div className="relative w-full aspect-[4/5] max-h-[76vh] rounded-3xl overflow-hidden bg-muted shadow-[0_24px_60px_-24px_rgba(28,25,23,0.18)]">
                  {heroSrc ? (
                    <motion.div
                      initial={prefersReduced ? false : { scale: 1.06 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 1.4, ease: [0.22, 1, 0.36, 1] }}
                      className="w-full h-full relative"
                    >
                      <Image
                        src={heroSrc}
                        alt={heroTitle}
                        fill
                        unoptimized
                        priority
                        sizes="(max-width: 1440px) 46vw, 560px"
                        style={{ objectFit: 'cover', objectPosition: '50% 18%' }}
                      />
                    </motion.div>
                  ) : (
                    <div className="w-full h-full bg-muted animate-pulse" />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 sm:space-y-28 pt-14 sm:pt-20 pb-20">
        {/* =================================================================== */}
        {/* 2. LATEST MEMORY, SHOWN LARGE (Orientation-aware!)                  */}
        {/* =================================================================== */}
        {latestMemory && (
          <section className="space-y-6">
            <p className="text-[11px] uppercase tracking-[0.26em] text-muted-foreground font-medium">
              Latest Memory
            </p>

            <Link
              href={`/memories/${latestMemory.id}`}
              className={`group block ${
                latestOrient === 'portrait'
                  ? 'grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-12 items-center'
                  : 'space-y-6'
              }`}
            >
              <div className={latestOrient === 'portrait' ? 'md:col-span-6' : 'w-full'}>
                {latestSrc ? (
                  <RevealPhoto
                    src={latestSrc}
                    alt={latestMemory.title}
                    aspectClass={
                      latestOrient === 'portrait'
                        ? 'aspect-[3/4] max-h-[620px]'
                        : latestOrient === 'square'
                        ? 'aspect-square max-w-2xl'
                        : 'aspect-[16/10] max-h-[560px]'
                    }
                    objectPosition={getObjPos(latestMemory)}
                    sizes="(max-width: 768px) 100vw, 1152px"
                    parallax
                  />
                ) : (
                  <div className="aspect-[16/10] rounded-2xl bg-muted flex items-center justify-center">
                    <Heart className="w-8 h-8 text-muted-foreground/30" />
                  </div>
                )}
              </div>

              <div
                className={`space-y-3 ${
                  latestOrient === 'portrait' ? 'md:col-span-6 md:pl-2' : 'max-w-[65ch]'
                }`}
              >
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span className="tabular-nums">{formatReadableDate(latestMemory.date)}</span>
                  {latestMemory.location?.name && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {latestMemory.location.name}
                    </span>
                  )}
                </div>
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-medium tracking-tight leading-[1.12] text-foreground group-hover:opacity-75 transition-opacity">
                  {keepEmojiWithLastWord(latestMemory.title)}
                </h2>
                {latestMemory.description && (
                  <p className="text-sm sm:text-base text-muted-foreground leading-[1.75] line-clamp-3">
                    {latestMemory.description}
                  </p>
                )}
                <span className="inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-[var(--deep-blue)]">
                  <span>Read chapter</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          </section>
        )}

        {/* =================================================================== */}
        {/* 3. OUR JOURNEY: Sticky Year Tabs + Swipe Carousel (Mobile)          */}
        {/*                 Compact Alternating Timeline (Desktop)              */}
        {/* =================================================================== */}
        {journeyByYear.length > 0 && (
          <section className="space-y-6 md:space-y-12">
            <div className="space-y-1.5 max-w-xl">
              <p className="text-[11px] uppercase tracking-[0.26em] text-[var(--deep-blue)] font-medium">
                Our Journey
              </p>
              <h2 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight text-foreground">
                Year by year
              </h2>
            </div>

            {/* MOBILE: Sticky Year Tabs + Swipeable Snap Carousel */}
            <div className="md:hidden space-y-4">
              {/* Sticky Year Tabs below header */}
              <div className="sticky top-[68px] z-20 -mx-4 px-4 py-2.5 bg-background/95 backdrop-blur-md flex items-center gap-2 overflow-x-auto no-scrollbar border-b border-border/60">
                {journeyByYear.map(([yr, list]) => {
                  const active = yr === selectedYear;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => handleSelectYear(yr)}
                      className={`shrink-0 min-h-[38px] px-4 rounded-full text-xs font-medium tabular-nums transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                        active
                          ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                          : 'bg-muted/70 text-muted-foreground'
                      }`}
                    >
                      <span>{yr}</span>
                      <span className="opacity-65">{list.length}</span>
                    </button>
                  );
                })}
              </div>

              {/* Swipeable Carousel (1 card + peek of next) */}
              <div
                ref={journeyCarouselRef}
                onScroll={handleJourneyScroll}
                className="-mx-4 px-4 flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1"
              >
                {activeYearMemories.map((memory) => {
                  const src = memory.cover_image
                    ? signedUrls[memory.cover_image] || null
                    : memory.memory_videos[0]?.thumbnail_path
                    ? signedUrls[memory.memory_videos[0].thumbnail_path] || null
                    : null;
                  const orient = src ? orientations[src]?.orientation || 'portrait' : 'portrait';

                  return (
                    <Link
                      key={memory.id}
                      href={`/memories/${memory.id}`}
                      className="relative shrink-0 snap-start w-[82vw] max-w-[340px] h-[410px] rounded-2xl overflow-hidden bg-muted shadow-[0_12px_30px_-14px_rgba(28,25,23,0.18)] block"
                    >
                      {src ? (
                        orient === 'landscape' ? (
                          <>
                            {/* Soft blurred backdrop + full uncropped landscape photo */}
                            <Image
                              src={src}
                              alt=""
                              fill
                              unoptimized
                              loading="lazy"
                              sizes="340px"
                              aria-hidden="true"
                              style={{ objectFit: 'cover' }}
                              className="scale-110 blur-xl opacity-45"
                            />
                            <Image
                              src={src}
                              alt={memory.title}
                              fill
                              unoptimized
                              loading="lazy"
                              sizes="340px"
                              style={{ objectFit: 'contain', objectPosition: '50% 42%' }}
                            />
                          </>
                        ) : (
                          <Image
                            src={src}
                            alt={memory.title}
                            fill
                            unoptimized
                            loading="lazy"
                            sizes="340px"
                            style={{ objectFit: 'cover', objectPosition: getObjPos(memory) }}
                          />
                        )
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <Heart className="w-8 h-8 text-muted-foreground/30" />
                        </div>
                      )}

                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent pointer-events-none" />

                      <div className="absolute inset-x-0 bottom-0 p-5 space-y-1.5">
                        <div className="flex items-center gap-2 text-[11px] text-white/85 tabular-nums">
                          <span>{formatReadableDate(memory.date)}</span>
                          {memory.location?.name && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{memory.location.name}</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-xl font-serif font-medium text-white leading-snug line-clamp-2">
                          {keepEmojiWithLastWord(memory.title)}
                        </h3>
                      </div>
                    </Link>
                  );
                })}
              </div>

              {/* Sky-blue Progress Indicator */}
              {activeYearMemories.length > 1 && (
                <div className="flex items-center gap-3 pt-1">
                  <div className="flex-1 h-[3px] rounded-full bg-[var(--ice)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--sky)] transition-all duration-300"
                      style={{
                        width: `${((journeySlide + 1) / activeYearMemories.length) * 100}%`,
                      }}
                    />
                  </div>
                  <span className="text-[11px] text-[var(--deep-blue)] font-medium tabular-nums shrink-0">
                    {journeySlide + 1} / {activeYearMemories.length}
                  </span>
                </div>
              )}
            </div>

            {/* DESKTOP: Compact Alternating Timeline with Sky-Blue Hairline & Year Markers */}
            <div className="hidden md:block relative pl-8 space-y-12 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-[var(--sky)]/35">
              {journeyByYear.map(([year, yearMemories]) => (
                <div key={year} className="space-y-8 relative">
                  {/* Sky-blue Year Marker */}
                  <div className="flex items-baseline justify-between border-b border-border pb-2 relative">
                    <span
                      aria-hidden="true"
                      className="absolute -left-[31px] top-2 w-3.5 h-3.5 rounded-full bg-[var(--sky)] ring-4 ring-background"
                    />
                    <h3 className="text-2xl font-serif font-medium text-foreground tabular-nums">
                      {year}
                    </h3>
                    <span className="text-xs text-[var(--deep-blue)] font-medium tabular-nums">
                      {yearMemories.length} {yearMemories.length === 1 ? 'memory' : 'memories'}
                    </span>
                  </div>

                  <div className="space-y-10">
                    {yearMemories.slice(0, 4).map((memory, idx) => {
                      const src = memory.cover_image
                        ? signedUrls[memory.cover_image] || null
                        : memory.memory_videos[0]?.thumbnail_path
                        ? signedUrls[memory.memory_videos[0].thumbnail_path] || null
                        : null;
                      const orient = src ? orientations[src]?.orientation || 'landscape' : 'landscape';
                      const isReversed = idx % 2 === 1;

                      if (orient === 'landscape') {
                        return (
                          <Link
                            key={memory.id}
                            href={`/memories/${memory.id}`}
                            className="group grid grid-cols-12 gap-8 items-center"
                          >
                            <div className={`col-span-7 ${isReversed ? 'order-2' : ''}`}>
                              {src && (
                                <RevealPhoto
                                  src={src}
                                  alt={memory.title}
                                  aspectClass="aspect-[16/10]"
                                  objectPosition={getObjPos(memory)}
                                  sizes="620px"
                                />
                              )}
                            </div>
                            <div className={`col-span-5 space-y-2.5 ${isReversed ? 'order-1 pr-2' : 'pl-2'}`}>
                              <span className="text-xs text-[var(--deep-blue)] font-medium tabular-nums block">
                                {formatReadableDate(memory.date)}
                              </span>
                              <h4 className="text-2xl font-serif font-medium text-foreground group-hover:opacity-75 transition-opacity leading-snug">
                                {keepEmojiWithLastWord(memory.title)}
                              </h4>
                              {memory.description && (
                                <p className="text-sm text-muted-foreground leading-relaxed line-clamp-2">
                                  {memory.description}
                                </p>
                              )}
                            </div>
                          </Link>
                        );
                      }

                      return (
                        <Link
                          key={memory.id}
                          href={`/memories/${memory.id}`}
                          className="group grid grid-cols-12 gap-8 items-center"
                        >
                          <div className={`col-span-5 ${isReversed ? 'order-2' : ''}`}>
                            {src && (
                              <RevealPhoto
                                src={src}
                                alt={memory.title}
                                aspectClass={orient === 'square' ? 'aspect-square' : 'aspect-[4/5]'}
                                objectPosition={getObjPos(memory)}
                                sizes="440px"
                              />
                            )}
                          </div>
                          <div className={`col-span-7 space-y-2.5 ${isReversed ? 'order-1 pr-4' : 'pl-4'}`}>
                            <div className="flex items-center gap-3 text-xs text-muted-foreground">
                              <span className="text-[var(--deep-blue)] font-medium tabular-nums">
                                {formatReadableDate(memory.date)}
                              </span>
                              {memory.location?.name && (
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3.5 h-3.5" />
                                  {memory.location.name}
                                </span>
                              )}
                            </div>
                            <h4 className="text-2xl sm:text-3xl font-serif font-medium text-foreground group-hover:opacity-75 transition-opacity leading-snug">
                              {keepEmojiWithLastWord(memory.title)}
                            </h4>
                            {memory.description && (
                              <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3 max-w-[50ch]">
                                {memory.description}
                              </p>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* 4. HORIZONTAL SWIPEABLE PHOTO STRIP                                 */}
        {/* =================================================================== */}
        {stripMemories.length > 0 && (
          <section className="space-y-5 -mx-4 sm:-mx-6 lg:-mx-8">
            <div className="flex items-baseline justify-between px-4 sm:px-6 lg:px-8">
              <p className="text-[11px] uppercase tracking-[0.26em] text-muted-foreground font-medium">
                Filmstrip
              </p>
              <Link
                href="/memories"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
              >
                <span>View all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="flex gap-3 sm:gap-4 overflow-x-auto no-scrollbar snap-x snap-mandatory px-4 sm:px-6 lg:px-8 pb-2">
              {stripMemories.map((mem) => {
                const src = signedUrls[mem.cover_image!];
                const orient = orientations[src]?.orientation || 'portrait';
                return (
                  <Link
                    key={mem.id}
                    href={`/memories/${mem.id}`}
                    className={`relative shrink-0 snap-start overflow-hidden rounded-2xl bg-muted group h-60 sm:h-72 ${
                      orient === 'landscape'
                        ? 'aspect-[4/3]'
                        : orient === 'square'
                        ? 'aspect-square'
                        : 'aspect-[3/4]'
                    }`}
                  >
                    <Image
                      src={src}
                      alt={mem.title}
                      fill
                      unoptimized
                      loading="lazy"
                      sizes="360px"
                      style={{ objectFit: 'cover', objectPosition: getObjPos(mem) }}
                      className="transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    {mem.memory_videos.length > 0 && (
                      <span className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* =================================================================== */}
        {/* 5. ON THIS DAY / RANDOM MEMORY                                      */}
        {/* =================================================================== */}
        {spotlightPick && (
          <section className="space-y-5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.26em] text-muted-foreground font-medium">
                {spotlightPick.label}
              </p>
              {memories.length > 1 && (
                <button
                  type="button"
                  onClick={() => setRandomOffset((n) => (n + 1) % memories.length)}
                  className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Another</span>
                </button>
              )}
            </div>

            <Link
              href={`/memories/${spotlightPick.memory.id}`}
              className="group album-card rounded-3xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-center"
            >
              <div className="sm:col-span-5 relative aspect-[4/3] sm:aspect-auto sm:h-full min-h-[240px] bg-muted overflow-hidden">
                {spotlightPick.memory.cover_image && signedUrls[spotlightPick.memory.cover_image] ? (
                  <Image
                    src={signedUrls[spotlightPick.memory.cover_image]}
                    alt={spotlightPick.memory.title}
                    fill
                    unoptimized
                    loading="lazy"
                    sizes="(max-width: 640px) 100vw, 40vw"
                    style={{ objectFit: 'cover', objectPosition: getObjPos(spotlightPick.memory) }}
                    className="transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center">
                    <Heart className="w-7 h-7 text-muted-foreground/30" />
                  </div>
                )}
              </div>
              <div className="sm:col-span-7 p-6 sm:p-10 space-y-3">
                <span className="text-xs text-muted-foreground tabular-nums block">
                  {formatReadableDate(spotlightPick.memory.date)}
                </span>
                <h3 className="text-2xl sm:text-3xl font-serif font-medium text-foreground group-hover:opacity-75 transition-opacity">
                  {keepEmojiWithLastWord(spotlightPick.memory.title)}
                </h3>
                {spotlightPick.memory.description && (
                  <p className="text-sm text-muted-foreground leading-relaxed line-clamp-3 max-w-[52ch]">
                    {spotlightPick.memory.description}
                  </p>
                )}
                <span className="inline-flex items-center gap-1.5 pt-1 text-sm font-medium text-[var(--deep-blue)]">
                  <span>Revisit</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
          </section>
        )}

        {/* =================================================================== */}
        {/* 6. BIRTHDAY COUNTDOWN (Day & Month only — no year or age)           */}
        {/* =================================================================== */}
        <FriendshipCounter />

        {/* =================================================================== */}
        {/* 7. WARM CLOSING SECTION (Soft Ice-Blue Surface)                     */}
        {/* =================================================================== */}
        <section className="rounded-3xl bg-[var(--ice)] border border-[var(--sky)]/25 px-6 py-12 sm:py-16 text-center space-y-5">
          <Heart className="w-5 h-5 mx-auto text-[var(--sky)] fill-[var(--sky)]" />
          <h2 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight text-foreground leading-snug max-w-xl mx-auto">
            Here&apos;s to all the chapters still ahead.
          </h2>
          <p className="text-sm sm:text-base text-muted-foreground leading-relaxed max-w-md mx-auto">
            Every small moment gets a quiet place here so we never lose it.
          </p>
          <div className="pt-2">
            <Link
              href="/memories"
              className="album-btn-primary inline-flex items-center gap-2 min-h-[46px] px-7 rounded-full text-sm font-medium"
            >
              <span>Browse the full album</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <AuthGate>
      <HomeContent />
    </AuthGate>
  );
}
