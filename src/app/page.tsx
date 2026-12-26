'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { supabase } from '@/utils/supabase';
import FriendshipCounter from '@/components/FriendshipCounter';
import AppleLightbox from '@/components/AppleLightbox';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles, Camera, MapPin, Calendar, Heart, ArrowRight,
  Quote, Bookmark, BookOpen, ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, Map
} from 'lucide-react';
import FloatingParticles from '@/components/FloatingParticles';
import PageTransition from '@/components/PageTransition';

interface Memory {
  id: string;
  title: string;
  description: string;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  category: { id: string; name: string; color: string } | null;
  location: { id: string; name: string } | null;
  tags: { id: string; name: string }[];
  memory_images: { storage_path: string }[];
  memory_videos: { storage_path: string; thumbnail_path: string | null }[];
}

const getCoverImageStyle = (memory: Memory) => {
  const mode = memory.cover_mode || 'smart_crop';
  const pos = memory.cover_position || { x: 50, y: 50 };
  if (mode === 'contain') {
    return { objectFit: 'contain' as const, objectPosition: 'center' };
  }
  if (mode === 'fill') {
    return { objectFit: 'cover' as const, objectPosition: 'center' };
  }
  return { objectFit: 'cover' as const, objectPosition: `${pos.x}% ${pos.y}%` };
};

interface FeaturedSettings {
  mode: 'auto' | 'manual' | 'random';
  interval: number;
  sort_mode: string;
}

