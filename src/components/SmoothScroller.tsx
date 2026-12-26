'use client';
import { useEffect, useRef, createContext, useContext, ReactNode } from 'react';
import Lenis from 'lenis';

interface SmoothScrollerContextType {
  lenis: Lenis | null;
}

const SmoothScrollerContext = createContext<SmoothScrollerContextType>({ lenis: null });
export const useSmoothScroll = () => useContext(SmoothScrollerContext);

export default function SmoothScroller({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    // Use native silky 120fps scrolling on touch/mobile devices or reduced-motion users
    const isTouchDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    if (isTouchDevice) return;

    const lenis = new Lenis({
      duration: 0.9,
      easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
    });

    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  return (
    <SmoothScrollerContext.Provider value={{ lenis: lenisRef.current }}>
      {children}
    </SmoothScrollerContext.Provider>
  );
}
