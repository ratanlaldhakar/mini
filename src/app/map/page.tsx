'use client';

import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';
import { supabase } from '@/utils/supabase';
import { signMediaMap } from '@/utils/media';
import AuthGate from '@/components/AuthGate';

const MapComponent = dynamic(() => import('@/components/MapComponent'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-[540px] flex flex-col items-center justify-center album-card rounded-2xl">
      <div className="w-6 h-6 rounded-full border-2 border-[var(--ice)] border-t-[var(--sky)] animate-spin mb-3" />
      <p className="text-xs text-muted-foreground">Loading map…</p>
    </div>
  ),
});

interface Memory {
  id: string;
  title: string;
  date: string;
  cover_image: string | null;
  category: { name: string; color: string } | null;
  location: { name: string; latitude: number; longitude: number } | null;
}

function MapContent() {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchMemories = async () => {
      try {
        setLoading(true);
        const { data } = await supabase
          .from('memories')
          .select(`
            id, title, date, cover_image,
            category:categories(name, color),
            location:locations(name, latitude, longitude)
          `)
          .order('date', { ascending: false });

        if (!active) return;
        const rows = (data || []).filter(
          (m: any) =>
            m.location &&
            m.location.latitude !== undefined &&
            m.location.longitude !== undefined
        ) as any as Memory[];

        const signedMap = await signMediaMap(rows.map((m) => m.cover_image), 'photos');
        if (!active) return;

        setMemories(
          rows.map((m) => ({
            ...m,
            cover_image: m.cover_image ? signedMap[m.cover_image] || null : null,
          }))
        );
      } catch (err) {
        console.error('Error fetching coordinate memories:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchMemories();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-20 space-y-8">
      <header className="space-y-2 max-w-xl">
        <p className="text-[11px] uppercase tracking-[0.26em] text-[var(--deep-blue)] font-medium">
          Memory Map
        </p>
        <h1 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight text-foreground">
          Places We&apos;ve Been
        </h1>
        <p className="text-sm text-muted-foreground">
          Tap any pin to revisit a memory from that spot.
        </p>
      </header>

      {loading ? (
        <div className="w-full h-[540px] flex flex-col items-center justify-center album-card rounded-2xl">
          <div className="w-6 h-6 rounded-full border-2 border-[var(--ice)] border-t-[var(--sky)] animate-spin mb-3" />
          <p className="text-xs text-muted-foreground">Plotting places…</p>
        </div>
      ) : (
        <div className="album-card rounded-2xl overflow-hidden p-1.5">
          <MapComponent memories={memories} />
        </div>
      )}
    </div>
  );
}

export default function MapPage() {
  return (
    <AuthGate>
      <MapContent />
    </AuthGate>
  );
}
