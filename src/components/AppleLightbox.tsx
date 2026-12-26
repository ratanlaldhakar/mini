'use client';

import { useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  X, ChevronLeft, ChevronRight, Calendar, MapPin, Tag, Play, Music, Volume2, VolumeX 
} from 'lucide-react';
import PremiumVideoPlayer from './PremiumVideoPlayer';

interface Category {
  id: string;
  name: string;
  color: string;
}

interface Location {
  id: string;
  name: string;
}

interface TagType {
  id: string;
  name: string;
}

interface Memory {
  id: string;
  title: string;
  description: string;
  date: string;
  cover_image: string | null;
  favorite_flag: boolean;
  category: Category | null;
  location: Location | null;
  tags: TagType[];
}

interface MediaItem {
  type: 'image' | 'video';
  path: string;
}

interface AppleLightboxProps {
  memory: Memory | null;
  mediaList: MediaItem[];
  activeMediaIndex: number;
  onClose: () => void;
  onPrevMedia: () => void;
  onNextMedia: () => void;
  onSelectMediaIndex: (index: number) => void;
  isMuted?: boolean;
  onToggleMute?: () => void;
  soundtrackActive?: boolean;
}

const swipeConfidenceThreshold = 10000;
const swipePower = (offset: number, velocity: number) => {
  return Math.abs(offset) * velocity;
};

