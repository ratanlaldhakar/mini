'use client';
import { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface ImageRevealProps {
  children: ReactNode;
  className?: string;
  direction?: 'left' | 'right' | 'bottom' | 'top';
  parallax?: boolean;
  parallaxSpeed?: number;
  delay?: number;
  duration?: number;
}

export default function ImageReveal({
  children,
  className = '',
  delay = 0,
  duration = 0.55,
}: ImageRevealProps) {
  return (
    <motion.div
      className={`overflow-hidden ${className}`}
      initial={{ opacity: 0, scale: 1.03 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
