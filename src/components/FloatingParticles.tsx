'use client';

interface FloatingParticlesProps {
  count?: number;
  color?: string;
  maxSize?: number;
  speed?: number;
  className?: string;
  mouseReact?: boolean;
}

/**
 * Zero-CPU CSS ambient ice-blue orbs for silky 60–120fps performance on mobile & desktop.
 */
export default function FloatingParticles({ className = '' }: FloatingParticlesProps) {
  return (
    <div
      aria-hidden="true"
      className={`absolute inset-0 w-full h-full overflow-hidden pointer-events-none ${className}`}
    >
      <div className="absolute -top-24 -left-24 w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-sky-200/35 dark:bg-sky-500/10 blur-3xl" />
      <div className="absolute top-1/3 -right-28 w-72 h-72 sm:w-[28rem] sm:h-[28rem] rounded-full bg-cyan-200/30 dark:bg-cyan-500/8 blur-3xl" />
      <div className="absolute bottom-1/4 left-1/4 w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-blue-100/40 dark:bg-indigo-500/8 blur-3xl" />
    </div>
  );
}