export default function HomePage() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [featured, setFeatured] = useState<Memory[]>([]);
  const [welcomeMessage, setWelcomeMessage] = useState('Celebrating a beautiful journey of shared moments and lifelong connection.');
  const [loading, setLoading] = useState(true);
  const [heroImage, setHeroImage] = useState<string | null>(null);
  const [heroTitle, setHeroTitle] = useState('The Digital Memory Universe');
  const [heroImgError, setHeroImgError] = useState(false);

  // Lightbox States
  const [activeMemory, setActiveMemory] = useState<Memory | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState<number>(0);
  const [mediaList, setMediaList] = useState<{ type: 'image' | 'video'; path: string }[]>([]);
  const [soundtrackMuted, setSoundtrackMuted] = useState(false);

  // Featured Carousel States
  const [carouselIndex, setCarouselIndex] = useState(0);
  const [carouselPaused, setCarouselPaused] = useState(false);
  const [featuredSettings, setFeaturedSettings] = useState<FeaturedSettings>({ mode: 'auto', interval: 10, sort_mode: 'custom' });
  const [slideDirection, setSlideDirection] = useState(1);
  const [progressKey, setProgressKey] = useState(0);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);

  // Responsive Book States
  const [isMobile, setIsMobile] = useState(false);
  const [bookOpened, setBookOpened] = useState(false);
  const [currentPage, setCurrentPage] = useState(0);

  useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  // Fast single-round-trip parallel Supabase data loader (no N+1 queries!)
  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const [settingsRes, featSettingsRes, memoriesRes] = await Promise.all([
          supabase.from('settings').select('value').eq('key', 'friendship_settings').maybeSingle(),
          supabase.from('settings').select('value').eq('key', 'featured_settings').maybeSingle(),
          supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag,
              category:categories(id, name, color),
              location:locations(id, name),
              memory_images(storage_path),
              memory_videos(storage_path, thumbnail_path),
              memory_tags(tag:tags(id, name))
            `)
            .order('date', { ascending: false }),
        ]);

        if (!active) return;

        const settingsVal = settingsRes.data?.value;
        if (settingsVal?.welcome_message) setWelcomeMessage(settingsVal.welcome_message);
        if (settingsVal?.hero_title) setHeroTitle(settingsVal.hero_title);

        const featVal = featSettingsRes.data?.value;
        if (featVal) {
          setFeaturedSettings({
            mode: featVal.mode || 'auto',
            interval: featVal.interval || 10,
            sort_mode: featVal.sort_mode || 'custom',
          });
        }

        let rawMemories: any[] | null = memoriesRes.data;

        // Safe fallback if older DB schema is missing cover_mode/cover_position or nested tags
        if (memoriesRes.error) {
          const fallbackRes = await supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, favorite_flag,
              category:categories(id, name, color),
              location:locations(id, name),
              memory_images(storage_path),
              memory_videos(storage_path, thumbnail_path)
            `)
            .order('date', { ascending: false });

          if (fallbackRes.error) throw fallbackRes.error;
          rawMemories = fallbackRes.data;
        }

        if (!active) return;

        if (rawMemories) {
          const formattedMems: Memory[] = rawMemories.map((m: any) => ({
            ...m,
            tags: Array.isArray(m.memory_tags)
              ? m.memory_tags.map((mt: any) => mt?.tag).filter(Boolean)
              : [],
            memory_images: m.memory_images || [],
            memory_videos: m.memory_videos || [],
          }));

          setMemories(formattedMems);

          let favs = formattedMems.filter((m) => m.favorite_flag);
          if (favs.length === 0) {
            favs = formattedMems.filter((m) => m.cover_image).slice(0, 5);
          }

          if (featVal?.mode === 'random') {
            favs = [...favs];
            for (let i = favs.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [favs[i], favs[j]] = [favs[j], favs[i]];
            }
          }

          setFeatured(favs);
          if (favs.length > 1) {
            setCarouselIndex(0);
          }

          if (settingsVal?.hero_image) {
            setHeroImage(settingsVal.hero_image);
            setHeroImgError(false);
          } else {
            const withCover = formattedMems.find((m) => m.cover_image);
            if (withCover?.cover_image) {
              setHeroImage(withCover.cover_image);
              setHeroImgError(false);
            }
          }
        }
      } catch (err) {
        console.error('Error loading homepage data:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const goToNextSlide = useCallback(() => {
    if (featured.length <= 1) return;
    setSlideDirection(1);
    setCarouselIndex((prev) => (prev + 1) % featured.length);
    setProgressKey((prev) => prev + 1);
  }, [featured.length]);

  const goToPrevSlide = useCallback(() => {
    if (featured.length <= 1) return;
    setSlideDirection(-1);
    setCarouselIndex((prev) => (prev - 1 + featured.length) % featured.length);
    setProgressKey((prev) => prev + 1);
  }, [featured.length]);

  const goToSlide = useCallback(
    (index: number) => {
      setSlideDirection(index > carouselIndex ? 1 : -1);
      setCarouselIndex(index);
      setProgressKey((prev) => prev + 1);
    },
    [carouselIndex]
  );

  useEffect(() => {
    if (featured.length <= 1 || carouselPaused || featuredSettings.mode === 'manual') return;
    const timer = setInterval(goToNextSlide, featuredSettings.interval * 1000);
    return () => clearInterval(timer);
  }, [featured.length, carouselPaused, featuredSettings.mode, featuredSettings.interval, goToNextSlide]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX.current;
    const deltaY = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 45) {
      if (deltaX < 0) goToNextSlide();
      else goToPrevSlide();
    }
  };

  const handleOpenLightbox = (memory: Memory, initialIndex?: number) => {
    setActiveMemory(memory);
    const media: { type: 'image' | 'video'; path: string }[] = [];
    if (memory.cover_image) media.push({ type: 'image', path: memory.cover_image });
    memory.memory_images?.forEach((img) => media.push({ type: 'image', path: img.storage_path }));
    memory.memory_videos?.forEach((vid) => media.push({ type: 'video', path: vid.storage_path }));
    setMediaList(media);
    setActiveMediaIndex(initialIndex ?? 0);
  };

  const handlePrevMedia = () => setActiveMediaIndex((prev) => (prev === 0 ? mediaList.length - 1 : prev - 1));
  const handleNextMedia = () => setActiveMediaIndex((prev) => (prev === mediaList.length - 1 ? 0 : prev + 1));

  const maxPage = isMobile ? 6 : 3;
  const nextPage = () => {
    if (currentPage < maxPage) {
      if (currentPage === 0) setBookOpened(true);
      setCurrentPage(currentPage + 1);
    }
  };
  const prevPage = () => {
    if (currentPage > 0) {
      if (currentPage === 1) setBookOpened(false);
      setCurrentPage(currentPage - 1);
    }
  };

  const uniqueLocations = Array.from(
    new Set(memories.map((m) => m.location?.name).filter((n): n is string => Boolean(n)))
  );
  const galleryCollagePhotos = memories.map((m) => m.cover_image).filter((i): i is string => Boolean(i)).slice(0, 4);
  const latestMemoryPhoto = memories.find((m) => m.cover_image)?.cover_image || undefined;
  const latestMemoryTitle = memories.find((m) => m.cover_image)?.title || undefined;
  const activeSlide = featured[carouselIndex];
  const pageIndicators = Array.from({ length: maxPage + 1 }, (_, i) => i);

  const renderHeroTitle = () => {
    const words = heroTitle.split(' ');
    if (words.length > 2) {
      const half = Math.ceil(words.length / 2);
      return (
        <>
          <span className="block">{words.slice(0, half).join(' ')}</span>
          <span className="block text-gradient-cyan italic font-medium">
            {words.slice(half).join(' ')}
          </span>
        </>
      );
    }
    return <span className="text-gradient-cyan italic font-medium">{heroTitle}</span>;
  };

  return (
    <PageTransition>
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 flex flex-col space-y-16 sm:space-y-24 pb-16 sm:pb-24 relative overflow-x-clip">
        <FloatingParticles className="z-0" />

        {/* 1. MODERN APPLE-STYLE SPLIT EDITORIAL HERO (Mobile-First, Zero Haze Over Faces!) */}
        <section className="relative z-10 pt-2 sm:pt-4">
          <div className="glass-premium rounded-[2rem] sm:rounded-[2.5rem] p-4 sm:p-6 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">

            {/* Photo Column (Top on Mobile so faces shine immediately!) */}
            <div className="lg:col-span-6 lg:order-2">
              <div className="relative w-full aspect-[4/4.6] sm:aspect-[4/3.6] lg:aspect-[4/4.3] rounded-[1.5rem] sm:rounded-[2rem] overflow-hidden bg-gradient-to-br from-sky-100 via-white to-cyan-50 dark:from-[#0e2038] dark:to-[#0a1728] shadow-[0_20px_50px_-18px_rgba(14,116,178,0.28)] ring-1 ring-white/80 dark:ring-white/10">
                {heroImage && !heroImgError ? (
                  <img
                    src={heroImage}
                    alt="Vasu & Mini"
                    loading="eager"
                    decoding="async"
                    onError={() => setHeroImgError(true)}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-sky-400">
                    <Heart className="w-12 h-12 fill-sky-400/20" />
                    <span className="text-xs font-medium tracking-widest uppercase text-sky-600/70 dark:text-sky-300/70">
                      Vasu &amp; Mini
                    </span>
                  </div>
                )}

                {/* Subtle bottom gradient ONLY for floating caption readability */}
                <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/60 via-slate-950/20 to-transparent pointer-events-none" />

                <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between gap-2">
                  <div className="px-3 py-1.5 rounded-full bg-white/85 dark:bg-slate-950/75 backdrop-blur-md border border-white/80 dark:border-white/15 flex items-center gap-1.5 shadow-sm">
                    <Heart className="w-3.5 h-3.5 text-sky-500 fill-sky-500" />
                    <span className="text-[11px] font-semibold text-slate-900 dark:text-sky-50">
                      Vasu &amp; Mini
                    </span>
                  </div>

                  {uniqueLocations[0] && (
                    <div className="px-3 py-1.5 rounded-full bg-white/80 dark:bg-slate-950/70 backdrop-blur-md border border-white/75 dark:border-white/15 flex items-center gap-1 shadow-sm max-w-[160px]">
                      <MapPin className="w-3 h-3 text-sky-500 shrink-0" />
                      <span className="text-[10.5px] font-medium text-slate-700 dark:text-sky-100 truncate">
                        {uniqueLocations[0]}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Text & Action Column */}
            <div className="lg:col-span-6 lg:order-1 flex flex-col items-start text-left space-y-5 px-1 sm:px-2 lg:pr-4">
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-sky-100/80 dark:bg-sky-400/15 border border-sky-200/90 dark:border-sky-300/25 text-sky-700 dark:text-sky-200 text-[11px] font-semibold tracking-wide">
                <Sparkles className="w-3.5 h-3.5 text-sky-500 dark:text-sky-300" />
                <span>A Premium Friendship Chronicle</span>
              </div>

              <h1 className="text-[2.5rem] sm:text-5xl lg:text-6xl font-serif font-semibold tracking-tight leading-[1.06] text-slate-900 dark:text-sky-50">
                {renderHeroTitle()}
              </h1>

              <p className="text-sm sm:text-base text-slate-600 dark:text-sky-100/80 leading-relaxed max-w-md font-normal">
                {welcomeMessage}
              </p>

              {/* CTA Buttons */}
              <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/memories"
                  className="btn-ice-primary inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold"
                >
                  <Camera className="w-4 h-4" />
                  <span>Explore Memories</span>
                </Link>

                <Link
                  href="/timeline"
                  className="btn-ice-secondary inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold"
                >
                  <Calendar className="w-4 h-4 text-sky-500 dark:text-sky-300" />
                  <span>Timeline Journey</span>
                </Link>
              </div>

              {/* Compact Live Stats Strip */}
              <div className="w-full grid grid-cols-3 gap-2.5 pt-3 border-t border-sky-100/90 dark:border-white/10">
                <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white/90 dark:border-white/10 px-3 py-2.5">
                  <p className="text-lg sm:text-xl font-serif font-semibold text-sky-700 dark:text-sky-200 tabular-nums">
                    {loading ? '—' : memories.length}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-sky-200/60">
                    Memories
                  </p>
                </div>
                <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white/90 dark:border-white/10 px-3 py-2.5">
                  <p className="text-lg sm:text-xl font-serif font-semibold text-sky-700 dark:text-sky-200 tabular-nums">
                    {loading ? '—' : uniqueLocations.length}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-sky-200/60">
                    Places
                  </p>
                </div>
                <div className="rounded-2xl bg-white/70 dark:bg-white/[0.04] border border-white/90 dark:border-white/10 px-3 py-2.5">
                  <p className="text-lg sm:text-xl font-serif font-semibold text-sky-700 dark:text-sky-200 tabular-nums">
                    {loading ? '—' : featured.length}
                  </p>
                  <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-sky-200/60">
                    Starred
                  </p>
                </div>
              </div>
            </div>

          </div>
        </section>

        {/* 2. Live Friendship Counter */}
        <section className="relative z-10">
          <FriendshipCounter />
        </section>

        {/* 3. Spotlight Memories Carousel (Crystal-Clear Vibrant Photos) */}
        {featured.length > 0 && activeSlide && (
          <section className="relative z-10 space-y-6 sm:space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
              <div className="space-y-1">
                <span className="text-[10px] uppercase font-semibold text-sky-600 dark:text-sky-300 tracking-[0.26em] block">
                  Featured Highlights
                </span>
                <h2 className="text-2xl sm:text-4xl font-serif font-semibold text-slate-900 dark:text-sky-50">
                  Spotlight Memories
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-sky-100/65">
                {carouselIndex + 1} of {featured.length} cherished moments
              </p>
            </div>

            <div
              className="relative rounded-[1.75rem] sm:rounded-[2.25rem] overflow-hidden glass-premium shadow-[0_24px_60px_-24px_rgba(14,116,178,0.22)]"
              style={{ height: 'clamp(340px, 52vh, 520px)' }}
              onMouseEnter={() => setCarouselPaused(true)}
              onMouseLeave={() => setCarouselPaused(false)}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <AnimatePresence initial={false} custom={slideDirection} mode="popLayout">
                <motion.div
                  key={activeSlide.id + '-' + carouselIndex}
                  custom={slideDirection}
                  initial={{ opacity: 0, x: slideDirection * 48 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: slideDirection * -48 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute inset-0 cursor-pointer"
                  onClick={() => {
                    const firstVideoIdx =
                      activeSlide.memory_videos?.length > 0
                        ? (activeSlide.cover_image ? 1 : 0) + (activeSlide.memory_images?.length || 0)
                        : undefined;
                    handleOpenLightbox(activeSlide, firstVideoIdx);
                  }}
                >
                  {activeSlide.cover_image ? (
                    <img
                      src={activeSlide.cover_image}
                      alt={activeSlide.title}
                      loading="eager"
                      decoding="async"
                      style={getCoverImageStyle(activeSlide)}
                      className="w-full h-full select-none"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-sky-100 via-white to-cyan-100 dark:from-[#0d1f38] dark:to-[#081424]" />
                  )}

                  {/* Video Play Badge */}
                  {activeSlide.memory_videos?.length > 0 && (
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      <div className="p-4 rounded-full bg-white/30 backdrop-blur-md border border-white/60 text-white shadow-xl">
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      </div>
                    </div>
                  )}

                  {/* Rich dark gradient ONLY at the bottom so photos remain crisp and vivid */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent pointer-events-none" />

                  {/* Caption Content */}
                  <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 md:p-10 pb-14 sm:pb-12 flex flex-col gap-2.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeSlide.category && (
                        <span
                          className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white shadow-sm"
                          style={{ backgroundColor: activeSlide.category.color }}
                        >
                          {activeSlide.category.name}
                        </span>
                      )}
                      {activeSlide.location && (
                        <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-white border border-white/25 flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5" />
                          {activeSlide.location.name}
                        </span>
                      )}
                      <span className="text-[10px] font-medium px-2.5 py-0.5 rounded-full bg-white/20 backdrop-blur-md text-white/95 border border-white/25 tabular-nums">
                        {new Date(activeSlide.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </span>
                    </div>

                    <h3 className="text-xl sm:text-3xl md:text-4xl font-serif font-semibold text-white leading-tight drop-shadow-sm">
                      {activeSlide.title}
                    </h3>

                    {activeSlide.description && (
                      <p className="text-xs sm:text-sm text-white/85 line-clamp-2 max-w-lg font-light">
                        {activeSlide.description}
                      </p>
                    )}

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-slate-900 text-xs font-semibold shadow-md">
                        <Camera className="w-3.5 h-3.5 text-sky-600" />
                        <span>View Memory</span>
                      </span>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>

              {/* Carousel Arrow Controls */}
              {featured.length > 1 && (
                <>
                  <button
                    onClick={(e) => { e.stopPropagation(); goToPrevSlide(); }}
                    className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-white/80 hover:bg-white text-slate-800 backdrop-blur-md shadow-md transition-transform active:scale-95 cursor-pointer"
                    aria-label="Previous memory"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); goToNextSlide(); }}
                    className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-white/80 hover:bg-white text-slate-800 backdrop-blur-md shadow-md transition-transform active:scale-95 cursor-pointer"
                    aria-label="Next memory"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>

                  {/* Bottom Dots */}
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
                    {featuredSettings.mode !== 'manual' && (
                      <button
                        onClick={(e) => { e.stopPropagation(); setCarouselPaused(!carouselPaused); }}
                        className="p-1.5 rounded-full bg-black/35 backdrop-blur-md text-white border border-white/20 cursor-pointer"
                        aria-label={carouselPaused ? 'Resume autoplay' : 'Pause autoplay'}
                      >
                        {carouselPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      </button>
                    )}
                    <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-full bg-black/35 backdrop-blur-md border border-white/20">
                      {featured.map((_, idx) => (
                        <button
                          key={idx}
                          onClick={(e) => { e.stopPropagation(); goToSlide(idx); }}
                          className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                            idx === carouselIndex ? 'w-5 bg-white' : 'w-1.5 bg-white/45'
                          }`}
                          aria-label={`Slide ${idx + 1}`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Progress hairline */}
                  {!carouselPaused && featuredSettings.mode !== 'manual' && (
                    <div className="absolute top-0 left-0 right-0 h-[2.5px] z-20 bg-white/20">
                      <motion.div
                        key={progressKey}
                        initial={{ width: '0%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: featuredSettings.interval, ease: 'linear' }}
                        className="h-full bg-sky-400"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}

        {/* 4. MODERN APPLE BENTO MEMORIES GRID */}
        <section className="relative z-10 space-y-6 sm:space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
            <div className="space-y-1">
              <span className="text-[10px] uppercase font-semibold text-sky-600 dark:text-sky-300 tracking-[0.26em] block">
                Recent Chapters
              </span>
              <h2 className="text-2xl sm:text-4xl font-serif font-semibold text-slate-900 dark:text-sky-50">
                Latest Memories
              </h2>
            </div>
            <Link
              href="/memories"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-sky-600 dark:text-sky-300 hover:underline w-fit"
            >
              <span>View all memories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-64 rounded-3xl glass-premium animate-pulse" />
              ))}
            </div>
          ) : memories.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
              {memories.slice(0, 6).map((memory, idx) => (
                <div
                  key={memory.id}
                  onClick={() => handleOpenLightbox(memory)}
                  className={`group cursor-pointer glass-premium premium-card rounded-[1.75rem] p-3 flex flex-col gap-3 ${
                    idx === 0 ? 'sm:col-span-2 lg:col-span-2' : ''
                  }`}
                >
                  <div
                    className={`relative w-full rounded-[1.25rem] overflow-hidden bg-sky-100/60 dark:bg-slate-900 ${
                      idx === 0 ? 'aspect-[16/10] sm:aspect-[16/9]' : 'aspect-[4/3]'
                    }`}
                  >
                    {memory.cover_image ? (
                      <img
                        src={memory.cover_image}
                        alt={memory.title}
                        loading="lazy"
                        decoding="async"
                        style={getCoverImageStyle(memory)}
                        className="w-full h-full transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-sky-100 to-cyan-50 dark:from-sky-950/50 dark:to-slate-900 flex items-center justify-center">
                        <Heart className="w-10 h-10 text-sky-400/35" />
                      </div>
                    )}

                    {memory.category && (
                      <span
                        className="absolute top-3 left-3 text-[9.5px] font-semibold uppercase tracking-wider px-2.5 py-1 rounded-full text-white shadow-sm"
                        style={{ backgroundColor: `${memory.category.color}e6` }}
                      >
                        {memory.category.name}
                      </span>
                    )}

                    {memory.memory_videos?.length > 0 && (
                      <div className="absolute top-3 right-3 p-1.5 rounded-full bg-black/45 backdrop-blur-md text-white">
                        <Play className="w-3 h-3 fill-current" />
                      </div>
                    )}
                  </div>

                  <div className="px-1.5 pb-1.5 space-y-1.5 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-[10.5px] font-medium">
                      <span className="text-sky-600 dark:text-sky-300 tabular-nums">{memory.date}</span>
                      <span className="flex items-center gap-1 text-slate-500 dark:text-sky-100/60 truncate">
                        <MapPin className="w-3 h-3 text-sky-500 shrink-0" />
                        <span className="truncate">{memory.location?.name || 'Anywhere'}</span>
                      </span>
                    </div>
                    <h3 className="text-lg font-serif font-semibold text-slate-900 dark:text-sky-50 group-hover:text-sky-600 dark:group-hover:text-sky-300 transition-colors leading-snug">
                      {memory.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-sky-100/70 line-clamp-2 leading-relaxed">
                      {memory.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center p-10 glass-premium rounded-3xl max-w-md mx-auto">
              <Bookmark className="w-9 h-9 text-sky-400/50 mx-auto mb-3" />
              <h3 className="text-lg font-serif font-semibold text-slate-900 dark:text-sky-50">Write our first memory</h3>
              <p className="text-xs text-slate-500 dark:text-sky-200/65 mt-1">
                Add a memory record inside the Admin panel to start displaying.
              </p>
            </div>
          )}
        </section>

        {/* 5. INTERACTIVE 3D MEMORY BOOK */}
        <section className="relative z-10 flex flex-col items-center space-y-8 sm:space-y-10">
          <div className="text-center max-w-xl space-y-2 px-2">
            <span className="text-[10px] uppercase font-semibold text-sky-600 dark:text-sky-300 tracking-[0.26em] block">
              Interactive Keepsake
            </span>
            <h2 className="text-2xl sm:text-4xl font-serif font-semibold text-slate-900 dark:text-sky-50">
              The 3D Memory Book
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-100/70">
              Flip through key chapters of Vasu &amp; Mini&apos;s journey.
            </p>
          </div>

          <div className="w-full max-w-4xl flex flex-col items-center select-none">
            <div className="relative w-full aspect-[4/4.3] sm:aspect-[4/2.75] max-w-[740px] book-perspective flex items-center justify-center">
              <AnimatePresence mode="wait">
                {isMobile ? (
                  <div className="w-full h-full flex items-center justify-center px-1">
                    {currentPage === 0 && (
                      <motion.div
                        key="m-cover"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.28 }}
                        onClick={nextPage}
                        className="w-full h-full max-w-[340px] bg-gradient-to-br from-white via-[#edf7ff] to-[#d9efff] dark:from-[#102642] dark:via-[#0b192d] dark:to-[#112e4f] border border-white/90 dark:border-sky-200/18 rounded-3xl shadow-xl p-7 flex flex-col justify-between items-center text-center cursor-pointer"
                      >
                        <div className="w-12 h-12 rounded-full bg-white/80 dark:bg-sky-400/15 border border-sky-200 dark:border-sky-300/25 flex items-center justify-center text-sky-600 dark:text-sky-300 mt-4">
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div className="space-y-3">
                          <span className="text-[10px] tracking-[0.26em] text-sky-600 dark:text-sky-300 font-semibold uppercase">Volume I</span>
                          <h3 className="text-2xl font-serif font-semibold text-slate-900 dark:text-sky-50 leading-tight">
                            The Friendship Chronicle
                          </h3>
                          <div className="w-12 h-[1.5px] bg-sky-400/60 mx-auto rounded-full" />
                          <p className="text-[10px] text-slate-500 dark:text-sky-200/70 tracking-[0.22em] uppercase font-medium">
                            Vasu &amp; Mini
                          </p>
                        </div>
                        <div className="px-4 py-1.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-200 text-[10px] font-semibold uppercase tracking-[0.18em]">
                          Tap to Open
                        </div>
                      </motion.div>
                    )}

                    {[1, 2, 3, 4, 5].map((index) => {
                      const memory = featured[index - 1];
                      if (currentPage !== index) return null;
                      return (
                        <motion.div
                          key={`m-p${index}`}
                          initial={{ opacity: 0, x: 24 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -24 }}
                          transition={{ duration: 0.25 }}
                          className="w-full h-full max-w-[340px] glass-ultra rounded-3xl p-4 flex flex-col justify-between text-left"
                        >
                          {memory ? (
                            <>
                              <div className="space-y-1">
                                <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold uppercase tracking-wider">{memory.date}</span>
                                <h4 className="text-base font-serif font-semibold text-slate-900 dark:text-sky-50 truncate">{memory.title}</h4>
                                <p className="text-[11px] text-slate-600 dark:text-sky-100/70 line-clamp-2">{memory.description}</p>
                              </div>
                              <div
                                onClick={() => handleOpenLightbox(memory)}
                                className="relative flex-1 my-3 rounded-2xl overflow-hidden bg-sky-100/50 dark:bg-slate-900 cursor-pointer"
                              >
                                {memory.cover_image && (
                                  <img src={memory.cover_image} alt="" loading="lazy" className="w-full h-full object-cover" style={getCoverImageStyle(memory)} />
                                )}
                              </div>
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-500 dark:text-sky-200/60 truncate">{memory.location?.name || 'Everywhere'}</span>
                                <button onClick={() => handleOpenLightbox(memory)} className="text-sky-600 dark:text-sky-300 font-semibold">
                                  Recall →
                                </button>
                              </div>
                            </>
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center text-center p-4">
                              <Heart className="w-8 h-8 text-sky-400/35 mb-2" />
                              <p className="text-xs text-slate-500 dark:text-sky-200/65">Add favorite memories to view here</p>
                            </div>
                          )}
                        </motion.div>
                      );
                    })}

                    {currentPage === 6 && (
                      <motion.div
                        key="m-close"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.25 }}
                        className="w-full h-full max-w-[340px] glass-ultra rounded-3xl p-6 flex flex-col justify-between text-left"
                      >
                        <div className="space-y-3 mt-4">
                          <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold uppercase tracking-[0.2em]">Finis</span>
                          <h4 className="text-2xl font-serif font-semibold text-slate-900 dark:text-sky-50">To Be Continued...</h4>
                          <p className="text-xs text-slate-600 dark:text-sky-100/75 leading-relaxed">
                            Our story has many blank pages left. Every photo, milestone trip, and everyday joke is another line written in our timeline.
                          </p>
                        </div>
                        <div className="space-y-2">
                          <Link href="/memories" className="btn-ice-primary flex items-center justify-between w-full px-4 py-3 rounded-2xl text-xs font-semibold">
                            <span>Open Digital Vault</span>
                            <ArrowRight className="w-4 h-4" />
                          </Link>
                          <button onClick={() => setCurrentPage(0)} className="w-full text-center text-slate-500 text-[11px] uppercase tracking-wider py-2 cursor-pointer">
                            Back to Cover
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </div>
                ) : (
                  <>
                    {currentPage === 0 && (
                      <motion.div
                        key="cover"
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ duration: 0.35 }}
                        onClick={() => { setBookOpened(true); setCurrentPage(1); }}
                        className="w-[58%] h-full bg-gradient-to-br from-white via-[#edf7ff] to-[#d9efff] dark:from-[#102642] dark:via-[#0b192d] dark:to-[#112e4f] border border-white/90 dark:border-sky-200/18 rounded-3xl shadow-[0_24px_55px_-20px_rgba(14,116,178,0.25)] p-10 flex flex-col justify-between items-center text-center cursor-pointer hover:scale-[1.01] transition-transform"
                      >
                        <div className="w-12 h-12 rounded-full bg-white/85 dark:bg-sky-400/15 border border-sky-200 dark:border-sky-300/25 flex items-center justify-center text-sky-600 dark:text-sky-300 mt-4">
                          <BookOpen className="w-5 h-5" />
                        </div>
                        <div className="space-y-4">
                          <span className="text-[10px] tracking-[0.28em] text-sky-600 dark:text-sky-300 font-semibold uppercase">Volume I</span>
                          <h3 className="text-3xl sm:text-4xl font-serif font-semibold text-slate-900 dark:text-sky-50 leading-tight">
                            The Friendship <br />Chronicle
                          </h3>
                          <div className="w-14 h-[1.5px] bg-sky-400/70 mx-auto rounded-full" />
                          <p className="text-[11px] text-slate-500 dark:text-sky-200/70 tracking-[0.24em] uppercase font-medium">
                            Vasu &amp; Mini
                          </p>
                        </div>
                        <div className="px-5 py-2 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-200 text-[10px] tracking-[0.2em] uppercase font-semibold">
                          Click to Flip Open
                        </div>
                      </motion.div>
                    )}

                    {[1, 2, 3].map((spreadIdx) => {
                      if (currentPage !== spreadIdx) return null;
                      const leftMem = spreadIdx === 1 ? featured[0] : spreadIdx === 2 ? featured[2] : featured[4];
                      const rightMem = spreadIdx === 1 ? featured[1] : spreadIdx === 2 ? featured[3] : null;
                      return (
                        <motion.div
                          key={`spread-${spreadIdx}`}
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -12 }}
                          transition={{ duration: 0.35 }}
                          className="w-full h-full rounded-3xl flex overflow-hidden shadow-[0_26px_60px_-22px_rgba(14,116,178,0.22)] border border-white/90 dark:border-sky-200/12"
                        >
                          {/* Left Page */}
                          <div className="w-1/2 h-full bg-white dark:bg-[#0e1e33] shadow-book-left-spine p-7 flex flex-col justify-between text-left">
                            {leftMem ? (
                              <>
                                <div className="space-y-2">
                                  <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold uppercase tracking-[0.2em]">
                                    {spreadIdx === 1 ? 'Chapter I • The Beginning' : leftMem.date}
                                  </span>
                                  <h4 className="text-xl font-serif font-semibold text-slate-900 dark:text-sky-50 leading-tight">{leftMem.title}</h4>
                                  <p className="text-xs text-slate-600 dark:text-sky-100/70 line-clamp-3 leading-relaxed">{leftMem.description}</p>
                                </div>
                                <div
                                  onClick={() => handleOpenLightbox(leftMem)}
                                  className="relative h-48 rounded-2xl overflow-hidden bg-sky-50 dark:bg-slate-900 cursor-pointer group"
                                >
                                  {leftMem.cover_image && (
                                    <img src={leftMem.cover_image} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" style={getCoverImageStyle(leftMem)} />
                                  )}
                                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent flex items-end p-3">
                                    <span className="text-[11px] text-white font-medium truncate">{leftMem.location?.name || leftMem.date}</span>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 bg-sky-50/50 dark:bg-white/5 rounded-2xl">
                                <Bookmark className="w-8 h-8 text-sky-400/35 mb-2" />
                                <p className="text-xs text-slate-500 dark:text-sky-200/65">Add favorite memories to populate this page</p>
                              </div>
                            )}
                          </div>

                          {/* Right Page */}
                          <div className="w-1/2 h-full bg-[#fafdff] dark:bg-[#0b1829] shadow-book-right-spine p-7 flex flex-col justify-between text-left border-l border-sky-100/80 dark:border-white/5">
                            {spreadIdx === 3 ? (
                              <>
                                <div className="space-y-3 mt-4">
                                  <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold uppercase tracking-[0.22em]">Finis • The Chronicles</span>
                                  <h4 className="text-2xl font-serif font-semibold text-slate-900 dark:text-sky-50">To Be Continued...</h4>
                                  <p className="text-xs text-slate-600 dark:text-sky-100/75 leading-relaxed">
                                    Our story has many blank pages left. Every photo, milestone trip, and everyday joke is another line written in our timeline.
                                  </p>
                                </div>
                                <div className="space-y-2.5">
                                  <Link href="/memories" className="btn-ice-primary flex items-center justify-between w-full px-5 py-3 rounded-2xl text-xs font-semibold">
                                    <span>Open Digital Vault</span>
                                    <ArrowRight className="w-4 h-4" />
                                  </Link>
                                  <button onClick={() => { setCurrentPage(0); setBookOpened(false); }} className="w-full text-center text-slate-500 hover:text-sky-600 text-[10px] tracking-[0.2em] uppercase py-2 cursor-pointer">
                                    Close Album Cover
                                  </button>
                                </div>
                              </>
                            ) : rightMem ? (
                              <>
                                <div className="space-y-2">
                                  <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold uppercase tracking-[0.2em]">{rightMem.date}</span>
                                  <h4 className="text-xl font-serif font-semibold text-slate-900 dark:text-sky-50 leading-tight">{rightMem.title}</h4>
                                  <p className="text-xs text-slate-600 dark:text-sky-100/70 line-clamp-3 leading-relaxed">{rightMem.description}</p>
                                </div>
                                <div
                                  onClick={() => handleOpenLightbox(rightMem)}
                                  className="relative h-48 rounded-2xl overflow-hidden bg-sky-50 dark:bg-slate-900 cursor-pointer group"
                                >
                                  {rightMem.cover_image && (
                                    <img src={rightMem.cover_image} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" style={getCoverImageStyle(rightMem)} />
                                  )}
                                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent flex items-end p-3">
                                    <span className="text-[11px] text-white font-medium truncate">{rightMem.location?.name || rightMem.date}</span>
                                  </div>
                                </div>
                              </>
                            ) : (
                              <div className="w-full h-full flex flex-col items-center justify-center text-center p-4 bg-sky-50/50 dark:bg-white/5 rounded-2xl">
                                <Heart className="w-8 h-8 text-sky-400/35 mb-2" />
                                <p className="text-xs text-slate-500 dark:text-sky-200/65">Add favorite memories to populate this page</p>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      );
                    })}
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Book Nav Controls */}
            <div className="glass-pill flex items-center gap-4 mt-6 rounded-full px-3.5 py-1.5">
              <button
                onClick={prevPage}
                disabled={currentPage === 0}
                className={`p-2 rounded-full transition-colors ${currentPage === 0 ? 'text-slate-300 dark:text-white/20 cursor-not-allowed' : 'text-sky-600 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-white/10 cursor-pointer'}`}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="flex gap-1.5">
                {pageIndicators.map((pageIdx) => (
                  <button
                    key={pageIdx}
                    onClick={() => { setBookOpened(pageIdx > 0); setCurrentPage(pageIdx); }}
                    className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                      currentPage === pageIdx ? 'w-5 bg-sky-500 dark:bg-sky-300' : 'w-1.5 bg-sky-900/20 dark:bg-white/25'
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={nextPage}
                disabled={currentPage === maxPage}
                className={`p-2 rounded-full transition-colors ${currentPage === maxPage ? 'text-slate-300 dark:text-white/20 cursor-not-allowed' : 'text-sky-600 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-white/10 cursor-pointer'}`}
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* 6. QUOTE SANCTUARY */}
        <section className="relative z-10">
          <div className="glass-ultra rounded-[2rem] px-6 py-12 sm:p-16 text-center max-w-4xl mx-auto space-y-5">
            <Quote className="w-8 h-8 text-sky-400/55 mx-auto" />
            <blockquote className="text-lg sm:text-2xl md:text-3xl font-serif italic text-slate-800 dark:text-sky-50 leading-relaxed">
              &ldquo;A real friend is one who walks in when the rest of the world walks out.&rdquo;
            </blockquote>
            <div className="flex flex-col items-center gap-1">
              <cite className="text-xs font-semibold uppercase tracking-[0.22em] text-sky-600 dark:text-sky-300 not-italic">
                — Walter Winchell
              </cite>
              <span className="text-[10px] text-slate-400 dark:text-sky-200/50 tracking-[0.24em] uppercase font-medium">
                Vasu &amp; Mini
              </span>
            </div>
          </div>
        </section>

        {/* 7. EXPLORE DESTINATIONS */}
        <section className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
          <Link href="/memories" className="glass-premium premium-card rounded-3xl flex flex-col overflow-hidden group">
            <div className="relative h-44 w-full overflow-hidden border-b border-sky-100/80 dark:border-white/10 bg-sky-50/70 dark:bg-[#0e2038] flex items-center justify-center p-4">
              {galleryCollagePhotos.length > 0 ? (
                galleryCollagePhotos.map((img, idx) => {
                  const rotations = ['-rotate-8', 'rotate-2', '-rotate-3', 'rotate-6'];
                  const offsets = ['-translate-x-10 -translate-y-1', 'translate-x-0 translate-y-0 z-10 scale-105', 'translate-x-10 translate-y-1', '-translate-x-3 translate-y-4 scale-90'];
                  return (
                    <div
                      key={idx}
                      className={`absolute w-[42%] aspect-[4/3] rounded-xl overflow-hidden border-2 border-white dark:border-sky-900 shadow-md transition-transform duration-300 group-hover:rotate-0 ${rotations[idx % 4]} ${offsets[idx % 4]}`}
                    >
                      <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
                    </div>
                  );
                })
              ) : (
                <Camera className="w-8 h-8 text-sky-400/50" />
              )}
            </div>
            <div className="p-5 sm:p-6 space-y-1">
              <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold tracking-[0.2em] uppercase">Archive Album</span>
              <h3 className="text-xl font-serif font-semibold text-slate-900 dark:text-sky-50 group-hover:text-sky-600 transition-colors">Visual Gallery</h3>
              <p className="text-xs text-slate-600 dark:text-sky-100/70 leading-relaxed">
                Browse our complete collection of photos and videos with grid and masonry views.
              </p>
            </div>
          </Link>

          <Link href="/map" className="glass-premium premium-card rounded-3xl flex flex-col overflow-hidden group">
            <div className="relative h-44 w-full overflow-hidden border-b border-sky-100/80 dark:border-white/10 bg-gradient-to-br from-[#f2f9ff] to-[#e2f2ff] dark:from-[#0d1f36] dark:to-[#081424] flex items-center justify-center">
              <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(14,165,233,0.06)_1px,transparent_1px),linear-gradient(to_bottom,rgba(14,165,233,0.06)_1px,transparent_1px)] bg-[size:18px_18px]" />
              <div className="relative z-10 flex items-center gap-6">
                <div className="flex flex-col items-center gap-1">
                  <div className="w-10 h-10 rounded-full bg-white dark:bg-sky-900/60 shadow-md flex items-center justify-center text-sky-500">
                    <MapPin className="w-5 h-5" />
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-white/85 dark:bg-slate-900/80 text-[9px] font-semibold text-slate-700 dark:text-sky-100 max-w-[100px] truncate">
                    {uniqueLocations[0] || 'Memories'}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1 translate-y-3">
                  <div className="w-10 h-10 rounded-full bg-white dark:bg-sky-900/60 shadow-md flex items-center justify-center text-cyan-500">
                    <Map className="w-5 h-5" />
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-white/85 dark:bg-slate-900/80 text-[9px] font-semibold text-slate-700 dark:text-sky-100 max-w-[100px] truncate">
                    {uniqueLocations[1] || 'Explore Map'}
                  </span>
                </div>
              </div>
            </div>
            <div className="p-5 sm:p-6 space-y-1">
              <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold tracking-[0.2em] uppercase">Travel Map</span>
              <h3 className="text-xl font-serif font-semibold text-slate-900 dark:text-sky-50 group-hover:text-sky-600 transition-colors">Landmark Pins</h3>
              <p className="text-xs text-slate-600 dark:text-sky-100/70 leading-relaxed">
                Explore every place visited by Vasu &amp; Mini pinned on an interactive map.
              </p>
            </div>
          </Link>

          <Link href="/scrapbook" className="glass-premium premium-card rounded-3xl flex flex-col overflow-hidden group">
            <div className="relative h-44 w-full overflow-hidden border-b border-sky-100/80 dark:border-white/10 bg-gradient-to-br from-[#f4faff] to-[#dff0ff] dark:from-[#0d1f36] dark:to-[#091626] flex items-center justify-center p-4">
              <div className="relative w-32 bg-white dark:bg-[#11233b] p-2 pb-4 shadow-lg -rotate-3 group-hover:rotate-1 group-hover:scale-105 transition-transform duration-300 rounded-md">
                <div className="aspect-square w-full rounded-sm overflow-hidden bg-sky-50 dark:bg-slate-950">
                  {latestMemoryPhoto ? (
                    <img src={latestMemoryPhoto} alt="" loading="lazy" className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Heart className="w-5 h-5 text-sky-400/50" />
                    </div>
                  )}
                </div>
                <p className="mt-1.5 text-[7px] text-center uppercase font-semibold tracking-wider text-slate-500 dark:text-sky-200/70 truncate">
                  {latestMemoryTitle || 'Shared Moment'}
                </p>
              </div>
            </div>
            <div className="p-5 sm:p-6 space-y-1">
              <span className="text-[10px] text-sky-600 dark:text-sky-300 font-semibold tracking-[0.2em] uppercase">Interactive Panel</span>
              <h3 className="text-xl font-serif font-semibold text-slate-900 dark:text-sky-50 group-hover:text-sky-600 transition-colors">Memory Scrapbook</h3>
              <p className="text-xs text-slate-600 dark:text-sky-100/70 leading-relaxed">
                Customize polaroid canvases, tape notes, and save your shared highlights.
              </p>
            </div>
          </Link>
        </section>

        {/* Global Apple Lightbox */}
        <AppleLightbox
          memory={activeMemory}
          mediaList={mediaList}
          activeMediaIndex={activeMediaIndex}
          onClose={() => setActiveMemory(null)}
          onPrevMedia={handlePrevMedia}
          onNextMedia={handleNextMedia}
          onSelectMediaIndex={(idx) => setActiveMediaIndex(idx)}
          isMuted={soundtrackMuted}
          onToggleMute={() => setSoundtrackMuted(!soundtrackMuted)}
          soundtrackActive={true}
        />
      </div>
    </PageTransition>
  );
}
