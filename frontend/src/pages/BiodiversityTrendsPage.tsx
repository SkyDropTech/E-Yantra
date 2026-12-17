import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  Info,
  AlertTriangle,
  Leaf,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { fetchDashboardTrends } from '../services/api';

const FALLBACK_TRENDS: Record<'30d' | '90d' | '1y', {
  kpis: { trapNights: string; rai: string; shannon: string; anomalies: string };
  series: Array<{ week: string; rawDetections: number; effortNormalized: number; cameraUptime: number }>;
}> = {
  '30d': {
    kpis: { trapNights: '2,760', rai: '2.96', shannon: '1.89', anomalies: '1' },
    series: [
      { week: 'D1–D5', rawDetections: 92, effortNormalized: 98, cameraUptime: 91 },
      { week: 'D6–D10', rawDetections: 108, effortNormalized: 112, cameraUptime: 93 },
      { week: 'D11–D15', rawDetections: 86, effortNormalized: 105, cameraUptime: 82 },
      { week: 'D16–D20', rawDetections: 119, effortNormalized: 122, cameraUptime: 95 },
      { week: 'D21–D25', rawDetections: 134, effortNormalized: 131, cameraUptime: 96 },
      { week: 'D26–D30', rawDetections: 141, effortNormalized: 139, cameraUptime: 97 },
    ],
  },
  '90d': {
    kpis: { trapNights: '7,560', rai: '2.84', shannon: '1.92', anomalies: '2' },
    series: [
      { week: 'W1', rawDetections: 140, effortNormalized: 160, cameraUptime: 94 },
      { week: 'W2', rawDetections: 155, effortNormalized: 165, cameraUptime: 92 },
      { week: 'W3', rawDetections: 120, effortNormalized: 158, cameraUptime: 75 },
      { week: 'W4', rawDetections: 180, effortNormalized: 182, cameraUptime: 96 },
      { week: 'W5', rawDetections: 195, effortNormalized: 190, cameraUptime: 95 },
      { week: 'W6', rawDetections: 210, effortNormalized: 205, cameraUptime: 97 },
      { week: 'W7', rawDetections: 175, effortNormalized: 185, cameraUptime: 88 },
      { week: 'W8', rawDetections: 230, effortNormalized: 220, cameraUptime: 98 },
    ],
  },
  '1y': {
    kpis: { trapNights: '33,120', rai: '3.12', shannon: '2.04', anomalies: '3' },
    series: [
      { week: 'Q1 (Jan–Mar)', rawDetections: 1420, effortNormalized: 1510, cameraUptime: 92 },
      { week: 'Q2 (Apr–Jun)', rawDetections: 1680, effortNormalized: 1720, cameraUptime: 94 },
      { week: 'Q3 (Jul–Sep)', rawDetections: 1310, effortNormalized: 1650, cameraUptime: 79 },
      { week: 'Q4 (Oct–Dec)', rawDetections: 1890, effortNormalized: 1910, cameraUptime: 96 },
    ],
  },
};

