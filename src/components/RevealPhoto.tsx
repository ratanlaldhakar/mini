'use client';

import { useRef } from 'react';
import Image from 'next/image';
import { motion, useScroll, useTransform, useReducedMotion } from 'framer-motion';

interface RevealPhotoProps {
  src: string;
  alt: string;
  aspectClass?: string;
  objectPosition?: string;
  objectFit?: 'cover' | 'contain';
  sizes?: string;
  priority?: boolean;
  parallax?: boolean;
  className?: string;
}

/**
 * GPU-only editorial photo reveal (clip-path + opacity + transform).
 * Respects prefers-reduced-motion automatically.
 */
export default function RevealPhoto({
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  objectPosition = '50% 20%',
  objectFit = 'cover',
  sizes = '(max-width: 768px) 100vw, 60vw',
  priority = false,
  parallax = false,
  className = '',
}: RevealPhotoProps) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const y = useTransform(scrollYProgress, [0, 1], parallax && !prefersReduced ? ['-4%', '4%'] : ['0%', '0%']);

  return (
    <motion.div
      ref={ref}
      initial={prefersReduced ? false : { opacity: 0.35, clipPath: 'inset(6% 0% 0% 0% round 20px)' }}
      whileInView={{ opacity: 1, clipPath: 'inset(0% 0% 0% 0% round 20px)' }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
      className={`relative w-full overflow-hidden rounded-2xl bg-muted ${aspectClass} ${className}`}
    >
      <motion.div
        style={{ y }}
        className={`relative w-full ${parallax && !prefersReduced ? 'h-[112%] -top-[6%]' : 'h-full'}`}
      >
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          priority={priority}
          loading={priority ? undefined : 'lazy'}
          sizes={sizes}
          style={{ objectFit, objectPosition }}
          className="transition-transform duration-700 group-hover:scale-[1.03]"
        />
      </motion.div>
    </motion.div>
  );
}
