'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import { motion } from 'framer-motion';
import { Lock, Mail, ArrowRight, AlertCircle, Heart } from 'lucide-react';
import PageTransition from '@/components/PageTransition';
import FloatingParticles from '@/components/FloatingParticles';
import MagneticButton from '@/components/MagneticButton';


export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check if user is already logged in
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.push('/admin');
        router.refresh();
      }
    };
    checkUser();
  }, [router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        throw signInError;
      }

      if (data.session) {
        router.push('/admin');
        router.refresh();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to authenticate. Check details and try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageTransition>
      <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 relative min-h-[70vh]">
        <FloatingParticles className="z-0 opacity-25 pointer-events-none" count={25} />
        {/* Background blobs */}
        <div className="absolute top-1/4 left-1/3 w-72 h-72 bg-pink-500/10 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>
        <div className="absolute bottom-1/4 right-1/3 w-72 h-72 bg-indigo-500/10 rounded-full blur-3xl -z-10 animate-pulse-slow"></div>

      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.4 }}
        className="max-w-md w-full space-y-8 p-8 glass rounded-3xl border border-white/5 shadow-2xl relative"
      >
        <div className="text-center">
          <div className="mx-auto h-12 w-12 rounded-2xl bg-gradient-to-tr from-pink-500 to-indigo-500 flex items-center justify-center text-white shadow-lg mb-4">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="text-3xl font-serif font-bold text-foreground">
            Universe Access
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Only designated friends (Vasu & Mini) can manage this memory cosmos.
          </p>
        </div>

        <form className="mt-8 space-y-6" onSubmit={handleLogin}>
          {error && (
            <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-500 rounded-xl text-sm flex items-center space-x-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            {/* Email Field */}
            <div className="relative">
              <label htmlFor="email-address" className="sr-only">Email address</label>
              <Mail className="absolute left-3.5 top-3.5 h-5 w-5 text-muted-foreground" />
              <input
                id="email-address"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-black/20 hover:bg-black/30 focus:bg-black/40 border border-border/40 focus:border-pink-500/50 rounded-xl text-sm text-foreground placeholder-muted-foreground outline-none transition-all"
                placeholder="Email address"
              />
            </div>

            {/* Password Field */}
            <div className="relative">
              <label htmlFor="password" className="sr-only">Password</label>
              <Lock className="absolute left-3.5 top-3.5 h-5 w-5 text-muted-foreground" />
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-black/20 hover:bg-black/30 focus:bg-black/40 border border-border/40 focus:border-pink-500/50 rounded-xl text-sm text-foreground placeholder-muted-foreground outline-none transition-all"
                placeholder="Password"
              />
            </div>
          </div>

          <div>
            <MagneticButton className="w-full" strength={0.15}>
              <button
                type="submit"
                disabled={loading}
                className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-semibold rounded-xl text-white bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-pink-500 transition-all shadow-lg disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <div className="w-5 h-5 border-t-2 border-white border-r-2 border-r-transparent rounded-full animate-spin"></div>
                ) : (
                  <span className="flex items-center space-x-1.5">
                    <span>Enter Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </span>
                )}
              </button>
            </MagneticButton>
          </div>
        </form>
      </motion.div>
    </div>
    </PageTransition>
  );
}
