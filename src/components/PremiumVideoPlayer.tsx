'use client';

import { useState, useRef, useEffect, MouseEvent } from 'react';
import { 
  Play, Pause, Volume2, VolumeX, Maximize, Minimize, 
  RotateCcw, Loader2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface PremiumVideoPlayerProps {
  src: string;
  thumbnail?: string | null;
  className?: string;
  autoPlay?: boolean;
}

export default function PremiumVideoPlayer({
  src,
  thumbnail,
  className = '',
  autoPlay = true
}: PremiumVideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isBuffering, setIsBuffering] = useState(false);
  const [hasEnded, setHasEnded] = useState(false);

  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Auto-play trigger or initial setup
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (autoPlay) {
      video.play()
        .then(() => setIsPlaying(true))
        .catch((err) => {
          console.log('Autoplay was prevented, waiting for user interaction:', err);
          setIsPlaying(false);
        });
    }
  }, [src, autoPlay]);

  // Set up progress timer and event listeners
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handlePlay = () => {
      setIsPlaying(true);
      setHasEnded(false);
    };
    const handlePause = () => setIsPlaying(false);
    const handleTimeUpdate = () => setCurrentTime(video.currentTime);
    const handleDurationChange = () => setDuration(video.duration);
    const handleLoadStart = () => setIsLoading(true);
    const handleCanPlay = () => setIsLoading(false);
    const handleWaiting = () => setIsBuffering(true);
    const handlePlaying = () => {
      setIsBuffering(false);
      setIsLoading(false);
    };
    const handleEnded = () => {
      setIsPlaying(false);
      setHasEnded(true);
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('durationchange', handleDurationChange);
    video.addEventListener('loadstart', handleLoadStart);
    video.addEventListener('canplay', handleCanPlay);
    video.addEventListener('waiting', handleWaiting);
    video.addEventListener('playing', handlePlaying);
    video.addEventListener('ended', handleEnded);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('durationchange', handleDurationChange);
      video.removeEventListener('loadstart', handleLoadStart);
      video.removeEventListener('canplay', handleCanPlay);
      video.removeEventListener('waiting', handleWaiting);
      video.removeEventListener('playing', handlePlaying);
      video.removeEventListener('ended', handleEnded);
    };
  }, [src]);

  // Mouse idle visibility handler
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, 3000);
  };

  useEffect(() => {
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying]);

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
    } else {
      if (hasEnded) {
        video.currentTime = 0;
        setHasEnded(false);
      }
      video.play().catch(err => console.log(err));
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const time = parseFloat(e.target.value);
    video.currentTime = time;
    setCurrentTime(time);
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const video = videoRef.current;
    if (!video) return;
    const val = parseFloat(e.target.value);
    setVolume(val);
    video.volume = val;
    setIsMuted(val === 0);
    video.muted = val === 0;
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    video.muted = nextMuted;
    if (!nextMuted && volume === 0) {
      setVolume(0.5);
      video.volume = 0.5;
    }
  };

  const toggleFullscreen = () => {
    const container = containerRef.current;
    if (!container) return;

    if (!document.fullscreenElement) {
      container.requestFullscreen()
        .then(() => setIsFullscreen(true))
        .catch(err => console.error('Error enabling fullscreen:', err));
    } else {
      document.exitFullscreen()
        .then(() => setIsFullscreen(false))
        .catch(err => console.error('Error exiting fullscreen:', err));
    }
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const formatTime = (time: number) => {
    if (isNaN(time)) return '0:00';
    const mins = Math.floor(time / 60);
    const secs = Math.floor(time % 60);
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={() => isPlaying && setShowControls(false)}
      className={`relative group bg-black overflow-hidden rounded-2xl flex items-center justify-center select-none shadow-2xl ${className}`}
      style={{ aspectRatio: '16/9', width: '100%', maxHeight: '70vh' }}
    >
      {/* Cinematic Ambient Backdrop Glow */}
      <div 
        className="absolute inset-0 bg-cover bg-center filter blur-3xl opacity-20 pointer-events-none scale-105"
        style={{ backgroundImage: thumbnail ? `url(${thumbnail})` : 'none' }}
      />

      {/* Video Node */}
      <video
        ref={videoRef}
        src={src}
        className="w-full h-full object-contain relative z-10"
        playsInline
        preload="metadata"
        onClick={togglePlay}
      />

      {/* Play/Pause Overlay Animation on screen click */}
      <div 
        className="absolute inset-0 flex items-center justify-center z-20 cursor-pointer"
        onClick={togglePlay}
      >
        <AnimatePresence>
          {!isPlaying && !isLoading && !isBuffering && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              className="p-5 rounded-full bg-black/40 backdrop-blur-md border border-white/20 text-white shadow-xl hover:bg-black/60 hover:scale-105 transition-all"
            >
              {hasEnded ? <RotateCcw className="w-8 h-8" /> : <Play className="w-8 h-8 fill-current ml-0.5" />}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Buffer/Loading Overlay */}
      <AnimatePresence>
        {(isLoading || isBuffering) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 flex items-center justify-center bg-black/25 backdrop-blur-[2px] z-30 pointer-events-none"
          >
            <Loader2 className="w-10 h-10 text-cyan-500 animate-spin" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Glassmorphic Premium Control Panel */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 15 }}
            transition={{ duration: 0.3 }}
            className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent z-40 flex flex-col space-y-3 pointer-events-auto"
          >
            {/* Progress Seekbar */}
            <div className="flex items-center space-x-3 w-full">
              <span className="text-[10px] font-mono text-gray-300 min-w-[35px] text-right">
                {formatTime(currentTime)}
              </span>
              <div className="flex-1 relative flex items-center">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full h-1.5 rounded-lg appearance-none cursor-pointer bg-white/20 hover:bg-white/30 accent-cyan-500 transition-all outline-none"
                  style={{
                    background: `linear-gradient(to right, #06b6d4 0%, #06b6d4 ${
                      duration ? (currentTime / duration) * 100 : 0
                    }%, rgba(255,255,255,0.2) ${
                      duration ? (currentTime / duration) * 100 : 0
                    }%, rgba(255,255,255,0.2) 100%)`
                  }}
                />
              </div>
              <span className="text-[10px] font-mono text-gray-300 min-w-[35px]">
                {formatTime(duration)}
              </span>
            </div>

            {/* Quick Actions Panel */}
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-4">
                {/* Play/Pause Button */}
                <button
                  type="button"
                  onClick={togglePlay}
                  className="text-white hover:text-cyan-400 hover:scale-105 transition-all cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current" />}
                </button>

                {/* Volume Controller */}
                <div className="flex items-center space-x-2 group/volume">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className="text-white hover:text-cyan-400 transition-all cursor-pointer"
                  >
                    {isMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={handleVolumeChange}
                    className="w-0 group-hover/volume:w-16 h-1 rounded-lg appearance-none bg-white/20 accent-cyan-500 transition-all duration-300 cursor-pointer outline-none overflow-hidden"
                  />
                </div>
              </div>

              {/* Fullscreen Button */}
              <button
                type="button"
                onClick={toggleFullscreen}
                className="text-white hover:text-cyan-400 hover:scale-105 transition-all cursor-pointer"
              >
                {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
