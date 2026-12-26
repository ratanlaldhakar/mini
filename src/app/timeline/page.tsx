'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/utils/supabase';
import { motion } from 'framer-motion';
import { 
  Calendar, MapPin, Heart, ArrowRight, Star, Award, 
  Hourglass, Clock, Sparkles 
} from 'lucide-react';
import TextReveal from '@/components/TextReveal';
import ImageReveal from '@/components/ImageReveal';
import MagneticButton from '@/components/MagneticButton';
import PageTransition from '@/components/PageTransition';
import FloatingParticles from '@/components/FloatingParticles';


interface Memory {
  id: string;
  title: string;
  description: string;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  category: { name: string; color: string } | null;
  location: { name: string } | null;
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

interface GroupedMemories {
  [year: string]: {
    [month: string]: Memory[];
  };
}

export default function TimelinePage() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeYearFilter, setActiveYearFilter] = useState<string>('all');
  const [years, setYears] = useState<string[]>([]);

  useEffect(() => {
    const fetchMemories = async () => {
      try {
        setLoading(true);
        let timelineResult: any = await supabase
          .from('memories')
          .select(`
            id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag,
            category:categories(name, color),
            location:locations(name)
          `)
          .order('date', { ascending: false });

        if (timelineResult.error) {
          console.error("Supabase Error Loading Memories in Timeline:", timelineResult.error);
          if (timelineResult.error.code === '42703' || timelineResult.error.code === 'PGRST204' || (timelineResult.error.message && timelineResult.error.message.includes('cover_mode'))) {
            console.warn("Database columns cover_mode/cover_position do not exist. Retrying timeline without them.");
            timelineResult = await supabase
              .from('memories')
              .select(`
                id, title, description, date, cover_image, favorite_flag,
                category:categories(name, color),
                location:locations(name)
              `)
              .order('date', { ascending: false });
            if (timelineResult.error) {
              console.error("Supabase Fallback Error Loading Memories in Timeline:", timelineResult.error);
              throw timelineResult.error;
            }
          } else {
            throw timelineResult.error;
          }
        }

        const data: any[] | null = timelineResult.data;

        if (data) {
          setMemories(data as any);
          
          // Extract unique years
          const uniqueYears = Array.from(
            new Set(data.map((m: any) => new Date(m.date).getFullYear().toString()))
          ).sort((a, b) => b.localeCompare(a));
          setYears(uniqueYears);
        }
      } catch (err) {
        console.error('Error fetching timeline:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMemories();
  }, []);

  // Filter memories by year
  const filteredMemories = activeYearFilter === 'all'
    ? memories
    : memories.filter(m => new Date(m.date).getFullYear().toString() === activeYearFilter);

  // Group memories by Year -> Month
  const grouped: GroupedMemories = {};
  filteredMemories.forEach(memory => {
    const d = new Date(memory.date);
    const year = d.getFullYear().toString();
    const month = d.toLocaleString('default', { month: 'long' });

    if (!grouped[year]) {
      grouped[year] = {};
    }
    if (!grouped[year][month]) {
      grouped[year][month] = [];
    }
    grouped[year][month].push(memory);
  });

  // Month sorting order helper
  const monthOrder = [
    "January", "February", "March", "April", "May", "June", 
    "July", "August", "September", "October", "November", "December"
  ];

  return (
    <PageTransition>
      <div className="flex flex-col space-y-10 py-4 relative">
        <FloatingParticles className="z-0 opacity-30 pointer-events-none" count={30} />
        {/* Background Orbs */}
        <div className="absolute top-1/3 left-10 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>
        <div className="absolute bottom-1/3 right-10 w-80 h-80 bg-sky-500/5 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>

        {/* Header */}
        <div className="space-y-4 text-center max-w-2xl mx-auto relative z-10">
          <TextReveal animation="blur-in">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-500 text-xs font-semibold uppercase tracking-wider">
              <Hourglass className="w-3.5 h-3.5" />
              <span>Milestones</span>
            </div>
          </TextReveal>
          <TextReveal animation="slide-up" delay={0.1}>
            <h1 className="text-3xl sm:text-5xl font-serif font-black tracking-tight">Our Journey Timeline</h1>
          </TextReveal>
          <TextReveal animation="fade-up" delay={0.2}>
            <p className="text-muted-foreground text-sm font-light">
              A historical ledger of our friendship milestones. Filter by year to review the chapters of our shared cosmos.
            </p>
          </TextReveal>
        </div>

      {/* Year Filter Pills */}
      {years.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-2 max-w-xl mx-auto pt-2">
          <button
            onClick={() => setActiveYearFilter('all')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
              activeYearFilter === 'all'
                ? 'bg-gradient-to-r from-cyan-500 to-sky-500 text-white border-transparent shadow'
                : 'glass border-border/40 text-muted-foreground hover:text-foreground'
            }`}
          >
            All Time
          </button>
          {years.map(year => (
            <button
              key={year}
              onClick={() => setActiveYearFilter(year)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold border transition-all ${
                activeYearFilter === year
                  ? 'bg-gradient-to-r from-cyan-500 to-sky-500 text-white border-transparent shadow'
                  : 'glass border-border/40 text-muted-foreground hover:text-foreground'
              }`}
            >
              {year}
            </button>
          ))}
        </div>
      )}

      {/* Timeline Section */}
      {loading ? (
        <div className="max-w-2xl mx-auto w-full py-12 text-center">
          <div className="w-10 h-10 border-t-2 border-cyan-500 border-r-2 border-r-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <span className="text-xs text-muted-foreground">Unrolling memory scroll...</span>
        </div>
      ) : Object.keys(grouped).length > 0 ? (
        <div className="max-w-3xl mx-auto w-full relative">
          
          {/* Central Vertical Timeline Trace */}
          <div className="absolute left-4 md:left-1/2 top-0 bottom-0 w-0.5 bg-gradient-to-b from-cyan-500 via-cyan-500 to-sky-500/20 transform md:-translate-x-1/2 -z-10"></div>

          {/* Group Loop: Year */}
          {Object.keys(grouped)
            .sort((a, b) => b.localeCompare(a)) // Newest Year first
            .map((year, yearIdx) => (
              <div key={year} className="space-y-8 mb-12">
                
                {/* Year Header Marker */}
                <div className="flex md:justify-center relative">
                  <div className="ml-1 md:ml-0 px-4 py-1.5 rounded-full bg-gradient-to-r from-cyan-600 to-sky-600 text-white text-sm font-extrabold font-mono shadow-md border border-white/10 z-10">
                    {year}
                  </div>
                </div>

                {/* Group Loop: Month */}
                {Object.keys(grouped[year])
                  .sort((a, b) => monthOrder.indexOf(b) - monthOrder.indexOf(a)) // Newest Month first
                  .map((month, monthIdx) => (
                    <div key={month} className="space-y-6">
                      
                      {/* Month Label */}
                      <div className="flex md:justify-center relative pl-8 md:pl-0">
                        <span className="text-xs font-bold text-cyan-500 uppercase tracking-widest bg-background px-2.5 py-0.5 rounded-md border border-border/30 z-10 shadow-sm">
                          {month}
                        </span>
                      </div>

                      {/* Memories in Month */}
                      {grouped[year][month].map((memory, memIdx) => {
                        // Alternate left & right layout on desktop
                        const isEven = memIdx % 2 === 0;

                        return (
                          <motion.div
                            key={memory.id}
                            initial={{ opacity: 0, y: 30 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true, margin: '-50px' }}
                            transition={{ duration: 0.5 }}
                            className={`flex flex-col md:flex-row w-full items-stretch justify-between relative ${
                              isEven ? 'md:flex-row-reverse' : ''
                            }`}
                          >
                            
                            {/* Marker dot on the line */}
                            <div className="absolute left-[13px] md:left-1/2 top-6 w-3 h-3 rounded-full bg-background border-2 border-cyan-500 transform md:-translate-x-1/2 z-10"></div>

                            {/* Card Container */}
                            <div className="w-full md:w-[45%] pl-10 md:pl-0">
                              <div className="glass hover:border-cyan-500/30 p-5 rounded-2xl border dark:border-white/5 border-slate-200/80 shadow-md flex flex-col justify-between h-full group transition-all duration-300">
                                <div className="space-y-3">
                                  <div className="flex justify-between items-center text-[10px]">
                                    <span className="text-cyan-500 font-semibold font-mono flex items-center">
                                      <Clock className="w-3 h-3 mr-1" />
                                      {memory.date}
                                    </span>
                                    {memory.category && (
                                      <span 
                                        className="font-bold px-2 py-0.5 rounded-full text-white"
                                        style={{ backgroundColor: memory.category.color }}
                                      >
                                        {memory.category.name}
                                      </span>
                                    )}
                                  </div>

                                  {memory.cover_image && (
                                    <div className="h-40 w-full rounded-xl overflow-hidden bg-slate-900 border border-white/5 relative">
                                      <ImageReveal direction="bottom" className="w-full h-full">
                                        <img 
                                          src={memory.cover_image} 
                                          alt={memory.title} 
                                          style={getCoverImageStyle(memory)}
                                          className="w-full h-full group-hover:scale-103 transition-transform duration-300"
                                        />
                                      </ImageReveal>
                                      {memory.favorite_flag && (
                                        <span className="absolute top-2.5 right-2.5 p-1 bg-black/60 rounded-full border border-cyan-500/20 text-cyan-500">
                                          <Heart className="w-3 h-3 fill-current" />
                                        </span>
                                      )}
                                    </div>
                                  )}

                                  <div className="space-y-1">
                                    <h3 className="text-base font-bold font-serif text-foreground group-hover:text-cyan-500 transition-colors">
                                      {memory.title}
                                    </h3>
                                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-3">
                                      {memory.description}
                                    </p>
                                  </div>
                                </div>

                                <div className="pt-3.5 mt-4 border-t border-border/20 flex items-center justify-between text-[10px] text-muted-foreground">
                                  <span className="flex items-center">
                                    <MapPin className="w-3.5 h-3.5 text-cyan-500 mr-1" />
                                    {memory.location?.name || 'Everywhere'}
                                  </span>
                                  <Link
                                    href={`/memories?id=${memory.id}`}
                                    className="text-cyan-500 hover:text-cyan-400 font-semibold flex items-center group/btn"
                                  >
                                    <span>Read story</span>
                                    <ArrowRight className="w-3 h-3 ml-1 group-hover/btn:translate-x-0.5 transition-transform" />
                                  </Link>
                                </div>
                              </div>
                            </div>

                            {/* Spacing node on the other side on desktop */}
                            <div className="hidden md:block w-[45%]"></div>
                          </motion.div>
                        );
                      })}
                    </div>
                  ))}
              </div>
            ))
          }
        </div>
      ) : (
        <div className="text-center p-12 glass rounded-2xl max-w-md mx-auto">
          <Calendar className="w-10 h-10 text-cyan-500/40 mx-auto mb-3" />
          <h3 className="text-lg font-serif font-bold text-foreground">Timeline is empty</h3>
          <p className="text-xs text-muted-foreground mt-1">
            Log in to the Admin Panel and populate the timeline with memories.
          </p>
        </div>
      )}
    </div>
    </PageTransition>
  );
}
