import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { getCaseDisplayRate } from '../lib/verdict';
import { STATUS_STYLES, type CaseStatus, type RoadCase } from '../types/verilane';

interface BaseMapProps {
  center: [number, number];
  zoom: number;
  className?: string;
}

interface PublicMapProps extends BaseMapProps {
  cases: RoadCase[];
  selectedCaseId?: string | null;
  onSelectCase: (item: RoadCase) => void;
  statusLabels: Record<CaseStatus, string>;
  flyTarget?: { center: [number, number]; zoom: number; nonce: number } | null;
}

interface PinPickerMapProps extends BaseMapProps {
  pin: { lat: number; lng: number };
  onPinChange: (lat: number, lng: number) => void;
  flyTarget?: { center: [number, number]; zoom: number; nonce: number } | null;
}

interface MiniDetailMapProps {
  lat: number;
  lng: number;
  status: CaseStatus;
  label: string;
  className?: string;
}

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

function makePulsingHotspotIcon(
  color: string,
  diameter: number,
  isSelected: boolean,
  shouldPulse: boolean,
): L.DivIcon {
  const outer = Math.round(diameter + 22);
  const stroke = isSelected ? 'var(--vl-map-pin-stroke-selected)' : 'var(--vl-map-pin-stroke)';
  const strokeW = isSelected ? 3 : 2;
  return L.divIcon({
    className: 'vl-hotspot-icon',
    iconSize: [outer, outer],
    iconAnchor: [outer / 2, outer / 2],
    html: `<div class="vl-hotspot-wrap" style="width:${outer}px;height:${outer}px;color:${color};">
      ${
        shouldPulse
          ? `<span class="vl-hotspot-pulse" style="width:${diameter}px;height:${diameter}px;"></span>`
          : ''
      }
      <span class="vl-hotspot-core" style="width:${diameter}px;height:${diameter}px;background:${color};border:${strokeW}px solid ${stroke};box-shadow:0 3px 10px var(--vl-map-shadow);display:flex;align-items:center;justify-content:center;opacity:${isSelected ? 0.96 : 0.85};">
        <span style="width:${Math.max(5, Math.round(diameter * 0.28))}px;height:${Math.max(5, Math.round(diameter * 0.28))}px;border-radius:9999px;background:var(--vl-map-pin-core);"></span>
      </span>
    </div>`,
  });
}

