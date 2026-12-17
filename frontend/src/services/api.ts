export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8000/api/v1';

const AUTH_TOKEN_KEY = 'wildwatch_auth_token';
const AUTH_USER_KEY = 'wildwatch_auth_user';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: string;
}

export function getAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function setAuthSession(token: string, user: AuthUser) {
  localStorage.setItem(AUTH_TOKEN_KEY, token);
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new CustomEvent('wildwatch-auth-changed', { detail: user }));
}

export function clearAuthSession() {
  localStorage.removeItem(AUTH_TOKEN_KEY);
  localStorage.removeItem(AUTH_USER_KEY);
  window.dispatchEvent(new CustomEvent('wildwatch-auth-changed', { detail: null }));
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  const token = getAuthToken();
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return headers;
}

async function handleApiResponse(res: Response, fallbackMsg: string) {
  if (res.status === 401) {
    window.dispatchEvent(new CustomEvent('wildwatch-auth-required'));
    throw new Error('Authentication required. Please sign in as a Ranger.');
  }
  if (!res.ok) throw new Error(fallbackMsg);
  return res.json();
}

export async function loginRanger(email: string, password: string) {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || 'Invalid credentials');
  }
  const data = await res.json();
  setAuthSession(data.access_token, data.user);
  return data;
}

export async function fetchDashboardSummary() {
  const res = await fetch(`${API_BASE_URL}/dashboard/summary`);
  return handleApiResponse(res, 'Failed to fetch dashboard summary');
}

export async function fetchDashboardTrends(window: '30d' | '90d' | '1y' = '90d') {
  const res = await fetch(`${API_BASE_URL}/dashboard/trends?window=${window}`);
  return handleApiResponse(res, 'Failed to fetch biodiversity trends');
}

export async function fetchCameras(params?: { zone_id?: string; status?: string; search?: string }) {
  const query = new URLSearchParams();
  if (params?.zone_id && params.zone_id !== 'all') query.append('zone_id', params.zone_id);
  if (params?.status && params.status !== 'all') query.append('status', params.status);
  if (params?.search) query.append('search', params.search);
  query.append('limit', '108');

  const res = await fetch(`${API_BASE_URL}/cameras?${query.toString()}`);
  return handleApiResponse(res, 'Failed to fetch cameras');
}

export async function updateCameraStatus(cameraId: string, status: 'online' | 'offline' | 'maintenance') {
  const res = await fetch(`${API_BASE_URL}/cameras/${cameraId}/status`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ status }),
  });
  return handleApiResponse(res, 'Failed to update camera status');
}

export async function ingestCameraCapture(cameraId: string, file: Blob, filename: string) {
  const formData = new FormData();
  formData.append('file', file, filename);
  const res = await fetch(`${API_BASE_URL}/cameras/${cameraId}/ingest`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  return handleApiResponse(res, 'Failed to ingest camera frame');
}

export async function fetchDetections(params?: { zone_id?: string; species_id?: string; min_confidence?: number }) {
  const query = new URLSearchParams();
  if (params?.zone_id && params.zone_id !== 'all') query.append('zone_id', params.zone_id);
  if (params?.species_id && params.species_id !== 'all') query.append('species_id', params.species_id);
  if (params?.min_confidence !== undefined) query.append('min_confidence', params.min_confidence.toString());
  query.append('limit', '50');

  const res = await fetch(`${API_BASE_URL}/detections?${query.toString()}`);
  return handleApiResponse(res, 'Failed to fetch detections');
}

export async function createDetection(payload: {
  species_name: string;
  scientific_name?: string;
  rarity?: string;
  camera_id?: string;
  zone_id?: string;
  confidence: number;
  count?: number;
  behaviour?: string;
  bbox_x?: number;
  bbox_y?: number;
  bbox_w?: number;
  bbox_h?: number;
  is_verified?: boolean;
  image_url?: string;
}) {
  const res = await fetch(`${API_BASE_URL}/detections`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return handleApiResponse(res, 'Failed to persist detection');
}

export async function updateDetectionVerification(detectionId: string, isVerified: boolean) {
  const res = await fetch(`${API_BASE_URL}/detections/${detectionId}/verify`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ is_verified: isVerified }),
  });
  return handleApiResponse(res, 'Failed to update verification status');
}

export async function detectImageWithYolo(file: Blob, filename: string) {
  const formData = new FormData();
  formData.append('file', file, filename);
  const res = await fetch(`${API_BASE_URL}/detections/ai-detect`, {
    method: 'POST',
    body: formData,
  });
  return handleApiResponse(res, 'YOLO image detection failed');
}

export async function detectVideoWithYolo(file: Blob, filename: string) {
  const formData = new FormData();
  formData.append('file', file, filename);
  const res = await fetch(`${API_BASE_URL}/detections/ai-detect-video`, {
    method: 'POST',
    body: formData,
  });
  return handleApiResponse(res, 'YOLO video detection failed');
}

export async function detectWithBackendGemini(file: Blob, filename: string, customKey?: string) {
  const formData = new FormData();
  formData.append('file', file, filename);
  const headers: Record<string, string> = {};
  if (customKey) headers['X-Gemini-Key'] = customKey;
  const res = await fetch(`${API_BASE_URL}/detections/ai-detect-gemini`, {
    method: 'POST',
    headers,
    body: formData,
  });
  return handleApiResponse(res, 'Gemini proxy detection failed');
}

export async function fetchAlerts(status?: string) {
  const query = new URLSearchParams();
  if (status && status !== 'all') query.append('status', status);

  const res = await fetch(`${API_BASE_URL}/alerts?${query.toString()}`);
  return handleApiResponse(res, 'Failed to fetch alerts');
}

export async function updateAlertStatus(alertId: string, status: string) {
  const res = await fetch(`${API_BASE_URL}/alerts/${alertId}/status`, {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ status }),
  });
  return handleApiResponse(res, 'Failed to update alert status');
}

export async function fetchZones() {
  const res = await fetch(`${API_BASE_URL}/zones`);
  return handleApiResponse(res, 'Failed to fetch zones');
}

export async function fetchSpecies() {
  const res = await fetch(`${API_BASE_URL}/species`);
  return handleApiResponse(res, 'Failed to fetch species');
}

export async function fetchSettings() {
  const res = await fetch(`${API_BASE_URL}/settings`);
  return handleApiResponse(res, 'Failed to fetch settings');
}

export async function saveSettings(payload: {
  min_confidence: number;
  auto_verify_threshold: number;
  duplicate_window_minutes: number;
}) {
  const res = await fetch(`${API_BASE_URL}/settings`, {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return handleApiResponse(res, 'Failed to save settings');
}

export function getExportCsvUrl(zoneId?: string, speciesId?: string) {
  const query = new URLSearchParams();
  if (zoneId && zoneId !== 'all') query.append('zone_id', zoneId);
  if (speciesId && speciesId !== 'all') query.append('species_id', speciesId);
  return `${API_BASE_URL}/reports/export-csv?${query.toString()}`;
}
