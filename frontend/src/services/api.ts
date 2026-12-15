const API_BASE_URL = '/api/v1';

export async function fetchDashboardSummary() {
  const res = await fetch(`${API_BASE_URL}/dashboard/summary`);
  if (!res.ok) throw new Error('Failed to fetch dashboard summary');
  return res.json();
}

export async function fetchDailyActivity() {
  const res = await fetch(`${API_BASE_URL}/dashboard/daily-activity`);
  if (!res.ok) throw new Error('Failed to fetch daily activity');
  return res.json();
}

export async function fetchCameras(params?: { zone_id?: string; status?: string; search?: string }) {
  const query = new URLSearchParams();
  if (params?.zone_id && params.zone_id !== 'all') query.append('zone_id', params.zone_id);
  if (params?.status && params.status !== 'all') query.append('status', params.status);
  if (params?.search) query.append('search', params.search);
  query.append('limit', '108');

  const res = await fetch(`${API_BASE_URL}/cameras?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch cameras');
  return res.json();
}

export async function fetchDetections(params?: {
  zone_id?: string;
  species_id?: string;
  min_confidence?: number;
  limit?: number;
}) {
  const query = new URLSearchParams();
  if (params?.zone_id && params.zone_id !== 'all') query.append('zone_id', params.zone_id);
  if (params?.species_id && params.species_id !== 'all') query.append('species_id', params.species_id);
  if (params?.min_confidence !== undefined) query.append('min_confidence', params.min_confidence.toString());
  query.append('limit', String(params?.limit ?? 100));

  const res = await fetch(`${API_BASE_URL}/detections?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch detections');
  return res.json();
}

export async function updateDetectionVerification(detectionId: string, isVerified: boolean) {
  const res = await fetch(`${API_BASE_URL}/detections/${detectionId}/verify`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ is_verified: isVerified }),
  });
  if (!res.ok) throw new Error('Failed to update verification status');
  return res.json();
}

export async function fetchAlerts(status?: string) {
  const query = new URLSearchParams();
  if (status && status !== 'all') query.append('status', status);

  const res = await fetch(`${API_BASE_URL}/alerts?${query.toString()}`);
  if (!res.ok) throw new Error('Failed to fetch alerts');
  return res.json();
}

export async function updateAlertStatus(alertId: string, status: string) {
  const res = await fetch(`${API_BASE_URL}/alerts/${alertId}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) throw new Error('Failed to update alert status');
  return res.json();
}

export async function updateAlertAssignment(
  alertId: string,
  assignment: { assignee: string | null; operator_task: string | null }
) {
  const res = await fetch(`${API_BASE_URL}/alerts/${alertId}/assignment`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(assignment),
  });
  if (!res.ok) throw new Error('Failed to save the operator assignment');
  return res.json();
}

export async function fetchZones() {
  const res = await fetch(`${API_BASE_URL}/zones`);
  if (!res.ok) throw new Error('Failed to fetch zones');
  return res.json();
}

export async function fetchSpecies() {
  const res = await fetch(`${API_BASE_URL}/species`);
  if (!res.ok) throw new Error('Failed to fetch species');
  return res.json();
}

export function getExportCsvUrl(
  zoneId?: string,
  speciesId?: string,
  format: 'csv' | 'json' = 'csv',
  startDate?: string,
  endDate?: string
) {
  const query = new URLSearchParams();
  if (zoneId && zoneId !== 'all') query.append('zone_id', zoneId);
  if (speciesId && speciesId !== 'all') query.append('species_id', speciesId);
  query.append('format', format);
  if (startDate) query.append('start_date', startDate);
  if (endDate) query.append('end_date', endDate);
  return `${API_BASE_URL}/reports/export-csv?${query.toString()}`;
}

export async function fetchVideos() {
  const res = await fetch(`${API_BASE_URL}/videos`);
  if (!res.ok) throw new Error('Failed to fetch videos');
  return res.json();
}

export async function fetchVideoSettings(): Promise<{ confidence_floor: number }> {
  const res = await fetch(`${API_BASE_URL}/videos/settings`);
  if (!res.ok) throw new Error('Failed to fetch inference settings');
  return res.json();
}

export async function updateVideoSettings(confidenceFloor: number): Promise<{ confidence_floor: number }> {
  const res = await fetch(`${API_BASE_URL}/videos/settings`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ confidence_floor: confidenceFloor }),
  });
  if (!res.ok) throw new Error('Failed to save inference settings');
  return res.json();
}

export async function processVideos(conf?: number) {
  const query = conf === undefined ? '' : `?conf=${conf}`;
  const res = await fetch(`${API_BASE_URL}/videos/process${query}`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to process videos');
  return res.json();
}