function makeStatusPinIcon(status: CaseStatus, isSelected: boolean): L.DivIcon {
  const color = STATUS_STYLES[status].dotColor;
  const size = isSelected ? 34 : 26;
  const stroke = isSelected ? 'var(--vl-map-pin-stroke-selected)' : 'var(--vl-map-pin-stroke)';
  const strokeW = isSelected ? 3 : 2.5;
  return L.divIcon({
    className: 'verilane-marker-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:${strokeW}px solid ${stroke};box-shadow:0 3px 10px var(--vl-map-shadow);display:flex;align-items:center;justify-content:center;transition:transform 150ms ease;">
      <div style="width:${Math.round(size * 0.32)}px;height:${Math.round(size * 0.32)}px;border-radius:9999px;background:var(--vl-map-pin-core);"></div>
    </div>`,
  });
}

function makeAmberTargetIcon(): L.DivIcon {
  return L.divIcon({
    className: 'verilane-marker-icon',
    iconSize: [34, 42],
    iconAnchor: [17, 40],
    html: `<svg width="34" height="42" viewBox="0 0 34 42" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="M17 1C8.716 1 2 7.716 2 16c0 10.5 15 24.5 15 24.5S32 26.5 32 16C32 7.716 25.284 1 17 1Z" fill="var(--vl-map-target)" stroke="var(--vl-map-pin-stroke)" stroke-width="2.5"/>
      <circle cx="17" cy="16" r="6" fill="var(--vl-map-pin-stroke)"/>
    </svg>`,
  });
}

export function PublicCasesMap({
  center,
  zoom,
  cases,
  selectedCaseId,
  onSelectCase,
  statusLabels,
  flyTarget,
  className = 'h-[480px] w-full',
}: PublicMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: true,
    });
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);
    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    markersRef.current = layerGroup;

    // Ensure proper layout when mounted inside responsive containers
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = markersRef.current;
    if (!map || !group) return;
    group.clearLayers();

    cases.forEach((item) => {
      const rate = getCaseDisplayRate(item);
      const isClosed = item.status === 'closed';
      const color = isClosed
        ? 'var(--vl-emerald)'
        : rate !== null && rate >= 120
          ? 'var(--vl-map-hotspot-high)'
          : rate !== null && rate >= 60
            ? 'var(--vl-map-hotspot-mid)'
            : STATUS_STYLES[item.status].dotColor;
      const baseSize = rate === null ? 20 : Math.max(20, Math.min(36, 18 + Math.round(rate / 10)));
      const diameter = item.id === selectedCaseId ? baseSize + 6 : baseSize;
      const marker = L.marker([item.lat, item.lng], {
        icon: makePulsingHotspotIcon(color, diameter, item.id === selectedCaseId, !isClosed),
        title: `${item.caseCode} — ${statusLabels[item.status]}${item.isDemo ? ' (Demo data)' : ''}`,
      });
      marker.bindTooltip(
        `${item.caseCode} · ${statusLabels[item.status]}${rate !== null ? ` · ${rate}/1k` : ''}${item.isDemo ? ' · Demo data' : ''}`,
      );
      marker.on('click', () => onSelectCase(item));
      marker.addTo(group);
    });
  }, [cases, selectedCaseId, statusLabels, onSelectCase]);

  useEffect(() => {
    if (!mapRef.current || !flyTarget) return;
    mapRef.current.flyTo(flyTarget.center, flyTarget.zoom, { duration: 0.7 });
  }, [flyTarget]);

  return (
    <div
      ref={containerRef}
      className={`verilane-leaflet-map z-0 ${className}`}
      aria-label="OpenStreetMap view of VeriLane road safety spots"
    />
  );
}

export function PinPickerMap({
  center,
  zoom,
  pin,
  onPinChange,
  flyTarget,
  className = 'h-[300px] sm:h-[340px] w-full',
}: PinPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onPinChangeRef = useRef(onPinChange);
  onPinChangeRef.current = onPinChange;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
    });
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([pin.lat, pin.lng], {
      draggable: true,
      icon: makeAmberTargetIcon(),
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onPinChangeRef.current(pos.lat, pos.lng);
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onPinChangeRef.current(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!markerRef.current) return;
    markerRef.current.setLatLng([pin.lat, pin.lng]);
  }, [pin.lat, pin.lng]);

  useEffect(() => {
    if (!mapRef.current || !flyTarget) return;
    mapRef.current.flyTo(flyTarget.center, flyTarget.zoom, { duration: 0.6 });
  }, [flyTarget]);

  return (
    <div
      ref={containerRef}
      className={`verilane-leaflet-map z-0 ${className}`}
      aria-label="Interactive OpenStreetMap pin picker"
    />
  );
}

export function MiniDetailMap({
  lat,
  lng,
  status,
  label,
  className = 'h-[220px] w-full',
}: MiniDetailMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }
    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: true,
      scrollWheelZoom: false,
    });
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);
    L.marker([lat, lng], {
      icon: makeStatusPinIcon(status, true),
      title: label,
    }).addTo(map);
    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
  }, [lat, lng, status, label]);

  return (
    <div
      ref={containerRef}
      className={`verilane-leaflet-map z-0 ${className}`}
      aria-label={`Location map for ${label}`}
    />
  );
}

interface HotspotMapProps extends BaseMapProps {
  items: { roadCase: RoadCase; ratePer1000: number | null; overdue: boolean }[];
  selectedCaseId?: string | null;
  onSelectCase: (item: RoadCase) => void;
}

function hotspotColor(rate: number | null, overdue: boolean, status: CaseStatus): string {
  if (status === 'closed') return cssVar('--vl-map-hotspot-low');
  if (overdue) return cssVar('--vl-map-hotspot-high');
  if (rate === null) return cssVar('--vl-map-hotspot-neutral');
  if (rate >= 120) return cssVar('--vl-map-hotspot-high');
  if (rate >= 60) return cssVar('--vl-map-hotspot-mid');
  return cssVar('--vl-map-hotspot-low');
}

export function HotspotCasesMap({
  center,
  zoom,
  items,
  selectedCaseId,
  onSelectCase,
  className = 'h-[360px] w-full',
}: HotspotMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center,
      zoom,
      zoomControl: true,
      scrollWheelZoom: false,
    });
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const timer = window.setTimeout(() => map.invalidateSize(), 120);
    return () => {
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const bounds: [number, number][] = [];
    items.forEach(({ roadCase, ratePer1000, overdue }) => {
      const isClosed = roadCase.status === 'closed';
      const color = hotspotColor(ratePer1000, overdue, roadCase.status);
      const isSelected = roadCase.id === selectedCaseId;
      const baseDiameter =
        ratePer1000 === null ? 20 : Math.max(20, Math.min(40, 18 + Math.round(ratePer1000 / 9)));
      const diameter = isSelected ? baseDiameter + 6 : baseDiameter;
      const marker = L.marker([roadCase.lat, roadCase.lng], {
        icon: makePulsingHotspotIcon(color, diameter, isSelected, !isClosed),
        title: `${roadCase.caseCode}${isClosed ? ' · Closed' : ''}${roadCase.isDemo ? ' · Demo data' : ''}`,
      });
      marker.bindTooltip(
        `${roadCase.caseCode} · ${isClosed ? 'Closed (proven)' : ratePer1000 !== null ? `${ratePer1000} / 1k` : 'Not enough data'}${overdue ? ' · Overdue' : ''}${roadCase.isDemo ? ' · Demo data' : ''}`,
      );
      marker.on('click', () => onSelectCase(roadCase));
      marker.addTo(group);
      bounds.push([roadCase.lat, roadCase.lng]);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 12 });
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    }
  }, [items, selectedCaseId, onSelectCase]);

  return (
    <div
      ref={containerRef}
      className={`verilane-leaflet-map z-0 ${className}`}
      aria-label="Hotspot map ranked by serious conflicts per 1,000 crossings"
    />
  );
}
