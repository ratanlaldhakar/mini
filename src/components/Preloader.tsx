'use client';
import { useEffect, useRef, useState } from 'react';

export default function Preloader() {
  const [show, setShow] = useState(true);
  const [progress, setProgress] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const leftCurtainRef = useRef<HTMLDivElement>(null);
  const rightCurtainRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Skip if already visited this session
    if (sessionStorage.getItem('preloader_shown')) {
      setShow(false);
      return;
    }

    const gsapModule = require('gsap');
    const gsap = gsapModule.default || gsapModule;

    // Prevent scroll during preloader
    document.body.style.overflow = 'hidden';

    // Animate progress counter
    const progressTween = { value: 0 };
    gsap.to(progressTween, {
      value: 100,
      duration: 1.5,
      ease: 'power2.inOut',
      onUpdate: () => setProgress(Math.round(progressTween.value)),
    });

    // Main timeline
    const tl = gsap.timeline({
      delay: 0.15,
      onComplete: () => {
        sessionStorage.setItem('preloader_shown', 'true');
        document.body.style.overflow = '';
        setShow(false);
      },
    });

    // Gentle editorial reveal for "Vasu & Mini"
    if (textRef.current) {
      const chars = textRef.current.querySelectorAll('.preloader-char');
      tl.fromTo(
        chars,
        { opacity: 0, y: 28, filter: 'blur(8px)' },
        { opacity: 1, y: 0, filter: 'blur(0px)', stagger: 0.035, duration: 0.65, ease: 'power3.out' },
        0.15
      );
    }

    tl.to(counterRef.current, { opacity: 0, y: -8, duration: 0.35, ease: 'power2.in' }, 1.55);

    // Frosted curtain open
    if (leftCurtainRef.current && rightCurtainRef.current) {
      tl.to(leftCurtainRef.current, { xPercent: -100, duration: 0.85, ease: 'power4.inOut' }, 1.7);
      tl.to(rightCurtainRef.current, { xPercent: 100, duration: 0.85, ease: 'power4.inOut' }, '<');
    }

    return () => {
      tl.kill();
      document.body.style.overflow = '';
    };
  }, []);

  if (!show) return null;

  const brandText = 'Vasu & Mini';

  return (
    <div ref={containerRef} className="fixed inset-0 z-[10000] flex items-center justify-center">
      {/* Left frosted ice curtain */}
      <div
        ref={leftCurtainRef}
        className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-br from-[#f8fcff] via-[#ebf6ff] to-[#dff0ff] dark:from-[#060e1c] dark:via-[#0a182d] dark:to-[#0d2038]"
        style={{ zIndex: 2 }}
      />
      {/* Right frosted ice curtain */}
      <div
        ref={rightCurtainRef}
        className="absolute inset-y-0 right-0 w-1/2 bg-gradient-to-bl from-[#f8fcff] via-[#e9f5ff] to-[#dcf0ff] dark:from-[#060e1c] dark:via-[#0a182d] dark:to-[#0d2038]"
        style={{ zIndex: 2 }}
      />

      {/* Soft aurora glow */}
      <div
        ref={counterRef}
        className="relative z-[3] flex flex-col items-center text-center px-6"
      >
        <div className="absolute -inset-24 rounded-full bg-[radial-gradient(circle,rgba(56,189,248,0.22),transparent_65%)] blur-2xl pointer-events-none" />

        <span className="relative text-[10px] font-medium uppercase tracking-[0.35em] text-sky-600/80 dark:text-sky-300/80 mb-4">
          Memory Universe
        </span>

        <div ref={textRef} className="relative flex items-center justify-center gap-0.5">
          {brandText.split('').map((char, i) => (
            <span
              key={i}
              className="preloader-char inline-block text-5xl sm:text-7xl md:text-8xl font-serif font-semibold tracking-tight text-slate-900 dark:text-sky-50"
            >
              {char === ' ' ? '\u00A0' : char}
            </span>
          ))}
        </div>

        <div className="relative mt-8 w-44 h-[2px] bg-sky-200/70 dark:bg-sky-400/15 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-sky-400 via-cyan-400 to-sky-500 rounded-full transition-all duration-100"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="relative mt-3 text-sky-600/70 dark:text-sky-300/70 font-mono text-[11px] tracking-[0.2em]">
          {progress}%
        </div>
      </div>
    </div>
  );
}
