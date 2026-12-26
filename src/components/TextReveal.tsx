'use client';
import { ReactNode } from 'react';
import { motion } from 'framer-motion';

interface TextRevealProps {
  children: ReactNode;
  className?: string;
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'div';
  animation?: 'fade-up' | 'char-reveal' | 'word-reveal' | 'slide-up' | 'blur-in';
  delay?: number;
  duration?: number;
  stagger?: number;
  scrollTrigger?: boolean;
  once?: boolean;
}

export default function TextReveal({
  children,
  className = '',
  as = 'div',
  delay = 0,
  duration = 0.55,
  scrollTrigger = true,
  once = true,
}: TextRevealProps) {
  const MotionTag = motion[as] || motion.div;

  if (!scrollTrigger) {
    return (
      <MotionTag
        className={className}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
      >
        {children}
      </MotionTag>
    );
  }

  return (
    <MotionTag
      className={className}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once, amount: 'some' }}
      transition={{ duration, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </MotionTag>
  );
}
