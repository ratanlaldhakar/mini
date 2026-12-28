'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/utils/supabase';
import { motion } from 'framer-motion';
import { 
  BarChart2, Camera, Video, MapPin, Tag, Heart, Clock, Calendar, 
  Award, TrendingUp, Compass, Trophy, Star 
} from 'lucide-react';
import TextReveal from '@/components/TextReveal';
import PageTransition from '@/components/PageTransition';
import FloatingParticles from '@/components/FloatingParticles';
import AuthGate from '@/components/AuthGate';


interface AnalyticsData {
  totalMemories: number;
  totalPhotos: number;
  totalVideos: number;
  totalLocations: number;
  totalCategories: number;
  totalFavorites: number;
  friendshipDays: number | null;
  startDate: string | null;
  milestones: { title: string; days: number; icon: any }[];
  categoryBreakdown: { name: string; count: number; color: string }[];
  yearlyGrowth: { year: string; count: number }[];
}

function AnalyticsContent() {
  const [data, setData] = useState<AnalyticsData>({
    totalMemories: 0,
    totalPhotos: 0,
    totalVideos: 0,
    totalLocations: 0,
    totalCategories: 0,
    totalFavorites: 0,
    friendshipDays: null,
    startDate: null,
    milestones: [],
    categoryBreakdown: [],
    yearlyGrowth: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        setLoading(true);

        // Fetch settings for friendship date
        const { data: settingsData } = await supabase
          .from('settings')
          .select('value')
          .eq('key', 'friendship_settings')
          .single();

        let friendshipDays: number | null = null;
        let startDate: string | null = null;
        if (settingsData?.value?.start_date) {
          startDate = settingsData.value.start_date;
          const diff = new Date().getTime() - new Date(startDate!).getTime();
          friendshipDays = Math.floor(diff / (1000 * 60 * 60 * 24));
        }

        // Fetch memories count & favorites
        const { data: memories } = await supabase
          .from('memories')
          .select('id, date, favorite_flag, category_id, cover_image, categories(name, color)');
        
        const totalMemories = memories?.length || 0;
        const totalFavorites = memories?.filter(m => m.favorite_flag).length || 0;

        // Fetch sub-images (Photos)
        const { count: imagesCount } = await supabase
          .from('memory_images')
          .select('*', { count: 'exact', head: true });
        
        // Total photos = memories with cover image + attached images
        const memoriesWithCover = memories?.filter(m => m.cover_image).length || 0;
        const totalPhotos = (imagesCount || 0) + memoriesWithCover;

        // Fetch videos
        const { count: videosCount } = await supabase
          .from('memory_videos')
          .select('*', { count: 'exact', head: true });
        const totalVideos = videosCount || 0;

        // Fetch locations count
        const { data: locations } = await supabase.from('locations').select('id');
        const totalLocations = locations?.length || 0;

        // Fetch categories count
        const { data: categories } = await supabase.from('categories').select('id, name, color');
        const totalCategories = categories?.length || 0;

        // Calculate Category Breakdown
        const categoryMap = new Map<string, { count: number; color: string }>();
        categories?.forEach(cat => {
          categoryMap.set(cat.id, { count: 0, color: cat.color || '#6366f1' });
        });
        memories?.forEach(m => {
          if (m.category_id && categoryMap.has(m.category_id)) {
            const current = categoryMap.get(m.category_id)!;
            current.count += 1;
          }
        });
        const categoryBreakdown = categories ? categories.map(cat => ({
          name: cat.name,
          count: categoryMap.get(cat.id)?.count || 0,
          color: cat.color || '#6366f1'
        })).filter(item => item.count > 0) : [];

        // Calculate Yearly Growth
        const yearlyMap = new Map<string, number>();
        memories?.forEach(m => {
          const year = new Date(m.date).getFullYear().toString();
          yearlyMap.set(year, (yearlyMap.get(year) || 0) + 1);
        });
        const yearlyGrowth = Array.from(yearlyMap.entries()).map(([year, count]) => ({
          year,
          count
        })).sort((a, b) => a.year.localeCompare(b.year));

        // Create Milestones lists
        const milestones = [];
        if (friendshipDays !== null) {
          const dayMilestones = [100, 365, 500, 1000, 2000, 5000];
          dayMilestones.forEach(target => {
            if (friendshipDays! >= target) {
              milestones.push({
                title: `${target} Days of Connection`,
                days: target,
                icon: Trophy
              });
            }
          });
          // Years landmarks
          const yearsElapsed = Math.floor(friendshipDays! / 365);
          for (let i = 1; i <= yearsElapsed; i++) {
            milestones.push({
              title: `${i} Year Anniversary`,
              days: i * 365,
              icon: Award
            });
          }
        }

        setData({
          totalMemories,
          totalPhotos,
          totalVideos,
          totalLocations,
          totalCategories,
          totalFavorites,
          friendshipDays,
          startDate,
          milestones: milestones.sort((a, b) => b.days - a.days),
          categoryBreakdown,
          yearlyGrowth
        });

      } catch (err) {
        console.error('Error fetching analytics:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAnalytics();
  }, []);

  return (
    <PageTransition>
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col space-y-8 py-6 pb-20 relative">
        <FloatingParticles className="z-0 opacity-35 pointer-events-none" count={35} />
        {/* Background blobs */}
        <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-cyan-500/5 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-sky-500/5 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>

        {/* Header */}
        <div className="space-y-2 relative z-10">
          <TextReveal animation="blur-in">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-500 text-xs font-semibold uppercase tracking-wider">
              <BarChart2 className="w-3.5 h-3.5" />
              <span>Stat Vault</span>
            </div>
          </TextReveal>
          <TextReveal animation="slide-up" delay={0.1}>
            <h1 className="text-3xl sm:text-5xl font-serif font-black tracking-tight">Friendship Analytics</h1>
          </TextReveal>
          <TextReveal animation="fade-up" delay={0.2}>
            <p className="text-muted-foreground text-sm max-w-xl font-light">
              A statistical visualizer tracking the growth, coverage, and milestones of Vasu & Mini's joint experiences.
            </p>
          </TextReveal>
        </div>

      {loading ? (
        <div className="w-full py-16 text-center">
          <div className="w-10 h-10 border-t-2 border-cyan-500 border-r-2 border-r-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <span className="text-xs text-muted-foreground">Synthesizing parameters...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Main KPI Stats grid (2 cols span on desktop) */}
          <div className="lg:col-span-2 space-y-8">
            
            {/* KPI Cards Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              
              {/* Friendship Days */}
              <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col justify-between h-32 relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 text-cyan-500/5"><Clock className="w-16 h-16" /></div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Duration</span>
                <span className="text-3xl font-black text-cyan-500 font-mono mt-2">
                  {data.friendshipDays !== null ? `${data.friendshipDays}d` : '—'}
                </span>
                <span className="text-[9px] text-muted-foreground truncate">Friendship Days</span>
              </div>

              {/* Total Memories */}
              <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col justify-between h-32 relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 text-sky-500/5"><Calendar className="w-16 h-16" /></div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Stories</span>
                <span className="text-3xl font-black text-sky-500 font-mono mt-2">{data.totalMemories}</span>
                <span className="text-[9px] text-muted-foreground">Unique Chapters</span>
              </div>

              {/* Total Photos */}
              <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col justify-between h-32 relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 text-cyan-500/5"><Camera className="w-16 h-16" /></div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Photos</span>
                <span className="text-3xl font-black text-foreground font-mono mt-2">{data.totalPhotos}</span>
                <span className="text-[9px] text-muted-foreground">Stored Images</span>
              </div>

              {/* Total Videos */}
              <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col justify-between h-32 relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 text-sky-500/5"><Video className="w-16 h-16" /></div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Videos</span>
                <span className="text-3xl font-black text-foreground font-mono mt-2">{data.totalVideos}</span>
                <span className="text-[9px] text-muted-foreground">Attached Clips</span>
              </div>

              {/* Unique Locations */}
              <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col justify-between h-32 relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 text-cyan-500/5"><MapPin className="w-16 h-16" /></div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Landmarks</span>
                <span className="text-3xl font-black text-cyan-500 font-mono mt-2">{data.totalLocations}</span>
                <span className="text-[9px] text-muted-foreground">Coordinates Visited</span>
              </div>

              {/* Favorite Moments */}
              <div className="glass p-5 rounded-2xl border border-white/5 flex flex-col justify-between h-32 relative overflow-hidden">
                <div className="absolute -right-3 -bottom-3 text-sky-500/5"><Heart className="w-16 h-16" /></div>
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Favorites</span>
                <span className="text-3xl font-black text-sky-500 font-mono mt-2">{data.totalFavorites}</span>
                <span className="text-[9px] text-muted-foreground">Featured Highlights</span>
              </div>

            </div>

            {/* Custom Charts/Visualizers */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              
              {/* Year over Year memory growth */}
              <div className="glass p-6 rounded-3xl border border-white/5 space-y-4">
                <div className="flex items-center space-x-1.5 text-cyan-500">
                  <TrendingUp className="w-4 h-4" />
                  <span className="text-xs uppercase font-bold tracking-wider">Memory Growth Chart</span>
                </div>
                <h3 className="text-base font-serif font-bold text-foreground">Timeline Distribution</h3>
                
                <div className="space-y-3 pt-2">
                  {data.yearlyGrowth.length > 0 ? (
                    data.yearlyGrowth.map(item => {
                      const maxCount = Math.max(...data.yearlyGrowth.map(g => g.count));
                      const percentage = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
                      return (
                        <div key={item.year} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-foreground">{item.year}</span>
                            <span className="text-muted-foreground font-mono">{item.count} memories</span>
                          </div>
                          <div className="w-full h-2 rounded bg-muted/30 overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              transition={{ duration: 0.8 }}
                              className="h-full bg-gradient-to-r from-cyan-500 to-sky-500 rounded"
                            ></motion.div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-muted-foreground italic text-center py-6">No data registered.</p>
                  )}
                </div>
              </div>

              {/* Categories breakdown */}
              <div className="glass p-6 rounded-3xl border border-white/5 space-y-4">
                <div className="flex items-center space-x-1.5 text-sky-500">
                  <Compass className="w-4 h-4" />
                  <span className="text-xs uppercase font-bold tracking-wider">Categories Breakdown</span>
                </div>
                <h3 className="text-base font-serif font-bold text-foreground">Activity Coverage</h3>

                <div className="space-y-3 pt-2">
                  {data.categoryBreakdown.length > 0 ? (
                    data.categoryBreakdown.map(item => {
                      const maxCount = Math.max(...data.categoryBreakdown.map(c => c.count));
                      const percentage = maxCount > 0 ? (item.count / maxCount) * 100 : 0;
                      return (
                        <div key={item.name} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-foreground truncate max-w-[120px]">{item.name}</span>
                            <span className="text-muted-foreground font-mono">{item.count} memories</span>
                          </div>
                          <div className="w-full h-2 rounded bg-muted/30 overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              transition={{ duration: 0.8 }}
                              className="h-full rounded"
                              style={{ backgroundColor: item.color }}
                            ></motion.div>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <p className="text-xs text-muted-foreground italic text-center py-6">No categories mapped.</p>
                  )}
                </div>
              </div>

            </div>
          </div>

          {/* Right column: Milestones achievements tracker */}
          <div className="space-y-6">
            <div className="glass p-6 rounded-3xl border border-white/5 space-y-6 h-full flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center space-x-1.5 text-cyan-500">
                  <Star className="w-4.5 h-4.5 fill-current" />
                  <span className="text-xs uppercase font-bold tracking-wider">Milestone Ledger</span>
                </div>
                <h3 className="text-lg font-serif font-bold text-foreground">Anniversaries Reached</h3>
                <p className="text-xs text-muted-foreground">
                  A track-record of anniversaries, friendship milestones, and long-standing achievements unlocked by Vasu & Mini.
                </p>

                <div className="space-y-3.5 pt-3">
                  {data.milestones.length > 0 ? (
                    data.milestones.map((milestone, index) => {
                      const Icon = milestone.icon;
                      return (
                        <motion.div 
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: index * 0.1 }}
                          key={milestone.title} 
                          className="flex items-center space-x-3 p-3 bg-black/10 dark:bg-black/30 border border-border/40 rounded-xl hover:border-cyan-500/20 transition-all"
                        >
                          <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-500">
                            <Icon className="w-4.5 h-4.5" />
                          </div>
                          <div>
                            <span className="text-xs font-bold text-foreground block">{milestone.title}</span>
                            <span className="text-[9px] text-muted-foreground font-mono uppercase">Unlocked Status</span>
                          </div>
                        </motion.div>
                      );
                    })
                  ) : (
                    <div className="text-center py-8">
                      <Award className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                      <p className="text-xs text-muted-foreground italic">Milestone tracking will begin once friendship start date is set in settings.</p>
                    </div>
                  )}
                </div>
              </div>

              {data.startDate && (
                <div className="pt-4 border-t border-border/30 text-[10px] text-muted-foreground text-center">
                  Journey Commenced: {new Date(data.startDate).toLocaleDateString()}
                </div>
              )}
            </div>
          </div>

        </div>
      )}
    </div>
    </PageTransition>
  );
}

export default function AnalyticsPage() {
  return (
    <AuthGate>
      <AnalyticsContent />
    </AuthGate>
  );
}
