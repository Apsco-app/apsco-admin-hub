import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { coordinates, type School } from '@/lib/parent-domain';

export default function SchoolMap({ schools, selectedId, onSelect }: { schools: School[]; selectedId: string | null; onSelect: (id: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const markers = useRef(new Map<string, L.CircleMarker>());
  const select = useRef(onSelect); select.current = onSelect;
  const [tileError, setTileError] = useState(false);
  useEffect(() => {
    if (!container.current) return;
    const instance = L.map(container.current, { scrollWheelZoom: false }).setView([0.3476, 32.6065], 9);
    map.current = instance;
    L.tileLayer(import.meta.env.VITE_MAP_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: import.meta.env.VITE_MAP_ATTRIBUTION || '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).on('tileerror', () => setTileError(true)).on('tileload', () => setTileError(false)).addTo(instance);
    const observer = new ResizeObserver(() => instance.invalidateSize()); observer.observe(container.current);
    return () => { observer.disconnect(); instance.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    if (!map.current) return;
    const instance = map.current;
    const layer = L.layerGroup().addTo(instance); const currentMarkers = markers.current; currentMarkers.clear();
    const bounds: [number, number][] = [];
    for (const school of schools) {
      const location = coordinates(school); if (!location) continue; bounds.push(location);
      const label = document.createElement('span'); label.textContent = school.name;
      const marker = L.circleMarker(location, { radius: 10, weight: 3, color: '#ffffff', fillColor: '#218be5', fillOpacity: 1 }).bindTooltip(label).addTo(layer).on('click', () => select.current(school.id));
      currentMarkers.set(school.id, marker);
    }
    if (bounds.length) instance.fitBounds(bounds, { padding: [45, 45], maxZoom: 12 });
    return () => { layer.remove(); currentMarkers.clear(); };
  }, [schools]);
  useEffect(() => {
    markers.current.forEach((marker, id) => marker.setStyle({ fillColor: id === selectedId ? '#0f172a' : '#218be5', radius: id === selectedId ? 14 : 10 }));
    const marker = selectedId ? markers.current.get(selectedId) : null;
    if (marker && map.current) { map.current.panTo(marker.getLatLng()); marker.openTooltip(); }
  }, [selectedId, schools]);
  return <div className="relative"><div ref={container} role="region" aria-label="School locations map" className="relative z-0 h-[420px] rounded-2xl border sm:h-[540px]" />{tileError && <p role="status" className="absolute left-3 right-3 top-3 z-10 rounded-lg bg-white p-3 text-sm shadow">Map tiles are unavailable. You can still choose a school from the list.</p>}</div>;
}
