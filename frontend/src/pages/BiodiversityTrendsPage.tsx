import React, { useEffect, useMemo, useState } from 'react';
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Activity, CalendarDays, Camera, Info, Leaf, TrendingUp } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { fetchCameras, fetchDailyActivity, fetchDetections } from '../services/api';

type ActivityRow = { date: string; total: number; [zone: string]: number | string };
type TrendDetection = { image_url: string; species_name: string; camera_id: string; timestamp: string };

export const BiodiversityTrendsPage: React.FC = () => {
  const [activity, setActivity] = useState<ActivityRow[]>([]);
  const [detections, setDetections] = useState<TrendDetection[]>([]);
  const [cameraCount, setCameraCount] = useState(0);
  const [horizon, setHorizon] = useState('30d');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchDailyActivity(), fetchDetections(), fetchCameras()])
      .then(([dailyRows, detectionRows, cameraRows]) => {
        setActivity(dailyRows);
        setDetections(detectionRows.slice(0, 6));
        setCameraCount(cameraRows.length);
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Could not load trend data.'))
      .finally(() => setLoading(false));
  }, []);

  const chartData = useMemo(() => {
    const days = Number.parseInt(horizon, 10);
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - days + 1);
    return activity
      .filter((row) => new Date(`${row.date}T00:00:00`) >= cutoff)
      .map((row) => ({
        ...row,
        label: new Date(`${row.date}T00:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      }));
  }, [activity, horizon]);
  const totalEvents = chartData.reduce((sum, row) => sum + Number(row.total || 0), 0);
  const activeDays = chartData.filter((row) => Number(row.total) > 0).length;
  const dailyAverage = activeDays ? (totalEvents / activeDays).toFixed(1) : '0';
  const zones = Array.from(new Set(activity.flatMap((row) => Object.keys(row).filter((key) => key.startsWith('Zone ')))));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wildlife Activity Trends"
        subtitle="Explore daily saved detections by zone. Trends reflect observed camera activity, not population estimates."
        tagline="Field Activity"
      />

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Events in period" value={totalEvents} subtitle={`Last ${horizon.replace('d', ' days')}`} icon={Activity} />
        <StatCard title="Average per active day" value={dailyAverage} subtitle={`${activeDays} active days`} icon={TrendingUp} iconBgColor="bg-teal-50" iconColor="text-teal-700" />
        <StatCard title="Cameras reporting" value={cameraCount} subtitle="Current inventory" icon={Camera} iconBgColor="bg-sky-50" iconColor="text-sky-700" />
        <StatCard title="Days with records" value={activity.length} subtitle="Across available history" icon={CalendarDays} iconBgColor="bg-amber-50" iconColor="text-amber-700" />
      </div>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-stone-900">Daily wildlife detections</h2>
            <p className="mt-1 text-sm text-stone-500">Daily event totals and distribution across monitored zones.</p>
          </div>
          <label className="text-xs font-medium text-stone-500">
            Time period
            <select value={horizon} onChange={(event) => setHorizon(event.target.value)} className="ml-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700">
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
              <option value="365d">Last year</option>
            </select>
          </label>
        </div>
        <div className="h-[340px]">
          {chartData.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 12, right: 12, left: -14, bottom: 8 }}>
                <defs>
                  <linearGradient id="activityTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#047857" stopOpacity={0.26} />
                    <stop offset="95%" stopColor="#047857" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#edf1ed" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#78716c' }} minTickGap={20} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#78716c' }} />
                <Tooltip />
                <Legend />
                <Area type="monotone" dataKey="total" name="All zones" stroke="#047857" strokeWidth={2.5} fill="url(#activityTotal)" />
                {zones.map((zone, index) => (
                  <Area key={zone} type="monotone" dataKey={zone} name={zone} stroke={['#0f766e', '#d97706', '#2563eb', '#7c3aed'][index % 4]} fillOpacity={0} strokeWidth={1.5} />
                ))}
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-stone-50 text-center">
              <Leaf className="h-8 w-8 text-stone-400" />
              <p className="mt-3 text-sm font-semibold text-stone-700">{loading ? 'Loading activity…' : 'No detections in this time window'}</p>
              <p className="mt-1 text-xs text-stone-500">Process camera-trap videos to create records for analysis.</p>
            </div>
          )}
        </div>
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-sky-50 px-3 py-2.5 text-xs leading-5 text-sky-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Counts are based on saved detections. No uptime-normalized abundance or population estimates are inferred.</span>
        </div>
      </section>

      <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-stone-900">Recent field evidence</h2>
          <p className="mt-1 text-sm text-stone-500">Latest saved images linked to detection records.</p>
        </div>
        {detections.length ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {detections.map((detection) => (
              <article key={`${detection.camera_id}-${detection.timestamp}`} className="overflow-hidden rounded-xl border border-stone-200">
                <img src={detection.image_url} alt={detection.species_name} className="aspect-[4/3] w-full object-cover" />
                <div className="p-2">
                  <div className="truncate text-xs font-semibold text-stone-800">{detection.species_name}</div>
                  <div className="mt-0.5 truncate text-[10px] text-stone-500">{detection.camera_id} · {new Date(detection.timestamp).toLocaleDateString()}</div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">No evidence images are available yet.</p>
        )}
      </section>
    </div>
  );
};
