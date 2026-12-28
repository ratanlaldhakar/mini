'use client';

import { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { MapPin, ExternalLink, Layers, ArrowRight } from 'lucide-react';

import 'leaflet/dist/leaflet.css';

interface Memory {
  id: string;
  title: string;
  date: string;
  cover_image: string | null;
  category: { name: string; color: string } | null;
  location: { name: string; latitude: number; longitude: number } | null;
}

type MapStyle = 'google_streets' | 'google_satellite' | 'osm';

const TILE_CONFIG: Record<MapStyle, { label: string; url: string; attribution: string }> = {
  google_streets: {
    label: 'Google Maps',
    url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Maps',
  },
  google_satellite: {
    label: 'Satellite',
    url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}',
    attribution: '&copy; Google Satellite',
  },
  osm: {
    label: 'Minimal',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
};

function ChangeMapView({ center, zoom }: { center: [number, number]; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 0.7 });
  }, [center, zoom, map]);
  return null;
}

function createPinIcon(isActive: boolean) {
  const fill = isActive ? '#1D6FA5' : '#7CC4F0';
  const ring = isActive ? 'rgba(29, 111, 165, 0.25)' : 'rgba(124, 196, 240, 0.35)';
  return new L.DivIcon({
    html: `
      <div style="position:relative;width:30px;height:30px;display:flex;align-items:center;justify-content:center;">
        <div style="position:absolute;inset:0;border-radius:999px;background:${ring};"></div>
        <div style="position:relative;width:18px;height:18px;border-radius:999px;background:${fill};border:2.5px solid #ffffff;box-shadow:0 4px 12px rgba(28,25,23,0.28);display:flex;align-items:center;justify-content:center;">
          <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="#ffffff"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>
        </div>
      </div>
    `,
    className: 'custom-album-pin',
    iconSize: [30, 30],
    iconAnchor: [15, 15],
    popupAnchor: [0, -14],
  });
}

