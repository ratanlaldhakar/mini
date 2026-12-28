'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/utils/supabase';
import { signMediaMap } from '@/utils/media';
import {
  Music,
  Volume2,
  VolumeX,
  ChevronUp,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  X,
} from 'lucide-react';

interface Track {
  id: string;
  name: string;
  artist: string;
  url: string;
  artwork_url?: string;
  enabled?: boolean;
  is_default?: boolean;
}

function formatTime(sec: number) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function AmbientSoundtrack() {
  const [enabledTracks, setEnabledTracks] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTrack, setActiveTrack] = useState<Track | null>(null);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isReady, setIsReady] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const interactionBound = useRef(false);

  const loadPlaylist = async () => {
    try {
      const { data } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'soundtrack_playlist')
        .maybeSingle();

      const tracks: Track[] =
        data?.value && Array.isArray(data.value) && data.value.length > 0
          ? data.value
          : [];

      const rawEnabled = tracks.filter((t) => t.enabled !== false && t.url);
      const urlMap = await signMediaMap(
        rawEnabled.flatMap((t) => [t.url, t.artwork_url]),
        'photos'
      );

      const enabled = rawEnabled.map((t) => ({
        ...t,
        url: urlMap[t.url] || t.url,
        artwork_url: t.artwork_url ? urlMap[t.artwork_url] || t.artwork_url : undefined,
      }));
      setEnabledTracks(enabled);

      if (enabled.length > 0) {
        setActiveTrack((prev) => {
          if (prev && enabled.some((t) => t.id === prev.id)) return prev;
          return enabled.find((t) => t.is_default) || enabled[0];
        });
      } else {
        setActiveTrack(null);
      }
    } catch {
      setEnabledTracks([]);
      setActiveTrack(null);
    }
  };

  // Single persistent audio element across navigation & sheet open/close
  useEffect(() => {
    loadPlaylist();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, session) => {
      if (session) loadPlaylist();
      else {
        setEnabledTracks([]);
        setActiveTrack(null);
        audioRef.current?.pause();
        setIsPlaying(false);
      }
    });

    const audio = new Audio();
    audio.loop = true;
    audio.volume = volume;
    audioRef.current = audio;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime || 0);
    const onLoadedMeta = () => setDuration(audio.duration || 0);
    const onEnded = () => setIsPlaying(false);
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMeta);
    audio.addEventListener('ended', onEnded);

    setIsReady(true);

    return () => {
      subscription.unsubscribe();
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMeta);
      audio.removeEventListener('ended', onEnded);
      audio.pause();
      audio.src = '';
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Only swap audio src when the actual track URL changes (never restarts on sheet toggle!)
  const loadedUrlRef = useRef<string>('');
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !activeTrack) return;
    if (loadedUrlRef.current === activeTrack.url) return;

    const wasPlaying = isPlaying;
    loadedUrlRef.current = activeTrack.url;
    audio.pause();
    audio.src = activeTrack.url;
    audio.load();
    setCurrentTime(0);
    setDuration(0);

    if (wasPlaying) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrack?.url]);

  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  useEffect(() => {
    if (interactionBound.current || !activeTrack?.url) return;
    const handleFirstInteraction = () => {
      if (audioRef.current && !isPlaying && activeTrack?.url) {
        audioRef.current
          .play()
          .then(() => {
            setIsPlaying(true);
            cleanup();
          })
          .catch(() => {});
      }
    };
    const cleanup = () => {
      interactionBound.current = true;
      window.removeEventListener('click', handleFirstInteraction, { capture: true });
      window.removeEventListener('touchstart', handleFirstInteraction, { capture: true });
    };
    window.addEventListener('click', handleFirstInteraction, { capture: true });
    window.addEventListener('touchstart', handleFirstInteraction, { capture: true });
    return cleanup;
  }, [activeTrack, isPlaying]);

  useEffect(() => {
    const handlePlay = () => {
      if (audioRef.current && activeTrack?.url) {
        audioRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      }
    };
    const handlePause = () => {
      audioRef.current?.pause();
      setIsPlaying(false);
    };
    const handleMute = () => setIsMuted(true);
    const handleUnmute = () => setIsMuted(false);

    window.addEventListener('play-ambient-sound', handlePlay);
    window.addEventListener('pause-ambient-sound', handlePause);
    window.addEventListener('mute-ambient-sound', handleMute);
    window.addEventListener('unmute-ambient-sound', handleUnmute);
    return () => {
      window.removeEventListener('play-ambient-sound', handlePlay);
      window.removeEventListener('pause-ambient-sound', handlePause);
      window.removeEventListener('mute-ambient-sound', handleMute);
      window.removeEventListener('unmute-ambient-sound', handleUnmute);
    };
  }, [activeTrack]);

  useEffect(() => {
    if (!pickerOpen) return;
    const close = () => setPickerOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [pickerOpen]);

  // Lock body scroll while mobile music bottom sheet is open
  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [sheetOpen]);

  const togglePlay = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!audioRef.current || !activeTrack?.url) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    }
  };

  const handleSelectTrack = (track: Track, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPickerOpen(false);
    if (track.id === activeTrack?.id) {
      if (!isPlaying) togglePlay();
      return;
    }
    setActiveTrack(track);
    setIsPlaying(true);
  };

  const handlePrevTrack = () => {
    if (enabledTracks.length <= 1 || !activeTrack) return;
    const idx = enabledTracks.findIndex((t) => t.id === activeTrack.id);
    const prev = enabledTracks[(idx - 1 + enabledTracks.length) % enabledTracks.length];
    setActiveTrack(prev);
    setIsPlaying(true);
  };

  const handleNextTrack = () => {
    if (enabledTracks.length <= 1 || !activeTrack) return;
    const idx = enabledTracks.findIndex((t) => t.id === activeTrack.id);
    const next = enabledTracks[(idx + 1) % enabledTracks.length];
    setActiveTrack(next);
    setIsPlaying(true);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    if (audioRef.current && Number.isFinite(val)) {
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    if (val > 0 && isMuted) setIsMuted(false);
  };

  if (!isReady || enabledTracks.length === 0 || !activeTrack) return null;

  return (
    <>
      {/* Desktop Track picker popover (unchanged) */}
      {pickerOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="hidden md:block fixed bottom-20 left-6 z-50 p-2 w-64 rounded-2xl bg-card/95 backdrop-blur-md border border-black/[0.06] dark:border-white/[0.1] shadow-2xl space-y-1"
        >
          <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-border">
            <span className="text-[10px] uppercase font-medium tracking-[0.18em] text-muted-foreground">
              Soundtrack
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsMuted((m) => !m);
              }}
              className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          </div>
          <div className="max-h-48 overflow-y-auto space-y-0.5">
            {enabledTracks.map((track) => {
              const isCurrent = track.id === activeTrack.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={(e) => handleSelectTrack(track, e)}
                  className={`w-full text-left px-2.5 py-2 rounded-xl text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-[var(--ice)] text-[var(--deep-blue)] font-medium'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <div className="w-7 h-7 rounded-lg bg-muted overflow-hidden flex-shrink-0 flex items-center justify-center">
                      {track.artwork_url ? (
                        <img src={track.artwork_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Music className="w-3.5 h-3.5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="truncate">
                      <p className="truncate leading-tight">{track.name}</p>
                      <p className="text-[10px] opacity-70 truncate mt-0.5">{track.artist}</p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* MOBILE: Small Round Button w/ Sky-Blue Ring + Animated Equalizer Bars */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setSheetOpen(true);
        }}
        aria-label="Open music player"
        className={`md:hidden fixed bottom-5 right-4 z-40 w-11 h-11 rounded-full bg-[#FFFFFF] dark:bg-[#1C1B1A] border shadow-[0_8px_22px_-6px_rgba(28,25,23,0.28)] flex items-center justify-center active:scale-95 transition-transform cursor-pointer ${
          isPlaying
            ? 'border-[var(--sky)] ring-2 ring-[var(--sky)]/50'
            : 'border-black/[0.1] dark:border-white/[0.14]'
        }`}
      >
        {isPlaying ? (
          <span className="flex items-end gap-[2.5px] h-4" aria-hidden="true">
            <motion.span
              animate={{ height: ['35%', '100%', '45%'] }}
              transition={{ repeat: Infinity, duration: 0.75, ease: 'easeInOut' }}
              className="w-[3px] rounded-full bg-[var(--deep-blue)]"
            />
            <motion.span
              animate={{ height: ['85%', '30%', '95%'] }}
              transition={{ repeat: Infinity, duration: 0.65, ease: 'easeInOut', delay: 0.12 }}
              className="w-[3px] rounded-full bg-[var(--sky)]"
            />
            <motion.span
              animate={{ height: ['45%', '95%', '35%'] }}
              transition={{ repeat: Infinity, duration: 0.85, ease: 'easeInOut', delay: 0.24 }}
              className="w-[3px] rounded-full bg-[var(--deep-blue)]"
            />
          </span>
        ) : (
          <Music className="w-4 h-4 text-[var(--deep-blue)]" />
        )}
      </button>

      {/* MOBILE: Premium Music Player Bottom Sheet (swipe down or tap outside to close) */}
      <AnimatePresence>
        {sheetOpen && (
          <>
            <motion.div
              key="music-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setSheetOpen(false)}
              className="md:hidden fixed inset-0 z-[90] bg-black/45"
            />
            <motion.div
              key="music-sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 32, stiffness: 320 }}
              drag="y"
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.6 }}
              onDragEnd={(_e, info) => {
                if (info.offset.y > 90 || info.velocity.y > 450) {
                  setSheetOpen(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="md:hidden fixed inset-x-0 bottom-0 z-[100] bg-[#FAF9F7] dark:bg-[#161514] border-t border-black/[0.08] dark:border-white/[0.1] rounded-t-3xl px-5 pt-3 pb-7 shadow-2xl max-h-[82vh] flex flex-col gap-5"
              role="dialog"
              aria-modal="true"
              aria-label="Music player"
            >
              {/* Drag handle */}
              <div className="w-10 h-1 rounded-full bg-foreground/20 mx-auto shrink-0" />

              {/* Header */}
              <div className="flex items-center justify-between">
                <span className="text-[11px] uppercase tracking-[0.22em] font-medium text-[var(--deep-blue)]">
                  Soundtrack
                </span>
                <button
                  type="button"
                  onClick={() => setSheetOpen(false)}
                  className="min-w-[40px] min-h-[40px] -mr-2 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Close music player"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Current track info */}
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[var(--ice)] flex items-center justify-center shrink-0">
                  {activeTrack.artwork_url ? (
                    <img src={activeTrack.artwork_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <Music className="w-6 h-6 text-[var(--deep-blue)]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-serif font-medium text-foreground truncate">
                    {activeTrack.name}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {activeTrack.artist}
                  </p>
                </div>
              </div>

              {/* Progress bar */}
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={duration || 1}
                  step={0.1}
                  value={Math.min(currentTime, duration || 1)}
                  onChange={handleSeek}
                  aria-label="Track progress"
                  className="w-full accent-[var(--sky)] h-1.5 bg-[var(--ice)] rounded-full cursor-pointer"
                />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Transport Controls */}
              <div className="flex items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={handlePrevTrack}
                  disabled={enabledTracks.length <= 1}
                  aria-label="Previous song"
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-foreground disabled:opacity-30 cursor-pointer"
                >
                  <SkipBack className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="w-14 h-14 rounded-full bg-[var(--sky)] text-[#0E2433] flex items-center justify-center shadow-md active:scale-95 transition-transform cursor-pointer"
                >
                  {isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleNextTrack}
                  disabled={enabledTracks.length <= 1}
                  aria-label="Next song"
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-foreground disabled:opacity-30 cursor-pointer"
                >
                  <SkipForward className="w-5 h-5" />
                </button>
              </div>

              {/* Volume */}
              <div className="flex items-center gap-3 px-1">
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Unmute' : 'Mute'}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted-foreground cursor-pointer"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-4 h-4" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={isMuted ? 0 : volume}
                  onChange={handleVolumeChange}
                  aria-label="Volume"
                  className="flex-1 accent-[var(--sky)] h-1.5 bg-muted rounded-full cursor-pointer"
                />
              </div>

              {/* Song list */}
              <div className="border-t border-border pt-3 space-y-1 overflow-y-auto max-h-44">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-medium px-2 pb-1">
                  All Songs ({enabledTracks.length})
                </p>
                {enabledTracks.map((track) => {
                  const isCurrent = track.id === activeTrack.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={(e) => handleSelectTrack(track, e)}
                      className={`w-full text-left px-3 py-2.5 min-h-[48px] rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                          : 'text-foreground hover:bg-muted/60'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-lg bg-muted overflow-hidden shrink-0 flex items-center justify-center">
                          {track.artwork_url ? (
                            <img src={track.artwork_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <Music className="w-4 h-4 text-muted-foreground" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium truncate">{track.name}</p>
                          <p className="text-[10px] opacity-70 truncate mt-0.5">{track.artist}</p>
                        </div>
                      </div>
                      {isCurrent && (
                        <span className="w-2 h-2 rounded-full bg-[var(--sky)] shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Desktop: Quiet Compact Pill (unchanged) */}
      <div
        onClick={togglePlay}
        className="hidden md:flex fixed bottom-5 left-6 z-40 pl-1.5 pr-2.5 py-1.5 rounded-full bg-card/90 backdrop-blur-md border border-black/[0.06] dark:border-white/[0.08] shadow-[0_8px_24px_-12px_rgba(28,25,23,0.18)] items-center gap-2.5 cursor-pointer select-none hover:bg-card transition-colors"
      >
        <div className="w-8 h-8 rounded-full overflow-hidden bg-foreground text-background flex-shrink-0 flex items-center justify-center">
          {activeTrack.artwork_url ? (
            <img src={activeTrack.artwork_url} alt="" className="w-full h-full object-cover" />
          ) : isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          )}
        </div>

        <div className="flex flex-col text-left max-w-[125px] truncate">
          <span className="text-[9px] uppercase font-medium tracking-[0.16em] text-muted-foreground leading-none">
            {isPlaying ? 'Playing' : 'Paused'}
          </span>
          <span className="text-[11px] font-medium text-foreground truncate mt-0.5 leading-tight">
            {activeTrack.name}
          </span>
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPickerOpen((o) => !o);
            }}
            className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            aria-label="Choose soundtrack"
          >
            <ChevronUp className={`w-3.5 h-3.5 transition-transform ${pickerOpen ? 'rotate-180' : ''}`} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsMuted((m) => !m);
            }}
            className="p-1.5 rounded-full text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </>
  );
}
