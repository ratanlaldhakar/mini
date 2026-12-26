'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/utils/supabase';
import { Music, Volume2, VolumeX, ChevronUp } from 'lucide-react';

interface Track {
  id: string;
  name: string;
  artist: string;
  url: string;
  artwork_url?: string;
  enabled?: boolean;
  is_default?: boolean;
}

export default function AmbientSoundtrack() {
  const [playlist, setPlaylist] = useState<Track[]>([]);
  const [enabledTracks, setEnabledTracks] = useState<Track[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTrack, setActiveTrack] = useState<Track | null>(null);
  const [volume, setVolume] = useState(0.4);
  const [isMuted, setIsMuted] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const interactionBound = useRef(false);

  // Fetch playlist from Supabase
  const loadPlaylist = async () => {
    try {
      const { data } = await supabase
        .from('settings')
        .select('value')
        .eq('key', 'soundtrack_playlist')
        .single();
      
      const defaultList = [
        { id: 'bairan', name: 'Bairan – Animated Love Story | Banjaare (Official Video)', artist: 'Banjaare', url: '', enabled: true, is_default: true },
        { id: 'pal-pal', name: 'Pal Pal Dil Ke Paas', artist: 'Kishore Kumar', url: '', enabled: true, is_default: false }
      ];

      let tracks: Track[] = defaultList;
      if (data?.value && Array.isArray(data.value) && data.value.length > 0) {
        tracks = data.value;
      }

      setPlaylist(tracks);

      // Filter enabled tracks
      const enabled = tracks.filter(t => t.enabled !== false);
      setEnabledTracks(enabled);

      if (enabled.length > 0) {
        // Find default track, fallback to first enabled
        const defaultTrack = enabled.find(t => t.is_default) || enabled[0];
        setActiveTrack(defaultTrack);
      } else {
        setActiveTrack(null);
      }
    } catch (err) {
      console.error('Error fetching soundtrack playlist settings:', err);
      const defaultList = [
        { id: 'bairan', name: 'Bairan – Animated Love Story | Banjaare (Official Video)', artist: 'Banjaare', url: '', enabled: true, is_default: true },
        { id: 'pal-pal', name: 'Pal Pal Dil Ke Paas', artist: 'Kishore Kumar', url: '', enabled: true, is_default: false }
      ];
      setPlaylist(defaultList);
      setEnabledTracks(defaultList);
      setActiveTrack(defaultList[0]);
    }
  };

  useEffect(() => {
    loadPlaylist();

    // Create audio element
    const audio = new Audio();
    audio.loop = true;
    audio.volume = volume;
    audioRef.current = audio;
    setIsReady(true);

    return () => {
      audio.pause();
      audio.src = '';
    };
  }, []);

  // Update audio source when activeTrack changes
  useEffect(() => {
    if (!audioRef.current || !activeTrack) return;
    const wasPlaying = isPlaying;
    
    audioRef.current.pause();
    if (activeTrack.url) {
      audioRef.current.src = activeTrack.url;
      audioRef.current.load();
      if (wasPlaying) {
        audioRef.current.play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    } else {
      audioRef.current.src = '';
      setIsPlaying(false);
    }
  }, [activeTrack]);

  // Sync volume & mute
  useEffect(() => {
    if (!audioRef.current) return;
    audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  // Bypassing browser autoplay blocking (Capture Phase)
  useEffect(() => {
    if (interactionBound.current || !activeTrack?.url) return;

    const handleFirstInteraction = () => {
      if (audioRef.current && !isPlaying && activeTrack?.url) {
        audioRef.current.play()
          .then(() => {
            setIsPlaying(true);
            cleanupListeners();
          })
          .catch((err) => {
            console.log('Autoplay interaction trigger failed:', err);
          });
      }
    };

    const cleanupListeners = () => {
      interactionBound.current = true;
      window.removeEventListener('click', handleFirstInteraction, { capture: true });
      window.removeEventListener('touchstart', handleFirstInteraction, { capture: true });
    };

    window.addEventListener('click', handleFirstInteraction, { capture: true });
    window.addEventListener('touchstart', handleFirstInteraction, { capture: true });

    return () => cleanupListeners();
  }, [activeTrack, isPlaying]);

  // Global events to sync with Lightbox sound control
  useEffect(() => {
    const handlePlay = () => {
      if (audioRef.current && activeTrack?.url) {
        audioRef.current.play()
          .then(() => setIsPlaying(true))
          .catch(() => {});
      }
    };

    const handlePause = () => {
      if (audioRef.current) {
        audioRef.current.pause();
        setIsPlaying(false);
      }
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

  const togglePlay = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!audioRef.current) return;
    if (!activeTrack) {
      alert("No song selected.");
      return;
    }
    if (!activeTrack.url) {
      alert(`No audio file uploaded for "${activeTrack.name}". Please upload it in the Admin Panel first.`);
      return;
    }
    
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play()
        .then(() => setIsPlaying(true))
        .catch(err => {
          console.warn('Playback blocked by browser autoplay rules:', err);
          setIsPlaying(false);
        });
    }
  };

  const handleSelectTrack = (track: Track, e: React.MouseEvent) => {
    e.stopPropagation();
    setPickerOpen(false);
    if (!track.url) {
      alert(`No audio file uploaded for "${track.name}". Please upload it in the Admin Panel first.`);
      return;
    }
    setActiveTrack(track);
    setIsPlaying(true);
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMuted(!isMuted);
  };

  const togglePicker = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPickerOpen(!pickerOpen);
  };

  useEffect(() => {
    if (!pickerOpen) return;
    const closePicker = () => setPickerOpen(false);
    window.addEventListener('click', closePicker);
    return () => window.removeEventListener('click', closePicker);
  }, [pickerOpen]);

  if (!isReady || enabledTracks.length === 0 || !activeTrack) return null;

  return (
    <div 
      className="fixed bottom-[4.75rem] left-3 md:bottom-6 md:left-6 z-40 flex flex-col items-start select-none font-body"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Dropup Track Picker */}
      {pickerOpen && (
        <div className="mb-2.5 p-2 w-64 rounded-2xl glass-ultra flex flex-col space-y-1 animate-[fadeIn_0.22s_ease-out]">
          <span className="text-[9px] uppercase font-semibold tracking-[0.2em] text-sky-600/80 dark:text-sky-300/80 px-2.5 py-1.5 block border-b border-sky-100/80 dark:border-white/10 mb-0.5">
            Soundtrack Selection
          </span>
          <div className="max-h-48 overflow-y-auto space-y-0.5 pr-0.5">
            {enabledTracks.map((track) => {
              const isCurrent = track.id === activeTrack.id;
              return (
                <button
                  key={track.id}
                  onClick={(e) => handleSelectTrack(track, e)}
                  className={`w-full text-left px-2.5 py-2 rounded-xl text-[11px] font-medium flex items-center justify-between transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-sky-500/10 text-sky-700 dark:bg-sky-400/15 dark:text-sky-200 font-semibold'
                      : 'text-slate-700 dark:text-sky-100/80 hover:bg-white/70 dark:hover:bg-white/5'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate flex-1 pr-2">
                    <div className="w-7 h-7 rounded-lg bg-sky-100/80 dark:bg-sky-900/40 overflow-hidden flex-shrink-0 flex items-center justify-center border border-white/80 dark:border-white/10">
                      {track.artwork_url ? (
                        <img src={track.artwork_url} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <Music className="w-3.5 h-3.5 text-sky-500 dark:text-sky-300" />
                      )}
                    </div>
                    <div className="truncate">
                      <p className="font-semibold truncate leading-tight">{track.name}</p>
                      <p className="text-[9px] text-slate-500 dark:text-sky-200/60 truncate leading-none mt-0.5">
                        {track.artist}
                      </p>
                    </div>
                  </div>
                  {isCurrent && isPlaying && (
                    <span className="w-1.5 h-1.5 rounded-full bg-sky-500 dark:bg-sky-300 animate-ping flex-shrink-0"></span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Track Display Pill */}
      <div 
        onClick={togglePlay}
        className={`pl-2 pr-3 py-1.5 rounded-full glass-pill transition-all duration-300 cursor-pointer flex items-center gap-2.5 select-none group hover:scale-[1.02] ${
          isPlaying 
            ? 'ring-1 ring-sky-300/70 dark:ring-sky-400/35 shadow-[0_12px_30px_-10px_rgba(14,165,233,0.3)]' 
            : 'opacity-90 hover:opacity-100'
        }`}
      >
        {/* Album Artwork thumbnail */}
        <div className="w-8 h-8 rounded-full overflow-hidden bg-gradient-to-br from-sky-400 to-cyan-500 border border-white/80 dark:border-white/15 flex-shrink-0 flex items-center justify-center shadow-sm relative">
          {activeTrack.artwork_url ? (
            <img src={activeTrack.artwork_url} alt="" className={`w-full h-full object-cover ${isPlaying ? 'animate-[spin_12s_linear_infinite]' : ''}`} />
          ) : (
            <Music className="w-3.5 h-3.5 text-white" />
          )}
        </div>

        {/* Text Metadata */}
        <div className="flex flex-col text-left pr-0.5 truncate max-w-[118px]">
          <span className="text-[7.5px] uppercase font-semibold tracking-[0.2em] text-sky-600 dark:text-sky-300 leading-none">
            {isPlaying ? 'Now Playing' : 'Soundtrack'}
          </span>
          <span className="text-[10.5px] font-semibold truncate text-slate-800 dark:text-sky-50 mt-0.5 leading-tight">
            {activeTrack.name}
          </span>
        </div>

        {/* Action icons */}
        <div className="flex items-center space-x-0.5 flex-shrink-0">
          <button
            onClick={togglePicker}
            className="p-1.5 rounded-full hover:bg-sky-100/80 dark:hover:bg-white/10 text-slate-500 dark:text-sky-200/75 hover:text-sky-700 dark:hover:text-white transition-colors cursor-pointer"
            title="Choose track"
          >
            <ChevronUp className={`w-3.5 h-3.5 transition-transform duration-300 ${pickerOpen ? 'rotate-180' : ''}`} />
          </button>

          {isPlaying && (
            <button
              onClick={toggleMute}
              className="p-1.5 rounded-full hover:bg-sky-100/80 dark:hover:bg-white/10 text-sky-600 dark:text-sky-300 transition-colors cursor-pointer"
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
