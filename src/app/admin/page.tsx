'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/utils/supabase';
import { motion } from 'framer-motion';
import { 
  LayoutDashboard, Settings, FileText, FolderPlus, MapPin, Tag, LogOut,
  Plus, Edit2, Trash2, Heart, Save, Calendar, ChevronRight, Upload, Play,
  FolderOpen, AlertCircle, FileSpreadsheet, Star, Image as ImageIcon,
  RefreshCw, X, Music, Volume2, GripVertical, Search, Loader2
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { validateAndInspectVideo, CODEC_LABELS } from '@/utils/videoValidator';
import ImageEditorModal from '@/components/ImageEditorModal';
import { detectFocalPoint } from '@/utils/focalPointDetector';

interface Category {
  id: string;
  name: string;
  slug: string;
  color: string;
}

interface Location {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
}

interface TagType {
  id: string;
  name: string;
  slug: string;
}

interface Memory {
  id: string;
  title: string;
  description: string;
  date: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  favorite_flag: boolean;
  category_id: string | null;
  location_id: string | null;
  display_order: number;
  featured_order: number;
  memory_images: { storage_path: string }[];
  memory_videos: { storage_path: string }[];
}

interface SoundtrackTrack {
  id: string;
  name: string;
  artist: string;
  url: string;
  artwork_url?: string;
  enabled?: boolean;
  is_default?: boolean;
}

interface PreviewPhoto {
  id: string;
  file?: File;
  previewUrl: string;
  isCover: boolean;
  isExisting: boolean;
  storagePath?: string;
}

interface PreviewVideo {
  id: string;
  file?: File;
  previewUrl: string;
  thumbnailUrl: string | null;
  isExisting: boolean;
  storagePath?: string;
  existingThumbnailPath?: string | null;
  duration?: number | null;
  container?: string;
  videoCodec?: string | null;
  audioCodec?: string | null;
  isCompatible?: boolean;
  warnings?: string[];
  isValidating?: boolean;
  errorMsg?: string | null;
  customThumbnailFile?: File;
}

export default function AdminPage() {
  const router = useRouter();
  const [sessionChecked, setSessionChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'memories' | 'categories' | 'locations' | 'tags' | 'settings' | 'soundtracks' | 'featured' | 'ordering'>('dashboard');

  // Metadata Lists
  const [memories, setMemories] = useState<Memory[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [tags, setTags] = useState<TagType[]>([]);
  const [stats, setStats] = useState({ totalMemories: 0, totalPhotos: 0, totalVideos: 0, totalLocations: 0 });

  // Featured Manager States
  const [featuredMode, setFeaturedMode] = useState<'auto' | 'manual' | 'random'>('auto');
  const [featuredInterval, setFeaturedInterval] = useState(12);
  const [featuredMemories, setFeaturedMemories] = useState<Memory[]>([]);
  const [nonFeaturedMemories, setNonFeaturedMemories] = useState<Memory[]>([]);
  const [draggedFeaturedIndex, setDraggedFeaturedIndex] = useState<number | null>(null);

  // Memory Ordering States
  const [sortMode, setSortMode] = useState<'custom' | 'date_newest' | 'date_oldest' | 'random'>('custom');
  const [orderedMemories, setOrderedMemories] = useState<Memory[]>([]);
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [draggedOrderIndex, setDraggedOrderIndex] = useState<number | null>(null);

  // Soundtrack States
  const [soundtracks, setSoundtracks] = useState<SoundtrackTrack[]>([]);
  const [editingTrackId, setEditingTrackId] = useState<string | null>(null);
  const [trackName, setTrackName] = useState('');
  const [trackArtist, setTrackArtist] = useState('');
  const [trackAudioFile, setTrackAudioFile] = useState<File | null>(null);
  const [trackArtworkFile, setTrackArtworkFile] = useState<File | null>(null);
  const [trackEnabled, setTrackEnabled] = useState(true);
  const [trackIsDefault, setTrackIsDefault] = useState(false);

  // General Loading & Notification states
  const [actionLoading, setActionLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Settings state
  const [startDate, setStartDate] = useState('');
  const [welcomeMsg, setWelcomeMsg] = useState('');
  const [anniversaryMsg, setAnniversaryMsg] = useState('');
  const [vasuDob, setVasuDob] = useState('2009-10-17');
  const [miniDob, setMiniDob] = useState('2009-10-14');

  // Settings additions for homepage
  const [homepageHeroTitle, setHomepageHeroTitle] = useState('');
  const [homepageHeroImageUrl, setHomepageHeroImageUrl] = useState('');
  const [homepageHeroImageFile, setHomepageHeroImageFile] = useState<File | null>(null);

  // Image Editor Modal States
  const [editorIsOpen, setEditorIsOpen] = useState(false);
  const [editorImageUrl, setEditorImageUrl] = useState('');
  const [editorFileName, setEditorFileName] = useState('');
  const [editorOnSaveCallback, setEditorOnSaveCallback] = useState<(file: File, url: string) => void>(() => () => {});

  const openEditorForPhoto = (photoId: string, currentUrl: string, fileName: string) => {
    setEditorImageUrl(currentUrl);
    setEditorFileName(fileName);
    setEditorOnSaveCallback(() => (editedFile: File, editedUrl: string) => {
      setPhotoPreviews(prev => prev.map(p => {
        if (p.id === photoId) {
          return {
            ...p,
            file: editedFile,
            previewUrl: editedUrl,
            isExisting: false
          };
        }
        return p;
      }));
      setEditorIsOpen(false);
    });
    setEditorIsOpen(true);
  };

  const openEditorForVideoThumbnail = (videoId: string, currentUrl: string, fileName: string) => {
    setEditorImageUrl(currentUrl);
    setEditorFileName(fileName);
    setEditorOnSaveCallback(() => (editedFile: File, editedUrl: string) => {
      setVideoPreviews(prev => prev.map(v => {
        if (v.id === videoId) {
          return {
            ...v,
            customThumbnailFile: editedFile,
            thumbnailUrl: editedUrl
          };
        }
        return v;
      }));
      setEditorIsOpen(false);
    });
    setEditorIsOpen(true);
  };

  const openEditorForHeroImage = (currentUrl: string, fileName: string) => {
    setEditorImageUrl(currentUrl);
    setEditorFileName(fileName);
    setEditorOnSaveCallback(() => (editedFile: File, editedUrl: string) => {
      setHomepageHeroImageFile(editedFile);
      setHomepageHeroImageUrl(editedUrl);
      setEditorIsOpen(false);
    });
    setEditorIsOpen(true);
  };

  // Memory Form States
  const [editingMemoryId, setEditingMemoryId] = useState<string | null>(null);
  const [memTitle, setMemTitle] = useState('');
  const [memDesc, setMemDesc] = useState('');
  const [memDate, setMemDate] = useState('');
  const [memFav, setMemFav] = useState(false);
  const [memCat, setMemCat] = useState('');
  const [memLoc, setMemLoc] = useState('');
  const [memTags, setMemTags] = useState<string[]>([]); // Array of tag IDs

  // Modern Drag-and-drop Media Previews
  const [photoPreviews, setPhotoPreviews] = useState<PreviewPhoto[]>([]);
  const [deletedPhotos, setDeletedPhotos] = useState<string[]>([]);
  const [videoPreviews, setVideoPreviews] = useState<PreviewVideo[]>([]);
  const [isPhotoDragging, setIsPhotoDragging] = useState(false);
  const [isVideoDragging, setIsVideoDragging] = useState(false);
  const [draggedPhotoIndex, setDraggedPhotoIndex] = useState<number | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);

  // Cover styling positioning controls
  const [coverMode, setCoverMode] = useState<'smart_crop' | 'fill' | 'contain'>('smart_crop');
  const [coverPosition, setCoverPosition] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const lastDetectedUrlRef = useRef<string>('');

  useEffect(() => {
    const coverPhoto = photoPreviews.find(p => p.isCover);
    if (coverPhoto && coverPhoto.previewUrl && coverPhoto.previewUrl !== lastDetectedUrlRef.current) {
      lastDetectedUrlRef.current = coverPhoto.previewUrl;
      if (coverMode === 'smart_crop') {
        detectFocalPoint(coverPhoto.previewUrl).then(pos => {
          setCoverPosition(pos);
        });
      }
    } else if (!coverPhoto) {
      lastDetectedUrlRef.current = '';
    }
  }, [photoPreviews, coverMode]);

  // Helper to format file sizes elegantly
  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const handlePhotosAdded = (files: FileList | null) => {
    if (!files) return;
    const newPreviews: PreviewPhoto[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;
      newPreviews.push({
        id: Math.random().toString(36).substring(2, 9) + '-' + Date.now(),
        file,
        previewUrl: URL.createObjectURL(file),
        isCover: false,
        isExisting: false
      });
    }
    setPhotoPreviews(prev => {
      const updated = [...prev, ...newPreviews];
      if (updated.length > 0 && !updated.some(p => p.isCover)) {
        updated[0].isCover = true;
      }
      return updated;
    });
  };

  const generateVideoThumbnail = (file: File, videoId: string) => {
    try {
      const video = document.createElement('video');
      video.src = URL.createObjectURL(file);
      video.crossOrigin = 'anonymous';
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      
      video.onloadedmetadata = () => {
        video.currentTime = 1;
      };
      
      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 320;
          canvas.height = video.videoHeight || 180;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
            setVideoPreviews(prev => prev.map(v => v.id === videoId ? { ...v, thumbnailUrl: dataUrl } : v));
          }
        } catch (e) {
          console.error("Canvas thumbnail extraction failed:", e);
        }
      };
    } catch (err) {
      console.error("Video thumbnail generation failed:", err);
    }
  };

  const handleVideoAdded = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('video/')) continue;
      
      const id = Math.random().toString(36).substring(2, 9) + '-' + Date.now() + '-' + i;
      
      // Add placeholder preview item with validating status
      const placeholder: PreviewVideo = {
        id,
        file,
        previewUrl: URL.createObjectURL(file),
        thumbnailUrl: null,
        isExisting: false,
        isValidating: true,
        warnings: [],
        errorMsg: null
      };
      
      setVideoPreviews(prev => [...prev, placeholder]);
      
      // Async validation and metadata retrieval
      (async () => {
        try {
          const validation = await validateAndInspectVideo(file);
          
          if (!validation.isValid) {
            // Reject corrupted / completely unplayable formats
            setErrorMsg(`Video "${file.name}" is corrupted or unsupported: ${validation.error || 'Decode failed.'}`);
            setVideoPreviews(prev => prev.filter(v => v.id !== id));
            return;
          }
          
          // Update preview item with validation info
          setVideoPreviews(prev => prev.map(v => {
            if (v.id === id) {
              return {
                ...v,
                isValidating: false,
                duration: validation.duration,
                container: validation.container,
                videoCodec: validation.videoCodec,
                audioCodec: validation.audioCodec,
                isCompatible: validation.isCompatible,
                warnings: validation.warnings,
                errorMsg: null
              };
            }
            return v;
          }));
          
          // Generate thumbnail dynamically
          generateVideoThumbnail(file, id);
        } catch (err: any) {
          console.error('Async video validation failed:', err);
          setErrorMsg(`Failed to validate video "${file.name}": ${err.message || 'Inspection error'}`);
          setVideoPreviews(prev => prev.filter(v => v.id !== id));
        }
      })();
    }
  };

  const handleRemovePhoto = (photo: PreviewPhoto) => {
    setPhotoPreviews(prev => prev.filter(p => p.id !== photo.id));
    if (photo.isExisting && photo.storagePath) {
      setDeletedPhotos(prev => [...prev, photo.storagePath!]);
    }
    if (photo.isCover) {
      setPhotoPreviews(prev => {
        const updated = prev.filter(p => p.id !== photo.id);
        if (updated.length > 0) {
          updated[0].isCover = true;
        }
        return updated;
      });
    }
  };

  const handleRemoveVideo = (videoId: string) => {
    setVideoPreviews(prev => prev.filter(v => v.id !== videoId));
  };

  const handleCustomThumbnailUpload = (vidId: string, files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];
    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file for the thumbnail.');
      return;
    }
    setVideoPreviews(prev => prev.map(v => {
      if (v.id === vidId) {
        return {
          ...v,
          customThumbnailFile: file,
          thumbnailUrl: URL.createObjectURL(file)
        };
      }
      return v;
    }));
  };

  const handlePhotoDrop = (targetIndex: number) => {
    if (draggedPhotoIndex === null || draggedPhotoIndex === targetIndex) return;
    setPhotoPreviews(prev => {
      const updated = [...prev];
      const [moved] = updated.splice(draggedPhotoIndex, 1);
      updated.splice(targetIndex, 0, moved);
      return updated;
    });
    setDraggedPhotoIndex(null);
  };

  // Categories Form States
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#6366f1');

  // Locations Form States
  const [locName, setLocName] = useState('');
  const [locLat, setLocLat] = useState('');
  const [locLng, setLocLng] = useState('');
  const [locGmapsLink, setLocGmapsLink] = useState('');
  const [locParseMsg, setLocParseMsg] = useState<string | null>(null);

  // Extracts lat/lng automatically from Google Maps URLs or "lat, lng" text
  const handleParseGmapsLink = (raw: string) => {
    setLocGmapsLink(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setLocParseMsg(null);
      return;
    }

    // 1. Exact pin coords: !3dLAT!4dLNG
    const pinMatch = trimmed.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    // 2. Viewport coords: @LAT,LNG
    const atMatch = trimmed.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    // 3. Query param coords: ?q=LAT,LNG or query=LAT,LNG or ll=LAT,LNG
    const qMatch = trimmed.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    // 4. Plain "LAT, LNG" paste
    const plainMatch = trimmed.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);

    const match = pinMatch || qMatch || atMatch || plainMatch;
    if (match) {
      const lat = parseFloat(match[1]);
      const lng = parseFloat(match[2]);
      if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        setLocLat(lat.toFixed(6));
        setLocLng(lng.toFixed(6));
        setLocParseMsg(`Coordinates detected: ${lat.toFixed(5)}, ${lng.toFixed(5)}`);
        return;
      }
    }
    setLocParseMsg('Paste a full Google Maps URL (with @lat,lng) or plain "lat, lng".');
  };

  // Tags Form States
  const [tagName, setTagName] = useState('');

  // Authentication validation guard
  useEffect(() => {
    const checkAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
      } else {
        setSessionChecked(true);
        loadAllData();
      }
    };
    checkAuth();
  }, [router]);

  // Loading function for all dashboard listings
  const loadAllData = async () => {
    try {
      // Categories
      const { data: catData } = await supabase.from('categories').select('*').order('name');
      setCategories(catData || []);

      // Locations
      const { data: locData } = await supabase.from('locations').select('*').order('name');
      setLocations(locData || []);

      // Tags
      const { data: tagData } = await supabase.from('tags').select('*').order('name');
      setTags(tagData || []);

      // Settings
      const { data: setts } = await supabase.from('settings').select('*').eq('key', 'friendship_settings').single();
      if (setts?.value) {
        setStartDate(setts.value.start_date || '');
        setWelcomeMsg(setts.value.welcome_message || '');
        setAnniversaryMsg(setts.value.anniversary_message || '');
        setVasuDob(setts.value.vasu_dob || '2009-10-17');
        setMiniDob(setts.value.mini_dob || '2009-10-14');
        setHomepageHeroTitle(setts.value.hero_title || '');
        setHomepageHeroImageUrl(setts.value.hero_image || '');
      }

      // Soundtracks Playlist Seeding & Validation
      const { data: tracksData } = await supabase.from('settings').select('*').eq('key', 'soundtrack_playlist').single();
      const defaultList = [
        { id: 'bairan', name: 'Bairan – Animated Love Story | Banjaare (Official Video)', artist: 'Banjaare', url: '', enabled: true, is_default: true },
        { id: 'pal-pal', name: 'Pal Pal Dil Ke Paas', artist: 'Kishore Kumar', url: '', enabled: true, is_default: false }
      ];

      let currentTracks = tracksData?.value;
      if (!currentTracks || !Array.isArray(currentTracks) || currentTracks.length === 0) {
        await supabase
          .from('settings')
          .upsert({ key: 'soundtrack_playlist', value: defaultList, updated_at: new Date() });
        setSoundtracks(defaultList);
      } else {
        setSoundtracks(currentTracks);
      }


      // Memories with column fallback guard
      let memsResult: any = await supabase
        .from('memories')
        .select(`
          id, title, description, date, cover_image, cover_mode, cover_position, favorite_flag, category_id, location_id, display_order, featured_order,
          memory_images(storage_path),
          memory_videos(storage_path, thumbnail_path)
        `)
        .order('date', { ascending: false });

      if (memsResult.error) {
        console.error("Supabase Error Loading Memories in Admin:", memsResult.error);
        if (memsResult.error.code === '42703' || memsResult.error.code === 'PGRST204' || (memsResult.error.message && memsResult.error.message.includes('cover_mode'))) {
          console.warn("Database columns cover_mode/cover_position do not exist. Retrying admin loading without them.");
          memsResult = await supabase
            .from('memories')
            .select(`
              id, title, description, date, cover_image, favorite_flag, category_id, location_id, display_order, featured_order,
              memory_images(storage_path),
              memory_videos(storage_path, thumbnail_path)
            `)
            .order('date', { ascending: false });
          if (memsResult.error) {
            console.error("Supabase Fallback Error Loading Memories in Admin:", memsResult.error);
            throw memsResult.error;
          }
        } else {
          throw memsResult.error;
        }
      }

      const memsData = memsResult.data;

      if (memsData) {
        setMemories(memsData as any);

        // Sub-images (Photos)
        const { count: imagesCount } = await supabase.from('memory_images').select('*', { count: 'exact', head: true });
        const memoriesWithCover = memsData.filter((m: any) => m.cover_image).length;
        const totalPhotos = (imagesCount || 0) + memoriesWithCover;

        // Videos
        const { count: videosCount } = await supabase.from('memory_videos').select('*', { count: 'exact', head: true });
        const totalVideos = videosCount || 0;

        setStats({
          totalMemories: memsData.length,
          totalPhotos,
          totalVideos,
          totalLocations: locData?.length || 0
        });

        // Featured & Ordering data
        const featMems = (memsData as any[]).filter(m => m.favorite_flag).sort((a, b) => (a.featured_order || 0) - (b.featured_order || 0));
        setFeaturedMemories(featMems as any);
        setNonFeaturedMemories((memsData as any[]).filter(m => !m.favorite_flag) as any);
        setOrderedMemories([...(memsData as any[])].sort((a, b) => (a.display_order || 0) - (b.display_order || 0)) as any);
      }

      // Featured Settings
      const { data: featSettings } = await supabase.from('settings').select('*').eq('key', 'featured_settings').single();
      if (featSettings?.value) {
        setFeaturedMode(featSettings.value.mode || 'auto');
        setFeaturedInterval(featSettings.value.interval || 12);
        setSortMode(featSettings.value.sort_mode || 'custom');
      }

    } catch (err) {
      console.error('Error loading admin panel stats:', err);
    }
  };

  // Logout Trigger
  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  // Settings Form Submit Handler
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg(null);

    try {
      let hero_image = homepageHeroImageUrl;
      if (homepageHeroImageFile) {
        hero_image = await uploadMediaFile(homepageHeroImageFile, 'covers');
      }

      const payload = {
        welcome_message: welcomeMsg,
        anniversary_message: anniversaryMsg,
        vasu_dob: vasuDob,
        mini_dob: miniDob,
        start_date: startDate,
        hero_title: homepageHeroTitle,
        hero_image: hero_image
      };

      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'friendship_settings', value: payload, updated_at: new Date() });

      if (error) throw error;
      confetti({ particleCount: 30, spread: 40 });
      loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save settings.');
    } finally {
      setActionLoading(false);
    }
  };

  // Categories Form Submit Handler
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const slug = catName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const { error } = await supabase.from('categories').insert([{ name: catName, slug, color: catColor }]);
      if (error) throw error;
      setCatName('');
      loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create category.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    await supabase.from('categories').delete().eq('id', id);
    loadAllData();
  };

  // Locations Form Submit Handler
  const handleCreateLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const { error } = await supabase.from('locations').insert([{
        name: locName,
        latitude: parseFloat(locLat),
        longitude: parseFloat(locLng)
      }]);
      if (error) throw error;
      setLocName('');
      setLocLat('');
      setLocLng('');
      setLocGmapsLink('');
      setLocParseMsg(null);
      loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save location.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteLocation = async (id: string) => {
    if (!confirm('Are you sure you want to delete this location?')) return;
    await supabase.from('locations').delete().eq('id', id);
    loadAllData();
  };

  // Tags Form Submit Handler
  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const slug = tagName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const { error } = await supabase.from('tags').insert([{ name: tagName, slug }]);
      if (error) throw error;
      setTagName('');
      loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to create tag.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteTag = async (id: string) => {
    if (!confirm('Are you sure you want to delete this tag?')) return;
    await supabase.from('tags').delete().eq('id', id);
    loadAllData();
  };

  // Handle Multi-file/Cover/Video uploads (Sanitized for storage safety)
  const uploadMediaFile = async (file: File, bucket: string): Promise<string> => {
    const extIdx = file.name.lastIndexOf('.');
    const baseName = extIdx !== -1 ? file.name.substring(0, extIdx) : file.name;
    const ext = extIdx !== -1 ? file.name.substring(extIdx) : '';

    const sanitizedBase = baseName
      .replace(/[^a-zA-Z0-9-_]/g, '_') // Replace any non-alphanumeric/dash/underscore with '_'
      .replace(/__+/g, '_')            // Collapse consecutive underscores
      .replace(/(^_|_$)/g, '');        // Trim leading/trailing underscores

    const filename = `${Date.now()}_${sanitizedBase}${ext}`;
    const { data, error } = await supabase.storage.from(bucket).upload(filename, file);
    if (error) throw error;

    // Retrieve public URL
    const { data: { publicUrl } } = supabase.storage.from(bucket).getPublicUrl(filename);
    return publicUrl;
  };


  // Soundtrack Submit CRUD
  const handleSoundtrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg(null);

    try {
      let fileUrl = '';
      if (trackAudioFile) {
        fileUrl = await uploadMediaFile(trackAudioFile, 'videos');
      }

      let artworkUrl = '';
      if (trackArtworkFile) {
        artworkUrl = await uploadMediaFile(trackArtworkFile, 'covers');
      }

      let updatedPlaylist = [...soundtracks];

      if (trackIsDefault) {
        updatedPlaylist = updatedPlaylist.map(t => ({ ...t, is_default: false }));
      }

      if (editingTrackId) {
        updatedPlaylist = updatedPlaylist.map(t => {
          if (t.id === editingTrackId) {
            return {
              ...t,
              name: trackName,
              artist: trackArtist,
              url: fileUrl || t.url,
              artwork_url: artworkUrl || t.artwork_url || '',
              enabled: trackEnabled,
              is_default: trackIsDefault
            };
          }
          return t;
        });
      } else {
        const newTrack: SoundtrackTrack = {
          id: Math.random().toString(36).substring(2, 9),
          name: trackName,
          artist: trackArtist,
          url: fileUrl,
          artwork_url: artworkUrl,
          enabled: trackEnabled,
          is_default: trackIsDefault
        };

        if (updatedPlaylist.length === 0) {
          newTrack.is_default = true;
        }

        updatedPlaylist.push(newTrack);
      }

      const hasDefault = updatedPlaylist.some(t => t.is_default && t.enabled !== false);
      if (!hasDefault && updatedPlaylist.length > 0) {
        const firstEnabled = updatedPlaylist.find(t => t.enabled !== false);
        if (firstEnabled) firstEnabled.is_default = true;
      }

      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'soundtrack_playlist', value: updatedPlaylist, updated_at: new Date() });

      if (error) throw error;

      setEditingTrackId(null);
      setTrackName('');
      setTrackArtist('');
      setTrackAudioFile(null);
      setTrackArtworkFile(null);
      setTrackEnabled(true);
      setTrackIsDefault(false);
      loadAllData();
      confetti({ particleCount: 30 });
      alert('Soundtrack saved successfully!');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to save soundtrack.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEditTrackClick = (track: SoundtrackTrack) => {
    setEditingTrackId(track.id);
    setTrackName(track.name);
    setTrackArtist(track.artist);
    setTrackEnabled(track.enabled !== false);
    setTrackIsDefault(!!track.is_default);
    setTrackAudioFile(null);
    setTrackArtworkFile(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteTrack = async (id: string) => {
    if (!confirm('Are you sure you want to delete this track?')) return;
    setActionLoading(true);
    try {
      let updatedPlaylist = soundtracks.filter(t => t.id !== id);

      const hasDefault = updatedPlaylist.some(t => t.is_default && t.enabled !== false);
      if (!hasDefault && updatedPlaylist.length > 0) {
        const firstEnabled = updatedPlaylist.find(t => t.enabled !== false);
        if (firstEnabled) firstEnabled.is_default = true;
      }

      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'soundtrack_playlist', value: updatedPlaylist, updated_at: new Date() });

      if (error) throw error;
      loadAllData();
      alert('Track deleted successfully.');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to delete soundtrack.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMoveTrack = async (index: number, direction: 'up' | 'down') => {
    if (index === 0 && direction === 'up') return;
    if (index === soundtracks.length - 1 && direction === 'down') return;

    setActionLoading(true);
    try {
      const updatedPlaylist = [...soundtracks];
      const targetIndex = direction === 'up' ? index - 1 : index + 1;
      
      const temp = updatedPlaylist[index];
      updatedPlaylist[index] = updatedPlaylist[targetIndex];
      updatedPlaylist[targetIndex] = temp;

      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'soundtrack_playlist', value: updatedPlaylist, updated_at: new Date() });

      if (error) throw error;
      loadAllData();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to reorder playlist.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleTrackEnabled = async (track: SoundtrackTrack) => {
    setActionLoading(true);
    try {
      const updatedPlaylist = soundtracks.map(t => {
        if (t.id === track.id) {
          const nextEnabled = t.enabled === false ? true : false;
          return {
            ...t,
            enabled: nextEnabled,
            is_default: !nextEnabled ? false : t.is_default
          };
        }
        return t;
      });

      const hasDefault = updatedPlaylist.some(t => t.is_default && t.enabled !== false);
      if (!hasDefault && updatedPlaylist.length > 0) {
        const firstEnabled = updatedPlaylist.find(t => t.enabled !== false);
        if (firstEnabled) firstEnabled.is_default = true;
      }

      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'soundtrack_playlist', value: updatedPlaylist, updated_at: new Date() });

      if (error) throw error;
      loadAllData();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to toggle track status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSetTrackDefault = async (track: SoundtrackTrack) => {
    if (track.enabled === false) {
      alert("Cannot set a disabled track as default.");
      return;
    }
    setActionLoading(true);
    try {
      const updatedPlaylist = soundtracks.map(t => ({
        ...t,
        is_default: t.id === track.id
      }));

      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'soundtrack_playlist', value: updatedPlaylist, updated_at: new Date() });

      if (error) throw error;
      loadAllData();
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to set default track.');
    } finally {
      setActionLoading(false);
    }
  };

  // Featured Manager handlers:
  const handleSaveFeaturedSettings = async () => {
    setActionLoading(true);
    try {
      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'featured_settings', value: { mode: featuredMode, interval: featuredInterval, sort_mode: sortMode }, updated_at: new Date() });
      if (error) throw error;
      confetti({ particleCount: 30 });
      alert('Featured settings saved successfully!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save featured settings.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleFeatured = async (memory: Memory, add: boolean) => {
    setActionLoading(true);
    try {
      const updates: any = { favorite_flag: add };
      if (add) {
        updates.featured_order = featuredMemories.length;
      }
      const { error } = await supabase.from('memories').update(updates).eq('id', memory.id);
      if (error) throw error;
      loadAllData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to update featured status.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleFeaturedReorder = async (fromIndex: number, toIndex: number) => {
    const updated = [...featuredMemories];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    setFeaturedMemories(updated);
    // Save order to DB
    for (let i = 0; i < updated.length; i++) {
      await supabase.from('memories').update({ featured_order: i }).eq('id', updated[i].id);
    }
  };

  const handleMoveFeatured = async (index: number, direction: 'up' | 'down') => {
    if (index === 0 && direction === 'up') return;
    if (index === featuredMemories.length - 1 && direction === 'down') return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    await handleFeaturedReorder(index, targetIndex);
  };

  // Memory Ordering handlers:
  const handleMemoryReorder = async (fromIndex: number, toIndex: number) => {
    const updated = [...orderedMemories];
    const [moved] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, moved);
    setOrderedMemories(updated);
    // Save order to DB  
    for (let i = 0; i < updated.length; i++) {
      await supabase.from('memories').update({ display_order: i }).eq('id', updated[i].id);
    }
  };

  const handleMoveMemory = async (index: number, direction: 'up' | 'down') => {
    if (index === 0 && direction === 'up') return;
    if (index === orderedMemories.length - 1 && direction === 'down') return;
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    await handleMemoryReorder(index, targetIndex);
  };

  const handleAutoNumber = async () => {
    setActionLoading(true);
    try {
      for (let i = 0; i < orderedMemories.length; i++) {
        await supabase.from('memories').update({ display_order: i }).eq('id', orderedMemories[i].id);
      }
      confetti({ particleCount: 30 });
      loadAllData();
      alert('Memories display order auto-numbered successfully!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to auto-number.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetToDateOrder = async () => {
    setActionLoading(true);
    try {
      const sorted = [...orderedMemories].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      for (let i = 0; i < sorted.length; i++) {
        await supabase.from('memories').update({ display_order: i }).eq('id', sorted[i].id);
      }
      loadAllData();
      confetti({ particleCount: 30 });
      alert('Memories display order reset to date order!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reset order.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReverseOrder = async () => {
    setActionLoading(true);
    try {
      const reversed = [...orderedMemories].reverse();
      for (let i = 0; i < reversed.length; i++) {
        await supabase.from('memories').update({ display_order: i }).eq('id', reversed[i].id);
      }
      loadAllData();
      confetti({ particleCount: 30 });
      alert('Memories display order reversed successfully!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to reverse order.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveSortMode = async () => {
    setActionLoading(true);
    try {
      const { data: existing } = await supabase.from('settings').select('value').eq('key', 'featured_settings').single();
      const currentVal = existing?.value || {};
      const { error } = await supabase
        .from('settings')
        .upsert({ key: 'featured_settings', value: { ...currentVal, sort_mode: sortMode }, updated_at: new Date() });
      if (error) throw error;
      confetti({ particleCount: 30 });
      alert('Sort mode saved successfully!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to save sort mode.');
    } finally {
      setActionLoading(false);
    }
  };


  // Memory Submit (CRUD logic)
  const handleMemorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionLoading(true);
    setErrorMsg(null);
    setUploadProgress(10); // Start progress tracker

    try {
      // 1. Determine Cover Image URL
      let cover_image = '';
      const coverPhoto = photoPreviews.find(p => p.isCover);
      
      setUploadProgress(25);

      if (coverPhoto) {
        if (coverPhoto.isExisting) {
          cover_image = coverPhoto.storagePath!;
        } else if (coverPhoto.file) {
          // Upload new cover file
          cover_image = await uploadMediaFile(coverPhoto.file, 'covers');
        }
      }

      setUploadProgress(40);

      // Memory Core inserts/updates
      const memoryPayload: any = {
        title: memTitle,
        description: memDesc,
        date: memDate || new Date().toISOString().split('T')[0],
        favorite_flag: memFav,
        category_id: memCat || null,
        location_id: memLoc || null,
        cover_image: cover_image || null,
        cover_mode: coverMode,
        cover_position: coverPosition
      };

      let memoryId = editingMemoryId;

      if (editingMemoryId) {
        // Edit Mode
        const { error } = await supabase.from('memories').update(memoryPayload).eq('id', editingMemoryId);
        if (error) {
          if (error.code === '42703' || error.code === 'PGRST204' || (error.message && error.message.includes('cover_mode'))) {
            const fallbackPayload = { ...memoryPayload };
            delete fallbackPayload.cover_mode;
            delete fallbackPayload.cover_position;
            const { error: fallbackError } = await supabase.from('memories').update(fallbackPayload).eq('id', editingMemoryId);
            if (fallbackError) throw fallbackError;
            console.warn("Database columns cover_mode/cover_position do not exist. Retried fallback payload.");
          } else {
            throw error;
          }
        }
        
        // Reset sub images to be rewritten in new order index
        await supabase.from('memory_images').delete().eq('memory_id', editingMemoryId);
      } else {
        // New Mode
        const { data, error } = await supabase.from('memories').insert([memoryPayload]).select();
        if (error) {
          if (error.code === '42703' || error.code === 'PGRST204' || (error.message && error.message.includes('cover_mode'))) {
            const fallbackPayload = { ...memoryPayload };
            delete fallbackPayload.cover_mode;
            delete fallbackPayload.cover_position;
            const { data: fallbackData, error: fallbackError } = await supabase.from('memories').insert([fallbackPayload]).select();
            if (fallbackError) throw fallbackError;
            memoryId = fallbackData[0].id;
            console.warn("Database columns cover_mode/cover_position do not exist. Retried fallback payload.");
          } else {
            throw error;
          }
        } else {
          memoryId = data[0].id;
        }
      }

      setUploadProgress(60);

      // 2. Process Multi-photos uploads (excluding cover if it's already set)
      if (memoryId) {
        const galleryPhotos = photoPreviews.filter(p => !p.isCover);
        for (let i = 0; i < galleryPhotos.length; i++) {
          const photo = galleryPhotos[i];
          let photoUrl = '';
          if (photo.isExisting) {
            photoUrl = photo.storagePath!;
          } else if (photo.file) {
            photoUrl = await uploadMediaFile(photo.file, 'photos');
          }
          
          if (photoUrl) {
            await supabase.from('memory_images').insert([{
              memory_id: memoryId,
              storage_path: photoUrl,
              order_index: i
            }]);
          }
        }
      }

      setUploadProgress(80);

      // 3. Process Video uploads (multiple)
      if (memoryId) {
        // Clear any old entries to prevent duplicates
        await supabase.from('memory_videos').delete().eq('memory_id', memoryId);

        for (const vid of videoPreviews) {
          let thumbnail_path = vid.existingThumbnailPath || null;
          
          if (vid.customThumbnailFile) {
            // Admin uploaded a custom thumbnail file
            thumbnail_path = await uploadMediaFile(vid.customThumbnailFile, 'covers');
          } else if (vid.file && vid.thumbnailUrl && vid.thumbnailUrl.startsWith('data:')) {
            // Auto-generated thumbnail
            try {
              const response = await fetch(vid.thumbnailUrl);
              const blob = await response.blob();
              const thumbFile = new File([blob], `thumb_${Date.now()}.jpg`, { type: 'image/jpeg' });
              thumbnail_path = await uploadMediaFile(thumbFile, 'covers');
            } catch (err) {
              console.error("Failed to upload video thumbnail file:", err);
            }
          }

          if (vid.file) {
            // New video file — upload it
            const videoUrl = await uploadMediaFile(vid.file, 'videos');
            
            await supabase.from('memory_videos').insert([{
              memory_id: memoryId,
              storage_path: videoUrl,
              thumbnail_path: thumbnail_path
            }]);
          } else if (vid.isExisting && vid.storagePath) {
            // Retain existing video (potentially with custom thumbnail path update)
            await supabase.from('memory_videos').insert([{
              memory_id: memoryId,
              storage_path: vid.storagePath,
              thumbnail_path: thumbnail_path
            }]);
          }
        }
      }

      setUploadProgress(90);

      // 4. Process Junction tags updates
      if (memoryId) {
        await supabase.from('memory_tags').delete().eq('memory_id', memoryId);
        if (memTags.length > 0) {
          const tagInserts = memTags.map(tagId => ({
            memory_id: memoryId,
            tag_id: tagId
          }));
          await supabase.from('memory_tags').insert(tagInserts);
        }
      }

      setUploadProgress(100);

      // Reset Forms
      setEditingMemoryId(null);
      setMemTitle('');
      setMemDesc('');
      setMemDate('');
      setMemFav(false);
      setMemCat('');
      setMemLoc('');
      setMemTags([]);
      setPhotoPreviews([]);
      setDeletedPhotos([]);
      setVideoPreviews([]);
      setCoverMode('smart_crop');
      setCoverPosition({ x: 50, y: 50 });

      confetti({ particleCount: 50 });
      loadAllData();
      alert('Memory saved successfully!');
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || 'Failed to save memory.');
    } finally {
      setActionLoading(false);
      setUploadProgress(null);
    }
  };

  const handleEditMemoryClick = async (memory: Memory) => {
    setEditingMemoryId(memory.id);
    setMemTitle(memory.title);
    setMemDesc(memory.description);
    setMemDate(memory.date);
    setMemFav(memory.favorite_flag);
    setMemCat(memory.category_id || '');
    setMemLoc(memory.location_id || '');
    setCoverMode((memory.cover_mode as any) || 'smart_crop');
    setCoverPosition(memory.cover_position || { x: 50, y: 50 });
    lastDetectedUrlRef.current = memory.cover_image || '';

    // Fetch memory tags selections
    const { data: mt } = await supabase.from('memory_tags').select('tag_id').eq('memory_id', memory.id);
    setMemTags(mt ? mt.map(t => t.tag_id) : []);

    // Set preview photo arrays
    const previews: PreviewPhoto[] = [];
    if (memory.cover_image) {
      previews.push({
        id: 'cover-' + Date.now(),
        previewUrl: memory.cover_image,
        isCover: true,
        isExisting: true,
        storagePath: memory.cover_image
      });
    }

    if (memory.memory_images && memory.memory_images.length > 0) {
      memory.memory_images.forEach((img, idx) => {
        if (img.storage_path === memory.cover_image) return; // avoid duplicates
        previews.push({
          id: `img-${idx}-${Date.now()}`,
          previewUrl: img.storage_path,
          isCover: false,
          isExisting: true,
          storagePath: img.storage_path
        });
      });
    }
    setPhotoPreviews(previews);
    setDeletedPhotos([]);

    // Set video file previews (all existing videos)
    if (memory.memory_videos && memory.memory_videos.length > 0) {
      const existingVids: PreviewVideo[] = memory.memory_videos.map((vid: any, idx: number) => ({
        id: `vid-${idx}-${Date.now()}`,
        previewUrl: vid.storage_path,
        thumbnailUrl: vid.thumbnail_path || null,
        isExisting: true,
        storagePath: vid.storage_path,
        existingThumbnailPath: vid.thumbnail_path || null
      }));
      setVideoPreviews(existingVids);
    } else {
      setVideoPreviews([]);
    }

    setActiveTab('memories');
    // Scroll to form top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteMemory = async (id: string) => {
    if (!confirm('Are you sure you want to delete this memory and all associated images/videos?')) return;
    await supabase.from('memories').delete().eq('id', id);
    loadAllData();
  };

  const handleTagToggle = (tagId: string) => {
    setMemTags(prev => 
      prev.includes(tagId) ? prev.filter(id => id !== tagId) : [...prev, tagId]
    );
  };

  if (!sessionChecked) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-2 border-[var(--ice)] border-t-[var(--sky)] rounded-full animate-spin mb-3"></div>
        <p className="text-xs text-muted-foreground">Authenticating admin portal…</p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-20">
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
      
      {/* Sidebar admin panel navigation */}
      <div className="lg:col-span-1 album-card p-4 sm:p-5 rounded-2xl space-y-4 flex flex-col justify-between lg:sticky lg:top-24">
        <div className="space-y-4">
          <div className="border-b border-border pb-3 flex items-center justify-between">
            <span className="text-[11px] uppercase font-semibold text-[var(--deep-blue)] tracking-[0.2em]">Admin Panel</span>
            <span className="h-2 w-2 rounded-full bg-[var(--sky)]"></span>
          </div>

          <div className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible no-scrollbar pb-1 lg:pb-0">
            {[
              { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
              { id: 'memories', label: 'Manage Memories', icon: FileText },
              { id: 'soundtracks', label: 'Soundtrack Manager', icon: Music },
              { id: 'featured', label: 'Featured Manager', icon: Star },
              { id: 'ordering', label: 'Memory Ordering', icon: RefreshCw },
              { id: 'categories', label: 'Categories', icon: FolderPlus },
              { id: 'locations', label: 'Locations', icon: MapPin },
              { id: 'tags', label: 'Tags', icon: Tag },
              { id: 'settings', label: 'Friendship Settings', icon: Settings },
            ].map(tab => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id as any);
                    setErrorMsg(null);
                  }}
                  className={`shrink-0 flex items-center space-x-2.5 px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-medium text-left transition-colors cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                      : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="whitespace-nowrap">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center space-x-2.5 px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-medium text-[var(--deep-blue)] hover:bg-[var(--ice)]/70 transition-colors text-left cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign out</span>
        </button>
      </div>

      {/* Main Admin Contents view */}
      <div className="lg:col-span-3 album-card p-5 sm:p-7 md:p-8 rounded-3xl relative space-y-6 min-w-0">
        
        {errorMsg && (
          <div className="p-4 bg-rose-500/10 border border-rose-500/20 text-rose-700 dark:text-rose-300 rounded-xl text-xs flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Tab 1: Dashboard Widgets */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8">
            <div className="space-y-1">
              <h2 className="text-2xl font-serif font-bold text-foreground">Admin Dashboard</h2>
              <p className="text-xs text-muted-foreground">General metrics and storage stats for Vasu & Mini's memory cosmos.</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass p-4 rounded-xl border dark:border-white/5 border-slate-200/50">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Memories</span>
                <p className="text-2xl font-black text-cyan-500 font-mono mt-1">{stats.totalMemories}</p>
              </div>
              <div className="glass p-4 rounded-xl border dark:border-white/5 border-slate-200/50">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Photos</span>
                <p className="text-2xl font-black text-sky-500 font-mono mt-1">{stats.totalPhotos}</p>
              </div>
              <div className="glass p-4 rounded-xl border dark:border-white/5 border-slate-200/50">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Videos</span>
                <p className="text-2xl font-black text-foreground font-mono mt-1">{stats.totalVideos}</p>
              </div>
              <div className="glass p-4 rounded-xl border dark:border-white/5 border-slate-200/50">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Landmarks</span>
                <p className="text-2xl font-black text-foreground font-mono mt-1">{stats.totalLocations}</p>
              </div>
            </div>

            {/* Recent Uploads Table */}
            <div className="space-y-3 pt-2">
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest block border-b border-border/30 pb-2">
                Recent Memories Ledger
              </span>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border/30 text-muted-foreground">
                      <th className="py-2.5">Memory Info</th>
                      <th className="py-2.5">Date</th>
                      <th className="py-2.5">Flags</th>
                      <th className="py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {memories.length > 0 ? (
                      memories.slice(0, 8).map(mem => (
                        <tr key={mem.id} className="border-b border-border/10 hover:bg-black/10 dark:hover:bg-white/5">
                          <td className="py-3 flex items-center space-x-2.5">
                            {mem.cover_image ? (
                              <img src={mem.cover_image} alt="" className="w-8 h-8 rounded object-cover" />
                            ) : (
                              <div className="w-8 h-8 bg-muted rounded flex items-center justify-center text-[10px] font-bold">V&M</div>
                            )}
                            <span className="font-bold text-foreground truncate max-w-[200px]">{mem.title}</span>
                          </td>
                          <td className="py-3 text-muted-foreground font-mono">{mem.date}</td>
                          <td className="py-3">
                            {mem.favorite_flag && <Heart className="w-3.5 h-3.5 text-cyan-500 fill-current" />}
                          </td>
                          <td className="py-3 text-right space-x-2">
                            <button
                              onClick={() => handleEditMemoryClick(mem)}
                              className="p-1 hover:bg-cyan-500/10 text-cyan-500 rounded cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteMemory(mem.id)}
                              className="p-1 hover:bg-cyan-500/10 text-cyan-500 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-muted-foreground italic">No memories created. Click "Manage Memories" to add one!</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

        {/* Tab 2: Memories Manager */}
        {activeTab === 'memories' && (
          <div className="space-y-8">
            <div className="space-y-1">
              <h2 className="text-2xl font-serif font-bold text-foreground">
                {editingMemoryId ? 'Edit Memory record' : 'Create Memory record'}
              </h2>
              <p className="text-xs text-muted-foreground">Add metadata, tags, and multi-media assets to create a memory card.</p>
            </div>

            {/* Memory Creation Form */}
            <form onSubmit={handleMemorySubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              <div className="space-y-3">
                {/* Title */}
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Memory Title</label>
                  <input
                    type="text"
                    required
                    value={memTitle}
                    onChange={(e) => setMemTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all"
                    placeholder="Enter visual headline..."
                  />
                </div>

                {/* Description */}
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Memory Narrative</label>
                  <textarea
                    rows={4}
                    value={memDesc}
                    onChange={(e) => setMemDesc(e.target.value)}
                    className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all resize-none"
                    placeholder="Describe the story, thoughts, and memories..."
                  />
                </div>

                {/* Date */}
                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Date (YYYY-MM-DD)</label>
                  <input
                    type="text"
                    required
                    value={memDate}
                    onChange={(e) => setMemDate(e.target.value)}
                    placeholder="YYYY-MM-DD (e.g. 2026-06-04)"
                    className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all font-mono"
                  />
                </div>
              </div>

              <div className="space-y-3">
                {/* Dropdowns: Categories and Locations */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Category</label>
                    <select
                       value={memCat}
                       onChange={(e) => setMemCat(e.target.value)}
                       className="w-full px-3 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all cursor-pointer dark:bg-slate-900 bg-white"
                    >
                      <option value="" className="bg-white dark:bg-slate-900 text-foreground">None</option>
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id} className="bg-white dark:bg-slate-900 text-foreground">{cat.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Location</label>
                    <select
                      value={memLoc}
                      onChange={(e) => setMemLoc(e.target.value)}
                      className="w-full px-3 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all cursor-pointer dark:bg-slate-900 bg-white"
                    >
                      <option value="" className="bg-white dark:bg-slate-900 text-foreground">None</option>
                      {locations.map(loc => (
                        <option key={loc.id} value={loc.id} className="bg-white dark:bg-slate-900 text-foreground">{loc.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Modern Photos Upload Zone */}
                <div className="space-y-1 md:col-span-2">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider flex items-center space-x-1">
                    <ImageIcon className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Memory Photos ({photoPreviews.length} selected)</span>
                  </label>
                  
                  {/* Drag-and-drop container */}
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsPhotoDragging(true); }}
                    onDragLeave={() => setIsPhotoDragging(false)}
                    onDrop={(e) => { e.preventDefault(); setIsPhotoDragging(false); handlePhotosAdded(e.dataTransfer.files); }}
                    onClick={() => document.getElementById('photo-input')?.click()}
                    className={`w-full p-6 border-2 border-dashed rounded-2xl glass-premium cursor-pointer text-center transition-all duration-300 flex flex-col items-center justify-center space-y-2 min-h-[120px] select-none ${
                      isPhotoDragging 
                        ? 'border-cyan-500 bg-cyan-500/5 shadow-lg shadow-cyan-500/10' 
                        : 'border-slate-200/60 dark:border-white/10 hover:border-cyan-500/40 hover:dark:border-cyan-400/20'
                    }`}
                  >
                    <input
                      type="file"
                      id="photo-input"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => handlePhotosAdded(e.target.files)}
                    />
                    <Upload className="w-6 h-6 text-cyan-500 animate-bounce" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-foreground">Drag & Drop memory images here</p>
                      <p className="text-[10px] text-muted-foreground">or click to browse local files (PNG, JPG, WEBP)</p>
                    </div>
                  </div>

                  {/* Thumbnail Preview Grid */}
                  {photoPreviews.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
                      {photoPreviews.map((photo, index) => (
                        <div
                          key={photo.id}
                          draggable
                          onDragStart={() => setDraggedPhotoIndex(index)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handlePhotoDrop(index)}
                          className={`group relative rounded-xl border overflow-hidden bg-black/20 p-1.5 flex flex-col justify-between aspect-square transition-all cursor-grab active:cursor-grabbing ${
                            photo.isCover 
                              ? 'border-cyan-500 ring-2 ring-cyan-500/30 font-bold' 
                              : 'border-slate-200/50 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          {/* Image preview */}
                          <div className="relative flex-1 rounded-lg overflow-hidden bg-slate-900 shadow-inner">
                            <img src={photo.previewUrl} alt="" className="w-full h-full object-cover animate-[fadeIn_0.3s_ease-out]" />
                            
                            {/* Badges / Controls inside image */}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={(e) => { 
                                  e.stopPropagation(); 
                                  openEditorForPhoto(photo.id, photo.previewUrl, photo.file?.name || 'memory_photo.jpg'); 
                                }}
                                className="p-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-slate-950 transition-all scale-95 hover:scale-100 cursor-pointer font-bold"
                                title="Edit photo"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => { e.stopPropagation(); handleRemovePhoto(photo); }}
                                className="p-1.5 rounded-lg bg-red-500/80 hover:bg-red-500 text-white transition-all scale-95 hover:scale-100 cursor-pointer"
                                title="Remove photo"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            
                            {photo.isCover && (
                              <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-cyan-500 text-[8px] font-bold text-slate-950 shadow-md uppercase tracking-wider flex items-center gap-1">
                                <Star className="w-2.5 h-2.5 fill-current" />
                                <span>Cover</span>
                              </span>
                            )}
                          </div>

                          {/* File info footer */}
                          <div className="mt-2 text-left space-y-1">
                            {photo.file ? (
                              <>
                                <p className="text-[9px] text-foreground font-bold truncate" title={photo.file.name}>{photo.file.name}</p>
                                <p className="text-[8px] text-muted-foreground font-mono">{formatFileSize(photo.file.size)}</p>
                              </>
                            ) : (
                              <>
                                <p className="text-[9px] text-foreground font-bold truncate">Uploaded Asset</p>
                                <p className="text-[8px] text-cyan-500 font-semibold font-mono">Live URL</p>
                              </>
                            )}

                            {/* Cover selector button */}
                            {!photo.isCover && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPhotoPreviews(prev => prev.map(p => ({ ...p, isCover: p.id === photo.id })));
                                }}
                                className="w-full text-center text-[8px] uppercase tracking-wider font-bold py-1 rounded bg-slate-200/50 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-foreground cursor-pointer transition-colors"
                              >
                                Set as Cover
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Optional Adjust Cover Position section */}
                {photoPreviews.some(p => p.isCover) && (
                  <div className="p-4 rounded-2xl border border-slate-200/60 dark:border-white/10 glass-premium space-y-4 md:col-span-2">
                    <div className="flex items-center justify-between border-b border-slate-200/50 dark:border-white/5 pb-2.5">
                      <label className="text-xs font-bold text-foreground flex items-center space-x-1.5">
                        <ImageIcon className="w-4 h-4 text-cyan-500" />
                        <span>Adjust Cover Position</span>
                      </label>
                      <span className="text-[10px] text-muted-foreground">Customize card appearance</span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Interactive Preview Box */}
                      <div className="space-y-2">
                        <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Card Crop Preview (Aspect Ratio 4:3)</label>
                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-slate-900 border border-slate-200/50 dark:border-white/5 flex items-center justify-center">
                          {/* The actual image */}
                          <img
                            src={photoPreviews.find(p => p.isCover)?.previewUrl}
                            alt="Cover Preview"
                            className="w-full h-full transition-all duration-200"
                            style={{
                              objectFit: coverMode === 'contain' ? 'contain' : coverMode === 'fill' ? 'fill' : 'cover',
                              objectPosition: coverMode === 'smart_crop' ? `${coverPosition.x}% ${coverPosition.y}%` : 'center'
                            }}
                          />
                          
                          {/* Focal point indicator dot (only in smart crop mode) */}
                          {coverMode === 'smart_crop' && (
                            <div 
                              className="absolute w-4 h-4 rounded-full border-2 border-white bg-cyan-500/80 shadow-md transform -translate-x-1/2 -translate-y-1/2 cursor-move flex items-center justify-center"
                              style={{
                                left: `${coverPosition.x}%`,
                                top: `${coverPosition.y}%`
                              }}
                            >
                              <span className="absolute w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                            </div>
                          )}
                        </div>
                        {coverMode === 'smart_crop' && (
                          <p className="text-[10px] text-muted-foreground italic text-center">
                            Focal Point: {coverPosition.x}% Horizontal, {coverPosition.y}% Vertical
                          </p>
                        )}
                      </div>

                      {/* Controls Panel */}
                      <div className="space-y-4 flex flex-col justify-center">
                        {/* Cover Mode Dropdown */}
                        <div className="space-y-1">
                          <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Cover Mode</label>
                          <select
                            value={coverMode}
                            onChange={(e) => setCoverMode(e.target.value as any)}
                            className="w-full px-3 py-2 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all cursor-pointer dark:bg-slate-900 bg-white"
                          >
                            <option value="smart_crop" className="bg-white dark:bg-slate-900 text-foreground">Smart Crop (Focal-point cover)</option>
                            <option value="fill" className="bg-white dark:bg-slate-900 text-foreground">Fill (Stretches cover)</option>
                            <option value="contain" className="bg-white dark:bg-slate-900 text-foreground">Contain (Shows whole image)</option>
                          </select>
                        </div>

                        {/* Crop Adjustment Sliders */}
                        {coverMode === 'smart_crop' && (
                          <div className="space-y-3 p-3 rounded-xl bg-slate-100/30 dark:bg-white/5 border border-slate-200/40 dark:border-white/5">
                            {/* Horizontal Slider */}
                            <div className="space-y-1">
                              <div className="flex justify-between items-center text-[10px] text-muted-foreground font-bold">
                                <span>Move Left / Right (X-axis)</span>
                                <span className="font-mono">{coverPosition.x}%</span>
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="100"
                                value={coverPosition.x}
                                onChange={(e) => setCoverPosition(prev => ({ ...prev, x: parseInt(e.target.value) }))}
                                className="w-full h-1 bg-slate-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                              />
                            </div>

                            {/* Vertical Slider */}
                            <div className="space-y-1">
                              <div className="flex justify-between items-center text-[10px] text-muted-foreground font-bold">
                                <span>Move Up / Down (Y-axis)</span>
                                <span className="font-mono">{coverPosition.y}%</span>
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="100"
                                value={coverPosition.y}
                                onChange={(e) => setCoverPosition(prev => ({ ...prev, y: parseInt(e.target.value) }))}
                                className="w-full h-1 bg-slate-200 dark:bg-white/10 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                              />
                            </div>

                            {/* Recalculate / Smart Detect button */}
                            <button
                              type="button"
                              onClick={async () => {
                                const url = photoPreviews.find(p => p.isCover)?.previewUrl;
                                if (url) {
                                  setActionLoading(true);
                                  try {
                                    const pos = await detectFocalPoint(url);
                                    setCoverPosition(pos);
                                  } catch (err) {
                                    console.error("Manual focal detection failed:", err);
                                  } finally {
                                    setActionLoading(false);
                                  }
                                }
                              }}
                              className="w-full mt-2 py-1.5 px-3 rounded-lg border border-cyan-500/30 hover:border-cyan-500 text-cyan-500 text-[10px] font-bold uppercase tracking-wider transition-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Re-run Smart Detection</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Modern Video Upload Zone — Multi-Video */}
                <div className="space-y-1 md:col-span-2 border-t dark:border-white/5 border-slate-200/50 pt-4">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider flex items-center space-x-1">
                    <Play className="w-3.5 h-3.5 text-cyan-500" />
                    <span>Memory Video Clips (Optional MP4/Quicktime)</span>
                    {videoPreviews.length > 0 && (
                      <span className="ml-2 text-[9px] bg-cyan-500/15 text-cyan-500 px-2 py-0.5 rounded-full font-mono">
                        {videoPreviews.length} clip{videoPreviews.length !== 1 ? 's' : ''}
                      </span>
                    )}
                  </label>

                  {/* Global Format Compatibility Alert */}
                  {videoPreviews.some(v => v.warnings && v.warnings.length > 0) && (
                    <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-500 flex items-start space-x-2.5 shadow-sm">
                      <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-bold">Format Compatibility Alert</p>
                        <p className="text-[10px] text-amber-500/90 leading-relaxed">
                          One or more uploaded clips are encoded in non-standard formats (e.g. WebM, H.265/HEVC). 
                          While you can still save them, they might fail playback on iOS/Safari, older Android devices, or desktop Chrome. 
                          For universal compatibility, we recommend converting them to **H.264 (video) + AAC (audio)** inside an **MP4** container before uploading.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Drag-and-drop Video Container */}
                  <div
                    onDragOver={(e) => { e.preventDefault(); setIsVideoDragging(true); }}
                    onDragLeave={() => setIsVideoDragging(false)}
                    onDrop={(e) => { e.preventDefault(); setIsVideoDragging(false); handleVideoAdded(e.dataTransfer.files); }}
                    onClick={() => document.getElementById('video-input')?.click()}
                    className={`w-full p-6 border-2 border-dashed rounded-2xl glass-premium cursor-pointer text-center transition-all duration-300 flex flex-col items-center justify-center space-y-2 min-h-[120px] select-none ${
                      isVideoDragging 
                        ? 'border-cyan-500 bg-cyan-500/5 shadow-lg shadow-cyan-500/10' 
                        : 'border-slate-200/60 dark:border-white/10 hover:border-cyan-500/40 hover:dark:border-cyan-400/20'
                    }`}
                  >
                    <input
                      type="file"
                      id="video-input"
                      accept="video/*"
                      multiple
                      className="hidden"
                      onChange={(e) => { handleVideoAdded(e.target.files); e.target.value = ''; }}
                    />
                    <Play className="w-6 h-6 text-cyan-500" />
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-foreground">Drag & Drop Videos here</p>
                      <p className="text-[10px] text-muted-foreground">or click to browse local files (multiple video clips supported)</p>
                    </div>
                  </div>

                  {/* Video Previews Grid */}
                  {videoPreviews.length > 0 && (
                    <div className="space-y-2 mt-3">
                      {videoPreviews.map((vid) => (
                        <div key={vid.id} className="flex flex-col sm:flex-row items-center gap-4 p-3 bg-black/10 dark:bg-black/20 rounded-xl border dark:border-white/5 border-slate-200/80 text-left w-full">
                          {/* Video Thumbnail Preview */}
                          <div className="w-24 aspect-[16/10] bg-slate-900 rounded-lg overflow-hidden border dark:border-white/10 border-slate-200 relative flex-shrink-0 flex items-center justify-center shadow-inner">
                            {vid.thumbnailUrl ? (
                              <img src={vid.thumbnailUrl} alt="Thumbnail preview" className="w-full h-full object-cover" />
                            ) : (
                              <Play className="w-6 h-6 text-cyan-500 animate-pulse" />
                            )}
                            <span className="absolute bottom-1 right-1 text-[7px] uppercase font-bold tracking-wider bg-black/75 px-1 py-0.5 rounded text-white font-mono">
                              {vid.isExisting ? 'Saved' : 'Auto Thumb'}
                            </span>
                          </div>

                          {/* File Details */}
                          <div className="flex-1 truncate space-y-1">
                            {vid.file ? (
                              <>
                                <div className="flex items-center space-x-2">
                                  <p className="text-xs font-bold text-foreground truncate" title={vid.file.name}>{vid.file.name}</p>
                                  {vid.duration !== undefined && vid.duration !== null && (
                                    <span className="text-[9px] bg-cyan-500/10 text-cyan-500 border border-cyan-500/20 px-1.5 py-0.5 rounded font-mono font-bold">
                                      {Math.floor(vid.duration / 60)}:{(Math.floor(vid.duration % 60) < 10 ? '0' : '') + Math.floor(vid.duration % 60)}
                                    </span>
                                  )}
                                </div>
                                
                                {vid.isValidating ? (
                                  <div className="flex items-center space-x-1.5 text-[9px] text-cyan-500 font-medium">
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                    <span>Analyzing media container & tracks...</span>
                                  </div>
                                ) : (
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[9px] text-muted-foreground font-mono">
                                    <span>Container: <strong className="text-foreground uppercase">{vid.container || 'Unknown'}</strong></span>
                                    {vid.videoCodec && (
                                      <>
                                        <span>•</span>
                                        <span>Video: <strong className="text-foreground">{CODEC_LABELS[vid.videoCodec] || vid.videoCodec}</strong></span>
                                      </>
                                    )}
                                    {vid.audioCodec && (
                                      <>
                                        <span>•</span>
                                        <span>Audio: <strong className="text-foreground">{CODEC_LABELS[vid.audioCodec] || vid.audioCodec}</strong></span>
                                      </>
                                    )}
                                    <span>•</span>
                                    <span>Size: <strong className="text-foreground">{formatFileSize(vid.file.size)}</strong></span>
                                  </div>
                                )}
                              </>
                            ) : (
                              <>
                                <p className="text-xs font-bold text-foreground truncate">Live Video Asset</p>
                                <p className="text-[9px] text-cyan-500 font-semibold font-mono font-bold">Streaming Database Link</p>
                              </>
                            )}
                            {/* Custom Thumbnail Upload Controls */}
                            {!vid.isValidating && (
                              <div className="flex items-center space-x-2 mt-1.5 flex-wrap gap-y-1.5">
                                <button
                                  type="button"
                                  onClick={() => document.getElementById(`custom-thumb-input-${vid.id}`)?.click()}
                                  className="px-2.5 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/20 text-cyan-500 rounded-lg text-[9px] font-bold cursor-pointer transition-all flex items-center space-x-1"
                                >
                                  <ImageIcon className="w-3.5 h-3.5" />
                                  <span>{vid.customThumbnailFile || vid.thumbnailUrl ? 'Change Thumbnail' : 'Upload Thumbnail'}</span>
                                </button>
                                {(vid.customThumbnailFile || vid.thumbnailUrl) && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const url = vid.thumbnailUrl || '';
                                      openEditorForVideoThumbnail(vid.id, url, 'video_thumb.jpg');
                                    }}
                                    className="px-2.5 py-1 bg-cyan-500 hover:bg-cyan-600 text-slate-950 rounded-lg text-[9px] font-bold cursor-pointer transition-all flex items-center space-x-1"
                                  >
                                    <Edit2 className="w-3.5 h-3.5" />
                                    <span>Edit Thumbnail</span>
                                  </button>
                                )}
                                <input
                                  type="file"
                                  id={`custom-thumb-input-${vid.id}`}
                                  accept="image/*"
                                  className="hidden"
                                  onChange={(e) => handleCustomThumbnailUpload(vid.id, e.target.files)}
                                />
                                {vid.customThumbnailFile && (
                                  <span className="text-[9px] text-emerald-500 font-semibold font-mono flex items-center space-x-1 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                                    <span>Custom: {vid.customThumbnailFile.name}</span>
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Warnings Display */}
                          {vid.warnings && vid.warnings.length > 0 && (
                            <div className="mt-1.5 p-2 bg-amber-500/10 border border-amber-500/20 rounded-lg text-[9px] text-amber-500 space-y-0.5 leading-relaxed w-full col-span-full">
                              {vid.warnings.map((w, idx) => (
                                <div key={idx} className="flex items-start space-x-1">
                                  <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                                  <span>{w}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveVideo(vid.id)}
                            className="px-3 py-1.5 bg-red-500/10 hover:bg-red-500/20 text-red-500 border border-red-500/20 rounded-lg text-xs font-bold transition-all cursor-pointer"
                          >
                            Remove Clip
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Upload Progress Indicator widget */}
                {uploadProgress !== null && (
                  <div className="md:col-span-2 p-3.5 bg-cyan-500/5 border border-cyan-500/20 rounded-xl space-y-1.5">
                    <div className="flex justify-between items-center text-[10px] uppercase font-bold tracking-wider text-cyan-500 font-mono">
                      <span>Syncing Media Cosmos...</span>
                      <span>{uploadProgress}%</span>
                    </div>
                    <div className="w-full bg-slate-200 dark:bg-slate-900 rounded-full h-1.5 overflow-hidden">
                      <div className="bg-gradient-to-r from-cyan-500 to-sky-500 h-full transition-all duration-300" style={{ width: `${uploadProgress}%` }}></div>
                    </div>
                  </div>
                )}
              </div>

              {/* Tags Checklist */}
              <div className="md:col-span-2 space-y-1.5">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Milestone tags selection</span>
                <div className="flex flex-wrap gap-2">
                  {tags.map(tag => {
                    const isSelected = memTags.includes(tag.id);
                    return (
                      <button
                        key={tag.id}
                        type="button"
                        onClick={() => handleTagToggle(tag.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                          isSelected 
                            ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-500' 
                            : 'border-border/40 text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        {tag.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Favorites Checkbox */}
              <div className="md:col-span-2 flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="memFavCheckbox"
                  checked={memFav}
                  onChange={(e) => setMemFav(e.target.checked)}
                  className="rounded border-border text-cyan-500 focus:ring-cyan-500 h-4 w-4 bg-transparent cursor-pointer"
                />
                <label htmlFor="memFavCheckbox" className="text-xs font-bold text-foreground cursor-pointer flex items-center space-x-1">
                  <Star className="w-3.5 h-3.5 text-amber-500 fill-current" />
                  <span>Feature on Homepage Constellation (Mark Favorite)</span>
                </label>
              </div>

              {/* Form submit footer */}
              <div className="md:col-span-2 pt-4 border-t border-border/30 flex justify-end space-x-3">
                {editingMemoryId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMemoryId(null);
                      setMemTitle('');
                      setMemDesc('');
                      setMemDate('');
                      setMemFav(false);
                      setMemCat('');
                      setMemLoc('');
                      setMemTags([]);
                      setPhotoPreviews([]);
                      setDeletedPhotos([]);
                      setVideoPreviews([]);
                    }}
                    className="px-5 py-2.5 border border-border hover:bg-muted text-foreground text-xs font-bold rounded-xl transition-all cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-sky-500 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer"
                >
                  {actionLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>{editingMemoryId ? 'Update Memory' : 'Create Memory'}</span>
                </button>
              </div>

            </form>
          </div>
        )}

        {/* Tab 3: Soundtrack Manager */}
        {activeTab === 'soundtracks' && (
          <div className="space-y-8 animate-[fadeIn_0.3s_ease-out]">
            <div className="space-y-1">
              <h2 className="text-2xl font-serif font-bold text-foreground">
                Soundtrack Manager
              </h2>
              <p className="text-xs text-muted-foreground">Upload and manage audio files for the digital memory music player.</p>
            </div>

            {/* Soundtrack form */}
            <form onSubmit={handleSoundtrackSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-100/40 dark:bg-black/20 rounded-2xl p-5 border dark:border-white/5 border-slate-200/80">
              <div className="md:col-span-2 border-b dark:border-white/5 border-slate-200/50 pb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-cyan-500">
                  {editingTrackId ? `Editing Track: ${trackName}` : 'Add New Soundtrack Track'}
                </span>
                {editingTrackId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingTrackId(null);
                      setTrackName('');
                      setTrackArtist('');
                      setTrackAudioFile(null);
                      setTrackArtworkFile(null);
                      setTrackEnabled(true);
                      setTrackIsDefault(false);
                    }}
                    className="text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                  >
                    Cancel Editing
                  </button>
                )}
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Song Name</label>
                <input
                  type="text"
                  required
                  value={trackName}
                  onChange={(e) => setTrackName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all"
                  placeholder="e.g. Bairan – Animated Love Story"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Artist</label>
                <input
                  type="text"
                  required
                  value={trackArtist}
                  onChange={(e) => setTrackArtist(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all"
                  placeholder="e.g. Banjaare"
                />
              </div>

              {/* Audio file upload */}
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">
                  Audio File (.mp3, .m4a, .wav)
                </label>
                <input
                  type="file"
                  accept="audio/*"
                  required={!editingTrackId}
                  onChange={(e) => setTrackAudioFile(e.target.files?.[0] || null)}
                  className="w-full file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-cyan-500/10 file:text-cyan-500 hover:file:bg-cyan-500/20 text-xs text-muted-foreground outline-none cursor-pointer border border-slate-200/80 dark:border-border/40 p-1.5 rounded-xl bg-slate-100/40 dark:bg-black/5"
                />
                {editingTrackId && (
                  <p className="text-[9px] text-muted-foreground italic mt-0.5 text-left">Leave empty to keep existing audio file.</p>
                )}
              </div>

              {/* Album artwork upload */}
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">
                  Album Artwork Image (Optional)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setTrackArtworkFile(e.target.files?.[0] || null)}
                  className="w-full file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-cyan-500/10 file:text-cyan-500 hover:file:bg-cyan-500/20 text-xs text-muted-foreground outline-none cursor-pointer border border-slate-200/80 dark:border-border/40 p-1.5 rounded-xl bg-slate-100/40 dark:bg-black/5"
                />
              </div>

              {/* Status toggles */}
              <div className="md:col-span-2 flex items-center space-x-6 pt-2">
                <label className="flex items-center space-x-2 text-xs text-foreground cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={trackEnabled}
                    onChange={(e) => setTrackEnabled(e.target.checked)}
                    className="rounded border-border text-cyan-500 focus:ring-cyan-500 h-4 w-4 bg-transparent cursor-pointer"
                  />
                  <span>Enable Song in Playlist</span>
                </label>

                <label className="flex items-center space-x-2 text-xs text-foreground cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={trackIsDefault}
                    onChange={(e) => setTrackIsDefault(e.target.checked)}
                    className="rounded border-border text-cyan-500 focus:ring-cyan-500 h-4 w-4 bg-transparent cursor-pointer"
                  />
                  <span>Set as Start Default Song</span>
                </label>
              </div>

              <div className="md:col-span-2 flex justify-end space-x-2 pt-2 border-t dark:border-white/5 border-slate-200/50">
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-6 py-2.5 bg-gradient-to-r from-cyan-500 to-sky-500 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer font-semibold"
                >
                  {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>{editingTrackId ? 'Save Edits' : 'Add Song to Playlist'}</span>
                </button>
              </div>
            </form>

            {/* List of current soundtracks */}
            <div className="space-y-3 pt-4 border-t dark:border-white/5 border-slate-200/50">
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest block pb-1 text-left">
                Playlist Management ({soundtracks.length} Songs)
              </span>
              
              <div className="grid grid-cols-1 gap-3">
                {soundtracks.map((track, index) => (
                  <div key={track.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-2xl bg-slate-100/40 dark:bg-black/10 border border-slate-200/80 dark:border-border/10 gap-4">
                    
                    <div className="flex items-center space-x-3.5 truncate text-left flex-1">
                      <div className="w-12 h-12 rounded-xl bg-cyan-500/10 text-cyan-500 flex items-center justify-center flex-shrink-0 border dark:border-white/5 border-slate-200/80 overflow-hidden">
                        {track.artwork_url ? (
                          <img src={track.artwork_url} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <Music className="w-5 h-5" />
                        )}
                      </div>
                      <div className="truncate">
                        <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                          <p className="text-xs font-bold text-foreground truncate leading-tight">{track.name}</p>
                          {track.is_default && (
                            <span className="text-[7.5px] bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Default</span>
                          )}
                          {track.enabled === false && (
                            <span className="text-[7.5px] bg-red-500/10 text-red-500 border border-red-500/20 px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">Disabled</span>
                          )}
                        </div>
                        <p className="text-[10px] text-muted-foreground truncate mt-0.5 font-medium">{track.artist}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 flex-wrap flex-shrink-0">
                      {/* Order buttons */}
                      <div className="flex items-center bg-black/5 dark:bg-white/5 p-1 rounded-xl border dark:border-white/5 border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => handleMoveTrack(index, 'up')}
                          disabled={index === 0}
                          className="p-1 hover:bg-slate-200/50 hover:dark:bg-white/10 rounded transition-colors text-muted-foreground disabled:opacity-30 cursor-pointer"
                          title="Move Up"
                        >
                          <ChevronRight className="w-3.5 h-3.5 -rotate-90" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveTrack(index, 'down')}
                          disabled={index === soundtracks.length - 1}
                          className="p-1 hover:bg-slate-200/50 hover:dark:bg-white/10 rounded transition-colors text-muted-foreground disabled:opacity-30 cursor-pointer"
                          title="Move Down"
                        >
                          <ChevronRight className="w-3.5 h-3.5 rotate-90" />
                        </button>
                      </div>

                      <div className="flex items-center space-x-1.5">
                        <button
                          onClick={() => handleToggleTrackEnabled(track)}
                          className={`text-[10px] font-bold px-2.5 py-1.5 rounded-lg border transition-all cursor-pointer ${
                            track.enabled !== false 
                              ? 'border-red-500/25 bg-red-500/5 text-red-550 hover:bg-red-500/10' 
                              : 'border-emerald-500/25 bg-emerald-500/5 text-emerald-500 hover:bg-emerald-500/10'
                          }`}
                        >
                          {track.enabled !== false ? 'Disable' : 'Enable'}
                        </button>
                        
                        <button
                          onClick={() => handleSetTrackDefault(track)}
                          disabled={track.enabled === false || track.is_default}
                          className="text-[10px] font-bold border border-cyan-500/20 bg-cyan-500/5 text-cyan-600 dark:text-cyan-400 hover:bg-cyan-500/10 px-2.5 py-1.5 rounded-lg disabled:opacity-40 cursor-pointer"
                        >
                          Make Default
                        </button>

                        <button
                          onClick={() => handleEditTrackClick(track)}
                          className="p-1.5 hover:bg-cyan-500/15 text-cyan-500 rounded-lg cursor-pointer border border-cyan-500/20"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteTrack(track.id)}
                          className="p-1.5 hover:bg-red-500/15 text-red-550 rounded-lg cursor-pointer border border-red-500/25"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                  </div>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* Tab: Featured Manager */}
        {activeTab === 'featured' && (
          <div className="space-y-8">
            <div className="space-y-1 text-left">
              <h2 className="text-2xl font-serif font-bold text-foreground">Featured Manager</h2>
              <p className="text-xs text-muted-foreground">Manage memories featured on the homepage hero section carousel.</p>
            </div>

            {/* Display Mode Settings */}
            <div className="p-5 glass border border-slate-200/80 dark:border-white/5 rounded-2xl space-y-4">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest border-b border-slate-200/80 dark:border-white/5 pb-2 text-left">
                Carousel Settings
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {['auto', 'manual', 'random'].map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setFeaturedMode(mode as any)}
                    className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
                      featuredMode === mode
                        ? 'border-cyan-500 bg-cyan-500/5 text-cyan-500'
                        : 'border-slate-200/80 dark:border-border/40 hover:bg-slate-100/40 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="text-xs font-bold capitalize">{mode === 'auto' ? 'Automatic Rotation' : mode === 'manual' ? 'Manual Ordering' : 'Random Mode'}</div>
                    <div className="text-[10px] text-muted-foreground mt-1">
                      {mode === 'auto' && 'Automatically rotate memories on interval.'}
                      {mode === 'manual' && 'Show in custom drag-and-drop order.'}
                      {mode === 'random' && 'Show featured memories in random order.'}
                    </div>
                  </button>
                ))}
              </div>

              {featuredMode === 'auto' && (
                <div className="space-y-2 max-w-md text-left">
                  <div className="flex justify-between text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                    <span>Rotation Interval</span>
                    <span className="text-cyan-500 font-mono">{featuredInterval} seconds</span>
                  </div>
                  <input
                    type="range"
                    min={8}
                    max={20}
                    value={featuredInterval}
                    onChange={(e) => setFeaturedInterval(parseInt(e.target.value))}
                    className="w-full accent-cyan-500 h-1 bg-slate-200 dark:bg-border rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              )}

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveFeaturedSettings}
                  disabled={actionLoading}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-sky-500 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all shadow disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer font-semibold"
                >
                  {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save Carousel Settings</span>
                </button>
              </div>
            </div>

            {/* Featured Memories List */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest">
                  Featured Memories ({featuredMemories.length})
                </span>
              </div>

              <div className="space-y-2.5">
                {featuredMemories.length > 0 ? (
                  featuredMemories.map((memory, index) => (
                    <div
                      key={memory.id}
                      draggable
                      onDragStart={() => setDraggedFeaturedIndex(index)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedFeaturedIndex !== null && draggedFeaturedIndex !== index) {
                          handleFeaturedReorder(draggedFeaturedIndex, index);
                          setDraggedFeaturedIndex(null);
                        }
                      }}
                      className="flex items-center justify-between p-3 rounded-2xl bg-slate-100/40 dark:bg-black/10 border border-slate-200/80 dark:border-border/10 gap-3 group hover:border-cyan-500/20 transition-all cursor-grab"
                    >
                      <div className="flex items-center space-x-3 min-w-0">
                        <div className="text-muted-foreground group-hover:text-foreground">
                          <GripVertical className="w-4 h-4" />
                        </div>
                        {memory.cover_image ? (
                          <img src={memory.cover_image} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
                        ) : (
                          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center flex-shrink-0">
                            <Star className="w-4 h-4 text-cyan-500" />
                          </div>
                        )}
                        <div className="truncate text-left">
                          <h4 className="text-xs font-bold text-foreground truncate">{memory.title}</h4>
                          <p className="text-[9px] text-muted-foreground font-mono mt-0.5">
                            {new Date(memory.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 flex-shrink-0">
                        <div className="flex items-center bg-black/5 dark:bg-white/5 p-0.5 rounded-lg border dark:border-white/5 border-slate-200/80">
                          <button
                            type="button"
                            onClick={() => handleMoveFeatured(index, 'up')}
                            disabled={index === 0}
                            className="p-1 hover:bg-slate-200/50 hover:dark:bg-white/10 rounded transition-colors text-muted-foreground disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ChevronRight className="w-3.5 h-3.5 -rotate-90" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveFeatured(index, 'down')}
                            disabled={index === featuredMemories.length - 1}
                            className="p-1 hover:bg-slate-200/50 hover:dark:bg-white/10 rounded transition-colors text-muted-foreground disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ChevronRight className="w-3.5 h-3.5 rotate-90" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(memory, false)}
                          className="p-1.5 hover:bg-red-500/15 text-red-550 border border-red-500/20 hover:border-red-500/40 rounded-xl transition-all cursor-pointer animate-pulse"
                          title="Remove from Featured"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-6 text-xs text-muted-foreground italic border border-dashed border-border/40 rounded-2xl">
                    No memories marked as featured yet. Add some below!
                  </div>
                )}
              </div>
            </div>

            {/* Non-featured List to Add */}
            <div className="space-y-4 pt-4 border-t border-slate-200/50 dark:border-white/5">
              <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest block text-left font-semibold">
                Add Memories to Featured
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {nonFeaturedMemories.map((memory) => (
                  <div
                    key={memory.id}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-100/40 dark:bg-black/10 border border-slate-200/80 dark:border-border/10 gap-3"
                  >
                    <div className="flex items-center space-x-2.5 min-w-0">
                      {memory.cover_image ? (
                        <img src={memory.cover_image} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center flex-shrink-0">
                          <Star className="w-4 h-4 text-cyan-500" />
                        </div>
                      )}
                      <div className="truncate text-left">
                        <h4 className="text-xs font-bold text-foreground truncate">{memory.title}</h4>
                        <p className="text-[8.5px] text-muted-foreground font-mono mt-0.5">
                          {new Date(memory.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short' })}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleToggleFeatured(memory, true)}
                      className="px-2.5 py-1.5 border border-cyan-500/25 bg-cyan-500/5 hover:bg-cyan-500/15 text-cyan-500 text-[10px] font-bold rounded-lg transition-all flex items-center space-x-1 cursor-pointer font-semibold"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab: Memory Ordering */}
        {activeTab === 'ordering' && (
          <div className="space-y-8">
            <div className="space-y-1 text-left">
              <h2 className="text-2xl font-serif font-bold text-foreground">Memory Ordering</h2>
              <p className="text-xs text-muted-foreground">Adjust the custom display order of memories across the website (Memories page & Scrapbook sidebar).</p>
            </div>

            {/* Default Sort settings */}
            <div className="p-5 glass border border-slate-200/80 dark:border-white/5 rounded-2xl space-y-4">
              <h3 className="text-xs font-bold text-foreground uppercase tracking-widest border-b border-slate-200/80 dark:border-white/5 pb-2 text-left">
                Default Website Sorting Mode
              </h3>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { id: 'custom', label: 'Custom Order', desc: 'Use order list below' },
                  { id: 'date_newest', label: 'Newest First', desc: 'Sort by date desc' },
                  { id: 'date_oldest', label: 'Oldest First', desc: 'Sort by date asc' },
                  { id: 'random', label: 'Randomized', desc: 'Shuffle on load' }
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setSortMode(mode.id as any)}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      sortMode === mode.id
                        ? 'border-cyan-500 bg-cyan-500/5 text-cyan-500'
                        : 'border-slate-200/80 dark:border-border/40 hover:bg-slate-100/40 dark:hover:bg-white/5'
                    }`}
                  >
                    <div className="text-xs font-bold leading-tight">{mode.label}</div>
                    <div className="text-[9px] text-muted-foreground mt-0.5">{mode.desc}</div>
                  </button>
                ))}
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={handleSaveSortMode}
                  disabled={actionLoading}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-sky-500 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all shadow disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer font-semibold"
                >
                  {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  <span>Save Sort Mode</span>
                </button>
              </div>
            </div>

            {/* Bulk Actions and Search */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4 bg-slate-100/40 dark:bg-black/20 border border-slate-200/80 dark:border-border/10 rounded-2xl">
              <div className="flex items-center space-x-2.5 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAutoNumber}
                  disabled={actionLoading}
                  className="px-3 py-2 border border-cyan-500/25 bg-cyan-500/5 hover:bg-cyan-500/10 text-cyan-500 text-[10px] font-bold rounded-lg transition-all cursor-pointer font-semibold"
                >
                  Auto-Number All
                </button>
                <button
                  type="button"
                  onClick={handleResetToDateOrder}
                  disabled={actionLoading}
                  className="px-3 py-2 border border-slate-200/80 dark:border-border/40 hover:bg-slate-100/40 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground text-[10px] font-bold rounded-lg transition-all cursor-pointer font-semibold"
                >
                  Reset to Date Order
                </button>
                <button
                  type="button"
                  onClick={handleReverseOrder}
                  disabled={actionLoading}
                  className="px-3 py-2 border border-slate-200/80 dark:border-border/40 hover:bg-slate-100/40 dark:hover:bg-white/5 text-muted-foreground hover:text-foreground text-[10px] font-bold rounded-lg transition-all cursor-pointer font-semibold"
                >
                  Reverse Current Order
                </button>
              </div>

              <div className="relative flex-1 md:max-w-xs">
                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground animate-pulse" />
                <input
                  type="text"
                  placeholder="Filter by title..."
                  value={orderSearchQuery}
                  onChange={(e) => setOrderSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3.5 py-2 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all"
                />
              </div>
            </div>

            {/* List to Drag-and-drop */}
            <div className="space-y-2">
              {orderedMemories
                .filter(m => m.title.toLowerCase().includes(orderSearchQuery.toLowerCase()))
                .map((memory, index) => (
                  <div
                    key={memory.id}
                    draggable
                    onDragStart={() => setDraggedOrderIndex(index)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedOrderIndex !== null && draggedOrderIndex !== index) {
                        handleMemoryReorder(draggedOrderIndex, index);
                        setDraggedOrderIndex(null);
                      }
                    }}
                    className="flex items-center justify-between p-3 rounded-2xl bg-slate-100/40 dark:bg-black/10 border border-slate-200/80 dark:border-border/10 gap-3 group hover:border-cyan-500/20 transition-all cursor-grab"
                  >
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <div className="text-muted-foreground group-hover:text-foreground flex items-center space-x-1">
                        <GripVertical className="w-4 h-4" />
                        <span className="text-[10px] font-mono text-muted-foreground select-none group-hover:text-cyan-500">#{memory.display_order || index}</span>
                      </div>
                      
                      {memory.cover_image ? (
                        <img src={memory.cover_image} alt="" className="w-8 h-8 rounded-lg object-cover flex-shrink-0" />
                      ) : (
                        <div className="w-8 h-8 rounded-lg bg-cyan-500/10 flex items-center justify-center flex-shrink-0">
                          <ImageIcon className="w-4 h-4 text-cyan-500" />
                        </div>
                      )}
                      
                      <div className="truncate text-left">
                        <div className="flex items-center space-x-2 truncate">
                          <h4 className="text-xs font-bold text-foreground truncate leading-none">{memory.title}</h4>
                          {memory.favorite_flag && (
                            <span className="text-[7px] bg-cyan-500/10 text-cyan-500 border border-cyan-500/20 px-1.5 py-0.5 rounded-full font-bold uppercase tracking-wider font-semibold">Featured</span>
                          )}
                        </div>
                        <p className="text-[9px] text-muted-foreground font-mono mt-0.5">
                          {new Date(memory.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 flex-shrink-0">
                      <div className="flex items-center bg-black/5 dark:bg-white/5 p-0.5 rounded-lg border dark:border-white/5 border-slate-200/80">
                        <button
                          type="button"
                          onClick={() => handleMoveMemory(index, 'up')}
                          disabled={index === 0}
                          className="p-1 hover:bg-slate-200/50 hover:dark:bg-white/10 rounded transition-colors text-muted-foreground disabled:opacity-30 cursor-pointer"
                          title="Move Up"
                        >
                          <ChevronRight className="w-3.5 h-3.5 -rotate-90" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveMemory(index, 'down')}
                          disabled={index === orderedMemories.length - 1}
                          className="p-1 hover:bg-slate-200/50 hover:dark:bg-white/10 rounded transition-colors text-muted-foreground disabled:opacity-30 cursor-pointer"
                          title="Move Down"
                        >
                          <ChevronRight className="w-3.5 h-3.5 rotate-90" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Tab 4: Categories manager */}
        {activeTab === 'categories' && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-serif font-bold text-foreground">Manage Categories</h2>
              <p className="text-xs text-muted-foreground">Define labels and visual colors representing memories (e.g. Travel, Milestones).</p>
            </div>

            {/* Create Category form */}
            <form onSubmit={handleCreateCategory} className="flex flex-wrap items-end gap-3 p-4 bg-slate-100/40 dark:bg-black/20 rounded-2xl border dark:border-white/5 border-slate-200/80 max-w-xl">
              <div className="space-y-1 flex-1 min-w-[200px]">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Category Name</label>
                <input
                  type="text"
                  required
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs outline-none text-foreground"
                  placeholder="e.g. Vacation, Daily life"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Color</label>
                <input
                  type="color"
                  value={catColor}
                  onChange={(e) => setCatColor(e.target.value)}
                  className="h-8.5 w-16 bg-transparent border border-border/40 rounded-xl cursor-pointer p-0.5"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="px-4 py-2.5 bg-cyan-500 hover:bg-cyan-400 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Create
              </button>
            </form>

            {/* Categories list */}
            <div className="space-y-2 max-w-xl">
              {categories.map(cat => (
                <div key={cat.id} className="flex items-center justify-between p-3 rounded-xl bg-black/5 dark:bg-black/10 border border-border/10 hover:border-border/30">
                  <div className="flex items-center space-x-2.5">
                    <div className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: cat.color }}></div>
                    <span className="text-xs font-bold text-foreground">{cat.name}</span>
                    <span className="text-[9px] text-muted-foreground font-mono">{cat.slug}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteCategory(cat.id)}
                    className="p-1 hover:bg-cyan-500/10 text-cyan-500 rounded transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 5: Locations manager */}
        {activeTab === 'locations' && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-serif font-medium text-foreground">Manage Places</h2>
              <p className="text-xs text-muted-foreground">
                Paste any Google Maps link (or enter Latitude &amp; Longitude) to pin where a memory was captured.
              </p>
            </div>

            {/* Create Location Form */}
            <form onSubmit={handleCreateLocation} className="grid grid-cols-1 md:grid-cols-4 gap-3.5 p-5 bg-muted/45 rounded-2xl border border-border">
              {/* Google Maps Link Auto-Fill */}
              <div className="space-y-1 md:col-span-4">
                <label className="text-[10px] text-[var(--deep-blue)] uppercase font-semibold tracking-wider">
                  Paste Google Maps Link (auto-fills coordinates)
                </label>
                <input
                  type="text"
                  value={locGmapsLink}
                  onChange={(e) => handleParseGmapsLink(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-card border border-border focus:border-[var(--deep-blue)] rounded-xl text-xs outline-none text-foreground"
                  placeholder="https://www.google.com/maps/place/.../@25.3407,74.6313,17z  or  25.3407, 74.6313"
                />
                {locParseMsg && (
                  <p className={`text-[11px] pt-0.5 ${locParseMsg.startsWith('Coordinates detected') ? 'text-[var(--deep-blue)] font-medium' : 'text-muted-foreground'}`}>
                    {locParseMsg}
                  </p>
                )}
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Location Name</label>
                <input
                  type="text"
                  required
                  value={locName}
                  onChange={(e) => setLocName(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-card border border-border focus:border-[var(--deep-blue)] rounded-xl text-xs outline-none text-foreground"
                  placeholder="e.g. Panna Dhay Circle, Bhilwara"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Latitude</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={locLat}
                  onChange={(e) => setLocLat(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-card border border-border focus:border-[var(--deep-blue)] rounded-xl text-xs outline-none font-mono text-foreground"
                  placeholder="25.3407"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-semibold tracking-wider">Longitude</label>
                <input
                  type="number"
                  step="0.000001"
                  required
                  value={locLng}
                  onChange={(e) => setLocLng(e.target.value)}
                  className="w-full min-h-[42px] px-3.5 py-2 bg-card border border-border focus:border-[var(--deep-blue)] rounded-xl text-xs outline-none font-mono text-foreground"
                  placeholder="74.6313"
                />
              </div>

              <div className="md:col-span-4 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="album-btn-primary min-h-[42px] px-6 text-xs font-medium rounded-full cursor-pointer"
                >
                  Save Place
                </button>
              </div>
            </form>

            {/* Locations list */}
            <div className="space-y-2">
              {locations.map(loc => (
                <div key={loc.id} className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-muted/40 border border-border">
                  <div className="flex items-center gap-3 min-w-0">
                    <MapPin className="w-4 h-4 text-[var(--deep-blue)] shrink-0" />
                    <div className="min-w-0">
                      <span className="text-xs font-semibold text-foreground block truncate">{loc.name}</span>
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {loc.latitude}, {loc.longitude}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={`https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-full bg-[var(--ice)] text-[var(--deep-blue)] text-[10px] font-medium hover:opacity-85 transition-opacity"
                    >
                      Google Maps ↗
                    </a>
                    <button
                      onClick={() => handleDeleteLocation(loc.id)}
                      className="p-2 hover:bg-rose-500/10 text-muted-foreground hover:text-rose-600 rounded-lg transition-colors cursor-pointer"
                      aria-label={`Delete ${loc.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 6: Tags manager */}
        {activeTab === 'tags' && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-serif font-bold text-foreground">Manage Tags</h2>
              <p className="text-xs text-muted-foreground">Manage metadata hashtags representing categories or milestones.</p>
            </div>

            {/* Create Tag form */}
            <form onSubmit={handleCreateTag} className="flex items-end gap-3 p-4 bg-slate-100/40 dark:bg-black/20 rounded-2xl border dark:border-white/5 border-slate-200/80 max-w-xl">
              <div className="space-y-1 flex-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Tag Name</label>
                <input
                  type="text"
                  required
                  value={tagName}
                  onChange={(e) => setTagName(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs outline-none text-foreground"
                  placeholder="e.g. Birthday, First Trip"
                />
              </div>

              <button
                type="submit"
                disabled={actionLoading}
                className="px-4 py-2 bg-cyan-500 hover:bg-cyan-400 text-white text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                Create Tag
              </button>
            </form>

            {/* Tags list */}
            <div className="flex flex-wrap gap-2 max-w-xl">
              {tags.map(tag => (
                <div 
                  key={tag.id} 
                  className="flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-black/5 dark:bg-black/10 border border-border/10 hover:border-border/30 text-xs"
                >
                  <Tag className="w-3.5 h-3.5 text-cyan-500" />
                  <span className="font-bold text-foreground">{tag.name}</span>
                  <button
                    onClick={() => handleDeleteTag(tag.id)}
                    className="text-muted-foreground hover:text-cyan-500 transition-colors pl-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 7: Friendship Settings */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            <div className="space-y-1">
              <h2 className="text-2xl font-serif font-bold text-foreground">Friendship Settings</h2>
              <p className="text-xs text-muted-foreground">Configure the core variables celebrating Vasu & Mini's journey.</p>
            </div>

            <form onSubmit={handleSaveSettings} className="space-y-4 max-w-xl">
              {/* Personal Information DOB Pickers */}
              <div className="p-4 bg-slate-100/40 dark:bg-black/25 border dark:border-white/5 border-slate-200/80 rounded-2xl space-y-4">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-widest border-b dark:border-white/5 border-slate-200/80 pb-2">
                  Personal Information
                </h3>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider flex items-center space-x-1.5">
                      <Calendar className="w-4 h-4 text-cyan-500" />
                      <span>Vasu Date of Birth</span>
                    </label>
                    <input
                      type="text"
                      value={vasuDob}
                      onChange={(e) => setVasuDob(e.target.value)}
                      placeholder="YYYY-MM-DD (e.g. 2009-10-17)"
                      className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all font-mono"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider flex items-center space-x-1.5">
                      <Calendar className="w-4 h-4 text-cyan-500" />
                      <span>Mini Date of Birth</span>
                    </label>
                    <input
                      type="text"
                      value={miniDob}
                      onChange={(e) => setMiniDob(e.target.value)}
                      placeholder="YYYY-MM-DD (e.g. 2009-10-14)"
                      className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Homepage Configuration */}
              <div className="p-4 bg-slate-100/40 dark:bg-black/25 border dark:border-white/5 border-slate-200/80 rounded-2xl space-y-4">
                <h3 className="text-xs font-bold text-foreground uppercase tracking-widest border-b dark:border-white/5 border-slate-200/80 pb-2">
                  Homepage Configuration
                </h3>

                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Homepage Hero Title</label>
                  <input
                    type="text"
                    value={homepageHeroTitle}
                    onChange={(e) => setHomepageHeroTitle(e.target.value)}
                    placeholder="The Digital Memory Universe"
                    className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Friendship Start Date / Anniversary</label>
                  <input
                    type="text"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    placeholder="YYYY-MM-DD (e.g. 2022-06-04)"
                    className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all font-mono"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider block">Custom Homepage Background Image</label>
                  
                  {homepageHeroImageUrl ? (
                    <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-white/5 aspect-[16/9] max-w-sm bg-slate-950 flex items-center justify-center group shadow-md">
                      <img src={homepageHeroImageUrl} alt="Custom Background" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditorForHeroImage(homepageHeroImageUrl, 'hero_bg.jpg')}
                          className="p-2 rounded-lg bg-cyan-500 hover:bg-cyan-600 text-slate-950 transition-all font-bold scale-95 hover:scale-100 flex items-center space-x-1 text-xs cursor-pointer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setHomepageHeroImageUrl('');
                            setHomepageHeroImageFile(null);
                          }}
                          className="p-2 rounded-lg bg-red-500 hover:bg-red-600 text-white transition-all scale-95 hover:scale-100 flex items-center space-x-1 text-xs cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Clear</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div 
                      onClick={() => document.getElementById('hero-bg-upload')?.click()}
                      className="border-2 border-dashed border-slate-200 dark:border-white/5 hover:border-cyan-500/40 rounded-2xl p-6 text-center cursor-pointer transition-all bg-slate-100/20 dark:bg-black/10 flex flex-col items-center justify-center space-y-2 max-w-sm"
                    >
                      <Upload className="w-6 h-6 text-muted-foreground animate-bounce" />
                      <span className="text-xs text-muted-foreground">Select a custom background image</span>
                      <span className="text-[9px] text-gray-500 font-mono">PNG, JPG, WEBP • Falls back to latest cover if empty</span>
                    </div>
                  )}

                  <input
                    id="hero-bg-upload"
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        const file = e.target.files[0];
                        setHomepageHeroImageFile(file);
                        setHomepageHeroImageUrl(URL.createObjectURL(file));
                      }
                    }}
                    className="hidden"
                  />
                </div>
              </div>

              {/* Welcome message text */}
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Welcome Narrative Message</label>
                <textarea
                  rows={3}
                  value={welcomeMsg}
                  onChange={(e) => setWelcomeMsg(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all resize-none"
                  placeholder="Welcome to our memory universe. Dedicated to our dynamic friendship journey."
                />
              </div>

              {/* Anniversary Quote */}
              <div className="space-y-1">
                <label className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Anniversary Milestone Message</label>
                <textarea
                  rows={2}
                  value={anniversaryMsg}
                  onChange={(e) => setAnniversaryMsg(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500 rounded-xl text-xs text-foreground outline-none transition-all resize-none"
                  placeholder="Celebrating another milestone together!"
                />
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-sky-500 hover:opacity-90 text-white text-xs font-bold rounded-xl transition-all shadow disabled:opacity-50 flex items-center space-x-1.5 cursor-pointer"
                >
                  {actionLoading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  <span>Save Friendship Variables</span>
                </button>
              </div>
            </form>
          </div>
        )}

      </div>

      {/* Global Image Editor Modal */}
      <ImageEditorModal
        isOpen={editorIsOpen}
        imageUrl={editorImageUrl}
        onClose={() => setEditorIsOpen(false)}
        onSave={editorOnSaveCallback}
        fileName={editorFileName}
      />
      </div>
    </div>
  );
}
