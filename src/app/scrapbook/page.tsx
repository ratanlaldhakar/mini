'use client';

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/utils/supabase';
import { signMediaMap } from '@/utils/media';
import AuthGate from '@/components/AuthGate';
import { motion } from 'framer-motion';
import { BookOpen, Plus, Save, Trash2, RotateCw, ZoomIn, ZoomOut, 
  Layers, Image as ImageIcon, Heart, Info, RefreshCw, Palette
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { useTheme } from '@/components/ThemeProvider';
import TextReveal from '@/components/TextReveal';
import ImageReveal from '@/components/ImageReveal';
import MagneticButton from '@/components/MagneticButton';
import PageTransition from '@/components/PageTransition';
import FloatingParticles from '@/components/FloatingParticles';


interface Memory {
  id: string;
  title: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  date: string;
  display_order?: number;
}

interface ScrapbookItem {
  id: string;
  memory_id: string;
  title: string;
  cover_image: string | null;
  cover_mode?: string;
  cover_position?: { x: number; y: number } | null;
  date: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z_index: number;
}

const getCoverImageStyle = (memory: any) => {
  const mode = memory.cover_mode || 'smart_crop';
  const pos = memory.cover_position || { x: 50, y: 50 };
  
  if (mode === 'contain') {
    return { objectFit: 'contain' as const, objectPosition: 'center' };
  }
  if (mode === 'fill') {
    return { objectFit: 'cover' as const, objectPosition: 'center' };
  }
  return { objectFit: 'cover' as const, objectPosition: `${pos.x}% ${pos.y}%` };
};

function ScrapbookContent() {
  const { theme } = useTheme();
  const [memories, setMemories] = useState<Memory[]>([]);
  const [items, setItems] = useState<ScrapbookItem[]>([]);
  const [selectedTheme, setSelectedTheme] = useState('cosmic');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [scrapbookTitle, setScrapbookTitle] = useState('Our Journey Collage');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const isDark = theme === 'dark';
  const resolvedThemes = [
    { 
      id: 'classic', 
      name: 'Nostalgic Kraft', 
      bg: isDark ? 'bg-amber-950/40 border-amber-900/30' : 'bg-amber-50/60 border-amber-200', 
      pattern: isDark 
        ? 'radial-gradient(#d97706 0.5px, transparent 0.5px), radial-gradient(#d97706 0.5px, #1e1503 0.5px)' 
        : 'radial-gradient(#d97706 0.5px, transparent 0.5px), radial-gradient(#d97706 0.5px, #fef3c7 0.5px)', 
      gridColor: '#d97706' 
    },
    { 
      id: 'cork', 
      name: 'Board Felt', 
      bg: isDark ? 'bg-stone-900 border-stone-850' : 'bg-stone-100 border-stone-300', 
      pattern: isDark 
        ? 'radial-gradient(#444 1px, transparent 1px), radial-gradient(#444 1px, #1c1917 1px)' 
        : 'radial-gradient(#a8a29e 1px, transparent 1px), radial-gradient(#a8a29e 1px, #f5f5f4 1px)', 
      gridColor: isDark ? '#444' : '#a8a29e' 
    },
    { 
      id: 'cosmic', 
      name: 'Deep Nebula', 
      bg: isDark ? 'bg-slate-950 border-slate-900' : 'bg-slate-50 border-slate-200', 
      pattern: isDark 
        ? 'radial-gradient(#ec4899 0.5px, transparent 0.5px), radial-gradient(#6366f1 0.5px, #030712 0.5px)' 
        : 'radial-gradient(#ec4899 0.5px, transparent 0.5px), radial-gradient(#6366f1 0.5px, #f8fafc 0.5px)', 
      gridColor: '#6366f1' 
    },
  ];

  // Drag state
  const dragItem = useRef<{ id: string; startX: number; startY: number; itemX: number; itemY: number } | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const loadScrapbookData = async () => {
      try {
        setLoading(true);

        // Load featured settings for ordering mode
        const { data: featSettingsData } = await supabase
          .from('settings')
          .select('value')
          .eq('key', 'featured_settings')
          .single();

        const sortMode = featSettingsData?.value?.sort_mode || 'custom';

        // Fetch memories list with column fallback guard
        let memsResult: any = await supabase
          .from('memories')
          .select('id, title, cover_image, cover_mode, cover_position, date, display_order');

        if (memsResult.error) {
          console.error("Supabase Error Loading Memories in Scrapbook:", memsResult.error);
          if (memsResult.error.code === '42703' || memsResult.error.code === 'PGRST204' || (memsResult.error.message && memsResult.error.message.includes('cover_mode'))) {
            console.warn("Database columns cover_mode/cover_position do not exist. Retrying scrapbook memories without them.");
            memsResult = await supabase
              .from('memories')
              .select('id, title, cover_image, date, display_order');
            if (memsResult.error) {
              console.error("Supabase Fallback Error Loading Memories in Scrapbook:", memsResult.error);
              throw memsResult.error;
            }
          } else {
            throw memsResult.error;
          }
        }

        const mems = memsResult.data;
        
        if (mems) {
          const urlMap = await signMediaMap(mems.map((m: any) => m.cover_image), 'photos');
          let sortedMems: Memory[] = mems.map((m: any) => ({
            ...m,
            cover_image: m.cover_image ? urlMap[m.cover_image] || m.cover_image : null,
          }));
          if (sortMode === 'custom') {
            sortedMems.sort((a, b) => (a.display_order || 0) - (b.display_order || 0));
          } else if (sortMode === 'date_oldest') {
            sortedMems.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
          } else if (sortMode === 'random') {
            // Shuffle
            for (let i = sortedMems.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [sortedMems[i], sortedMems[j]] = [sortedMems[j], sortedMems[i]];
            }
          } else {
            // newest
            sortedMems.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
          }
          setMemories(sortedMems);
        } else {
          setMemories([]);
        }

        // Load existing layout if any
        const { data: layouts } = await supabase
          .from('scrapbook_pages')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(1);

        if (layouts && layouts.length > 0) {
          const layout = layouts[0];
          setScrapbookTitle(layout.title);
          setSelectedTheme(layout.theme || 'cosmic');
          setItems(layout.layout_data?.items || []);
        }
      } catch (err) {
        console.error('Error loading scrapbook page:', err);
      } finally {
        setLoading(false);
      }
    };

    loadScrapbookData();
  }, []);

  // Add memory element to canvas
  const handleAddMemory = (memory: Memory) => {
    const newItem: ScrapbookItem = {
      id: Math.random().toString(36).substring(2, 9),
      memory_id: memory.id,
      title: memory.title,
      cover_image: memory.cover_image,
      cover_mode: memory.cover_mode,
      cover_position: memory.cover_position,
      date: memory.date,
      x: 100 + Math.random() * 150,
      y: 100 + Math.random() * 150,
      rotation: Math.floor(Math.random() * 20) - 10, // random rotation between -10deg and 10deg
      scale: 1,
      z_index: items.length + 1
    };

    setItems([...items, newItem]);
    setSelectedItemId(newItem.id);
  };

  // Mouse drag listeners
  const handleMouseDown = (e: React.MouseEvent, item: ScrapbookItem) => {
    e.stopPropagation();
    setSelectedItemId(item.id);

    dragItem.current = {
      id: item.id,
      startX: e.clientX,
      startY: e.clientY,
      itemX: item.x,
      itemY: item.y
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!dragItem.current || !canvasRef.current) return;

    const deltaX = e.clientX - dragItem.current.startX;
    const deltaY = e.clientY - dragItem.current.startY;

    // Bounds checking inside canvas
    const canvasBounds = canvasRef.current.getBoundingClientRect();
    
    let newX = dragItem.current.itemX + deltaX;
    let newY = dragItem.current.itemY + deltaY;

    // Constrain position (keep card within canvas dimensions)
    newX = Math.max(10, Math.min(canvasBounds.width - 160, newX));
    newY = Math.max(10, Math.min(canvasBounds.height - 180, newY));

    setItems(prevItems => 
      prevItems.map(item => 
        item.id === dragItem.current!.id 
          ? { ...item, x: newX, y: newY } 
          : item
      )
    );
  };

  const handleMouseUp = () => {
    dragItem.current = null;
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  };

  // Canvas Actions
  const handleRotate = (angle: number) => {
    if (!selectedItemId) return;
    setItems(items.map(item => 
      item.id === selectedItemId 
        ? { ...item, rotation: (item.rotation + angle) % 360 } 
        : item
    ));
  };

  const handleScale = (factor: number) => {
    if (!selectedItemId) return;
    setItems(items.map(item => 
      item.id === selectedItemId 
        ? { ...item, scale: Math.max(0.6, Math.min(1.8, item.scale + factor)) } 
        : item
    ));
  };

  const handleLayerDepth = (direction: 'up' | 'down') => {
    if (!selectedItemId) return;
    
    const target = items.find(item => item.id === selectedItemId);
    if (!target) return;

    const currentZ = target.z_index;
    const nextZ = direction === 'up' ? currentZ + 1 : Math.max(1, currentZ - 1);

    setItems(items.map(item => 
      item.id === selectedItemId 
        ? { ...item, z_index: nextZ } 
        : item
    ));
  };

  const handleRemoveItem = () => {
    if (!selectedItemId) return;
    setItems(items.filter(item => item.id !== selectedItemId));
    setSelectedItemId(null);
  };

  // Save scrapbook layout to DB settings
  const handleSaveScrapbook = async () => {
    setSaving(true);
    try {
      const { data, error } = await supabase
        .from('scrapbook_pages')
        .insert([{
          title: scrapbookTitle,
          theme: selectedTheme,
          layout_data: { items }
        }]);

      if (error) throw error;

      // Celebrate save!
      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 }
      });
      alert('Scrapbook page design saved successfully!');
    } catch (err: any) {
      console.error('Error saving scrapbook:', err);
      alert('Failed to save layout: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const currentTheme = resolvedThemes.find(t => t.id === selectedTheme) || resolvedThemes[2];

  return (
    <PageTransition>
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col space-y-8 py-6 pb-20 relative">
        <FloatingParticles className="z-0 opacity-30 pointer-events-none" count={30} />
        {/* Header Controls */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <TextReveal animation="blur-in">
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-500 text-xs font-semibold uppercase tracking-wider">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Digital Scrapbook</span>
              </div>
            </TextReveal>
            <TextReveal animation="slide-up" delay={0.1}>
              <h1 className="text-3xl sm:text-5xl font-serif font-black tracking-tight">Memory Scrapbook</h1>
            </TextReveal>
            <TextReveal animation="fade-up" delay={0.2}>
              <p className="text-muted-foreground text-sm font-light">
                An interactive whiteboard. Select memories from the catalog, drag/rotate them on the canvas, and save custom compositions.
              </p>
            </TextReveal>
          </div>

        {/* Action Panel */}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="text"
            value={scrapbookTitle}
            onChange={(e) => setScrapbookTitle(e.target.value)}
            className="px-3.5 py-2.5 bg-slate-100/60 dark:bg-black/25 border border-slate-200/80 dark:border-border/40 focus:border-cyan-500/50 focus:bg-white rounded-xl text-xs outline-none transition-all font-semibold text-foreground"
            placeholder="Scrapbook Title..."
          />
          <button
            onClick={handleSaveScrapbook}
            disabled={saving || items.length === 0}
            className="flex items-center space-x-1.5 px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-sky-500 text-white font-semibold rounded-xl text-xs shadow-md transition-all hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>Save Composition</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="w-full py-16 text-center">
          <div className="w-10 h-10 border-t-2 border-cyan-500 border-r-2 border-r-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs text-muted-foreground">Unlocking visual workspace...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-stretch">
          
          {/* Left panel: Memories source list */}
          <div className="lg:col-span-1 glass p-5 rounded-2xl border dark:border-white/5 border-slate-200/80 space-y-4 flex flex-col max-h-[400px] lg:max-h-[500px]">
            <span className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest block border-b border-border/30 pb-2">
              Select Memories
            </span>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {memories.length > 0 ? (
                memories.map(mem => (
                  <div
                    key={mem.id}
                    onClick={() => handleAddMemory(mem)}
                    className="flex items-center justify-between p-2 rounded-xl bg-black/10 dark:bg-black/20 hover:bg-muted/40 border border-transparent hover:border-border/30 cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center space-x-2.5 overflow-hidden">
                      {mem.cover_image ? (
                        <img 
                          src={mem.cover_image} 
                          alt="" 
                          className="w-10 h-10 object-cover rounded-lg border dark:border-white/5 border-slate-200/80 flex-shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 bg-cyan-500/10 rounded-lg flex items-center justify-center text-cyan-500 text-xs font-serif font-bold flex-shrink-0">V&M</div>
                      )}
                      <div className="overflow-hidden">
                        <span className="text-xs font-bold text-foreground block truncate group-hover:text-cyan-500 transition-colors">
                          {mem.title}
                        </span>
                        <span className="text-[9px] text-muted-foreground font-mono">{mem.date}</span>
                      </div>
                    </div>
                    <button className="p-1 rounded-lg bg-cyan-500/10 text-cyan-500 hover:bg-cyan-500 hover:text-white transition-colors">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              ) : (
                <p className="text-xs text-muted-foreground italic">No memories to load. Add some in the Admin Panel!</p>
              )}
            </div>
          </div>

          {/* Center Pane: Collage Canvas Area (3 cols span) */}
          <div className="lg:col-span-3 flex flex-col space-y-4">
            
            {/* Canvas Options bar */}
            <div className="glass p-3 rounded-2xl border dark:border-white/5 border-slate-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
              
              {/* Theme Picker */}
              <div className="flex items-center space-x-2">
                <Palette className="w-4 h-4 text-cyan-500" />
                <span className="font-semibold text-muted-foreground">Scrapbook theme:</span>
                <div className="flex space-x-1.5">
                  {resolvedThemes.map(theme => (
                    <button
                      key={theme.id}
                      onClick={() => setSelectedTheme(theme.id)}
                      className={`px-2.5 py-1 rounded-lg border text-[10px] font-bold transition-all ${
                        selectedTheme === theme.id 
                          ? 'bg-cyan-500 text-white border-transparent' 
                          : 'border-slate-200 dark:border-border/40 text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {theme.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Draggable Card manipulation controllers */}
              {selectedItemId && (
                <div className="flex flex-wrap items-center gap-2 bg-slate-100 dark:bg-black/40 px-3 py-1.5 rounded-xl border dark:border-white/5 border-slate-200/80">
                  <span className="text-[10px] font-bold dark:text-cyan-400 text-cyan-600 uppercase tracking-wide mr-1">Controls:</span>
                  
                  {/* Rotation */}
                  <button 
                    onClick={() => handleRotate(15)} 
                    className="p-1 hover:bg-muted rounded transition-colors text-muted-foreground hover:text-foreground"
                    title="Rotate right 15deg"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  
                  {/* Scale */}
                  <button 
                    onClick={() => handleScale(0.1)} 
                    className="p-1 hover:bg-muted rounded transition-colors text-muted-foreground hover:text-foreground"
                    title="Zoom in"
                  >
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button 
                    onClick={() => handleScale(-0.1)} 
                    className="p-1 hover:bg-muted rounded transition-colors text-muted-foreground hover:text-foreground"
                    title="Zoom out"
                  >
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>

                  {/* Layer ordering */}
                  <button 
                    onClick={() => handleLayerDepth('up')} 
                    className="p-1 hover:bg-muted rounded transition-colors text-muted-foreground hover:text-foreground"
                    title="Move Layer Up"
                  >
                    <Layers className="w-3.5 h-3.5 text-cyan-500" />
                  </button>

                  {/* Delete */}
                  <button 
                    onClick={handleRemoveItem} 
                    className="p-1 hover:bg-cyan-500/20 hover:text-cyan-500 rounded transition-colors text-muted-foreground"
                    title="Delete item"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

            </div>

            {/* Scrapbook Canvas Area */}
            <div 
              ref={canvasRef}
              onClick={() => setSelectedItemId(null)}
              className={`w-full h-[500px] rounded-3xl border shadow-inner relative overflow-hidden transition-all duration-300 ${currentTheme.bg}`}
              style={{
                backgroundImage: currentTheme.pattern,
                backgroundSize: '24px 24px'
              }}
            >
              {items.length > 0 ? (
                items.map(item => {
                  const isSelected = item.id === selectedItemId;

                  return (
                    <div
                      key={item.id}
                      onMouseDown={(e) => handleMouseDown(e, item)}
                      className={`absolute w-36 sm:w-44 p-2 pb-5 bg-white text-stone-900 border rounded-sm shadow-xl cursor-move select-none transition-shadow ${
                        isSelected 
                          ? 'ring-2 ring-cyan-500 shadow-2xl scale-[1.01]' 
                          : 'hover:shadow-lg'
                      }`}
                      style={{
                        left: `${item.x}px`,
                        top: `${item.y}px`,
                        transform: `rotate(${item.rotation}deg) scale(${item.scale})`,
                        zIndex: item.z_index,
                        transformOrigin: 'center center'
                      }}
                    >
                      {/* Photo tape */}
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-12 h-6 bg-white/40 border border-black/5 rotate-[-3deg] backdrop-blur-sm"></div>

                      <div className="w-full aspect-[4/3] bg-stone-200 rounded-sm overflow-hidden border border-stone-300 flex items-center justify-center">
                        {item.cover_image ? (
                          <img 
                            src={item.cover_image} 
                            alt="" 
                            className="w-full h-full object-cover pointer-events-none"
                            style={getCoverImageStyle(memories.find(m => m.id === item.memory_id) || item)}
                          />
                        ) : (
                          <ImageIcon className="w-8 h-8 text-stone-400" />
                        )}
                      </div>

                      <div className="mt-3 text-center space-y-1">
                        <p className="text-[10px] font-bold tracking-tight text-stone-800 font-serif leading-tight line-clamp-1">
                          {item.title}
                        </p>
                        <p className="text-[8px] text-stone-500 font-mono">{item.date}</p>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8 select-none pointer-events-none">
                  <BookOpen className="w-12 h-12 text-cyan-500/20 mb-3" />
                  <p className="text-sm font-serif font-bold text-foreground">Scrapbook page is blank</p>
                  <p className="text-xs text-muted-foreground mt-1 max-w-xs leading-relaxed">
                    Choose memories from the left sidebar to add them to your canvas. Drag, rotate, and size cards to design a collage.
                  </p>
                </div>
              )}
            </div>

          </div>

        </div>
      )}
    </div>
    </PageTransition>
  );
}

export default function ScrapbookPage() {
  return (
    <AuthGate>
      <ScrapbookContent />
    </AuthGate>
  );
}