export default function AppleLightbox({
  memory,
  mediaList,
  activeMediaIndex,
  onClose,
  onPrevMedia,
  onNextMedia,
  onSelectMediaIndex,
  isMuted = false,
  onToggleMute,
  soundtrackActive = false
}: AppleLightboxProps) {

  // Keyboard navigation
  useEffect(() => {
    if (!memory) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') onPrevMedia();
      if (e.key === 'ArrowRight') onNextMedia();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [memory, onPrevMedia, onNextMedia, onClose]);

  // Autoplay or trigger soundtrack playback when lightbox is opened
  useEffect(() => {
    if (memory && soundtrackActive) {
      if (!isMuted) {
        window.dispatchEvent(new CustomEvent('unmute-ambient-sound'));
        window.dispatchEvent(new CustomEvent('play-ambient-sound'));
      } else {
        window.dispatchEvent(new CustomEvent('mute-ambient-sound'));
      }
    }
  }, [memory, soundtrackActive, isMuted]);

  if (!memory) return null;

  const currentMedia = mediaList[activeMediaIndex];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#eaf5ff]/85 dark:bg-[#040a15]/92 backdrop-blur-2xl overflow-y-auto"
        onClick={onClose}
      >
        {/* Fullscreen Close Trigger for Outer Space Click */}
        <div className="absolute top-6 right-6 z-50 flex items-center gap-2.5">
          {/* Sound controller in lightbox */}
          {onToggleMute && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (isMuted) {
                  window.dispatchEvent(new CustomEvent('unmute-ambient-sound'));
                  window.dispatchEvent(new CustomEvent('play-ambient-sound'));
                } else {
                  window.dispatchEvent(new CustomEvent('mute-ambient-sound'));
                }
                onToggleMute();
              }}
              className={`glass-pill p-2.5 rounded-full transition-all cursor-pointer ${
                soundtrackActive && !isMuted
                  ? 'text-sky-600 dark:text-sky-300 ring-1 ring-sky-300/70 dark:ring-sky-400/35'
                  : 'text-slate-500 dark:text-sky-200/70 hover:text-slate-900 dark:hover:text-white'
              }`}
              title={isMuted ? 'Play Memory Soundtrack' : 'Mute Soundtrack'}
            >
              {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
            </button>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="glass-pill p-2.5 text-slate-800 dark:text-sky-50 rounded-full hover:scale-105 transition-all cursor-pointer"
            aria-label="Close Lightbox"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Window Wrapper */}
        <motion.div
          initial={{ scale: 0.96, y: 14 }}
          animate={{ scale: 1, y: 0 }}
          exit={{ scale: 0.96, y: 14 }}
          transition={{ type: 'spring', damping: 26, stiffness: 220 }}
          className="w-full max-w-5xl glass-ultra rounded-[2rem] overflow-hidden flex flex-col md:flex-row relative z-10"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Left Side: Photo/Video Viewer Frame */}
          <div className="flex-1 bg-sky-50/50 dark:bg-[#050c18]/55 min-h-[300px] sm:min-h-[450px] md:min-h-[600px] flex items-center justify-center relative group select-none overflow-hidden">
            {mediaList.length > 0 && currentMedia ? (
              <motion.div
                key={activeMediaIndex}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.5}
                onDragEnd={(e, { offset, velocity }) => {
                  const swipe = swipePower(offset.x, velocity.x);
                  if (swipe < -swipeConfidenceThreshold) {
                    onNextMedia();
                  } else if (swipe > swipeConfidenceThreshold) {
                    onPrevMedia();
                  }
                }}
                className={`w-full h-full flex items-center justify-center absolute inset-0 p-4 sm:p-8 ${
                  currentMedia.type === 'image' ? 'cursor-grab active:cursor-grabbing' : ''
                }`}
              >
                {currentMedia.type === 'image' ? (
                  <motion.img
                    layoutId={activeMediaIndex === 0 ? `img-${memory.id}` : undefined}
                    src={currentMedia.path}
                    alt={memory.title}
                    className="max-w-full max-h-full object-contain pointer-events-none rounded-xl shadow-lg"
                    style={{ willChange: 'transform' }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center pointer-events-auto">
                    <PremiumVideoPlayer
                      src={currentMedia.path}
                      thumbnail={memory.cover_image}
                      className="max-w-full max-h-full rounded-xl shadow-lg relative z-20"
                    />
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="text-center text-gray-500 flex flex-col items-center gap-2">
                <Music className="w-12 h-12 text-cyan-500/20" />
                <span className="text-xs">No media files attached</span>
              </div>
            )}

            {/* Desktop Overlay Pagination Buttons */}
            {mediaList.length > 1 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onPrevMedia();
                  }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 p-3 dark:bg-black/55 bg-white/80 dark:hover:bg-cyan-500 hover:bg-cyan-500 dark:text-white text-slate-800 rounded-full transition-all border dark:border-white/5 border-slate-200/50 opacity-0 group-hover:opacity-100 hidden md:block shadow-md"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onNextMedia();
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 p-3 dark:bg-black/55 bg-white/80 dark:hover:bg-cyan-500 hover:bg-cyan-500 dark:text-white text-slate-800 rounded-full transition-all border dark:border-white/5 border-slate-200/50 opacity-0 group-hover:opacity-100 hidden md:block shadow-md"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                {/* Dot Pagination Indicator */}
                <div className="absolute bottom-6 left-1/2 -translate-x-1/2 px-4 py-1.5 dark:bg-black/70 bg-white/80 dark:border-white/10 border-slate-200/80 backdrop-blur-md rounded-full text-[10px] dark:text-gray-300 text-slate-700 font-mono tracking-widest shadow-sm">
                  {activeMediaIndex + 1} / {mediaList.length}
                </div>
              </>
            )}
          </div>

          {/* Right Side: Elegant Apple-style Metadata Panel */}
          <div className="w-full md:w-[360px] p-6 sm:p-8 flex flex-col justify-between border-t md:border-t-0 md:border-l border-sky-100/90 dark:border-white/10 bg-white/65 dark:bg-[#091526]/70 backdrop-blur-xl">
            <div className="space-y-6">
              {/* Category, Date & Location Headers */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sky-100/90 dark:border-white/10 pb-4">
                {memory.category && (
                  <span
                    className="text-[10px] font-semibold px-3 py-1 rounded-full text-white tracking-wide shadow-sm"
                    style={{ backgroundColor: memory.category.color }}
                  >
                    {memory.category.name}
                  </span>
                )}
                
                <span className="text-[11px] text-sky-600 dark:text-sky-300 font-medium tabular-nums flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1.5" />
                  {memory.date}
                </span>
              </div>

              {/* Title & Description */}
              <div className="space-y-3">
                <h3 className="text-xl sm:text-2xl font-serif font-semibold text-slate-900 dark:text-sky-50 tracking-tight leading-snug">
                  {memory.title}
                </h3>

                {memory.location && (
                  <div className="glass-pill inline-flex items-center text-xs text-slate-600 dark:text-sky-100/80 font-medium px-3 py-1 rounded-full">
                    <MapPin className="w-3.5 h-3.5 text-sky-500 dark:text-sky-300 mr-1.5" />
                    <span>{memory.location.name}</span>
                  </div>
                )}

                <p className="text-xs sm:text-sm text-slate-600 dark:text-sky-100/80 leading-relaxed font-light whitespace-pre-wrap max-h-[260px] overflow-y-auto pr-1 scrollbar-thin">
                  {memory.description || 'A beautiful chapter in our friendship saga.'}
                </p>
              </div>

              {/* Tags panel */}
              {memory.tags && memory.tags.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="text-[10px] uppercase font-semibold tracking-[0.2em] text-slate-400 dark:text-sky-200/50 block">Milestones</span>
                  <div className="flex flex-wrap gap-1.5">
                    {memory.tags.map((tag) => (
                      <span
                        key={tag.id}
                        className="glass-pill text-[10px] px-2.5 py-1 rounded-full text-slate-700 dark:text-sky-100 flex items-center gap-1"
                      >
                        <Tag className="w-3 h-3 text-sky-500 dark:text-sky-300" />
                        <span>{tag.name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Thumbnail selector panel if multiple attachments are present */}
            {mediaList.length > 1 && (
              <div className="mt-8 pt-4 border-t dark:border-white/10 border-slate-200">
                <span className="text-[10px] uppercase font-bold tracking-widest dark:text-gray-500 text-slate-400 block mb-2.5">Gallery Files</span>
                <div className="flex gap-2 overflow-x-auto pb-1 max-w-[320px] scrollbar-thin">
                  {mediaList.map((media, idx) => (
                    <button
                      key={idx}
                      onClick={() => onSelectMediaIndex(idx)}
                      className={`relative w-12 h-12 rounded-xl border overflow-hidden flex-shrink-0 transition-all ${
                        idx === activeMediaIndex 
                          ? 'border-cyan-500 dark:border-cyan-400 scale-95 shadow-md shadow-cyan-400/10' 
                          : 'dark:border-white/5 border-slate-200/80 opacity-60 hover:opacity-100 hover:scale-[1.02]'
                      }`}
                    >
                      {media.type === 'image' ? (
                        <img src={media.path} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-slate-900 flex items-center justify-center">
                          <Play className="w-4 h-4 text-white" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
