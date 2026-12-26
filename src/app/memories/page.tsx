'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import TiltCard from '@/components/TiltCard';
import AppleLightbox from '@/components/AppleLightbox';
import { motion, AnimatePresence } from 'framer-motion';
import VideoThumbnailGenerator from '@/components/VideoThumbnailGenerator';
import { 
  Search, Grid, List, Calendar, MapPin, Heart, ArrowUpDown, Filter, 
  X, ChevronLeft, ChevronRight, Maximize2, Tag, Play, ArrowLeft 
} from 'lucide-react';
import TextReveal from '@/components/TextReveal';
import ImageReveal from '@/components/ImageReveal';
import MagneticButton from '@/components/MagneticButton';
import PageTransition from '@/components/PageTransition';
import FloatingParticles from '@/components/FloatingParticles';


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
  description: string;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  display_order?: number;
  category: Category | null;
  location: Location | null;
  tags: TagType[];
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

function MemoriesGalleryContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const targetId = searchParams.get('id');

  // Core States
  const [memories, setMemories] = useState<Memory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [tags, setTags] = useState<TagType[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedLocation, setSelectedLocation] = useState<string>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'custom'>('newest');
  const [layout, setLayout] = useState<'grid' | 'masonry' | 'timeline'>('grid');

  // Lightbox States
  const [activeMemory, setActiveMemory] = useState<Memory | null>(null);
  const [activeMediaIndex, setActiveMediaIndex] = useState<number>(0); // 0 is cover image, 1+ are sub images / videos
  const [mediaList, setMediaList] = useState<{ type: 'image' | 'video'; path: string }[]>([]);
  const [soundtrackMuted, setSoundtrackMuted] = useState(false);

  // Fetch Filters Metadata and Memories
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);

        // Fetch categories
        const { data: catData } = await supabase.from('categories').select('*').order('name');
        setCategories(catData || []);

        // Fetch locations
        const { data: locData } = await supabase.from('locations').select('*').order('name');
        setLocations(locData || []);

        // Fetch tags
        const { data: tagData } = await supabase.from('tags').select('*').order('name');
        setTags(tagData || []);

        // Load featured settings for default sort mode
        const { data: featSettingsData } = await supabase
          .from('settings')
          .select('value')
          .eq('key', 'featured_settings')
          .single();
        
        if (featSettingsData?.value?.sort_mode) {
          const mode = featSettingsData.value.sort_mode;
          if (mode === 'custom') setSortBy('custom');
          else if (mode === 'date_oldest') setSortBy('oldest');
          else setSortBy('newest');
        }

        // Fetch memories with full relations and column guard fallback
        let memsResult: any = await supabase
          .from('memories')
          .select(`
            id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag, display_order,
            category:categories(id, name, color),
            location:locations(id, name),
            memory_images(storage_path),
            memory_videos(storage_path, thumbnail_path)
          `)
          .order('date', { ascending: false });

        if (memsResult.error) {
          console.error("Supabase Error Loading Memories in Gallery:", memsResult.error);
          if (memsResult.error.code === '42703' || memsResult.error.code === 'PGRST204' || (memsResult.error.message && memsResult.error.message.includes('cover_mode'))) {
            console.warn("Database columns cover_mode/cover_position do not exist. Retrying gallery without them.");
            memsResult = await supabase
              .from('memories')
              .select(`
                id, title, description, date, cover_image, favorite_flag, display_order,
                category:categories(id, name, color),
                location:locations(id, name),
                memory_images(storage_path),
                memory_videos(storage_path, thumbnail_path)
              `)
              .order('date', { ascending: false });
            if (memsResult.error) {
              console.error("Supabase Fallback Error Loading Memories in Gallery:", memsResult.error);
              throw memsResult.error;
            }
          } else {
            throw memsResult.error;
          }
        }

        const memsData = memsResult.data;

        if (memsData) {
          // Fetch memory tags separately as it is a junction table relation
          const formattedMems: Memory[] = await Promise.all(memsData.map(async (m: any) => {
            const { data: mtData } = await supabase
              .from('memory_tags')
              .select('tag:tags(id, name)')
              .eq('memory_id', m.id);
            
            return {
              ...m,
              tags: mtData ? mtData.map((t: any) => t.tag) : [],
              memory_images: m.memory_images || [],
              memory_videos: m.memory_videos || []
            };
          }));

          setMemories(formattedMems);

          // If id param is active, open it immediately
          if (targetId) {
            const matched = formattedMems.find(m => m.id === targetId);
            if (matched) {
              handleOpenLightbox(matched);
            }
          }
        }
      } catch (err) {
        console.error('Error fetching memories gallery:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [targetId]);

  // Open Lightbox Helper
  const handleOpenLightbox = (memory: Memory, initialIndex?: number) => {
    setActiveMemory(memory);

    const media: { type: 'image' | 'video'; path: string }[] = [];
    
    // 1. Add cover image as first index
    if (memory.cover_image) {
      media.push({ type: 'image', path: memory.cover_image });
    }

    // 2. Add extra gallery images
    memory.memory_images.forEach(img => {
      media.push({ type: 'image', path: img.storage_path });
    });

    // 3. Add video uploads
    memory.memory_videos.forEach(vid => {
      media.push({ type: 'video', path: vid.storage_path });
    });

    setMediaList(media);

    if (initialIndex !== undefined) {
      setActiveMediaIndex(initialIndex);
    } else {
      setActiveMediaIndex(0);
    }
  };

  // Close Lightbox
  const handleCloseLightbox = () => {
    setActiveMemory(null);
    // Clear search param if set
    if (targetId) {
      router.push('/memories');
    }
  };

  // Lightbox Media Pagination
  const handlePrevMedia = () => {
    setActiveMediaIndex(prev => (prev === 0 ? mediaList.length - 1 : prev - 1));
  };

  const handleNextMedia = () => {
    setActiveMediaIndex(prev => (prev === mediaList.length - 1 ? 0 : prev + 1));
  };

  // Keyboard navigation for lightbox
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeMemory) return;
      if (e.key === 'Escape') handleCloseLightbox();
      if (e.key === 'ArrowLeft') handlePrevMedia();
      if (e.key === 'ArrowRight') handleNextMedia();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeMemory, mediaList]);

  // Filters logic
  const filteredMemories = memories.filter(memory => {
    // Search query matches title or description
    const matchesSearch = searchQuery === '' || 
      memory.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      (memory.description && memory.description.toLowerCase().includes(searchQuery.toLowerCase()));
    
    // Category match
    const matchesCategory = selectedCategory === 'all' || memory.category?.id === selectedCategory;

    // Location match
    const matchesLocation = selectedLocation === 'all' || memory.location?.id === selectedLocation;

    // Tag match
    const matchesTag = selectedTag === 'all' || memory.tags.some(t => t.id === selectedTag);

    // Favorites match
    const matchesFavorites = !onlyFavorites || memory.favorite_flag;

    return matchesSearch && matchesCategory && matchesLocation && matchesTag && matchesFavorites;
  }).sort((a, b) => {
    if (sortBy === 'custom') {
      return (a.display_order || 0) - (b.display_order || 0);
    }
    const dateA = new Date(a.date).getTime();
    const dateB = new Date(b.date).getTime();
    return sortBy === 'newest' ? dateB - dateA : dateA - dateB;
  });

  return (
    <PageTransition>
      <div className="flex flex-col space-y-8 py-4 relative">
        <FloatingParticles className="z-0 opacity-30 pointer-events-none" count={30} />
        {/* Header Banner */}
        <div className="space-y-2 relative z-10">
          <TextReveal animation="slide-up">
            <h1 className="text-3xl sm:text-5xl font-serif font-black tracking-tight">The Memory Gallery</h1>
          </TextReveal>
          <TextReveal animation="fade-up" delay={0.1}>
            <p className="text-muted-foreground text-sm max-w-xl font-light">
              A dynamic timeline and scrapbook showcasing every snapshot, milestone, and emotional chapter of Vasu & Mini's connection.
            </p>
          </TextReveal>
        </div>

      {/* Filter and Search Panel */}
      <div className="glass p-4 rounded-2xl border dark:border-white/5 border-slate-200/80 space-y-4 shadow-md">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {/* Search bar */}
          <div className="relative md:col-span-2">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search memories (e.g. 'road trip', 'anniversary')..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-3 bg-slate-100/60 dark:bg-black/25 hover:bg-slate-200/50 dark:hover:bg-black/35 focus:bg-white dark:focus:bg-black/40 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs outline-none transition-all"
            />
          </div>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-3.5 py-3 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all cursor-pointer dark:bg-slate-900 bg-white"
          >
            <option value="all" className="bg-white dark:bg-slate-900 text-foreground">All Categories</option>
            {categories.map(cat => (
              <option key={cat.id} value={cat.id} className="bg-white dark:bg-slate-900 text-foreground">{cat.name}</option>
            ))}
          </select>

          {/* Location Filter */}
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="w-full px-3.5 py-3 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all cursor-pointer dark:bg-slate-900 bg-white"
          >
            <option value="all" className="bg-white dark:bg-slate-900 text-foreground">All Locations</option>
            {locations.map(loc => (
              <option key={loc.id} value={loc.id} className="bg-white dark:bg-slate-900 text-foreground">{loc.name}</option>
            ))}
          </select>
        </div>

        {/* Secondary options panel */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-border/30">
          
          <div className="flex flex-wrap items-center gap-3">
            {/* Tag Selection */}
            <div className="flex items-center space-x-1">
              <Tag className="w-3.5 h-3.5 text-cyan-500" />
              <select
                value={selectedTag}
                onChange={(e) => setSelectedTag(e.target.value)}
                className="bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-border/40 hover:border-cyan-500/50 rounded-lg px-2.5 py-1.5 text-xs text-foreground outline-none transition-all cursor-pointer"
              >
                <option value="all" className="bg-white dark:bg-slate-900 text-foreground">All Tags</option>
                {tags.map(tag => (
                  <option key={tag.id} value={tag.id} className="bg-white dark:bg-slate-900 text-foreground">{tag.name}</option>
                ))}
              </select>
            </div>

            {/* Favorite Filter Toggle */}
            <button
              onClick={() => setOnlyFavorites(!onlyFavorites)}
              className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                onlyFavorites 
                  ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-500 shadow-sm' 
                  : 'border-border/40 text-muted-foreground hover:text-foreground'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${onlyFavorites ? 'fill-current' : ''}`} />
              <span>Favorites Only</span>
            </button>
          </div>

          <div className="flex items-center space-x-3">
            {/* Sorting */}
            <button
              onClick={() => setSortBy(prev => prev === 'newest' ? 'oldest' : prev === 'oldest' ? 'custom' : 'newest')}
              className="flex items-center space-x-1 px-3 py-1.5 border border-border/40 hover:bg-muted/40 rounded-lg text-xs text-muted-foreground hover:text-foreground transition-all"
            >
              <ArrowUpDown className="w-3.5 h-3.5 mr-1 text-cyan-500" />
              <span>Sort: {sortBy === 'newest' ? 'Newest' : sortBy === 'oldest' ? 'Oldest' : 'Custom'}</span>
            </button>

            {/* Layout Toggle */}
            <div className="flex bg-muted/40 p-1 rounded-lg border border-border/40">
              <button
                onClick={() => setLayout('grid')}
                className={`p-1 rounded ${layout === 'grid' ? 'bg-cyan-500 text-white shadow-sm' : 'text-muted-foreground'}`}
                title="Grid Layout"
              >
                <Grid className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setLayout('masonry')}
                className={`p-1 rounded ${layout === 'masonry' ? 'bg-cyan-500 text-white shadow-sm' : 'text-muted-foreground'}`}
                title="Masonry Layout"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setLayout('timeline')}
                className={`p-1 rounded ${layout === 'timeline' ? 'bg-cyan-500 text-white shadow-sm' : 'text-muted-foreground'}`}
                title="Timeline Layout"
              >
                <Calendar className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Grid rendering options */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="h-72 glass animate-pulse rounded-2xl border dark:border-white/5 border-slate-200/80"></div>
          ))}
        </div>
      ) : filteredMemories.length > 0 ? (
        <>
          {layout === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
              {filteredMemories.map((memory) => (
                <TiltCard key={memory.id} className="h-full">
                  <div
                    onClick={() => {
                      const firstVideoIdx = memory.memory_videos && memory.memory_videos.length > 0 ? (memory.cover_image ? 1 : 0) + (memory.memory_images?.length || 0) : undefined;
                      handleOpenLightbox(memory, firstVideoIdx);
                    }}
                    className="w-full h-full glass rounded-2xl overflow-hidden border dark:border-white/5 border-slate-200/80 hover:border-cyan-500/20 shadow-md group cursor-pointer flex flex-col justify-between"
                  >
                    <div className="relative h-48 w-full dark:bg-slate-900 bg-sky-50/50 overflow-hidden">
                      {memory.cover_image ? (
                        <ImageReveal direction="bottom" className="w-full h-full">
                          <motion.img 
                            layoutId={`img-${memory.id}`}
                            src={memory.cover_image} 
                            alt={memory.title} 
                            style={getCoverImageStyle(memory)}
                            className="w-full h-full group-hover:scale-105 transition-transform duration-500"
                          />
                        </ImageReveal>
                      ) : memory.memory_videos && memory.memory_videos.length > 0 ? (
                        <VideoThumbnailGenerator
                          videoUrl={memory.memory_videos[0].storage_path}
                          coverImage={memory.cover_image}
                          dbThumbnail={memory.memory_videos[0].thumbnail_path}
                          title={memory.title}
                          className="w-full h-full"
                          showPlayIcon={false}
                          coverMode={memory.cover_mode}
                          coverPosition={memory.cover_position}
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-tr from-cyan-500/10 to-sky-500/10 flex items-center justify-center">
                          <Heart className="w-8 h-8 text-cyan-500/30" />
                        </div>
                      )}
                      {memory.favorite_flag && (
                        <span className="absolute top-3 right-3 p-1.5 bg-black/60 backdrop-blur-md rounded-full text-cyan-500 border border-cyan-500/20">
                          <Heart className="w-3.5 h-3.5 fill-current" />
                        </span>
                      )}
                      {memory.memory_videos && memory.memory_videos.length > 0 && (
                        <span className="absolute top-3 right-10 p-1.5 bg-black/60 backdrop-blur-md rounded-full text-cyan-500 border border-cyan-500/20" title="Contains video content">
                          <Play className="w-3.5 h-3.5 fill-current" />
                        </span>
                      )}
                      {memory.category && (
                        <span 
                          className="absolute top-3 left-3 text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow"
                          style={{ backgroundColor: memory.category.color }}
                        >
                          {memory.category.name}
                        </span>
                      )}
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div className="space-y-1">
                        <span className="text-[10px] text-cyan-500 font-semibold font-mono">{memory.date}</span>
                        <h3 className="text-base font-bold font-serif line-clamp-1 text-foreground">{memory.title}</h3>
                        <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">{memory.description}</p>
                      </div>
                      <div className="pt-3 border-t border-border/20 flex items-center justify-between text-[10px] text-muted-foreground">
                        <span className="flex items-center">
                          <MapPin className="w-3 h-3 text-cyan-500 mr-1" />
                          {memory.location?.name || 'Everywhere'}
                        </span>
                        <span className="text-cyan-500 font-semibold hover:underline">Reveal details →</span>
                      </div>
                    </div>
                  </div>
                </TiltCard>
              ))}
            </div>
          )}

          {layout === 'masonry' && (
            <div className="columns-1 sm:columns-2 md:columns-3 gap-6 space-y-6">
              {filteredMemories.map((memory) => (
                <div
                  key={memory.id}
                  onClick={() => {
                    const firstVideoIdx = memory.memory_videos && memory.memory_videos.length > 0 ? (memory.cover_image ? 1 : 0) + (memory.memory_images?.length || 0) : undefined;
                    handleOpenLightbox(memory, firstVideoIdx);
                  }}
                  className="break-inside-avoid glass rounded-2xl overflow-hidden border dark:border-white/5 border-slate-200/80 hover:border-cyan-500/20 shadow-md group cursor-pointer flex flex-col transition-all hover:scale-[1.01]"
                >
                  <div className="relative w-full dark:bg-slate-900 bg-sky-50/50 overflow-hidden min-h-[150px]">
                    {memory.cover_image ? (
                      <ImageReveal direction="bottom" className="w-full h-full">
                        <motion.img 
                          layoutId={`img-${memory.id}`}
                          src={memory.cover_image} 
                          alt={memory.title} 
                          style={getCoverImageStyle(memory)}
                          className="w-full h-auto group-hover:scale-103 transition-transform duration-300"
                        />
                      </ImageReveal>
                    ) : memory.memory_videos && memory.memory_videos.length > 0 ? (
                      <VideoThumbnailGenerator
                        videoUrl={memory.memory_videos[0].storage_path}
                        coverImage={memory.cover_image}
                        dbThumbnail={memory.memory_videos[0].thumbnail_path}
                        title={memory.title}
                        className="w-full h-48"
                        showPlayIcon={false}
                        coverMode={memory.cover_mode}
                        coverPosition={memory.cover_position}
                      />
                    ) : (
                      <div className="w-full h-32 bg-gradient-to-tr from-cyan-500/10 to-sky-500/10 flex items-center justify-center">
                        <Heart className="w-8 h-8 text-cyan-500/30" />
                      </div>
                    )}
                    {memory.favorite_flag && (
                      <span className="absolute top-3 right-3 p-1.5 bg-black/60 backdrop-blur-md rounded-full text-cyan-500 border border-cyan-500/20">
                        <Heart className="w-3.5 h-3.5 fill-current" />
                      </span>
                    )}
                    {memory.memory_videos && memory.memory_videos.length > 0 && (
                      <span className="absolute top-3 right-10 p-1.5 bg-black/60 backdrop-blur-md rounded-full text-cyan-500 border border-cyan-500/20" title="Contains video content">
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </span>
                    )}
                    {memory.category && (
                      <span 
                        className="absolute top-3 left-3 text-[10px] font-bold px-2 py-0.5 rounded-full text-white shadow"
                        style={{ backgroundColor: memory.category.color }}
                      >
                        {memory.category.name}
                      </span>
                    )}
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="space-y-1">
                      <span className="text-[10px] text-cyan-500 font-semibold font-mono">{memory.date}</span>
                      <h3 className="text-base font-bold font-serif text-foreground">{memory.title}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{memory.description}</p>
                    </div>
                    <div className="pt-3 border-t border-border/20 flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="flex items-center">
                        <MapPin className="w-3.5 h-3.5 text-cyan-500 mr-1" />
                        {memory.location?.name || 'Everywhere'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}          {layout === 'timeline' && (
            <div className="max-w-2xl mx-auto border-l border-border/50 pl-6 space-y-8 relative">
              {filteredMemories.map((memory, index) => (
                <motion.div
                  layout
                  key={memory.id}
                  onClick={() => {
                    const firstVideoIdx = memory.memory_videos && memory.memory_videos.length > 0 ? (memory.cover_image ? 1 : 0) + (memory.memory_images?.length || 0) : undefined;
                    handleOpenLightbox(memory, firstVideoIdx);
                  }}
                  className="relative group cursor-pointer"
                >
                  {/* Timeline point indicator */}
                  <div className="absolute -left-[31px] top-1 w-4 h-4 rounded-full bg-background border-2 border-cyan-500 group-hover:bg-cyan-500 transition-colors flex items-center justify-center">
                    <div className="w-1.5 h-1.5 rounded-full bg-white opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  </div>
 
                  <div className="glass p-5 rounded-2xl border dark:border-white/5 border-slate-200/80 hover:border-cyan-500/20 shadow-md space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-cyan-500 font-semibold font-mono">{memory.date}</span>
                      {memory.category && (
                        <span 
                          className="text-[9px] font-bold px-2 py-0.5 rounded-full text-white shadow"
                          style={{ backgroundColor: memory.category.color }}
                        >
                          {memory.category.name}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-col sm:flex-row gap-4">
                      {memory.cover_image ? (
                        <motion.img 
                          layoutId={`img-${memory.id}`}
                          src={memory.cover_image} 
                          alt={memory.title} 
                          style={getCoverImageStyle(memory)}
                          className="w-full sm:w-28 sm:h-20 rounded-lg border dark:border-white/5 border-slate-200/80 flex-shrink-0"
                        />
                      ) : memory.memory_videos && memory.memory_videos.length > 0 ? (
                        <div className="w-full sm:w-28 sm:h-20 rounded-lg overflow-hidden border dark:border-white/5 border-slate-200/80 flex-shrink-0">
                          <VideoThumbnailGenerator
                            videoUrl={memory.memory_videos[0].storage_path}
                            coverImage={memory.cover_image}
                            dbThumbnail={memory.memory_videos[0].thumbnail_path}
                            title={memory.title}
                            className="w-full h-full"
                            showPlayIcon={false}
                            coverMode={memory.cover_mode}
                            coverPosition={memory.cover_position}
                          />
                        </div>
                      ) : null}
                      <div className="space-y-1.5">
                        <h3 className="text-base font-bold font-serif text-foreground group-hover:text-cyan-500 transition-colors">{memory.title}</h3>
                        <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">{memory.description}</p>
                      </div>
                    </div>
                    <div className="pt-2.5 border-t border-border/10 flex items-center justify-between text-[10px] text-muted-foreground">
                      <span className="flex items-center">
                        <MapPin className="w-3 h-3 text-cyan-500 mr-1" />
                        {memory.location?.name || 'Everywhere'}
                      </span>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="text-center p-12 glass rounded-2xl max-w-md mx-auto">
          <Search className="w-8 h-8 text-cyan-500/40 mx-auto mb-3" />
          <h3 className="text-lg font-serif font-bold text-foreground">No matches found</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Try adjusting your tags, categories, or keywords to query the cosmos.
          </p>
        </div>
      )}

      {/* Global Apple Lightbox Overlay */}
      <AppleLightbox
        memory={activeMemory}
        mediaList={mediaList}
        activeMediaIndex={activeMediaIndex}
        onClose={handleCloseLightbox}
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

export default function MemoriesGallery() {
  return (
    <Suspense fallback={
      <div className="w-full h-[500px] flex items-center justify-center">
        <div className="w-12 h-12 border-t-2 border-cyan-500 border-r-2 border-r-transparent rounded-full animate-spin"></div>
      </div>
    }>
      <MemoriesGalleryContent />
    </Suspense>
  );
}
