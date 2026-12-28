'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import { signMediaMap } from '@/utils/media';
import AuthGate from '@/components/AuthGate';
import PremiumVideoPlayer from '@/components/PremiumVideoPlayer';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Calendar,
  MapPin,
  X,
  Play,
  Heart,
} from 'lucide-react';

interface Category {
  id: string;
  name: string;
  color: string;
}

interface Location {
  id: string;
  name: string;
}

interface TagType {
  id: string;
  name: string;
}

interface MemoryRecord {
  id: string;
  title: string;
  description: string | null;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  category: Category | null;
  location: Location | null;
  tags: TagType[];
  memory_images: { storage_path: string; order_index?: number }[];
  memory_videos: { storage_path: string; thumbnail_path: string | null }[];
}

interface NeighborMemory {
  id: string;
  title: string;
  date: string;
}

interface MediaItem {
  type: 'image' | 'video';
  src: string;
  thumb?: string | null;
}

function getObjectPosition(memory: MemoryRecord | null) {
  const pos = memory?.cover_position;
  if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
    return `${pos.x}% ${pos.y}%`;
  }
  return '50% 25%'; // Favor faces slightly upward by default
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
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function MemoryDetailContent() {
  const params = useParams<{ id: string }>();
  const memoryId = params?.id;

  const [memory, setMemory] = useState<MemoryRecord | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [prevMem, setPrevMem] = useState<NeighborMemory | null>(null);
  const [nextMem, setNextMem] = useState<NeighborMemory | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Full-screen lightbox state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const touchStartX = useRef(0);
  const touchStartY = useRef(0);

  useEffect(() => {
    if (!memoryId) return;
    let active = true;

    const loadMemory = async () => {
      try {
        setLoading(true);
        setNotFound(false);

        // Fetch target memory + ordered list for prev/next nav in parallel
        let memRes: any = await supabase
          .from('memories')
          .select(`
            id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag,
            category:categories(id, name, color),
            location:locations(id, name),
            memory_images(storage_path, order_index),
            memory_videos(storage_path, thumbnail_path),
            memory_tags(tag:tags(id, name))
          `)
          .eq('id', memoryId)
          .maybeSingle();

        if (memRes.error) {
          // Fallback if optional columns are absent
          memRes = await supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, favorite_flag,
              category:categories(id, name, color),
              location:locations(id, name),
              memory_images(storage_path),
              memory_videos(storage_path, thumbnail_path)
            `)
            .eq('id', memoryId)
            .maybeSingle();
        }

        const listRes = await supabase
          .from('memories')
          .select('id, title, date')
          .order('date', { ascending: false });

        if (!active) return;

        if (!memRes.data) {
          setNotFound(true);
          setLoading(false);
          return;
        }

        const raw = memRes.data;
        const formatted: MemoryRecord = {
          ...raw,
          tags: Array.isArray(raw.memory_tags)
            ? raw.memory_tags.map((mt: any) => mt?.tag).filter(Boolean)
            : [],
          memory_images: Array.isArray(raw.memory_images)
            ? [...raw.memory_images].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
            : [],
          memory_videos: Array.isArray(raw.memory_videos) ? raw.memory_videos : [],
        };

        // Resolve all storage URLs into short-lived signed URLs
        const rawUrls: (string | null | undefined)[] = [
          formatted.cover_image,
          ...formatted.memory_images.map((i) => i.storage_path),
          ...formatted.memory_videos.map((v) => v.storage_path),
          ...formatted.memory_videos.map((v) => v.thumbnail_path),
        ];
        const signedMap = await signMediaMap(rawUrls, 'photos');

        if (!active) return;

        const resolvedCover = formatted.cover_image
          ? signedMap[formatted.cover_image] || null
          : null;

        const items: MediaItem[] = [];
        if (resolvedCover) {
          items.push({ type: 'image', src: resolvedCover });
        }
        for (const img of formatted.memory_images) {
          const url = signedMap[img.storage_path];
          if (url && url !== resolvedCover) {
            items.push({ type: 'image', src: url });
          }
        }
        for (const vid of formatted.memory_videos) {
          const url = signedMap[vid.storage_path];
          if (url) {
            items.push({
              type: 'video',
              src: url,
              thumb: vid.thumbnail_path ? signedMap[vid.thumbnail_path] || null : resolvedCover,
            });
          }
        }

        setMemory(formatted);
        setCoverUrl(resolvedCover);
        setMediaItems(items);

        // Previous / Next neighbor calculation (list ordered newest -> oldest)
        const all = (listRes.data || []) as NeighborMemory[];
        const idx = all.findIndex((m) => m.id === memoryId);
        if (idx >= 0) {
          setPrevMem(idx > 0 ? all[idx - 1] : null);
          setNextMem(idx < all.length - 1 ? all[idx + 1] : null);
        }
      } catch (err) {
        console.error('Error loading memory detail:', err);
        if (active) setNotFound(true);
      } finally {
        if (active) setLoading(false);
      }
    };

    loadMemory();
    return () => {
      active = false;
    };
  }, [memoryId]);

  const closeLightbox = useCallback(() => setLightboxIndex(null), []);
  const showPrevMedia = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev - 1 + mediaItems.length) % mediaItems.length
    );
  }, [mediaItems.length]);
  const showNextMedia = useCallback(() => {
    setLightboxIndex((prev) =>
      prev === null ? null : (prev + 1) % mediaItems.length
    );
  }, [mediaItems.length]);

  // Keyboard navigation + body scroll lock while lightbox is open
  useEffect(() => {
    if (lightboxIndex === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') showPrevMedia();
      if (e.key === 'ArrowRight') showNextMedia();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIndex, closeLightbox, showPrevMedia, showNextMedia]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    const dy = e.changedTouches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 48) {
      if (dx < 0) showNextMedia();
      else showPrevMedia();
    }
  };

  if (loading) {
    return (
      <div className="w-full min-h-[75vh] px-4 sm:px-6 max-w-4xl mx-auto py-10 space-y-8 animate-pulse">
        <div className="h-10 w-36 rounded-full bg-muted" />
        <div className="w-full aspect-[16/10] rounded-2xl bg-muted" />
        <div className="max-w-[65ch] mx-auto space-y-3">
          <div className="h-4 w-full rounded bg-muted" />
          <div className="h-4 w-11/12 rounded bg-muted" />
          <div className="h-4 w-4/5 rounded bg-muted" />
        </div>
      </div>
    );
  }

  if (notFound || !memory) {
    return (
      <div className="w-full min-h-[70vh] flex flex-col items-center justify-center px-6 text-center space-y-5">
        <h1 className="text-3xl font-serif font-medium text-foreground">Memory not found</h1>
        <p className="text-sm text-muted-foreground max-w-sm">
          This memory may have been moved or you may not have access to view it.
        </p>
        <Link
          href="/memories"
          className="album-btn-primary inline-flex items-center gap-2 min-h-[44px] px-6 rounded-full text-sm font-medium"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Memories</span>
        </Link>
      </div>
    );
  }

  const galleryItems = mediaItems.length > 0 ? mediaItems : [];
  const objPos = getObjectPosition(memory);

  return (
    <article className="w-full overflow-x-clip pb-16 sm:pb-24">
      {/* Top Back Bar */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-3 pb-4 flex items-center justify-between gap-3">
        <Link
          href="/memories"
          className="inline-flex items-center gap-2 min-h-[44px] px-3 -ml-3 rounded-full text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Memories</span>
        </Link>

        {memory.favorite_flag && (
          <span
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
            aria-label="Starred memory"
          >
            <Heart className="w-3.5 h-3.5 fill-foreground/80 text-foreground/80" />
            <span className="hidden sm:inline">Favorite</span>
          </span>
        )}
      </div>

      {/* Full-Width Cover Photo */}
      <div className="w-full bg-muted/40">
        {coverUrl ? (
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="block relative w-full h-[52vh] sm:h-[62vh] lg:h-[70vh] max-h-[680px] overflow-hidden cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Open cover photo full screen"
          >
            <Image
              src={coverUrl}
              alt={memory.title}
              fill
              unoptimized
              priority
              sizes="100vw"
              style={{ objectFit: memory.cover_mode === 'contain' ? 'contain' : 'cover', objectPosition: objPos }}
              className="transition-transform duration-700 hover:scale-[1.015]"
            />
          </button>
        ) : (
          <div className="w-full h-48 sm:h-64 flex items-center justify-center border-y border-border bg-muted/30">
            <Heart className="w-8 h-8 text-muted-foreground/30" />
          </div>
        )}
      </div>

      {/* Title, Date, Location Header */}
      <header className="max-w-[65ch] mx-auto px-5 sm:px-6 pt-8 sm:pt-12 pb-6 sm:pb-8 space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs sm:text-[13px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Calendar className="w-3.5 h-3.5" />
            {formatReadableDate(memory.date)}
          </span>
          {memory.location?.name && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {memory.location.name}
            </span>
          )}
          {memory.category?.name && (
            <span className="px-2.5 py-0.5 rounded-full border border-border bg-card text-foreground/80 text-[11px] font-medium">
              {memory.category.name}
            </span>
          )}
        </div>

        <h1 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight leading-[1.12] text-foreground">
          {memory.title}
        </h1>
      </header>

      {/* Story Reading Column (~65ch) */}
      <section className="max-w-[65ch] mx-auto px-5 sm:px-6 pb-12 sm:pb-16">
        {memory.description ? (
          <p className="text-[16px] sm:text-[17px] leading-[1.82] text-foreground/88 whitespace-pre-wrap font-normal">
            {memory.description}
          </p>
        ) : (
          <p className="text-sm italic text-muted-foreground">
            No written story added for this memory yet.
          </p>
        )}

        {memory.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-8 pt-6 border-t border-border">
            {memory.tags.map((tag) => (
              <span
                key={tag.id}
                className="px-3 py-1 rounded-full text-xs text-muted-foreground bg-muted/60 border border-border/70"
              >
                {tag.name}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Photo & Video Gallery Grid */}
      {galleryItems.length > 1 && (
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-14 sm:pb-20 space-y-5">
          <div className="flex items-baseline justify-between border-b border-border pb-3">
            <h2 className="text-xl sm:text-2xl font-serif font-medium text-foreground">
              Photos &amp; Clips
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {galleryItems.length} items
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-4">
            {galleryItems.map((item, idx) => (
              <button
                key={`${item.type}-${idx}`}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-muted border border-border/60 cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`View item ${idx + 1} full screen`}
              >
                {item.type === 'image' ? (
                  <Image
                    src={item.src}
                    alt={`${memory.title} — photo ${idx + 1}`}
                    fill
                    unoptimized
                    loading="lazy"
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px"
                    style={{ objectFit: 'cover', objectPosition: idx === 0 ? objPos : '50% 25%' }}
                    className="transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="relative w-full h-full bg-neutral-900">
                    {item.thumb && (
                      <Image
                        src={item.thumb}
                        alt={`${memory.title} — video thumbnail`}
                        fill
                        unoptimized
                        loading="lazy"
                        sizes="(max-width: 640px) 50vw, 33vw"
                        style={{ objectFit: 'cover' }}
                        className="opacity-80"
                      />
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                      <span className="w-11 h-11 rounded-full bg-white/90 text-neutral-900 flex items-center justify-center shadow-md">
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      </span>
                    </div>
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Previous / Next Memory Navigation */}
      {(prevMem || nextMem) && (
        <nav
          aria-label="Adjacent memories"
          className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 border-t border-border grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4"
        >
          {prevMem ? (
            <Link
              href={`/memories/${prevMem.id}`}
              className="album-card rounded-2xl p-5 min-h-[72px] flex items-center gap-3 group"
            >
              <ChevronLeft className="w-5 h-5 text-muted-foreground group-hover:text-foreground shrink-0 transition-transform group-hover:-translate-x-0.5" />
              <div className="min-w-0 text-left">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground block">
                  Newer
                </span>
                <span className="text-sm sm:text-base font-serif font-medium text-foreground block truncate">
                  {prevMem.title}
                </span>
              </div>
            </Link>
          ) : (
            <div className="hidden sm:block" />
          )}

          {nextMem ? (
            <Link
              href={`/memories/${nextMem.id}`}
              className="album-card rounded-2xl p-5 min-h-[72px] flex items-center justify-end gap-3 group text-right"
            >
              <div className="min-w-0">
                <span className="text-[11px] uppercase tracking-wider text-muted-foreground block">
                  Older
                </span>
                <span className="text-sm sm:text-base font-serif font-medium text-foreground block truncate">
                  {nextMem.title}
                </span>
              </div>
              <ChevronRight className="w-5 h-5 text-muted-foreground group-hover:text-foreground shrink-0 transition-transform group-hover:translate-x-0.5" />
            </Link>
          ) : (
            <div className="hidden sm:block" />
          )}
        </nav>
      )}

      {/* Full-Screen Lightbox with Swipe & Keyboard Support */}
      <AnimatePresence>
        {lightboxIndex !== null && galleryItems[lightboxIndex] && (
          <motion.div
            key="lightbox-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[100] bg-neutral-950/96 flex flex-col items-center justify-center select-none"
            onClick={closeLightbox}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            role="dialog"
            aria-modal="true"
            aria-label="Photo lightbox"
          >
            {/* Top Controls */}
            <div className="absolute top-0 inset-x-0 p-4 flex items-center justify-between z-20">
              <span className="text-xs font-medium text-white/75 tabular-nums">
                {lightboxIndex + 1} / {galleryItems.length}
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  closeLightbox();
                }}
                className="min-w-[44px] min-h-[44px] rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
                aria-label="Close lightbox"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Active Media */}
            <div
              className="relative w-full h-full max-w-6xl max-h-[82vh] px-4 sm:px-16 flex items-center justify-center"
              onClick={(e) => e.stopPropagation()}
            >
              {galleryItems[lightboxIndex].type === 'image' ? (
                <div className="relative w-full h-full">
                  <Image
                    src={galleryItems[lightboxIndex].src}
                    alt={`${memory.title} — item ${lightboxIndex + 1}`}
                    fill
                    unoptimized
                    sizes="100vw"
                    style={{ objectFit: 'contain' }}
                    priority
                  />
                </div>
              ) : (
                <div className="w-full max-w-4xl">
                  <PremiumVideoPlayer
                    src={galleryItems[lightboxIndex].src}
                    thumbnail={galleryItems[lightboxIndex].thumb || null}
                    className="w-full rounded-xl"
                  />
                </div>
              )}
            </div>

            {/* Prev / Next Arrows */}
            {galleryItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showPrevMedia();
                  }}
                  className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 min-w-[48px] min-h-[48px] rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition-colors cursor-pointer"
                  aria-label="Previous photo"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    showNextMedia();
                  }}
                  className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 min-w-[48px] min-h-[48px] rounded-full bg-white/10 hover:bg-white/20 text-white items-center justify-center transition-colors cursor-pointer"
                  aria-label="Next photo"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
                <p className="absolute bottom-5 text-[11px] text-white/50 sm:hidden">
                  Swipe left or right
                </p>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}

export default function MemoryDetailPage() {
  return (
    <AuthGate>
      <MemoryDetailContent />
    </AuthGate>
  );
}
