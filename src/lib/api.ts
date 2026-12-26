import { getFreshIdToken } from './firebase';

async function authFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await getFreshIdToken();
  if (!token) {
    throw new Error('Please sign in with Google to perform this action.');
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(typeof data.error === 'string' ? data.error : `Request failed (${res.status})`);
  }
  return data as T;
}

export async function validateReportOnServer(payload: {
  title: string;
  description: string;
  hazardType: string;
  roadUsers: string[];
  lat: number;
  lng: number;
  city: string;
  area: string;
  photoDataUrl: string;
}): Promise<{ valid: boolean; imageVerified: boolean }> {
  return authFetch('/api/reports/validate', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
