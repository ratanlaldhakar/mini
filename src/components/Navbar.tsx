'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTheme } from './ThemeProvider';
import { supabase } from '@/utils/supabase';
import { motion, AnimatePresence } from 'framer-motion';
import MagneticButton from './MagneticButton';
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
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setIsAdmin(!!session);
    };
    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setIsAdmin(!!session);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Scroll-aware navbar: hide on scroll down, show on scroll up
  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      setScrolled(currentScrollY > 24);

      if (currentScrollY > lastScrollY.current && currentScrollY > 240) {
        setHidden(true);
      } else {
        setHidden(false);
      }
      lastScrollY.current = currentScrollY;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navLinks = [
    { href: '/', label: 'Home', icon: Heart },
    { href: '/memories', label: 'Memories', icon: Camera },
    { href: '/timeline', label: 'Timeline', icon: Calendar },
    { href: '/map', label: 'Map', icon: MapPin },
    { href: '/analytics', label: 'Analytics', icon: BarChart2 },
    { href: '/scrapbook', label: 'Scrapbook', icon: BookOpen },
  ];

  const menuVariants = {
    closed: { opacity: 0, scale: 0.96, y: -14 },
    open: {
      opacity: 1, scale: 1, y: 0,
      transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] }
    },
    exit: {
      opacity: 0, scale: 0.96, y: -12,
      transition: { duration: 0.25, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] }
    }
  };

  const linkVariants = {
    closed: { opacity: 0, x: -14 },
    open: (i: number) => ({
      opacity: 1, x: 0,
      transition: { delay: 0.05 + i * 0.045, duration: 0.35, ease: [0.16, 1, 0.3, 1] as [number, number, number, number] }
    })
  };

  return (
    <>
    <nav
      ref={navRef}
      className={`fixed top-0 left-0 right-0 z-50 w-full px-3 sm:px-6 pt-3 sm:pt-4 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        hidden ? '-translate-y-full' : 'translate-y-0'
      }`}
    >
      <div
        className={`mx-auto max-w-6xl rounded-full px-3 sm:px-4 py-2 flex items-center justify-between transition-all duration-500 ${
          scrolled
            ? 'glass-ultra'
            : 'bg-white/55 dark:bg-[#0b1729]/50 backdrop-blur-xl border border-white/80 dark:border-sky-200/12 shadow-[0_10px_35px_-18px_rgba(14,116,178,0.18)]'
        }`}
      >
        {/* Brand Logo */}
        <MagneticButton strength={0.12}>
          <Link href="/" className="flex items-center gap-2.5 pl-1 pr-2 group">
            <div className="relative flex items-center justify-center w-8 h-8 rounded-full bg-gradient-to-br from-sky-400 via-cyan-400 to-sky-600 text-white shadow-[0_6px_18px_-4px_rgba(14,165,233,0.55)] group-hover:scale-105 transition-transform duration-300">
              <Heart className="w-3.5 h-3.5 fill-current" />
            </div>
            <span className="font-serif text-lg sm:text-[19px] font-semibold tracking-tight text-slate-900 dark:text-sky-50 whitespace-nowrap">
              Vasu <span className="text-sky-500 dark:text-sky-300 font-normal">&amp;</span> Mini
            </span>
          </Link>
        </MagneticButton>

        {/* Desktop Navigation Links */}
        <div className="hidden lg:flex items-center gap-0.5 p-1 rounded-full bg-sky-50/70 dark:bg-white/[0.04] border border-white/70 dark:border-white/[0.06]">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            const Icon = link.icon;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[13px] font-medium transition-colors duration-300 ${
                  isActive
                    ? 'text-sky-700 dark:text-sky-200'
                    : 'text-slate-600 hover:text-slate-900 dark:text-sky-100/65 dark:hover:text-sky-50'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-pill"
                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-white dark:bg-sky-400/15 shadow-[0_4px_14px_-4px_rgba(14,116,178,0.18)] border border-sky-100/90 dark:border-sky-300/20"
                  />
                )}
                <Icon className={`relative z-10 w-3.5 h-3.5 ${isActive ? 'text-sky-500 dark:text-sky-300' : 'opacity-65'}`} />
                <span className="relative z-10">{link.label}</span>
              </Link>
            );
          })}
        </div>

        {/* Tablet Navigation Links (md only) */}
        <div className="hidden md:flex lg:hidden items-center gap-0.5">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`px-2.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-white dark:bg-sky-400/15 text-sky-700 dark:text-sky-200 shadow-sm'
                    : 'text-slate-600 dark:text-sky-100/65 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>

        {/* Utility / Admin Actions */}
        <div className="hidden md:flex items-center gap-1.5 pr-0.5">
          <MagneticButton strength={0.22}>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-full text-slate-600 hover:text-sky-600 dark:text-sky-200/80 dark:hover:text-sky-100 hover:bg-white/80 dark:hover:bg-white/10 transition-all duration-300 cursor-pointer"
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Switch to Ice Light Mode' : 'Switch to Arctic Night Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-sky-600" />}
            </button>
          </MagneticButton>

          {isAdmin ? (
            <MagneticButton strength={0.15}>
              <Link
                href="/admin"
                className="btn-ice-primary flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin</span>
              </Link>
            </MagneticButton>
          ) : (
            <MagneticButton strength={0.15}>
              <Link
                href="/login"
                className="btn-ice-secondary flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium"
              >
                <Lock className="w-3.5 h-3.5 text-sky-500 dark:text-sky-300" />
                <span>Login</span>
              </Link>
            </MagneticButton>
          )}
        </div>

        {/* Mobile Menu Button & Theme Switcher */}
        <div className="flex md:hidden items-center gap-1.5">
          <button
            onClick={toggleTheme}
            className="p-2 rounded-full text-slate-600 dark:text-sky-200 hover:bg-white/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-300" /> : <Moon className="w-4 h-4 text-sky-600" />}
          </button>

          <button
            onClick={() => setIsOpen(!isOpen)}
            className="p-2 rounded-full text-slate-700 dark:text-sky-100 bg-white/70 dark:bg-white/10 border border-white/80 dark:border-white/10 transition-colors cursor-pointer"
            aria-label="Toggle navigation menu"
          >
            <AnimatePresence mode="wait">
              {isOpen ? (
                <motion.div key="close" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.18 }}>
                  <X className="w-4 h-4" />
                </motion.div>
              ) : (
                <motion.div key="menu" initial={{ rotate: 90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: -90, opacity: 0 }} transition={{ duration: 0.18 }}>
                  <Menu className="w-4 h-4" />
                </motion.div>
              )}
            </AnimatePresence>
          </button>
        </div>
      </div>

      {/* Mobile Frosted Menu */}
      <AnimatePresence>
        {isOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="fixed inset-0 bg-sky-950/20 dark:bg-black/50 backdrop-blur-md md:hidden"
              style={{ top: 0, zIndex: -1 }}
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              variants={menuVariants}
              initial="closed"
              animate="open"
              exit="exit"
              className="mx-auto mt-3 max-w-md p-3 glass-ultra rounded-3xl flex flex-col space-y-1 md:hidden"
            >
              {navLinks.map((link, i) => {
                const isActive = pathname === link.href;
                const Icon = link.icon;
                return (
                  <motion.div
                    key={link.href}
                    variants={linkVariants}
                    initial="closed"
                    animate="open"
                    custom={i}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setIsOpen(false)}
                      className={`flex items-center space-x-3 px-4 py-3 rounded-2xl text-[15px] font-medium transition-all duration-300 ${
                        isActive
                          ? 'bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200 border border-sky-200/70 dark:border-sky-300/20'
                          : 'text-slate-700 dark:text-sky-100/80 hover:bg-white/60 dark:hover:bg-white/5'
                      }`}
                    >
                      <Icon className={`w-4 h-4 ${isActive ? 'text-sky-500 dark:text-sky-300' : 'text-slate-400 dark:text-sky-200/50'}`} />
                      <span>{link.label}</span>
                      {isActive && (
                        <div className="ml-auto w-1.5 h-1.5 rounded-full bg-sky-500 dark:bg-sky-300" />
                      )}
                    </Link>
                  </motion.div>
                );
              })}

              <motion.div
                variants={linkVariants}
                initial="closed"
                animate="open"
                custom={navLinks.length}
                className="pt-2 mt-1 border-t border-sky-100 dark:border-white/10"
              >
                {isAdmin ? (
                  <Link
                    href="/admin"
                    onClick={() => setIsOpen(false)}
                    className="btn-ice-primary flex items-center justify-center space-x-2 py-3 rounded-2xl text-sm font-semibold"
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>Admin Panel</span>
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    onClick={() => setIsOpen(false)}
                    className="btn-ice-secondary flex items-center justify-center space-x-2 py-3 rounded-2xl text-sm font-medium"
                  >
                    <Lock className="w-4 h-4 text-sky-500 dark:text-sky-300" />
                    <span>Login</span>
                  </Link>
                )}
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </nav>

    {/* Native iOS-style Floating Bottom Tab Bar (Mobile Only) */}
    <div className="fixed bottom-3 left-3 right-3 z-40 md:hidden flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-sm glass-ultra rounded-full px-2 py-1.5 flex items-center justify-around">
        {[
          { href: '/', label: 'Home', icon: Heart },
          { href: '/memories', label: 'Gallery', icon: Camera },
          { href: '/timeline', label: 'Timeline', icon: Calendar },
          { href: '/map', label: 'Map', icon: MapPin },
          { href: '/scrapbook', label: 'Book', icon: BookOpen },
        ].map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-3 py-1.5 rounded-full transition-colors ${
                isActive
                  ? 'text-sky-600 dark:text-sky-300'
                  : 'text-slate-500 dark:text-sky-100/60'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="mobile-tab-active"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-sky-500/12 dark:bg-sky-400/15"
                />
              )}
              <Icon className={`relative z-10 w-4 h-4 ${isActive ? 'fill-sky-500/15' : ''}`} />
              <span className="relative z-10 text-[9.5px] font-medium tracking-tight">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
    </>
  );
}