function formatShortDate(dateStr: string) {
  try {
    const [y, m, d] = dateStr.split('-').map(Number);
    if (y && m && d) {
      return new Date(y, m - 1, d).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

export default function MapComponent({ memories }: { memories: Memory[] }) {
  const [mapStyle, setMapStyle] = useState<MapStyle>('google_streets');
  const [selectedLocName, setSelectedLocName] = useState<string | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>([25.3407, 74.6313]);
  const [zoom, setZoom] = useState(5);

  const validMemories = useMemo(
    () =>
      memories.filter(
        (m) =>
          m.location &&
          typeof m.location.latitude === 'number' &&
          typeof m.location.longitude === 'number'
      ),
    [memories]
  );

  const locationsList = useMemo(() => {
    const grouped = new Map<
      string,
      { name: string; lat: number; lng: number; count: number; latestId: string }
    >();

    for (const m of validMemories) {
      const loc = m.location!;
      const existing = grouped.get(loc.name);
      if (existing) {
        existing.count += 1;
      } else {
        grouped.set(loc.name, {
          name: loc.name,
          lat: loc.latitude,
          lng: loc.longitude,
          count: 1,
          latestId: m.id,
        });
      }
    }
    return Array.from(grouped.values());
  }, [validMemories]);

  // Center map on the saved locations initially
  useEffect(() => {
    if (locationsList.length === 0) return;
    if (locationsList.length === 1) {
      setMapCenter([locationsList[0].lat, locationsList[0].lng]);
      setZoom(12);
    } else {
      const avgLat = locationsList.reduce((sum, l) => sum + l.lat, 0) / locationsList.length;
      const avgLng = locationsList.reduce((sum, l) => sum + l.lng, 0) / locationsList.length;
      setMapCenter([avgLat, avgLng]);
      setZoom(6);
    }
  }, [locationsList]);

  const handleSelectLocation = (loc: { name: string; lat: number; lng: number }) => {
    setSelectedLocName(loc.name);
    setMapCenter([loc.lat, loc.lng]);
    setZoom(14);
  };

  const activeTile = TILE_CONFIG[mapStyle];

  return (
    <div className="flex flex-col-reverse lg:flex-row gap-5">
      {/* Side Panel: Visited Landmarks */}
      <aside className="w-full lg:w-[290px] album-card p-5 rounded-2xl flex flex-col justify-between gap-4 max-h-[340px] lg:max-h-[560px] overflow-y-auto shrink-0">
        <div className="space-y-4">
          <div className="space-y-1">
            <span className="text-[10px] uppercase font-semibold tracking-[0.2em] text-[var(--deep-blue)] block">
              Saved Places
            </span>
            <h2 className="text-xl font-serif font-medium text-foreground">
              Visited Landmarks
            </h2>
            <p className="text-xs text-muted-foreground">
              {locationsList.length} {locationsList.length === 1 ? 'place' : 'places'} pinned across {validMemories.length}{' '}
              {validMemories.length === 1 ? 'memory' : 'memories'}.
            </p>
          </div>

          <div className="space-y-1.5">
            {locationsList.length > 0 ? (
              locationsList.map((loc) => {
                const isSelected = selectedLocName === loc.name;
                const gmapsUrl = `https://www.google.com/maps?q=${loc.lat},${loc.lng}`;
                return (
                  <div
                    key={loc.name}
                    className={`rounded-xl p-2.5 flex items-center justify-between gap-2 transition-colors ${
                      isSelected ? 'bg-[var(--ice)]' : 'hover:bg-muted/70'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectLocation(loc)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-[var(--deep-blue)] shrink-0" />
                      <div className="min-w-0">
                        <span className="text-xs font-medium text-foreground block truncate">
                          {loc.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          {loc.count} {loc.count === 1 ? 'memory' : 'memories'}
                        </span>
                      </div>
                    </button>

                    <a
                      href={gmapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg text-muted-foreground hover:text-[var(--deep-blue)] hover:bg-card transition-colors shrink-0"
                      title="Open in Google Maps"
                      aria-label={`Open ${loc.name} in Google Maps`}
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-muted-foreground">
                No locations added yet. Add a place (or paste a Google Maps link) in the Admin panel.
              </p>
            )}
          </div>
        </div>

        <Link
          href="/admin"
          className="text-xs font-medium text-[var(--deep-blue)] hover:underline inline-flex items-center gap-1 pt-3 border-t border-border"
        >
          <span>Add location in Admin</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </aside>

      {/* Map Container */}
      <div className="flex-1 album-card rounded-2xl overflow-hidden relative h-[390px] sm:h-[480px] lg:h-[560px]">
        {/* Map Style Switcher */}
        <div className="absolute top-3 right-3 z-[400] flex items-center gap-1 p-1 rounded-full bg-card/95 backdrop-blur-md border border-black/[0.06] dark:border-white/[0.1] shadow-md">
          <Layers className="w-3.5 h-3.5 text-muted-foreground ml-2 mr-0.5 hidden sm:block" />
          {(Object.keys(TILE_CONFIG) as MapStyle[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setMapStyle(key)}
              className={`px-2.5 sm:px-3 py-1 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                mapStyle === key
                  ? 'bg-[var(--ice)] text-[var(--deep-blue)]'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {TILE_CONFIG[key].label}
            </button>
          ))}
        </div>

        <MapContainer
          center={mapCenter}
          zoom={zoom}
          scrollWheelZoom={true}
          className="w-full h-full"
        >
          <ChangeMapView center={mapCenter} zoom={zoom} />

          <TileLayer
            key={mapStyle}
            attribution={activeTile.attribution}
            url={activeTile.url}
            maxZoom={20}
          />

          {validMemories.map((memory) => {
            const loc = memory.location!;
            const gmapsUrl = `https://www.google.com/maps?q=${loc.latitude},${loc.longitude}`;
            return (
              <Marker
                key={memory.id}
                position={[loc.latitude, loc.longitude]}
                icon={createPinIcon(selectedLocName === loc.name)}
              >
                <Popup>
                  <div className="p-2.5 space-y-2.5 flex flex-col">
                    {memory.cover_image && (
                      <img
                        src={memory.cover_image}
                        alt={memory.title}
                        className="w-full h-28 object-cover rounded-lg"
                        style={{ objectPosition: '50% 20%' }}
                      />
                    )}
                    <div className="space-y-0.5 px-0.5">
                      <span className="text-[10px] font-medium text-[var(--deep-blue)] tabular-nums block">
                        {formatShortDate(memory.date)}
                      </span>
                      <h4 className="text-sm font-serif font-medium text-foreground line-clamp-1">
                        {memory.title}
                      </h4>
                      <span className="text-[10px] text-muted-foreground block truncate">
                        {loc.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 pt-0.5">
                      <Link
                        href={`/memories/${memory.id}`}
                        className="flex-1 album-btn-primary text-center py-1.5 px-2.5 rounded-full text-[11px] font-medium"
                      >
                        Open memory
                      </Link>
                      <a
                        href={gmapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="album-btn-secondary py-1.5 px-2.5 rounded-full text-[11px] font-medium inline-flex items-center gap-1"
                        title="Open in Google Maps"
                      >
                        <span>Maps</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>
    </div>
  );
}
