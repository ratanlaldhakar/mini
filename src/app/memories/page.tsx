'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams, useRouter } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import { signMediaMap } from '@/utils/media';
import { probeOrientationsMap, OrientationInfo } from '@/utils/imageOrientation';
import AuthGate from '@/components/AuthGate';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  SlidersHorizontal,
  X,
  Heart,
  MapPin,
  Play,
  ArrowUpDown,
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

interface Memory {
  id: string;
  title: string;
  description: string | null;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  display_order?: number;
  category: Category | null;
  location: Location | null;
  tags: TagType[];
  memory_videos: { storage_path: string; thumbnail_path: string | null }[];
}

function getObjectPosition(memory: Memory) {
  const pos = memory.cover_position;
  if (pos && typeof pos.x === 'number' && typeof pos.y === 'number') {
    return `${pos.x}% ${pos.y}%`;
  }
  return '50% 20%'; // Keep faces safely inside 4:5 frames
}

function formatShortDate(dateStr: string) {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

function getMonthYearKey(dateStr: string) {
  try {
    const [y, m] = dateStr.split('-').map(Number);
    if (y && m) {
      return {
        sortKey: y * 100 + m,
        label: new Date(y, m - 1, 1).toLocaleDateString('en-US', {
          month: 'long',
          year: 'numeric',
        }),
      };
    }
  } catch {
    // ignore
  }
  return { sortKey: 0, label: 'Undated' };
}

function MemoriesGalleryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const targetId = searchParams.get('id');

  const [memories, setMemories] = useState<Memory[]>([]);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const [orientations, setOrientations] = useState<Record<string, OrientationInfo>>({});
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [tags, setTags] = useState<TagType[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState('all');
  const [selectedTag, setSelectedTag] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'custom'>('newest');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  // Legacy ?id=... deep links redirect cleanly to /memories/[id]
  useEffect(() => {
    if (targetId) {
      router.replace(`/memories/${targetId}`);
    }
  }, [targetId, router]);

  useEffect(() => {
    let active = true;

    const fetchData = async () => {
      try {
        setLoading(true);

        const [catRes, locRes, tagRes, memRes] = await Promise.all([
          supabase.from('categories').select('id, name, color').order('name'),
          supabase.from('locations').select('id, name').order('name'),
          supabase.from('tags').select('id, name').order('name'),
          supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag, display_order,
              category:categories(id, name, color),
              location:locations(id, name),
              memory_videos(storage_path, thumbnail_path),
              memory_tags(tag:tags(id, name))
            `)
            .order('date', { ascending: false }),
        ]);

        if (!active) return;

        setCategories((catRes.data || []) as Category[]);
        setLocations((locRes.data || []) as Location[]);
        setTags((tagRes.data || []) as TagType[]);

        let rawMemories: any[] | null = memRes.data;
        if (memRes.error) {
          const fallbackRes = await supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, favorite_flag, display_order,
              category:categories(id, name, color),
              location:locations(id, name),
              memory_videos(storage_path, thumbnail_path)
            `)
            .order('date', { ascending: false });
          if (fallbackRes.error) throw fallbackRes.error;
          rawMemories = fallbackRes.data;
        }

        if (!active) return;

        const formatted: Memory[] = (rawMemories || []).map((m: any) => ({
          ...m,
          tags: Array.isArray(m.memory_tags)
            ? m.memory_tags.map((mt: any) => mt?.tag).filter(Boolean)
            : [],
          memory_videos: Array.isArray(m.memory_videos) ? m.memory_videos : [],
        }));

        setMemories(formatted);

        // Resolve cover + video thumbnail URLs via signed URLs in parallel
        const urlsToSign = formatted.flatMap((m) => [
          m.cover_image,
          m.memory_videos[0]?.thumbnail_path,
        ]);
        const urlMap = await signMediaMap(urlsToSign, 'photos');
        if (active) setSignedUrls(urlMap);
        const orientMap = await probeOrientationsMap(Object.values(urlMap));
        if (active) setOrientations(orientMap);
      } catch (err) {
        console.error('Error fetching memories:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchData();
    return () => {
      active = false;
    };
  }, []);

  // Lock body scroll while mobile bottom sheet is open
  useEffect(() => {
    if (!filterSheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [filterSheetOpen]);

  const activeFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (selectedLocation !== 'all' ? 1 : 0) +
    (selectedTag !== 'all' ? 1 : 0) +
    (onlyFavorites ? 1 : 0);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('all');
    setSelectedLocation('all');
    setSelectedTag('all');
    setOnlyFavorites(false);
    setSortBy('newest');
  };

  const filteredMemories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return memories
      .filter((m) => {
        const matchesSearch =
          !q ||
          m.title.toLowerCase().includes(q) ||
          (m.description && m.description.toLowerCase().includes(q)) ||
          (m.location?.name && m.location.name.toLowerCase().includes(q));
        const matchesCategory = selectedCategory === 'all' || m.category?.id === selectedCategory;
        const matchesLocation = selectedLocation === 'all' || m.location?.id === selectedLocation;
        const matchesTag = selectedTag === 'all' || m.tags.some((t) => t.id === selectedTag);
        const matchesFav = !onlyFavorites || m.favorite_flag;
        return matchesSearch && matchesCategory && matchesLocation && matchesTag && matchesFav;
      })
      .sort((a, b) => {
        if (sortBy === 'custom') return (a.display_order || 0) - (b.display_order || 0);
        const da = new Date(a.date).getTime();
        const db = new Date(b.date).getTime();
        return sortBy === 'newest' ? db - da : da - db;
      });
  }, [memories, searchQuery, selectedCategory, selectedLocation, selectedTag, onlyFavorites, sortBy]);

  // Group filtered memories by Month & Year
  const groupedSections = useMemo(() => {
    const groups = new Map<string, { sortKey: number; label: string; items: Memory[] }>();
    for (const mem of filteredMemories) {
      const { sortKey, label } = getMonthYearKey(mem.date);
      const existing = groups.get(label);
      if (existing) {
        existing.items.push(mem);
      } else {
        groups.set(label, { sortKey, label, items: [mem] });
      }
    }
    const arr = Array.from(groups.values());
    if (sortBy === 'oldest') {
      arr.sort((a, b) => a.sortKey - b.sortKey);
    } else if (sortBy === 'newest') {
      arr.sort((a, b) => b.sortKey - a.sortKey);
    }
    return arr;
  }, [filteredMemories, sortBy]);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-20 space-y-8 sm:space-y-10">
      {/* Editorial Header */}
      <header className="space-y-2 max-w-2xl">
        <h1 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight text-foreground">
          Memories
        </h1>
        <p className="text-sm sm:text-base text-muted-foreground">
          {loading
            ? 'Loading album…'
            : `${filteredMemories.length} ${filteredMemories.length === 1 ? 'chapter' : 'chapters'} preserved together.`}
        </p>
      </header>

      {/* Single Compact Search & Filter Bar */}
      <div className="flex items-center gap-2.5 sm:gap-3">
        {/* Search Input */}
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search memories, places…"
            className="w-full min-h-[44px] pl-10 pr-4 rounded-full bg-card border border-border text-sm text-foreground placeholder:text-muted-foreground outline-none focus:border-foreground/35 transition-colors"
          />
        </div>

        {/* Desktop Inline Filter Controls */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[44px] px-3.5 rounded-full bg-card border border-border text-xs font-medium text-foreground outline-none focus:border-foreground/35 cursor-pointer"
          >
            <option value="all">Category: All</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            aria-label="Filter by location"
            className="min-h-[44px] px-3.5 rounded-full bg-card border border-border text-xs font-medium text-foreground outline-none focus:border-foreground/35 cursor-pointer"
          >
            <option value="all">Place: All</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>

          <select
            value={selectedTag}
            onChange={(e) => setSelectedTag(e.target.value)}
            aria-label="Filter by tag"
            className="min-h-[44px] px-3.5 rounded-full bg-card border border-border text-xs font-medium text-foreground outline-none focus:border-foreground/35 cursor-pointer"
          >
            <option value="all">Tag: All</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setOnlyFavorites((v) => !v)}
            className={`min-h-[44px] px-3.5 rounded-full border text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              onlyFavorites
                ? 'bg-foreground text-background border-foreground'
                : 'bg-card text-foreground border-border hover:bg-muted'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>Favorites</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) => (prev === 'newest' ? 'oldest' : prev === 'oldest' ? 'custom' : 'newest'))
            }
            className="min-h-[44px] px-3.5 rounded-full bg-card border border-border hover:bg-muted text-xs font-medium text-foreground inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
            <span>{sortBy === 'newest' ? 'Newest' : sortBy === 'oldest' ? 'Oldest' : 'Custom'}</span>
          </button>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] px-3 text-xs text-muted-foreground hover:text-foreground cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>

        {/* Mobile & Tablet Filter Sheet Button */}
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          className={`lg:hidden min-h-[44px] px-4 rounded-full border text-xs font-medium inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
            activeFilterCount > 0
              ? 'bg-foreground text-background border-foreground'
              : 'bg-card text-foreground border-border'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-background/20 text-[10px] font-semibold">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* Grouped Memory Sections (Month & Year) */}
      {loading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div key={i} className="space-y-3 animate-pulse">
              <div className="aspect-[4/5] rounded-2xl bg-muted" />
              <div className="h-4 w-3/4 rounded bg-muted" />
              <div className="h-3 w-1/2 rounded bg-muted" />
            </div>
          ))}
        </div>
      ) : groupedSections.length > 0 ? (
        <div className="space-y-12 sm:space-y-16">
          {groupedSections.map((group) => (
            <section key={group.label} className="space-y-5 sm:space-y-6">
              <div className="flex items-baseline justify-between border-b border-border pb-2.5">
                <h2 className="text-xl sm:text-2xl font-serif font-medium text-foreground">
                  {group.label}
                </h2>
                <span className="text-xs text-muted-foreground tabular-nums">
                  {group.items.length}
                </span>
              </div>

              <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 sm:gap-7 space-y-8 sm:space-y-10">
                {group.items.map((memory) => {
                  const thumbSrc = memory.cover_image
                    ? signedUrls[memory.cover_image] || null
                    : memory.memory_videos[0]?.thumbnail_path
                    ? signedUrls[memory.memory_videos[0].thumbnail_path] || null
                    : null;

                  const orient = thumbSrc ? orientations[thumbSrc]?.orientation : undefined;
                  const aspectClass =
                    orient === 'portrait'
                      ? 'aspect-[3/4]'
                      : orient === 'square'
                      ? 'aspect-square'
                      : 'aspect-[4/3]';

                  return (
                    <Link
                      key={memory.id}
                      href={`/memories/${memory.id}`}
                      className="break-inside-avoid group flex flex-col gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-2xl mb-8 sm:mb-10"
                    >
                      {/* True-Orientation Frame */}
                      <div className={`relative ${aspectClass} w-full overflow-hidden rounded-2xl bg-muted`}>
                        {thumbSrc ? (
                          <Image
                            src={thumbSrc}
                            alt={memory.title}
                            fill
                            unoptimized
                            loading="lazy"
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 360px"
                            style={{
                              objectFit: memory.cover_mode === 'contain' ? 'contain' : 'cover',
                              objectPosition: getObjectPosition(memory),
                            }}
                            className="transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Heart className="w-6 h-6 text-muted-foreground/30" />
                          </div>
                        )}

                        {memory.memory_videos.length > 0 && (
                          <span
                            className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center backdrop-blur-sm"
                            aria-label="Contains video"
                          >
                            <Play className="w-3 h-3 fill-current ml-0.5" />
                          </span>
                        )}
                      </div>

                      {/* Quiet Metadata & 2-line Preview */}
                      <div className="px-0.5 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                          <span className="tabular-nums shrink-0">{formatShortDate(memory.date)}</span>
                          {memory.location?.name && (
                            <span className="inline-flex items-center gap-0.5 truncate">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{memory.location.name}</span>
                            </span>
                          )}
                        </div>

                        <h3 className="text-sm sm:text-[15px] font-serif font-medium text-foreground group-hover:opacity-75 transition-opacity line-clamp-1 leading-snug">
                          {memory.title}
                        </h3>

                        {memory.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                            {memory.description}
                          </p>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="text-center py-20 px-6 album-card rounded-2xl max-w-md mx-auto space-y-3">
          <h3 className="text-xl font-serif font-medium text-foreground">No matching memories</h3>
          <p className="text-sm text-muted-foreground">
            Try clearing your search or filters to see everything in the album.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="album-btn-secondary inline-flex items-center min-h-[44px] px-5 rounded-full text-sm font-medium cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      )}

      {/* Mobile Filter Bottom Sheet */}
      <AnimatePresence>
        {filterSheetOpen && (
          <>
            <motion.div
              key="filter-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setFilterSheetOpen(false)}
              className="fixed inset-0 z-[80] bg-black/45 backdrop-blur-sm lg:hidden"
            />
            <motion.div
              key="filter-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
              className="fixed inset-x-0 bottom-0 z-[90] lg:hidden bg-card border-t border-border rounded-t-3xl p-5 pb-8 space-y-5 shadow-2xl max-h-[85vh] overflow-y-auto"
              role="dialog"
              aria-modal="true"
              aria-label="Filter memories"
            >
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-serif font-medium text-foreground">Filter &amp; Sort</h2>
                <button
                  type="button"
                  onClick={() => setFilterSheetOpen(false)}
                  className="min-w-[44px] min-h-[44px] -mr-2 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Close filters"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Category</span>
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-background border border-border text-sm text-foreground"
                  >
                    <option value="all">All categories</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Place</span>
                  <select
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-background border border-border text-sm text-foreground"
                  >
                    <option value="all">All places</option>
                    {locations.map((loc) => (
                      <option key={loc.id} value={loc.id}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Tag</span>
                  <select
                    value={selectedTag}
                    onChange={(e) => setSelectedTag(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-background border border-border text-sm text-foreground"
                  >
                    <option value="all">All tags</option>
                    {tags.map((tag) => (
                      <option key={tag.id} value={tag.id}>
                        {tag.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-muted-foreground">Sort order</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'custom')}
                    className="w-full min-h-[44px] px-3.5 rounded-xl bg-background border border-border text-sm text-foreground"
                  >
                    <option value="newest">Newest first</option>
                    <option value="oldest">Oldest first</option>
                    <option value="custom">Custom order</option>
                  </select>
                </label>

                <button
                  type="button"
                  onClick={() => setOnlyFavorites((v) => !v)}
                  className={`w-full min-h-[44px] px-4 rounded-xl border text-sm font-medium flex items-center justify-center gap-2 cursor-pointer ${
                    onlyFavorites
                      ? 'bg-foreground text-background border-foreground'
                      : 'bg-background text-foreground border-border'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${onlyFavorites ? 'fill-current' : ''}`} />
                  <span>Favorites only</span>
                </button>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="album-btn-secondary flex-1 min-h-[44px] rounded-full text-sm font-medium cursor-pointer"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => setFilterSheetOpen(false)}
                  className="album-btn-primary flex-1 min-h-[44px] rounded-full text-sm font-medium cursor-pointer"
                >
                  Show {filteredMemories.length}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function MemoriesGallery() {
  return (
    <AuthGate>
      <Suspense
        fallback={
          <div className="min-h-[60vh] flex items-center justify-center">
            <div className="w-6 h-6 rounded-full border-2 border-muted-foreground/30 border-t-foreground animate-spin" />
          </div>
        }
      >
        <MemoriesGalleryContent />
      </Suspense>
    </AuthGate>
  );
}
