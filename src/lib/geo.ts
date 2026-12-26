export interface CityPreset {
  name: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const INDIA_CENTER: [number, number] = [17.385, 78.4867];

export const INDIA_CITY_PRESETS: CityPreset[] = [
  { name: 'Chennai', lat: 13.0475, lng: 80.2337, zoom: 12 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.6412, zoom: 12 },
  { name: 'Mumbai', lat: 19.0176, lng: 72.8428, zoom: 12 },
  { name: 'Hyderabad', lat: 17.4401, lng: 78.467, zoom: 12 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567, zoom: 12 },
  { name: 'New Delhi', lat: 28.6139, lng: 77.209, zoom: 12 },
];

/** Haversine distance between two WGS84 coordinates in meters */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function generateCaseCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `VL-${suffix}`;
}
