'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="w-full mt-auto border-t border-border/80 bg-background">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12 flex flex-col md:flex-row md:items-center md:justify-between gap-8">
        <div className="space-y-1.5 text-center md:text-left max-w-md mx-auto md:mx-0">
          <p className="font-serif italic text-base sm:text-lg text-foreground/85 leading-relaxed">
            &ldquo;Every memory, every laugh, every chapter together.&rdquo;
          </p>
        </div>

        <div className="flex flex-col items-center md:items-end gap-4">
          <nav className="flex flex-wrap justify-center md:justify-end gap-x-5 gap-y-2 text-xs sm:text-sm text-muted-foreground">
            <Link href="/" className="hover:text-foreground transition-colors py-1">Home</Link>
            <Link href="/memories" className="hover:text-foreground transition-colors py-1">Gallery</Link>
            <Link href="/timeline" className="hover:text-foreground transition-colors py-1">Timeline</Link>
            <Link href="/map" className="hover:text-foreground transition-colors py-1">Map</Link>
            <Link href="/scrapbook" className="hover:text-foreground transition-colors py-1">Scrapbook</Link>
          </nav>

          <p className="text-xs text-muted-foreground inline-flex items-center gap-1.5">
            <span>© {new Date().getFullYear()} Vasu &amp; Mini</span>
            <Heart className="w-3 h-3 fill-current opacity-65" />
          </p>
        </div>
      </div>
    </footer>
  );
}
