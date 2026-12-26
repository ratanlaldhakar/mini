'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  X, Check, RotateCw, RotateCcw, Image, 
  Sliders, Crop, Sun, Maximize, Trash2
} from 'lucide-react';

interface ImageEditorModalProps {
  isOpen: boolean;
  imageUrl: string;
  onClose: () => void;
  onSave: (editedFile: File, editedUrl: string) => void;
  fileName?: string;
}

export default function ImageEditorModal({
  isOpen,
  imageUrl,
  onClose,
  onSave,
  fileName
}: ImageEditorModalProps) {
  const [activeTab, setActiveTab] = useState<'crop' | 'filters' | 'rotate'>('crop');
  
  // Transform States
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [rotation, setRotation] = useState<0 | 90 | 180 | 270>(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [aspectRatio, setAspectRatio] = useState<'1:1' | '4:3' | '16:9' | 'free'>('1:1');
  
  // Filter States
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturation, setSaturation] = useState(100);
  const [grayscale, setGrayscale] = useState(0);
  const [sepia, setSepia] = useState(0);

  // Dragging state
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const panStart = useRef({ x: 0, y: 0 });

  const imageRef = useRef<HTMLImageElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);

  // Reset transforms when image changes or modal opens
  useEffect(() => {
    if (isOpen) {
      setZoom(1);
      setPanX(0);
      setPanY(0);
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setBrightness(100);
      setContrast(100);
      setSaturation(100);
      setGrayscale(0);
      setSepia(0);
      setActiveTab('crop');
    }
  }, [isOpen, imageUrl]);

  // Helper to ensure CORS is enabled and cache is busted for external images
  const corsSafeUrl = React.useMemo(() => {
    if (!imageUrl) return '';
    if (imageUrl.startsWith('data:') || imageUrl.startsWith('blob:')) return imageUrl;
    const separator = imageUrl.includes('?') ? '&' : '?';
    return `${imageUrl}${separator}cors-bust=${Date.now()}`;
  }, [imageUrl]);

  if (!isOpen) return null;

  // Calculate Crop Box size in preview (viewport is 320x320)
  const viewWidth = 320;
  const viewHeight = 320;
  
  let cropWidth = 280;
  let cropHeight = 280;
  
  if (aspectRatio === '16:9') {
    cropWidth = 280;
    cropHeight = 157.5;
  } else if (aspectRatio === '4:3') {
    cropWidth = 280;
    cropHeight = 210;
  } else if (aspectRatio === 'free') {
    cropWidth = 280;
    cropHeight = 280;
  }

  // Handle Drag Start
  const handleMouseDown = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    setIsDragging(true);
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    dragStart.current = { x: clientX, y: clientY };
    panStart.current = { x: panX, y: panY };
  };

  // Handle Drag Move
  const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (!isDragging) return;
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    // Adjust panning based on rotation
    const dx = clientX - dragStart.current.x;
    const dy = clientY - dragStart.current.y;
    
    // Simple pan translation
    setPanX(panStart.current.x + dx);
    setPanY(panStart.current.y + dy);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Apply Changes & Generate Edited File
  const handleApply = () => {
    const img = imageRef.current;
    if (!img) return;

    // Create high-res canvas matching output
    const canvas = document.createElement('canvas');
    
    // Set output crop resolution
    const outputWidth = aspectRatio === '1:1' ? 800 : aspectRatio === '16:9' ? 1080 : aspectRatio === '4:3' ? 960 : 800;
    const outputHeight = outputWidth * (cropHeight / cropWidth);
    
    canvas.width = outputWidth;
    canvas.height = outputHeight;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Apply CSS filters on context
    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%)`;
    
    // Translate to center of target crop canvas
    ctx.translate(canvas.width / 2, canvas.height / 2);
    
    // Apply Flips
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    
    // Apply Rotation
    ctx.rotate((rotation * Math.PI) / 180);
    
    // Ratio between output canvas and preview crop dimensions
    const ratio = outputWidth / cropWidth;
    
    // Calculate display dimensions of the image in the preview panel
    // Find scale factor to fit image inside the 320x320 viewport container
    const imageAspectRatio = img.naturalWidth / img.naturalHeight;
    let previewImgW = 320;
    let previewImgH = 320 / imageAspectRatio;
    
    if (previewImgH < 320) {
      previewImgH = 320;
      previewImgW = 320 * imageAspectRatio;
    }
    
    // Scaled display dimensions in high-res output
    const drawW = previewImgW * ratio;
    const drawH = previewImgH * ratio;
    
    // Apply high-res pan coordinates
    const scalePanX = panX * ratio;
    const scalePanY = panY * ratio;
    
    ctx.translate(scalePanX, scalePanY);
    
    // Apply zoom
    ctx.scale(zoom, zoom);
    
    // Draw the image centered
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    
    // Export canvas to JPEG blob
    canvas.toBlob((blob) => {
      if (blob) {
        const file = new File([blob], fileName || `edited_${Date.now()}.jpg`, { type: 'image/jpeg' });
        const newUrl = URL.createObjectURL(blob);
        onSave(file, newUrl);
      }
    }, 'image/jpeg', 0.9);
  };

  // Determine css filter string for live preview
  const filterStyle = {
    filter: `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturation}%) grayscale(${grayscale}%) sepia(${sepia}%)`
  };

  // Determine transform string for live preview
  const imageAspectRatio = imageRef.current ? imageRef.current.naturalWidth / imageRef.current.naturalHeight : 1;
  let previewImgW = 320;
  let previewImgH = 320 / imageAspectRatio;
  
  if (previewImgH < 320) {
    previewImgH = 320;
    previewImgW = 320 * imageAspectRatio;
  }

  const transformStyle = {
    width: `${previewImgW}px`,
    height: `${previewImgH}px`,
    transform: `translate(${panX}px, ${panY}px) scale(${zoom}) rotate(${rotation}deg) scaleX(${flipH ? -1 : 1}) scaleY(${flipV ? -1 : 1})`,
    transition: isDragging ? 'none' : 'transform 0.15s ease-out'
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-[fadeIn_0.2s_ease-out]">
      <div className="w-full max-w-2xl bg-slate-900 border border-white/10 rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/5">
          <div className="flex items-center gap-2">
            <Crop className="w-5 h-5 text-cyan-400" />
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Edit Image</h3>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-white/5 text-gray-400 hover:text-white transition-all cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-y-auto">
          
          {/* Left: Viewport Preview Panel */}
          <div className="flex-1 bg-black/40 flex flex-col items-center justify-center p-6 border-b md:border-b-0 md:border-r border-white/5 min-h-[360px]">
            <div 
              ref={viewportRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleMouseDown}
              onTouchMove={handleMouseMove}
              onTouchEnd={handleMouseUp}
              className="relative w-[320px] h-[320px] rounded-2xl overflow-hidden bg-slate-950 border border-white/10 flex items-center justify-center cursor-move select-none"
            >
              {/* Image element under the frame */}
              <img 
                ref={imageRef}
                src={corsSafeUrl} 
                alt="Source preview" 
                crossOrigin="anonymous"
                style={{ ...transformStyle, ...filterStyle }}
                className="absolute object-cover pointer-events-none origin-center"
                onLoad={() => {
                  // Trigger re-render to capture correct aspect ratio
                  setZoom(1);
                  setPanX(0);
                  setPanY(0);
                }}
              />
              
              {/* Crop Frame Overlay Cutout */}
              <div 
                className="absolute pointer-events-none border border-white/60 shadow-[0_0_0_9999px_rgba(15,23,42,0.65)] rounded-lg transition-all duration-300"
                style={{
                  width: `${cropWidth}px`,
                  height: `${cropHeight}px`,
                }}
              >
                {/* 3x3 Grid Lines inside crop frame */}
                {activeTab === 'crop' && (
                  <div className="w-full h-full grid grid-cols-3 grid-rows-3 opacity-30">
                    <div className="border-r border-b border-white"></div>
                    <div className="border-r border-b border-white"></div>
                    <div className="border-b border-white"></div>
                    <div className="border-r border-b border-white"></div>
                    <div className="border-r border-b border-white"></div>
                    <div className="border-b border-white"></div>
                    <div className="border-r border-white"></div>
                    <div className="border-r border-white"></div>
                    <div></div>
                  </div>
                )}
              </div>
            </div>
            
            <p className="text-[10px] text-gray-500 font-mono tracking-wide mt-3">
              Drag to pan • Use controls to crop, rotate, or filter
            </p>
          </div>

          {/* Right: Controls Panel */}
          <div className="w-full md:w-[280px] p-6 flex flex-col space-y-5 justify-between bg-slate-900/50">
            
            {/* Control category tabs */}
            <div className="space-y-4">
              <div className="flex bg-black/25 rounded-xl p-1 border border-white/5">
                <button
                  type="button"
                  onClick={() => setActiveTab('crop')}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeTab === 'crop' 
                      ? 'bg-cyan-500 text-slate-950 font-extrabold shadow' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Crop
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('filters')}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeTab === 'filters' 
                      ? 'bg-cyan-500 text-slate-950 font-extrabold shadow' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Filters
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('rotate')}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    activeTab === 'rotate' 
                      ? 'bg-cyan-500 text-slate-950 font-extrabold shadow' 
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  Transform
                </button>
              </div>

              {/* TAB 1: CROP & ZOOM */}
              {activeTab === 'crop' && (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] text-gray-400 uppercase font-bold tracking-wider flex items-center justify-between">
                      <span>Zoom Scale</span>
                      <span className="font-mono text-cyan-400 font-extrabold">{(zoom * 100).toFixed(0)}%</span>
                    </label>
                    <input
                      type="range"
                      min={1}
                      max={3}
                      step={0.05}
                      value={zoom}
                      onChange={(e) => setZoom(parseFloat(e.target.value))}
                      className="w-full accent-cyan-500 bg-black/25 h-1.5 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider block">Aspect Ratio</span>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: '1:1', label: '1:1 Square' },
                        { id: '4:3', label: '4:3 Standard' },
                        { id: '16:9', label: '16:9 Wide' },
                        { id: 'free', label: 'Free' }
                      ].map((ratio) => (
                        <button
                          key={ratio.id}
                          type="button"
                          onClick={() => {
                            setAspectRatio(ratio.id as any);
                            setPanX(0);
                            setPanY(0);
                          }}
                          className={`py-2 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            aspectRatio === ratio.id 
                              ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400 font-bold' 
                              : 'border-white/5 bg-black/15 text-gray-400 hover:border-white/10 hover:text-white'
                          }`}
                        >
                          {ratio.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: FILTERS */}
              {activeTab === 'filters' && (
                <div className="space-y-3.5 max-h-[220px] overflow-y-auto pr-1">
                  
                  {/* Brightness */}
                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-400 uppercase font-bold tracking-wider flex items-center justify-between">
                      <span>Brightness</span>
                      <span className="font-mono text-cyan-400">{brightness}%</span>
                    </label>
                    <input
                      type="range"
                      min={50}
                      max={200}
                      value={brightness}
                      onChange={(e) => setBrightness(parseInt(e.target.value))}
                      className="w-full accent-cyan-500 bg-black/25 h-1 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                  {/* Contrast */}
                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-400 uppercase font-bold tracking-wider flex items-center justify-between">
                      <span>Contrast</span>
                      <span className="font-mono text-cyan-400">{contrast}%</span>
                    </label>
                    <input
                      type="range"
                      min={50}
                      max={200}
                      value={contrast}
                      onChange={(e) => setContrast(parseInt(e.target.value))}
                      className="w-full accent-cyan-500 bg-black/25 h-1 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                  {/* Saturation */}
                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-400 uppercase font-bold tracking-wider flex items-center justify-between">
                      <span>Saturation</span>
                      <span className="font-mono text-cyan-400">{saturation}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={200}
                      value={saturation}
                      onChange={(e) => setSaturation(parseInt(e.target.value))}
                      className="w-full accent-cyan-500 bg-black/25 h-1 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                  {/* Grayscale */}
                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-400 uppercase font-bold tracking-wider flex items-center justify-between">
                      <span>Grayscale</span>
                      <span className="font-mono text-cyan-400">{grayscale}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={grayscale}
                      onChange={(e) => setGrayscale(parseInt(e.target.value))}
                      className="w-full accent-cyan-500 bg-black/25 h-1 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                  {/* Sepia */}
                  <div className="space-y-1">
                    <label className="text-[9px] text-gray-400 uppercase font-bold tracking-wider flex items-center justify-between">
                      <span>Sepia</span>
                      <span className="font-mono text-cyan-400">{sepia}%</span>
                    </label>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={sepia}
                      onChange={(e) => setSepia(parseInt(e.target.value))}
                      className="w-full accent-cyan-500 bg-black/25 h-1 rounded-lg appearance-none cursor-pointer"
                    />
                  </div>

                </div>
              )}

              {/* TAB 3: ROTATION & FLIP */}
              {activeTab === 'rotate' && (
                <div className="space-y-4">
                  <span className="text-[10px] text-gray-400 uppercase font-bold tracking-wider block">Transformations</span>
                  
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setRotation(prev => {
                        if (prev === 0) return 270;
                        return (prev - 90) as any;
                      })}
                      className="flex-1 py-3 bg-black/20 hover:bg-black/45 border border-white/5 hover:border-white/10 rounded-2xl flex flex-col items-center gap-1.5 text-xs text-gray-300 font-semibold cursor-pointer transition-all"
                    >
                      <RotateCcw className="w-4 h-4 text-cyan-400" />
                      <span>Rotate Left</span>
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => setRotation(prev => {
                        if (prev === 270) return 0;
                        return (prev + 90) as any;
                      })}
                      className="flex-1 py-3 bg-black/20 hover:bg-black/45 border border-white/5 hover:border-white/10 rounded-2xl flex flex-col items-center gap-1.5 text-xs text-gray-300 font-semibold cursor-pointer transition-all"
                    >
                      <RotateCw className="w-4 h-4 text-cyan-400" />
                      <span>Rotate Right</span>
                    </button>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFlipH(!flipH)}
                      className={`flex-1 py-2.5 border rounded-2xl flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-all ${
                        flipH 
                          ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400' 
                          : 'border-white/5 bg-black/20 text-gray-300 hover:border-white/10 hover:text-white'
                      }`}
                    >
                      Flip Horizontal
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => setFlipV(!flipV)}
                      className={`flex-1 py-2.5 border rounded-2xl flex items-center justify-center gap-2 text-xs font-semibold cursor-pointer transition-all ${
                        flipV 
                          ? 'border-cyan-500 bg-cyan-500/10 text-cyan-400' 
                          : 'border-white/5 bg-black/20 text-gray-300 hover:border-white/10 hover:text-white'
                      }`}
                    >
                      Flip Vertical
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Save & Reset Actions */}
            <div className="pt-4 border-t border-white/5 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPanX(0);
                  setPanY(0);
                  setRotation(0);
                  setFlipH(false);
                  setFlipV(false);
                  setBrightness(100);
                  setContrast(100);
                  setSaturation(100);
                  setGrayscale(0);
                  setSepia(0);
                }}
                className="flex-1 py-2.5 bg-black/20 hover:bg-black/40 border border-white/5 hover:border-white/10 text-gray-400 hover:text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Reset
              </button>
              
              <button
                type="button"
                onClick={handleApply}
                className="flex-1 py-2.5 bg-gradient-to-r from-cyan-400 to-sky-400 text-slate-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-lg shadow-cyan-400/10 hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Apply Edits</span>
              </button>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
