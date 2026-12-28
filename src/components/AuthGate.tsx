'use client';

import { useEffect, useState, ReactNode } from 'react';
import { supabase } from '@/utils/supabase';
import AuthCover from './AuthCover';

interface AuthGateProps {
  children: ReactNode;
}

export default function AuthGate({ children }: AuthGateProps) {
  const [status, setStatus] = useState<'loading' | 'authed' | 'anon'>('loading');

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!active) return;
      setStatus(session ? 'authed' : 'anon');
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setStatus(session ? 'authed' : 'anon');
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  if (status === 'loading') {
    return (
      <div className="min-h-[70vh] w-full flex items-center justify-center">
        <div className="w-6 h-6 rounded-full border-2 border-muted-foreground/30 border-t-foreground animate-spin" />
      </div>
    );
  }

  if (status === 'anon') {
    return <AuthCover />;
  }

  return <>{children}</>;
}
