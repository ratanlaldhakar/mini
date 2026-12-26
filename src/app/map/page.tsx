'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/utils/supabase';
import { MapPin, Globe } from 'lucide-react';
import TextReveal from '@/components/TextReveal';
import PageTransition from '@/components/PageTransition';
import FloatingParticles from '@/components/FloatingParticles';


// Dynamically import MapComponent to prevent window errors during SSR build
const MapComponent = dynamic(() => import('@/components/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[550px] flex flex-col items-center justify-center glass rounded-2xl border border-white/5 bg-slate-950/20">
      <div className="w-10 h-10 border-t-2 border-cyan-500 border-r-2 border-r-transparent rounded-full animate-spin mb-3"></div>
      <p className="text-xs text-muted-foreground">Plotting global coordinates...</p>
    </div>
  )
});

interface Memory {
  id: string;
  title: string;
  date: string;
  cover_image: string | null;
  category: { name: string; color: string } | null;
  location: { name: string; latitude: number; longitude: number } | null;
}

export default function MapPage() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchMemories = async () => {
      try {
        setLoading(true);
        const { data, error } = await supabase
          .from('memories')
          .select(`
            id, title, date, cover_image,
            category:categories(name, color),
            location:locations(name, latitude, longitude)
          `)
          .order('date', { ascending: false });

        if (data) {
          // Keep only memories with coordinates
          const coordinateMemories = data.filter((m: any) => 
            m.location && m.location.latitude !== undefined && m.location.longitude !== undefined
          );
          setMemories(coordinateMemories as any);
        }
      } catch (err) {
        console.error('Error fetching coordinate memories:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchMemories();
  }, []);

  return (
    <PageTransition>
      <div className="flex flex-col space-y-8 py-4 relative">
        <FloatingParticles className="z-0 opacity-30 pointer-events-none" count={30} />
        {/* Header */}
        <div className="space-y-2 relative z-10">
          <TextReveal animation="blur-in">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-500 text-xs font-semibold uppercase tracking-wider">
              <Globe className="w-3.5 h-3.5" />
              <span>Interactive Globe</span>
            </div>
          </TextReveal>
          <TextReveal animation="slide-up" delay={0.1}>
            <h1 className="text-3xl sm:text-5xl font-serif font-black tracking-tight">The Memory Map</h1>
          </TextReveal>
          <TextReveal animation="fade-up" delay={0.2}>
            <p className="text-muted-foreground text-sm max-w-xl font-light">
              An interactive cartographic catalog charting all cities, landmarks, and adventures traversed by Vasu & Mini. Click map pins to trigger visual memory details.
            </p>
          </TextReveal>
        </div>

        {/* Map rendering */}
        {loading ? (
          <div className="w-full h-[550px] flex flex-col items-center justify-center glass rounded-2xl border border-white/5 bg-slate-950/20 relative z-10">
            <div className="w-10 h-10 border-t-2 border-cyan-500 border-r-2 border-r-transparent rounded-full animate-spin mb-3"></div>
            <p className="text-xs text-muted-foreground font-semibold">Aligning satellites...</p>
          </div>
        ) : (
          <div className="relative z-10">
            <MapComponent memories={memories} />
          </div>
        )}
      </div>
    </PageTransition>
  );
}
