'use client';

import { useState, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Stars, Html } from '@react-three/drei';
import * as THREE from 'three';
import { Sparkles, ArrowRight, Eye } from 'lucide-react';

interface MemoryNode {
  id: string;
  title: string;
  date: string;
  cover_image: string | null;
  category: { name: string; color: string } | null;
}

// Fallback nodes if database is empty
const DEFAULT_NODES: MemoryNode[] = [
  { id: '1', title: 'Beginning of our Journey', date: '2020-01-01', cover_image: null, category: { name: 'Milestone', color: '#ec4899' } },
  { id: '2', title: 'Late Night Chats', date: '2021-05-12', cover_image: null, category: { name: 'Daily Life', color: '#8b5cf6' } },
  { id: '3', title: 'Our First Adventure Together', date: '2022-08-24', cover_image: null, category: { name: 'Travel', color: '#f59e0b' } },
  { id: '4', title: 'Through Thick & Thin', date: '2023-11-05', cover_image: null, category: { name: 'Emotional', color: '#10b981' } },
  { id: '5', title: 'Celebrating Friendship Day', date: '2024-08-04', cover_image: null, category: { name: 'Celebration', color: '#3b82f6' } },
];

function FloatingCard({ 
  node, 
  position, 
  onClickNode 
}: { 
  node: MemoryNode; 
  position: [number, number, number]; 
  onClickNode: (node: MemoryNode) => void 
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const texture = useRef<THREE.Texture | null>(null);

  // Load texture if image exists
  useEffect(() => {
    if (node.cover_image) {
      const loader = new THREE.TextureLoader();
      loader.load(node.cover_image, (tex) => {
        texture.current = tex;
      });
    }
  }, [node.cover_image]);

  useFrame((state) => {
    if (meshRef.current) {
      // Gentle floating animation
      meshRef.current.position.y = position[1] + Math.sin(state.clock.getElapsedTime() + parseInt(node.id || '1')) * 0.15;
      meshRef.current.rotation.y = Math.cos(state.clock.getElapsedTime() * 0.2 + parseInt(node.id || '1')) * 0.1;
    }
  });

  const cardColor = node.category?.color || '#ec4899';

  return (
    <group position={position}>
      <mesh
        ref={meshRef}
        onPointerOver={(e) => {
          e.stopPropagation();
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          setHovered(false);
          document.body.style.cursor = 'default';
        }}
        onClick={(e) => {
          e.stopPropagation();
          onClickNode(node);
        }}
      >
        <planeGeometry args={[1.5, 2]} />
        <meshBasicMaterial 
          color={hovered ? '#ffffff' : '#1e1b4b'} 
          opacity={0.8}
          transparent
          side={THREE.DoubleSide}
        />
        
        {/* Border frame */}
        <lineSegments>
          <edgesGeometry attach="geometry" args={[new THREE.PlaneGeometry(1.5, 2)]} />
          <lineBasicMaterial color={cardColor} linewidth={2} />
        </lineSegments>

        {/* 3D card layout content */}
        <Html 
          distanceFactor={6} 
          position={[0, 0, 0.05]} 
          transform 
          occlude
          style={{ transition: 'all 0.3s' }}
        >
          <div 
            className={`w-[150px] h-[200px] flex flex-col justify-between p-3 rounded-lg overflow-hidden select-none transition-all duration-300 ${
              hovered ? 'scale-105 shadow-xl shadow-pink-500/10' : ''
            }`}
            style={{
              background: `linear-gradient(135deg, rgba(15, 23, 42, 0.9) 0%, rgba(30, 27, 75, 0.8) 100%)`,
              border: `1px solid ${cardColor}40`,
            }}
          >
            {/* Top row */}
            <div className="flex justify-between items-center">
              <span 
                className="text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-full text-white"
                style={{ backgroundColor: cardColor }}
              >
                {node.category?.name || 'Memory'}
              </span>
              <span className="text-[7px] text-gray-400 font-mono">{node.date}</span>
            </div>

            {/* Image or placeholder */}
            <div className="flex-1 my-2 rounded overflow-hidden relative bg-black/40 flex items-center justify-center border border-white/5">
              {node.cover_image ? (
                <img 
                  src={node.cover_image} 
                  alt={node.title} 
                  className="w-full h-full object-cover pointer-events-none"
                />
              ) : (
                <div 
                  className="w-full h-full flex flex-col items-center justify-center p-2 text-center"
                  style={{ background: `radial-gradient(circle at center, ${cardColor}20, transparent)` }}
                >
                  <span className="text-[14px] text-pink-500 font-serif">V & M</span>
                </div>
              )}
            </div>

            {/* Title / Action */}
            <div>
              <p className="text-[9px] font-bold text-white line-clamp-2 leading-tight">
                {node.title}
              </p>
              <div className="flex items-center justify-between mt-1 text-[7px] text-pink-400 font-medium">
                <span>View story</span>
                <ArrowRight className="w-2 h-2 text-pink-400" />
              </div>
            </div>
          </div>
        </Html>
      </mesh>
    </group>
  );
}

// Particle field helper
function ParticleStars() {
  return (
    <Stars 
      radius={100} 
      depth={50} 
      count={2000} 
      factor={4} 
      saturation={0} 
      fade 
      speed={1} 
    />
  );
}

export default function MemoryUniverse3D({ 
  memories, 
  onSelectMemory 
}: { 
  memories: MemoryNode[]; 
  onSelectMemory: (memory: any) => void 
}) {
  const [nodes, setNodes] = useState<MemoryNode[]>([]);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (memories && memories.length > 0) {
      setNodes(memories);
    } else {
      setNodes(DEFAULT_NODES);
    }
  }, [memories]);

  if (!mounted) {
    return (
      <div className="w-full h-[500px] flex items-center justify-center glass rounded-3xl border border-border/40 relative overflow-hidden bg-slate-950/20">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(236,72,153,0.05),transparent_60%)] animate-pulse-slow"></div>
        <div className="text-center z-10">
          <div className="w-12 h-12 rounded-full border-t-2 border-pink-500 border-r-2 border-r-transparent animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground text-sm font-medium">Initiating Memory Universe...</p>
        </div>
      </div>
    );
  }

  // Pre-calculate positions in a spiral or cluster sphere
  const getPosition = (index: number, total: number): [number, number, number] => {
    if (total === 1) return [0, 0, 0];
    
    // Golden spiral on a sphere
    const phi = Math.acos(-1 + (2 * index) / total);
    const theta = Math.sqrt(total * Math.PI) * phi;
    
    const radius = 4.5 + Math.sin(index * 2) * 0.8; // Randomize radius slightly
    const x = radius * Math.sin(phi) * Math.cos(theta);
    const y = radius * Math.sin(phi) * Math.sin(theta);
    const z = radius * Math.cos(phi);
    
    return [x, y, z];
  };

  return (
    <div className="w-full h-[550px] relative glass rounded-3xl overflow-hidden bg-gradient-to-b from-slate-950/40 to-indigo-950/20 border border-white/5 shadow-2xl">
      
      {/* 3D Canvas */}
      <Canvas
        camera={{ position: [0, 0, 8.5], fov: 60 }}
        style={{ pointerEvents: 'auto' }}
      >
        <ambientLight intensity={0.7} />
        <pointLight position={[10, 10, 10]} intensity={1.5} />
        
        <ParticleStars />
        
        {nodes.map((node, index) => (
          <FloatingCard 
            key={node.id} 
            node={node} 
            position={getPosition(index, nodes.length)}
            onClickNode={onSelectMemory}
          />
        ))}

        <OrbitControls 
          enableZoom={true} 
          enablePan={false} 
          maxDistance={12} 
          minDistance={4}
          autoRotate
          autoRotateSpeed={0.4}
        />
      </Canvas>

      {/* Floating Canvas UI Indicators */}
      <div className="absolute bottom-4 left-4 p-3 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 text-white select-none pointer-events-none flex items-center space-x-2">
        <Sparkles className="w-4 h-4 text-pink-500 animate-pulse" />
        <span className="text-xs font-medium tracking-wide">Drag to Orbit • Scroll to Zoom • Click Card to Focus</span>
      </div>

      <div className="absolute top-4 right-4 p-3.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/10 text-white select-none pointer-events-none">
        <span className="text-[10px] uppercase font-bold tracking-wider text-pink-400 block mb-0.5">Active Universe</span>
        <span className="text-sm font-semibold">{nodes.length} Memory Starfields</span>
      </div>
    </div>
  );
}