export const BiodiversityTrendsPage: React.FC = () => {
  const [selectedHorizon, setSelectedHorizon] = useState<'30d' | '90d' | '1y'>('90d');
  const [remoteData, setRemoteData] = useState<{
    window: '30d' | '90d' | '1y';
    kpis: { trapNights: string; rai: string; shannon: string; anomalies: string };
    series: Array<{ week: string; rawDetections: number; effortNormalized: number; cameraUptime: number }>;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetchDashboardTrends(selectedHorizon)
      .then((res) => {
        if (active && res?.series && res?.kpis) {
          setRemoteData({ window: selectedHorizon, kpis: res.kpis, series: res.series });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedHorizon]);

  const activeData =
    remoteData && remoteData.window === selectedHorizon
      ? remoteData
      : FALLBACK_TRENDS[selectedHorizon];
  const trendData = activeData.series;
  const kpis = activeData.kpis;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Biodiversity Trends"
        subtitle="Longitudinal species occurrence, detection effort normalization, and ecological baseline tracking"
        tagline="Effort-Adjusted Bio-Index"
      />

      {/* Critical Scientific Note on Observational Effort */}
      <div className="bg-amber-50/70 border border-amber-200 p-4 rounded-xl text-xs text-amber-900 flex items-start gap-3">
        <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <span className="font-semibold block mb-0.5">Ecological Data Integrity Notice:</span>
          Raw detection counts are correlated with camera uptime and trap-nights. WildWatch normalizes raw sightings against active sensor hours to prevent false population decline conclusions during hardware outages (e.g. Week 3 dip was a 75% uptime artifact, not an animal decline).
        </div>
      </div>

      {/* Trend KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Trap-Nights Logged"
          value={kpis.trapNights}
          subtitle="Cumulative effort"
          trend={{ value: "+840 this cycle", isPositive: true }}
          icon={Activity}
        />
        <StatCard
          title="Relative Abundance Index"
          value={kpis.rai}
          subtitle="Captures per 100 trap-nights"
          trend={{ value: "+4.2% baseline", isPositive: true }}
          icon={TrendingUp}
        />
        <StatCard
          title="Shannon Diversity Index"
          value={kpis.shannon}
          subtitle="High species evenness"
          trend={{ value: "Stable (±0.05)", isNeutral: true }}
          icon={Leaf}
        />
        <StatCard
          title="Detected Anomalies"
          value={kpis.anomalies}
          subtitle="1 effort artifact, 1 corridor surge"
          trend={{ value: "Triage complete", isPositive: true }}
          icon={AlertTriangle}
          iconBgColor="bg-amber-50"
          iconColor="text-amber-700"
        />
      </div>

      {/* Primary Effort-Normalized Trend Chart */}
      <div className="bg-white rounded-xl border border-stone-200/80 shadow-xs p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              Raw Detections vs. Effort-Normalized Sightings
            </h3>
            <p className="text-xs text-stone-400">
              Accounting for active camera uptime and weather variance across 8 recording weeks
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-stone-400">Window:</span>
            <select
              value={selectedHorizon}
              onChange={(e) => setSelectedHorizon(e.target.value as '30d' | '90d' | '1y')}
              className="text-xs bg-stone-50 border border-stone-200 rounded-lg px-2.5 py-1 text-stone-700 font-medium"
            >
              <option value="30d">Last 30 Days</option>
              <option value="90d">Last 8 Weeks (Quarterly)</option>
              <option value="1y">Annual Cycle</option>
            </select>
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trendData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
              <Tooltip
                contentStyle={{ borderRadius: '8px', fontSize: '11px', border: '1px solid #cbd5e1' }}
              />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
              <Line
                type="monotone"
                dataKey="rawDetections"
                name="Raw Detections (Count)"
                stroke="#94a3b8"
                strokeWidth={2}
                strokeDasharray="4 4"
              />
              <Line
                type="monotone"
                dataKey="effortNormalized"
                name="Effort-Normalized Index"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#10b981' }}
              />
              <Line
                type="monotone"
                dataKey="cameraUptime"
                name="Sensor Uptime (%)"
                stroke="#3b82f6"
                strokeWidth={1.5}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Anomaly & Seasonal Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs">
          <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2">
            Seasonal Migration Footprints
          </h4>
          <p className="text-xs text-stone-600 leading-relaxed">
            During pre-monsoon dry intervals, herbivore presence converges heavily towards Zone B (Waterhole). Post-monsoon vegetation regeneration triggers dispersal into Zone A (North Ridge) and Zone D (Valley).
          </p>
          <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
            <span>Current Season: <strong>Post-Monsoon Transition</strong></span>
            <span className="text-emerald-700 font-semibold">Normal Activity</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs">
          <h4 className="text-xs font-bold text-stone-900 uppercase tracking-wider mb-2">
            Data Quality & Sensor Health Confidence
          </h4>
          <p className="text-xs text-stone-600 leading-relaxed">
            Overall fleet reporting confidence is rated at <strong>91.4%</strong>. No systematic detection drop observed once 12 offline units in Zone D are normalized against historic trap grids.
          </p>
          <div className="mt-3 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
            <span>Model Version: <strong>YOLOv8-WildWatch-v1.2</strong></span>
            <span className="text-emerald-700 font-semibold">Calibrated</span>
          </div>
        </div>
      </div>
    </div>
  );
};
