import React, { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, FileSpreadsheet, FileText, Image, Info } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { fetchDashboardSummary, fetchDetections, fetchZones, getExportCsvUrl } from '../services/api';

type ZoneOption = { id: string; name: string };
type DetectionPreview = { id: string; image_url: string; species_name: string; camera_id: string; zone_id: string };

export const ReportsPage: React.FC = () => {
  const [zones, setZones] = useState<ZoneOption[]>([]);
  const [zoneId, setZoneId] = useState('all');
  const [format, setFormat] = useState<'csv' | 'json'>('csv');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [summary, setSummary] = useState<any>(null);
  const [previews, setPreviews] = useState<DetectionPreview[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchDashboardSummary(), fetchZones(), fetchDetections()])
      .then(([dashboard, zoneRows, detectionRows]) => {
        setSummary(dashboard);
        setZones(zoneRows);
        setPreviews(detectionRows.slice(0, 6));
      })
      .catch((loadError) => {
        setError(loadError instanceof Error ? loadError.message : 'Could not load report data.');
      });
  }, []);

  const exportUrl = getExportCsvUrl(zoneId, undefined, format, startDate, endDate);
  const selectedZoneName = zones.find((zone) => zone.id === zoneId)?.name;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Data Export"
        subtitle="Download source-backed detection records for review, analysis, and conservation reporting."
        tagline="Data & Audit"
        actions={
          <a
            href={exportUrl}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" /> Download {format.toUpperCase()}
          </a>
        }
      />

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard title="Detection records" value={summary?.total_detections ?? '—'} subtitle="Available in database" icon={FileSpreadsheet} />
        <StatCard title="Zones covered" value={summary?.zones_monitored_count ?? zones.length} subtitle="Live zone inventory" icon={FileText} iconBgColor="bg-sky-50" iconColor="text-sky-700" />
        <StatCard title="Latest evidence" value={previews.length} subtitle="Images in preview" icon={Image} iconBgColor="bg-amber-50" iconColor="text-amber-700" />
      </div>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(320px,0.7fr)]">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="text-base font-semibold text-stone-900">Build an export</h2>
            <p className="mt-1 text-sm text-stone-500">Choose a zone, optional date range, and machine-readable format.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-stone-600">
              Monitoring zone
              <select value={zoneId} onChange={(event) => setZoneId(event.target.value)} className="mt-1.5 w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-normal text-stone-800">
                <option value="all">All zones</option>
                {zones.map((zone) => <option key={zone.id} value={zone.id}>{zone.id} · {zone.name}</option>)}
              </select>
            </label>
            <label className="text-xs font-semibold text-stone-600">
              File format
              <select value={format} onChange={(event) => setFormat(event.target.value as 'csv' | 'json')} className="mt-1.5 w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-normal text-stone-800">
                <option value="csv">CSV spreadsheet</option>
                <option value="json">JSON data</option>
              </select>
            </label>
            <label className="text-xs font-semibold text-stone-600">
              From date
              <input type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} className="mt-1.5 w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-normal text-stone-800" />
            </label>
            <label className="text-xs font-semibold text-stone-600">
              Through date
              <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} className="mt-1.5 w-full rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-normal text-stone-800" />
            </label>
          </div>
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-sky-100 bg-sky-50/70 p-3 text-xs leading-5 text-sky-900">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Exports include full detection details: model label, confidence, review status, camera and zone, coordinates, bounding box, timestamp, and evidence image URL. {selectedZoneName ? `Zone selected: ${selectedZoneName}.` : 'No artificial or sample rows are included.'}</p>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-2">
            <h2 className="text-base font-semibold text-stone-900">Detections by zone</h2>
            <p className="mt-1 text-sm text-stone-500">Counts from saved records.</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary?.zone_detections || []} margin={{ top: 8, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#edf1ed" vertical={false} />
                <XAxis dataKey="zone" tick={{ fontSize: 11, fill: '#78716c' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#78716c' }} />
                <Tooltip />
                <Bar dataKey="count" name="Detections" fill="#047857" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-stone-900">Recent evidence</h2>
            <p className="mt-1 text-sm text-stone-500">Images linked to the latest saved detections.</p>
          </div>
          <a href={exportUrl} className="text-sm font-semibold text-emerald-800 hover:underline">Export current selection</a>
        </div>
        {previews.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {previews.map((item) => (
              <a key={item.id} href={item.image_url} target="_blank" rel="noreferrer" className="group overflow-hidden rounded-xl border border-stone-200 bg-stone-50">
                <div className="aspect-[4/3] overflow-hidden bg-stone-200">
                  <img src={item.image_url} alt={item.species_name} className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                </div>
                <div className="p-2">
                  <div className="truncate text-xs font-semibold text-stone-800">{item.species_name}</div>
                  <div className="mt-0.5 truncate text-[10px] text-stone-500">{item.camera_id} · {item.zone_id}</div>
                </div>
              </a>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center text-sm text-stone-500">
            Detection images will appear here after videos have been processed.
          </div>
        )}
      </section>
    </div>
  );
};
