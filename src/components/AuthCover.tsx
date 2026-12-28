'use client';

import Link from 'next/link';
import { Lock } from 'lucide-react';

/**
 * Minimal private cover shown to logged-out visitors.
 * Reveals NO photos, birthdays, locations, or memories.
 */
export default function AuthCover() {
  return (
    <div className="min-h-[78vh] w-full flex flex-col items-center justify-center px-6 text-center">
      <div className="max-w-sm w-full space-y-6">
        <div className="space-y-2.5">
          <p className="text-[11px] uppercase tracking-[0.22em] text-muted-foreground font-medium">
            Private Album
          </p>
          <h1 className="text-4xl sm:text-5xl font-serif font-medium tracking-tight text-foreground">
            Vasu &amp; Mini
          </h1>
          <p className="text-sm text-muted-foreground leading-relaxed">
            Sign in to view this memory book.
          </p>
        </div>

        <Link
          href="/login"
          className="album-btn-primary inline-flex items-center justify-center gap-2 min-h-[44px] px-7 rounded-full text-sm font-medium"
        >
          <Lock className="w-4 h-4" />
          <span>Sign in</span>
        </Link>
      </div>
    </div>
  );
}
