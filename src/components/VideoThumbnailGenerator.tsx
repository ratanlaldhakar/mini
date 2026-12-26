'use client';

import { useState, useEffect } from 'react';
import { Play, Film, Loader2 } from 'lucide-react';

interface VideoThumbnailGeneratorProps {
  videoUrl: string;
  coverImage?: string | null;
  dbThumbnail?: string | null;
  title?: string;
  className?: string;
  showPlayIcon?: boolean;
  coverMode?: string;
  coverPosition?: { x: number; y: number } | null;
}

export default function VideoThumbnailGenerator({
  videoUrl,
  coverImage,
  dbThumbnail,
  title = 'Video thumbnail',
  className = '',
  showPlayIcon = true,
  coverMode = 'smart_crop',
  coverPosition = { x: 50, y: 50 }
}: VideoThumbnailGeneratorProps) {
  const [thumbSrc, setThumbSrc] = useState<string | null>(dbThumbnail || coverImage || null);
  const [duration, setDuration] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(!dbThumbnail && !coverImage);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    // If we already have a thumbnail source, we only need to fetch the duration
    const video = document.createElement('video');
    video.src = videoUrl;
    video.crossOrigin = 'anonymous';
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const handleLoadedMetadata = () => {
      if (video.duration && !isNaN(video.duration) && video.duration !== Infinity) {
        const mins = Math.floor(video.duration / 60);
        const secs = Math.floor(video.duration % 60);
        setDuration(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
      }
    };

    video.addEventListener('loadedmetadata', handleLoadedMetadata);

    // If no static thumbnail is provided, generate one dynamically
    if (!dbThumbnail && !coverImage) {
      setIsGenerating(true);
      
      const handleSeeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 320;
          canvas.height = video.videoHeight || 180;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            setThumbSrc(dataUrl);
            setIsGenerating(false);
          }
        } catch (err) {
          console.error('Failed to extract video frame for thumbnail:', err);
          setHasError(true);
          setIsGenerating(false);
        }
      };

      video.addEventListener('seeked', handleSeeked);
      
      // Load video metadata, seek to 1 second to capture frame
      video.addEventListener('loadeddata', () => {
        video.currentTime = Math.min(1.5, video.duration / 2 || 1);
      });

      // Handle video load errors gracefully
      video.addEventListener('error', () => {
        setHasError(true);
        setIsGenerating(false);
      });
    }

    return () => {
      video.removeEventListener('loadedmetadata', handleLoadedMetadata);
      video.removeEventListener('seeked', () => {});
      video.removeEventListener('loadeddata', () => {});
      video.removeEventListener('error', () => {});
      // clean up source to avoid leaks
      video.src = '';
      video.load();
    };
  }, [videoUrl, dbThumbnail, coverImage]);

  return (
    <div className={`relative w-full h-full bg-slate-900 overflow-hidden ${className}`}>
      {/* Skeletons/Buffering while loading */}
      {isGenerating && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/40 backdrop-blur-[1px] animate-pulse">
          <Loader2 className="w-5 h-5 text-cyan-500 animate-spin mr-2" />
          <span className="text-[10px] text-cyan-500 font-mono tracking-wider">Generating Preview...</span>
        </div>
      )}

      {/* Render generated thumbnail */}
      {thumbSrc && !hasError ? (
        <img
          src={thumbSrc}
          alt={title}
          style={(() => {
            const mode = coverMode || 'smart_crop';
            const pos = coverPosition || { x: 50, y: 50 };
            if (mode === 'contain') return { objectFit: 'contain', objectPosition: 'center' };
            if (mode === 'fill') return { objectFit: 'cover', objectPosition: 'center' };
            return { objectFit: 'cover', objectPosition: `${pos.x}% ${pos.y}%` };
          })()}
          className="w-full h-full transition-transform duration-500 group-hover:scale-105 select-none"
          loading="lazy"
        />
      ) : (
        // Fallback placeholder if extraction fails
        !isGenerating && (
          <div className="w-full h-full bg-gradient-to-tr from-slate-950 via-slate-900 to-cyan-950/20 flex flex-col items-center justify-center space-y-1.5 p-4">
            <Film className="w-6 h-6 text-cyan-500/40" />
            <span className="text-[9px] text-muted-foreground font-mono text-center truncate w-full">Video Stream</span>
          </div>
        )
      )}

      {/* Premium Glassmorphic Play Icon Overlay */}
      {showPlayIcon && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/15 group-hover:bg-black/30 transition-all duration-300">
          <div className="p-3.5 rounded-full bg-white/20 backdrop-blur-md border border-white/30 text-white shadow-lg group-hover:scale-110 group-hover:bg-white/30 group-hover:border-white/40 transition-all duration-300">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </div>
        </div>
      )}

      {/* Duration badge or Video format badge */}
      {duration && (
        <div className="absolute bottom-2.5 right-2.5 px-2 py-0.5 bg-black/60 border border-white/10 backdrop-blur-md rounded text-[8px] font-mono text-gray-200 tracking-wider">
          {duration}
        </div>
      )}
    </div>
  );
}
