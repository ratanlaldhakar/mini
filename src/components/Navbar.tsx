'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from './ThemeProvider';
import { supabase } from '@/utils/supabase';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Heart, Menu, X, Sun, Moon, Lock, LayoutDashboard,
  Camera, Calendar, MapPin, BarChart2, BookOpen
} from 'lucide-react';

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);
  const pushedMenuHistory = useRef(false);
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsAdmin(!!session);
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAdmin(!!session);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handleScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (!isOpen) {
        setHidden(y > lastScrollY.current && y > 260);
      }
      lastScrollY.current = y;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [isOpen]);

  // Close mobile menu on route change
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Lock background scroll & support browser Back button while full-screen mobile menu is open
  useEffect(() => {
    if (!isOpen) {
      if (pushedMenuHistory.current) {
        pushedMenuHistory.current = false;
      }
      return;
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    window.history.pushState({ mobileMenuOpen: true }, '');
    pushedMenuHistory.current = true;

    const handlePopState = () => {
      pushedMenuHistory.current = false;
      setIsOpen(false);
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('popstate', handlePopState);
    };
  }, [isOpen]);

  const closeMenu = () => {
    if (pushedMenuHistory.current && window.history.state?.mobileMenuOpen) {
      pushedMenuHistory.current = false;
      window.history.back();
    } else {
      setIsOpen(false);
    }
  };

  const navLinks = [
    { href: '/', label: 'Home', icon: Heart },
    { href: '/memories', label: 'Memories', icon: Camera },
    { href: '/timeline', label: 'Timeline', icon: Calendar },
    { href: '/map', label: 'Map', icon: MapPin },
    { href: '/analytics', label: 'Analytics', icon: BarChart2 },
    { href: '/scrapbook', label: 'Scrapbook', icon: BookOpen },
  ];

  const isHome = pathname === '/';

  return (
    <>
      <nav
        className={`fixed top-0 left-0 right-0 z-50 w-full px-3 sm:px-6 pt-3 transition-transform duration-300 ${
          hidden ? '-translate-y-full' : 'translate-y-0'
        }`}
      >
        <div
          className={`mx-auto max-w-6xl rounded-full px-3 sm:px-4 py-2 flex items-center justify-between transition-all duration-300 ${
            scrolled || !isHome
              ? 'bg-white/68 dark:bg-[#131211]/62 backdrop-blur-xl backdrop-saturate-150 border border-white/70 dark:border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.85),0_10px_30px_-14px_rgba(28,25,23,0.22)] md:bg-card/94 md:border-black/[0.06] md:dark:border-white/[0.1] md:shadow-[0_8px_28px_-14px_rgba(28,25,23,0.16)]'
              : 'bg-white/62 dark:bg-[#131211]/58 backdrop-blur-xl backdrop-saturate-150 border border-white/65 dark:border-white/18 shadow-[inset_0_1px_0_rgba(255,255,255,0.82),0_10px_28px_-12px_rgba(28,25,23,0.24)] md:bg-card/92 md:border-black/[0.06] md:dark:border-white/[0.1] md:shadow-[0_6px_22px_-12px_rgba(28,25,23,0.2)]'
          }`}
        >
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 pl-1 pr-2 min-h-[40px] group">
            <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[var(--sky)] text-[#0E2433] transition-transform duration-200 group-hover:scale-105">
              <Heart className="w-3.5 h-3.5 fill-current" />
            </span>
            <span className="font-serif text-lg font-medium tracking-tight text-foreground whitespace-nowrap">
              Vasu &amp; Mini
            </span>
          </Link>

          {/* Desktop Links (unchanged) */}
          <div className="hidden lg:flex items-center gap-0.5 p-1 rounded-full bg-muted/60">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'text-[var(--deep-blue)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                      className="absolute inset-0 rounded-full bg-[var(--ice)]"
                    />
                  )}
                  <Icon className="relative z-10 w-3.5 h-3.5 opacity-75" />
                  <span className="relative z-10">{link.label}</span>
                </Link>
              );
            })}
          </div>

          {/* Tablet Links (md only, unchanged) */}
          <div className="hidden md:flex lg:hidden items-center gap-0.5">
            {navLinks.map((link) => {
              const isActive =
                link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* Desktop Utility (unchanged) */}
          <div className="hidden md:flex items-center gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isAdmin ? (
              <Link
                href="/admin"
                className="album-btn-primary inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full text-xs font-medium"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="album-btn-secondary inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full text-xs font-medium"
              >
                <Lock className="w-3.5 h-3.5 text-muted-foreground" />
                <span>Sign in</span>
              </Link>
            )}
          </div>

          {/* Mobile Utility */}
          <div className="flex md:hidden items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-foreground hover:bg-muted transition-colors cursor-pointer"
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => setIsOpen(true)}
              className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-foreground hover:bg-muted transition-colors cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </nav>

      {/* PREMIUM FULL-SCREEN MOBILE MENU (Solid opaque background, mobile only) */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="mobile-fullscreen-menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="fixed inset-0 z-[100] md:hidden bg-[#FAF9F7] dark:bg-[#131211] flex flex-col justify-between px-6 pt-5 pb-8 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation menu"
          >
            {/* Top row inside menu */}
            <div className="flex items-center justify-between">
              <Link
                href="/"
                onClick={closeMenu}
                className="flex items-center gap-2.5 min-h-[44px]"
              >
                <span className="flex items-center justify-center w-8 h-8 rounded-full bg-[var(--sky)] text-[#0E2433]">
                  <Heart className="w-3.5 h-3.5 fill-current" />
                </span>
                <span className="font-serif text-lg font-medium tracking-tight text-foreground">
                  Vasu &amp; Mini
                </span>
              </Link>

              <button
                type="button"
                onClick={closeMenu}
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-muted text-foreground hover:opacity-80 transition-opacity cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Large Fraunces staggered links */}
            <nav className="flex flex-col gap-1.5 my-auto py-8">
              {navLinks.map((link, i) => {
                const isActive =
                  link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
                const Icon = link.icon;
                return (
                  <motion.div
                    key={link.href}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.35,
                      delay: 0.05 + i * 0.045,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <Link
                      href={link.href}
                      onClick={closeMenu}
                      className={`flex items-center gap-4 px-4 py-3 rounded-2xl transition-colors ${
                        isActive
                          ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                          : 'text-foreground hover:bg-muted/70'
                      }`}
                    >
                      <Icon
                        className={`w-5 h-5 shrink-0 ${
                          isActive ? 'text-[var(--deep-blue)]' : 'text-muted-foreground'
                        }`}
                      />
                      <span className="font-serif text-[2rem] leading-tight font-medium tracking-tight">
                        {link.label}
                      </span>
                    </Link>
                  </motion.div>
                );
              })}
            </nav>

            {/* Bottom action: Admin / Sign in */}
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.34, ease: [0.22, 1, 0.36, 1] }}
              className="pt-5 border-t border-border"
            >
              {isAdmin ? (
                <Link
                  href="/admin"
                  onClick={closeMenu}
                  className="album-btn-primary w-full min-h-[52px] rounded-full text-sm font-medium flex items-center justify-center gap-2"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>Admin Panel</span>
                </Link>
              ) : (
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className="album-btn-primary w-full min-h-[52px] rounded-full text-sm font-medium flex items-center justify-center gap-2"
                >
                  <Lock className="w-4 h-4" />
                  <span>Sign in</span>
                </Link>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
