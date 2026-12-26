'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/utils/supabase';
import { Heart, Sparkles } from 'lucide-react';
import MagneticButton from './MagneticButton';

const DEFAULT_QUOTES = [
  "Friendship is born at that moment when one person says to another, 'What! You too? I thought I was the only one.'",
  "A real friend is one who walks in when the rest of the world walks out.",
  "Good friends are like stars. You don't always see them, but you know they're always there.",
  "True friendship comes when the silence between two people is comfortable.",
  "There is nothing on this earth more to be prized than true friendship."
];

export default function Footer() {
  const [quote, setQuote] = useState('');

  useEffect(() => {
    const loadQuote = async () => {
      try {
        const { data } = await supabase
          .from('settings')
          .select('value')
          .eq('key', 'friendship_settings')
          .single();

        if (data?.value?.welcome_message) {
          setQuote(data.value.welcome_message);
        } else {
          const randomIndex = Math.floor(Math.random() * DEFAULT_QUOTES.length);
          setQuote(DEFAULT_QUOTES[randomIndex]);
        }
      } catch {
        const randomIndex = Math.floor(Math.random() * DEFAULT_QUOTES.length);
        setQuote(DEFAULT_QUOTES[randomIndex]);
      }
    };
    loadQuote();
  }, []);

  return (
    <footer className="w-full mt-auto px-4 sm:px-6 pb-8 pt-6">
      <div className="mx-auto max-w-6xl glass-premium rounded-3xl px-6 sm:px-10 py-10">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8">

          {/* Quotes Section */}
          <div className="flex flex-col space-y-2.5 max-w-md text-center md:text-left mx-auto md:mx-0">
            <div className="inline-flex items-center justify-center md:justify-start space-x-1.5 text-sky-600 dark:text-sky-300">
              <Sparkles className="w-3.5 h-3.5" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.22em]">Words of Connection</span>
            </div>
            <p className="text-sm italic text-slate-600 dark:text-sky-100/75 font-serif leading-relaxed">
              &ldquo;{quote}&rdquo;
            </p>
          </div>

          {/* Links & Brand Info */}
          <div className="flex flex-col items-center md:items-end space-y-4">
            <div className="flex flex-wrap justify-center md:justify-end gap-1 text-xs sm:text-sm text-slate-600 dark:text-sky-100/70">
              <MagneticButton strength={0.12}>
                <Link href="/" className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors px-3 py-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/5">Home</Link>
              </MagneticButton>
              <MagneticButton strength={0.12}>
                <Link href="/memories" className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors px-3 py-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/5">Gallery</Link>
              </MagneticButton>
              <MagneticButton strength={0.12}>
                <Link href="/timeline" className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors px-3 py-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/5">Timeline</Link>
              </MagneticButton>
              <MagneticButton strength={0.12}>
                <Link href="/map" className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors px-3 py-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/5">Map</Link>
              </MagneticButton>
              <MagneticButton strength={0.12}>
                <Link href="/analytics" className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors px-3 py-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/5">Analytics</Link>
              </MagneticButton>
              <MagneticButton strength={0.12}>
                <Link href="/scrapbook" className="hover:text-sky-600 dark:hover:text-sky-300 transition-colors px-3 py-1.5 rounded-full hover:bg-white/70 dark:hover:bg-white/5">Scrapbook</Link>
              </MagneticButton>
            </div>

            <p className="text-xs text-slate-500 dark:text-sky-100/55 flex items-center flex-wrap justify-center">
              <span>© {new Date().getFullYear()} The Memory Universe of</span>
              <span className="font-semibold text-slate-800 dark:text-sky-100 ml-1">Vasu &amp; Mini</span>
              <Heart className="w-3.5 h-3.5 text-sky-500 dark:text-sky-300 fill-current ml-1.5 animate-pulse" />
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
