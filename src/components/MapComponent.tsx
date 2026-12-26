'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { MapPin, Calendar, Heart, Navigation, ExternalLink } from 'lucide-react';

import 'leaflet/dist/leaflet.css';

interface Memory {
  id: string;
  title: string;
  date: string;
  cover_image: string | null;
  category: { name: string; color: string } | null;
  location: { name: string; latitude: number; longitude: number } | null;
}

// Controller to handle camera pans programmatically
function ChangeMapView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, zoom);
  }, [center, zoom, map]);
  return null;
}

export default function MapComponent({ memories }: { memories: Memory[] }) {
  const [mapCenter, setMapCenter] = useState<[number, number]>([20.5937, 78.9629]); // Default to India center
  const [zoom, setZoom] = useState(5);
  const [locationsList, setLocationsList] = useState<{ id: string; name: string; lat: number; lng: number; count: number }[]>([]);

  useEffect(() => {
    // Process unique locations and coordinate averages
    const uniqueLocationsMap = new Map<string, { lat: number; lng: number; count: number; id: string }>();
    
    const validMemories = memories.filter(m => m.location && m.location.latitude && m.location.longitude);

    validMemories.forEach(m => {
      const loc = m.location!;
      const key = loc.name;
      
      if (uniqueLocationsMap.has(key)) {
        const existing = uniqueLocationsMap.get(key)!;
        existing.count += 1;
      } else {
        uniqueLocationsMap.set(key, { 
          id: m.id,
          lat: loc.latitude, 
          lng: loc.longitude, 
          count: 1 
        });
      }
    });

    const list: any[] = [];
    uniqueLocationsMap.forEach((val, key) => {
      list.push({
        id: val.id,
        name: key,
        lat: val.lat,
        lng: val.lng,
        count: val.count
      });
    });

    setLocationsList(list);

    // Center map around average coordinates
    if (list.length > 0) {
      const sumLat = list.reduce((acc, curr) => acc + curr.lat, 0);
      const sumLng = list.reduce((acc, curr) => acc + curr.lng, 0);
      setMapCenter([sumLat / list.length, sumLng / list.length]);
      setZoom(4);
    }
  }, [memories]);

  // Premium Glowing Custom Leaflet Icon
  const createCustomIcon = (color: string) => {
    return new L.DivIcon({
      html: `
        <div class="relative flex items-center justify-center" style="width: 32px; height: 32px;">
          <div class="absolute w-8 h-8 rounded-full animate-ping" style="background-color: ${color}25;"></div>
          <div class="absolute w-6 h-6 rounded-full" style="background-color: ${color}45;"></div>
          <div class="relative w-4 h-4 rounded-full border border-white flex items-center justify-center text-white shadow-lg" style="background: linear-gradient(135deg, ${color} 0%, #1e1b4b 100%);">
            <svg xmlns="http://www.w3.org/2000/svg" width="6" height="6" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
          </div>
        </div>
      `,
      className: 'custom-marker-icon',
      iconSize: [32, 32],
      iconAnchor: [16, 16],
      popupAnchor: [0, -10]
    });
  };

  const handleLocationClick = (lat: number, lng: number) => {
    setMapCenter([lat, lng]);
    setZoom(12);
  };

  return (
    <div className="flex flex-col lg:flex-row gap-6 h-[550px]">
      
      {/* Side Panel showing locations list */}
      <div className="w-full lg:w-[280px] glass p-5 rounded-2xl border dark:border-white/5 border-slate-200/80 flex flex-col justify-between overflow-y-auto max-h-[300px] lg:max-h-full">
        <div className="space-y-4">
          <div className="flex items-center space-x-1.5 text-cyan-500">
            <Navigation className="w-4.5 h-4.5" />
            <span className="text-xs uppercase font-bold tracking-wider">Coordinates Vault</span>
          </div>
          
          <div className="space-y-1">
            <h2 className="text-lg font-serif font-bold text-foreground">Visited Landmarks</h2>
            <p className="text-[11px] text-muted-foreground">
              Vasu & Mini have marked {locationsList.length} unique coordinates on their journey map.
            </p>
          </div>

          <div className="space-y-2 pt-2">
            {locationsList.length > 0 ? (
              locationsList.map(loc => (
                <button
                  key={loc.name}
                  onClick={() => handleLocationClick(loc.lat, loc.lng)}
                  className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-muted/40 text-left text-xs transition-colors border border-transparent hover:border-border/30 group"
                >
                  <div className="flex items-center space-x-2">
                    <MapPin className="w-3.5 h-3.5 text-cyan-500 group-hover:scale-110 transition-transform" />
                    <span className="font-semibold text-foreground truncate max-w-[150px]">{loc.name}</span>
                  </div>
                  <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/10 text-cyan-500 font-mono text-[9px] font-bold">
                    {loc.count} stories
                  </span>
                </button>
              ))
            ) : (
              <p className="text-xs text-muted-foreground italic">No marked locations yet.</p>
            )}
          </div>
        </div>

        {locationsList.length > 0 && (
          <div className="pt-4 border-t border-border/30 text-[10px] text-muted-foreground flex justify-between items-center">
            <span>Global coverage active</span>
            <span className="text-cyan-500 animate-pulse font-bold">•</span>
          </div>
        )}
      </div>

      {/* Map container rendering OSM */}
      <div className="flex-1 glass p-2 rounded-2xl border dark:border-white/5 border-slate-200/80 shadow-2xl relative overflow-hidden h-full">
        <MapContainer 
          center={mapCenter} 
          zoom={zoom} 
          scrollWheelZoom={true}
        >
          <ChangeMapView center={mapCenter} zoom={zoom} />
          
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            className="map-tiles-dark"
          />

          {memories
            .filter(m => m.location && m.location.latitude && m.location.longitude)
            .map(memory => {
              const loc = memory.location!;
              const catColor = memory.category?.color || '#06b6d4';
              
              return (
                <Marker 
                  key={memory.id} 
                  position={[loc.latitude, loc.longitude]}
                  icon={createCustomIcon(catColor)}
                >
                  <Popup>
                    <div className="p-3 space-y-2 flex flex-col">
                      {memory.cover_image && (
                        <img 
                          src={memory.cover_image} 
                          alt={memory.title} 
                          className="w-full h-24 object-cover rounded-lg border border-white/10"
                        />
                      )}
                      
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[9px] font-bold text-cyan-500">
                          <span className="font-mono">{memory.date}</span>
                          {memory.category && (
                            <span 
                              className="px-1.5 py-0.2 rounded-full text-white text-[7px]"
                              style={{ backgroundColor: memory.category.color }}
                            >
                              {memory.category.name}
                            </span>
                          )}
                        </div>
                        <h4 className="text-xs font-bold dark:text-white text-slate-800 line-clamp-1">{memory.title}</h4>
                      </div>
 
                      <Link 
                        href={`/memories?id=${memory.id}`}
                        className="mt-1 flex items-center justify-center space-x-1 py-1 px-3 bg-gradient-to-r from-cyan-500 to-sky-500 hover:opacity-90 text-white rounded-lg text-[10px] font-semibold transition-all border-none"
                      >
                        <span>Recall story</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </Link>
                    </div>
                  </Popup>
                </Marker>
              );
            })}
        </MapContainer>
      </div>

      <style jsx global>{`
        /* Make leaflet map tiles dark and cinematic based on active theme */
        .map-tiles-dark {
          filter: sepia(10%) hue-rotate(180deg) brightness(100%);
        }
        .dark .map-tiles-dark {
          filter: invert(90%) hue-rotate(195deg) brightness(85%) contrast(110%);
        }
      `}</style>
    </div>
  );
}
