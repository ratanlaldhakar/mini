'use client';
import { useEffect, useRef, ReactNode } from 'react';

interface ParallaxSectionProps {
  children: ReactNode;
  className?: string;
  speed?: number;
  direction?: 'vertical' | 'horizontal';
}

export default function ParallaxSection({
  children,
  className = '',
  speed = 0.3,
  direction = 'vertical',
}: ParallaxSectionProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ref.current) return;

    const gsapModule = require('gsap');
    const gsap = gsapModule.default || gsapModule;
    const { ScrollTrigger } = require('gsap/ScrollTrigger');
    gsap.registerPlugin(ScrollTrigger);

    const prop = direction === 'vertical' ? 'yPercent' : 'xPercent';
    
    gsap.to(ref.current, {
      [prop]: speed * 100,
      ease: 'none',
      scrollTrigger: {
        trigger: ref.current,
        start: 'top bottom',
        end: 'bottom top',
        scrub: true,
      },
    });

    return () => {
      ScrollTrigger.getAll().forEach((t: any) => {
        if (t.trigger === ref.current) t.kill();
      });
    };
  }, [speed, direction]);

  return (
    <div ref={ref} className={className} style={{ willChange: 'transform' }}>
      {children}
    </div>
  );
}
