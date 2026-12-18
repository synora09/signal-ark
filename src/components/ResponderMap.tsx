import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { Component, useEffect, useRef, type ReactNode } from 'react';
import { isDelayedByOutage } from '../lib/sosSync';
import { NEED_TYPE_LABELS, type NeedType, type SosRequest } from '../types/sos';

interface ResponderMapProps {
  items: SosRequest[];
  effectiveOnline: boolean;
}

const NEED_COLOR: Record<NeedType, string> = {
  medical: '#f43f5e',
  rescue: '#f97316',
  shelter: '#38bdf8',
  food_water: '#f59e0b',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

class MapErrorBoundary extends Component<
  { children: ReactNode; fallbackItems: SosRequest[] },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="rounded-xl border border-slate-800 bg-slate-950 p-5 text-sm text-slate-300">
          <p className="font-semibold text-amber-300">
            Map unavailable — showing coordinate summary instead.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {this.props.fallbackItems.length} SOS requests have GPS coordinates
            listed in the priority queue below.
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}

function LeafletMapInner({ items, effectiveOnline }: ResponderMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const mappable = items.filter(
    (item): item is SosRequest & { lat: number; lng: number } =>
      typeof item.lat === 'number' &&
      Number.isFinite(item.lat) &&
      typeof item.lng === 'number' &&
      Number.isFinite(item.lng),
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    try {
      const map = L.map(containerRef.current, {
        center: [28.62, 77.22],
        zoom: 12,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(map);

      const layerGroup = L.layerGroup().addTo(map);
      mapRef.current = map;
      layerRef.current = layerGroup;
    } catch {
      // If Leaflet fails to initialize, container simply stays empty without crashing
    }

    return () => {
      try {
        mapRef.current?.remove();
      } catch {
        // Ignore cleanup errors
      }
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();
    if (mappable.length === 0) return;

    const bounds = L.latLngBounds([]);

    for (const item of mappable) {
      const color = item.status === 'resolved' ? '#64748b' : NEED_COLOR[item.need_type];
      const delayed = isDelayedByOutage(item);
      const marker = L.circleMarker([item.lat, item.lng], {
        radius: Math.min(14, 7 + Math.floor((item.people_count || 1) / 3)),
        color: '#0f172a',
        weight: 2,
        fillColor: color,
        fillOpacity: item.status === 'resolved' ? 0.45 : 0.9,
      });

      const popupHtml = `
        <div style="font-family: system-ui, sans-serif; min-width: 180px; color: #0f172a;">
          <div style="font-weight: 700; font-size: 13px;">
            ${escapeHtml(NEED_TYPE_LABELS[item.need_type])} • ${item.people_count} ${item.people_count === 1 ? 'person' : 'people'}
          </div>
          <div style="font-size: 12px; margin-top: 4px;">${escapeHtml(item.note)}</div>
          <div style="font-size: 11px; margin-top: 6px; color: #475569;">
            Status: <strong>${escapeHtml(item.status)}</strong>${delayed ? ' • <em>delayed by outage</em>' : ''}
          </div>
        </div>
      `;

      marker.bindPopup(popupHtml);
      marker.addTo(layer);
      bounds.extend([item.lat, item.lng]);
    }

    try {
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 14 });
      }
    } catch {
      // Ignore fitBounds issues
    }
  }, [mappable]);

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
        <span>
          Showing <strong className="text-slate-200">{mappable.length}</strong>{' '}
          mapped SOS pins
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Medical
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> Rescue
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-sky-400" /> Shelter
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Food/Water
          </span>
        </div>
      </div>

      {!effectiveOnline && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
          Offline / Outage active: OpenStreetMap background tiles need internet,
          while SOS pins and the priority dispatch queue remain available below.
        </div>
      )}

      <div
        ref={containerRef}
        className="h-[280px] w-full overflow-hidden rounded-xl border border-slate-800 bg-slate-950 sm:h-[340px]"
        aria-label="SOS requests map"
      />
    </div>
  );
}

/**
 * Safe Leaflet + OpenStreetMap wrapper that never crashes if tiles or Leaflet fail.
 */
export function ResponderMap(props: ResponderMapProps) {
  const mappable = props.items.filter(
    (item) => typeof item.lat === 'number' && typeof item.lng === 'number',
  );
  return (
    <MapErrorBoundary fallbackItems={mappable}>
      <LeafletMapInner {...props} />
    </MapErrorBoundary>
  );
}
