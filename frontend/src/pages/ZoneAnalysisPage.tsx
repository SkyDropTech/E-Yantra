import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Camera, Download, MapPin, Wifi, WifiOff } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { fetchAlerts, fetchCameras, fetchDailyActivity, fetchDetections, fetchZones, getExportCsvUrl } from '../services/api';

type ZoneRecord = {
  id: string;
  name: string;
  habitat_description?: string;
  total_cameras: number;
  online_cameras: number;
  offline_cameras: number;
  total_detections: number;
  uptime_percentage: number;
};
type ZoneDetection = {
  id: string;
  image_url: string;
  species_name: string;
  confidence: number;
  camera_id: string;
  zone_id: string;
  timestamp: string;
};
type DayRecord = { date: string; total: number; [zone: string]: number | string };

export const ZoneAnalysisPage: React.FC = () => {
  const [zones, setZones] = useState<ZoneRecord[]>([]);
  const [cameras, setCameras] = useState<any[]>([]);
  const [detections, setDetections] = useState<ZoneDetection[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [dailyActivity, setDailyActivity] = useState<DayRecord[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState('Zone A');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchZones(), fetchCameras(), fetchDetections(), fetchAlerts(), fetchDailyActivity()])
      .then(([zoneRows, cameraRows, detectionRows, alertRows, dailyRows]) => {
        setZones(zoneRows);
        setCameras(cameraRows);
        setDetections(detectionRows);
        setAlerts(alertRows);
        setDailyActivity(dailyRows);
        if (zoneRows.length && !zoneRows.some((zone: ZoneRecord) => zone.id === selectedZoneId)) {
          setSelectedZoneId(zoneRows[0].id);
        }
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Could not load zone data.'))
      .finally(() => setLoading(false));
  }, []);

  const selectedZone = zones.find((zone) => zone.id === selectedZoneId);
  const zoneCameras = cameras.filter((camera) => camera.zone_id === selectedZoneId);
  const zoneDetections = detections.filter((detection) => detection.zone_id === selectedZoneId);
  const zoneAlerts = alerts.filter((alert) => alert.zone_id === selectedZoneId && alert.status !== 'resolved');
  const speciesCounts = useMemo(() => {
    const counts = new Map<string, number>();
    zoneDetections.forEach((detection) => counts.set(detection.species_name, (counts.get(detection.species_name) || 0) + 1));
    return Array.from(counts.entries()).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  }, [zoneDetections]);
  const zoneTimeline = dailyActivity.slice(-14).map((row) => ({
    date: new Date(`${row.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    detections: Number(row[selectedZoneId] || 0),
  }));
  const totalAlerts = alerts.filter((alert) => alert.status !== 'resolved').length;
  const cameraImages = zoneDetections.slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Zone Operations"
        subtitle="Compare live camera health, saved detections, and open incidents across configured zones."
        tagline="Field Intelligence"
        actions={selectedZone && <a href={getExportCsvUrl(selectedZone.id)} className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"><Download className="h-4 w-4" /> Export zone data</a>}
      />

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Configured zones" value={zones.length} subtitle="Live database records" icon={MapPin} />
        <StatCard title="Cameras in zone" value={zoneCameras.length} subtitle={`${zoneCameras.filter((camera) => camera.status === 'online').length} online`} icon={Camera} iconBgColor="bg-sky-50" iconColor="text-sky-700" />
        <StatCard title="Saved detections" value={selectedZone?.total_detections ?? 0} subtitle="All-time zone total" icon={Wifi} iconBgColor="bg-emerald-50" iconColor="text-emerald-700" />
        <StatCard title="Open incidents" value={totalAlerts} subtitle={`${zoneAlerts.length} in selected zone`} icon={AlertTriangle} iconBgColor="bg-amber-50" iconColor="text-amber-700" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {zones.map((zone) => (
          <button key={zone.id} onClick={() => setSelectedZoneId(zone.id)} className={`rounded-xl border p-4 text-left transition ${selectedZoneId === zone.id ? 'border-emerald-700 bg-emerald-900 text-white shadow-sm' : 'border-stone-200 bg-white text-stone-800 hover:border-emerald-300'}`}>
            <div className="flex items-start justify-between gap-2">
              <span>
                <span className="block text-xs font-semibold uppercase tracking-wide opacity-70">{zone.id}</span>
                <span className="mt-1 block font-semibold">{zone.name}</span>
              </span>
              <Badge variant={selectedZoneId === zone.id ? 'online' : 'neutral'} size="sm">{zone.uptime_percentage}%</Badge>
            </div>
            <div className="mt-3 flex items-center justify-between text-xs opacity-80">
              <span>{zone.total_cameras} cameras</span>
              <span>{zone.total_detections} detections</span>
            </div>
          </button>
        ))}
      </div>

      {selectedZone ? (
        <>
          <section className="grid gap-5 xl:grid-cols-2">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-stone-900">{selectedZone.id} · {selectedZone.name}</h2>
                <p className="mt-1 text-sm text-stone-500">{selectedZone.habitat_description || 'No habitat notes have been added.'}</p>
              </div>
              <div className="mb-4 grid grid-cols-3 gap-2">
                <div className="rounded-lg bg-stone-50 p-3"><span className="block text-xs text-stone-500">Online</span><strong className="mt-1 block text-lg text-emerald-700">{selectedZone.online_cameras}</strong></div>
                <div className="rounded-lg bg-stone-50 p-3"><span className="block text-xs text-stone-500">Offline</span><strong className="mt-1 block text-lg text-rose-700">{selectedZone.offline_cameras}</strong></div>
                <div className="rounded-lg bg-stone-50 p-3"><span className="block text-xs text-stone-500">Uptime</span><strong className="mt-1 block text-lg text-stone-900">{selectedZone.uptime_percentage}%</strong></div>
              </div>
              <div className="h-56">
                {speciesCounts.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={speciesCounts.slice(0, 8)} layout="vertical" margin={{ left: 8, right: 12 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#edf1ed" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fontSize: 10, fill: '#78716c' }} />
                      <YAxis type="category" dataKey="name" width={145} tick={{ fontSize: 9, fill: '#57534e' }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Recent records" fill="#047857" radius={[0, 5, 5, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="flex h-full items-center justify-center rounded-xl bg-stone-50 text-sm text-stone-500">No recent detection records for this zone.</div>}
              </div>
              <p className="mt-2 text-[11px] text-stone-400">Model-label counts from recent records; these are not confirmed species.</p>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="mb-3">
                <h2 className="text-base font-semibold text-stone-900">Daily activity</h2>
                <p className="mt-1 text-sm text-stone-500">Saved detection counts in {selectedZone.id}.</p>
              </div>
              <div className="h-72">
                {zoneTimeline.length ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={zoneTimeline} margin={{ left: -18, right: 8, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#edf1ed" vertical={false} />
                      <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#78716c' }} minTickGap={20} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#78716c' }} />
                      <Tooltip />
                      <Bar dataKey="detections" fill="#0f766e" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : <div className="flex h-full items-center justify-center rounded-xl bg-stone-50 text-sm text-stone-500">No daily activity data yet.</div>}
              </div>
            </div>
          </section>

          <section className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.7fr)]">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-stone-900">Recent detections</h2>
                <p className="mt-1 text-sm text-stone-500">Latest saved image evidence for this zone.</p>
              </div>
              {cameraImages.length ? (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {cameraImages.map((detection) => (
                    <article key={detection.id} className="overflow-hidden rounded-xl border border-stone-200">
                      <img src={detection.image_url} alt={detection.species_name} className="aspect-[4/3] w-full object-cover" />
                      <div className="p-2">
                        <div className="truncate text-xs font-semibold text-stone-800">{detection.species_name}</div>
                        <div className="mt-1 flex justify-between text-[10px] text-stone-500"><span>{detection.camera_id}</span><span>{Math.round(detection.confidence * 100)}%</span></div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-500">No image evidence available for this zone yet.</div>}
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-stone-900">Open field incidents</h2>
                  <p className="mt-1 text-sm text-stone-500">{zoneAlerts.length} require follow-up</p>
                </div>
                <WifiOff className="h-5 w-5 text-amber-600" />
              </div>
              <div className="space-y-3">
                {zoneAlerts.slice(0, 6).map((alert) => (
                  <article key={alert.id} className="rounded-xl border border-stone-100 bg-stone-50 p-3">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-semibold text-stone-800">{alert.title}</h3>
                      <Badge variant={alert.severity === 'high' ? 'danger' : 'warning'} size="sm">{alert.severity}</Badge>
                    </div>
                    <p className="mt-1 text-xs leading-5 text-stone-600">{alert.description}</p>
                    {alert.assignee && <p className="mt-2 text-xs text-emerald-800">Assigned to {alert.assignee}</p>}
                  </article>
                ))}
                {!zoneAlerts.length && <p className="rounded-lg bg-emerald-50 p-4 text-sm text-emerald-800">No open alerts for this zone.</p>}
              </div>
            </div>
          </section>
        </>
      ) : !loading && <div className="rounded-xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">No zones are configured yet.</div>}
    </div>
  );
};
