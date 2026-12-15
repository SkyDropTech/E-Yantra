import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Camera as CameraIcon,
  Layers,
  Leaf,
  Sparkles,
  ArrowRight,
  HardDrive,
  BatteryCharging,
  Scan,
  FileSpreadsheet,
  Download,
  Sliders,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
} from 'recharts';

import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { WildWatchMap } from '../components/map/WildWatchMap';
import {
  fetchDashboardSummary,
  fetchDailyActivity,
  fetchDetections,
  fetchCameras,
  fetchAlerts,
  getExportCsvUrl,
} from '../services/api';
import type { Camera, CameraStatus, ZoneId } from '../types';

const PALETTE = ['#059669', '#0d9488', '#d97706', '#2563eb', '#7c3aed', '#db2777', '#65a30d', '#ea580c'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [summary, setSummary] = useState<any>(null);
  const [dailyActivity, setDailyActivity] = useState<any[]>([]);
  const [recentDetections, setRecentDetections] = useState<any[]>([]);
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    Promise.all([
      fetchDashboardSummary(),
      fetchDailyActivity(),
      fetchDetections({ limit: 100 }),
      fetchCameras(),
      fetchAlerts('pending'),
    ])
      .then(([dashboard, dailyRows, detectionRows, cameraRows, alertRows]) => {
        setSummary(dashboard);
        setDailyActivity(dailyRows);
        setRecentDetections(detectionRows.slice(0, 6));
        setAlerts(alertRows.slice(0, 4));
        const latestByCamera = new Map<string, any>();
        detectionRows.forEach((detection: any) => {
          if (!latestByCamera.has(detection.camera_id)) latestByCamera.set(detection.camera_id, detection);
        });
        const mapped: Camera[] = cameraRows.map((c: any) => {
          const lastDetection = latestByCamera.get(c.id);
          return ({
          id: c.id,
          name: c.name,
          zone: c.zone_id as ZoneId,
          zoneName: c.zone_name || c.zone_id,
          status: c.status as CameraStatus,
          model: c.model,
          batteryPercentage: c.battery_percentage,
          storageUsedGb: c.storage_used_gb,
          storageTotalGb: c.storage_total_gb,
          signalStrength: c.signal_strength,
          uptimePercentage: c.uptime_percentage,
          location: {
            lat: c.latitude,
            lng: c.longitude,
            name: c.location_name || c.zone_id,
          },
          thumbnailUrl: lastDetection?.image_url || c.thumbnail_url || '',
          lastCaptureTime: new Date(c.last_capture_time).toLocaleString(),
          lastDetection: lastDetection ? {
            species: lastDetection.species_name,
            timestamp: new Date(lastDetection.timestamp).toLocaleString(),
            confidence: lastDetection.confidence,
          } : undefined,
          lastDetectionSpecies: c.last_detection_species || undefined,
        });
        });
        setCameras(mapped);
      })
      .catch((error) => setLoadError(error instanceof Error ? error.message : 'Could not load dashboard data.'));
  }, []);

  const totalDetections = summary?.total_detections ?? recentDetections.length;
  const uniqueAnimals = summary?.unique_animals_estimated ?? 0;
  const speciesCount = summary?.species_identified_count ?? 0;
  const activeCameras = summary?.active_cameras_count ?? 0;
  const totalCameras = summary?.total_cameras_count ?? 0;
  const zonesCount = summary?.zones_monitored_count ?? 0;
  const storageUsed = summary?.telemetry?.storage_used_gb ?? 0;
  const storageTotal = summary?.telemetry?.storage_total_gb ?? 0;
  const batteryPct = summary?.telemetry?.battery_overall_pct ?? 0;

  const speciesDistribution = (summary?.species_distribution || []).map((s: any, idx: number) => ({
    ...s,
    color: s.color && s.color !== '#94a3b8' ? s.color : PALETTE[idx % PALETTE.length],
  }));

  const zoneDetections = (summary?.zone_detections || []).map((z: any, idx: number) => ({
    ...z,
    color: PALETTE[idx % PALETTE.length],
  }));

  const highestZone = zoneDetections.reduce(
    (best: any, cur: any) => (!best || cur.count > best.count ? cur : best),
    null
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Forest Department Dashboard"
        subtitle="Real-time wildlife detections, day-wise activity trends, and camera-trap telemetry"
        tagline="Automated Forest Monitoring Command Center"
      />

      {loadError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {loadError}
          <button onClick={() => window.location.reload()} className="ml-3 font-semibold underline">Retry</button>
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Detections"
          value={totalDetections.toString()}
          subtitle="From video pipeline"
          icon={Activity}
          iconBgColor="bg-emerald-50"
          iconColor="text-emerald-700"
        />

        <StatCard
          title="Unique Animals (Est.)"
          value={uniqueAnimals.toString()}
          subtitle="Heuristic estimate; not individual tracking"
          icon={Sparkles}
          iconBgColor="bg-teal-50"
          iconColor="text-teal-700"
        />

        <StatCard
          title="Categories Observed"
          value={speciesCount.toString()}
          subtitle="Cataloged in reserve"
          icon={Leaf}
          iconBgColor="bg-lime-50"
          iconColor="text-lime-700"
        />

        <StatCard
          title="Active Cameras"
          value={`${activeCameras} / ${totalCameras}`}
          subtitle={`${totalCameras ? Math.round((activeCameras / totalCameras) * 100) : 0}% operational`}
          icon={CameraIcon}
          iconBgColor="bg-sky-50"
          iconColor="text-sky-700"
        />

        <StatCard
          title="Zones Monitored"
          value={zonesCount.toString()}
          subtitle="Area-wise coverage"
          icon={Layers}
          iconBgColor="bg-emerald-50"
          iconColor="text-emerald-700"
        />
      </div>

      {/* Middle Row: Analytics Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Model-Class Distribution */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-stone-800">Model-Class Distribution</h3>
            <span className="text-[11px] font-medium text-stone-400 bg-stone-50 px-2 py-0.5 rounded border border-stone-100">
              Live DB
            </span>
          </div>

          <div className="flex items-center justify-center my-1 relative">
            <div className="w-44 h-44">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={speciesDistribution}
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {speciesDistribution.map((entry: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [`${val} detections`, 'Count']}
                    contentStyle={{ borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-lg font-bold text-stone-800">{totalDetections}</span>
              <span className="text-[10px] text-stone-400 uppercase tracking-wider">Detections</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-stone-100 text-xs">
            {speciesDistribution.slice(0, 6).map((s: any) => (
              <div key={s.name} className="flex items-center justify-between text-stone-600">
                <div className="flex items-center space-x-1.5 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }}></span>
                  <span className="truncate">{s.name}</span>
                </div>
                <span className="font-semibold text-stone-700 ml-1">{s.percentage}%</span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Day-Wise Animal Activity */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-stone-800">Day-Wise Animal Activity</h3>
            <span className="text-[11px] font-medium text-stone-400 bg-stone-50 px-2 py-0.5 rounded border border-stone-100">
              Daily Trend
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-stone-500 mb-2">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-600"></span> Total</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-600"></span> Zone A</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-sky-600"></span> Zone B</span>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyActivity} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="totalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }} />
                <Area type="monotone" dataKey="total" stroke="#059669" strokeWidth={2} fillOpacity={1} fill="url(#totalGrad)" />
                <Area type="monotone" dataKey="Zone A" stroke="#d97706" fillOpacity={0} />
                <Area type="monotone" dataKey="Zone B" stroke="#0284c7" fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[11px] text-stone-400 text-center pt-2 border-t border-stone-100">
            Tracks day-over-day wildlife counts & flags sharp drops as anomalies
          </div>
        </div>

        {/* 3. Zone-wise Detections */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-stone-800">Area-Wise Detections</h3>
            <span className="text-[11px] font-medium text-stone-400 bg-stone-50 px-2 py-0.5 rounded border border-stone-100">
              All Zones
            </span>
          </div>

          <div className="h-48 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={zoneDetections} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <XAxis dataKey="zone" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} allowDecimals={false} />
                <Tooltip
                  formatter={(val: any) => [`${val} detections`, 'Total']}
                  contentStyle={{ borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {zoneDetections.map((entry: any, index: number) => (
                    <Cell key={`bar-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex justify-between items-center text-xs pt-2 border-t border-stone-100 text-stone-600">
            <span>
              Highest:{' '}
              <strong className="text-emerald-700">
                {highestZone ? `${highestZone.zone} (${highestZone.count})` : '—'}
              </strong>
            </span>
            <button
              onClick={() => navigate('/zones')}
              className="text-emerald-700 hover:text-emerald-800 font-semibold text-[11px] flex items-center gap-1"
            >
              Analyze Zones <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Main Grid: Recent Detections + Satellite Forest Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent AI Detections Grid (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">Recent AI Detections</h3>
              <p className="text-xs text-stone-400">Latest saved model detections from processed video</p>
            </div>
            <button
              onClick={() => navigate('/detections')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {recentDetections.map((det) => (
              <div
                key={det.id}
                onClick={() => navigate('/detections')}
                className="group cursor-pointer rounded-lg border border-stone-200 overflow-hidden bg-stone-50 hover:border-emerald-600 hover:shadow-xs transition"
              >
                <div className="relative h-28 w-full overflow-hidden bg-stone-800">
                  <img
                    src={det.image_url}
                    alt={det.species_name}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute top-2 left-2 bg-emerald-600/90 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow-xs">
                    Model: {det.species_name.split(' ')[0]} {Math.round(det.confidence * 100)}%
                  </div>
                </div>

                <div className="p-2.5 text-xs">
                  <div className="font-semibold text-stone-800 truncate">{det.species_name}</div>
                  <div className="flex items-center justify-between text-[10px] text-stone-500 mt-1">
                    <span className="font-mono">{det.camera_id}</span>
                    <span className="font-medium text-emerald-700">{det.zone_id}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Real-World Forest Satellite Map & Camera Locations (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">Forest Reserve Map & Cameras</h3>
              <p className="text-xs text-stone-400">Satellite & terrain view with area-wise camera traps</p>
            </div>
            <button
              onClick={() => navigate('/cameras')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              Full Fleet Map <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <WildWatchMap
            cameras={cameras}
            height="340px"
            compactMode={false}
            showFilters={true}
            showLegend={true}
          />

          <div className="mt-3 flex items-center justify-between text-xs text-stone-500">
            <span>Coordinate System: WGS84</span>
            <span className="font-medium text-emerald-700">
              {cameras.length} Camera Nodes • {zonesCount} Zones
            </span>
          </div>
        </div>
      </div>

      {/* Bottom Sub-Widgets: Priority Alerts, Resource Telemetry, Quick Actions */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Priority Alerts */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <h3 className="text-sm font-semibold text-stone-800">Priority & Anomaly Alerts</h3>
            </div>
            <button
              onClick={() => navigate('/alerts')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              View All
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {alerts.length === 0 ? (
              <div className="text-xs text-stone-400 py-6 text-center">No pending alerts</div>
            ) : (
              alerts.map((alert) => (
                <div
                  key={alert.id}
                  onClick={() => navigate('/alerts')}
                  className="p-2.5 rounded-lg border border-stone-100 bg-stone-50/70 hover:bg-stone-50 cursor-pointer transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs font-semibold text-stone-800">{alert.title}</div>
                    <Badge variant={alert.severity === 'high' ? 'danger' : 'warning'} size="sm">
                      {alert.severity}
                    </Badge>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-1 line-clamp-2">{alert.description}</p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Resource Availability */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-stone-800">Field Fleet Telemetry</h3>
            <Badge variant={activeCameras ? 'online' : 'neutral'} size="sm" dot>{activeCameras ? 'Online' : 'Unavailable'}</Badge>
          </div>

          <div className="space-y-4 my-auto">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-stone-600 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-stone-400" /> Storage Capacity
                </span>
                <span className="font-semibold text-stone-800">
                  {storageUsed} GB / {storageTotal} GB (                  {storageTotal ? Math.round((storageUsed / storageTotal) * 100) : 0}%)
                </span>
              </div>
              <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-600 h-2 rounded-full"
                  style={{ width: `${storageTotal ? Math.round((storageUsed / storageTotal) * 100) : 0}%` }}
                />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-stone-600 flex items-center gap-1.5">
                  <BatteryCharging className="w-3.5 h-3.5 text-emerald-600" /> Battery Health
                </span>
                <span className="font-semibold text-stone-800">{batteryPct}% Average</span>
              </div>
              <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${batteryPct}%` }} />
              </div>
              <div className="text-[10px] text-stone-400 mt-1 flex justify-between">
                <span>{activeCameras} / {totalCameras} online with solar backup</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
            Synced with camera-trap fleet database
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-stone-800">Quick Actions</h3>
            <span className="text-xs text-stone-400">Forest Dept Tools</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 my-auto">
            <button
              onClick={() => navigate('/detections')}
              className="p-3 rounded-lg border border-emerald-100 bg-emerald-50/60 hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <Scan className="w-4 h-4 text-emerald-700" />
              <span>Inspect Detections</span>
            </button>

            <button
              onClick={() => navigate('/reports')}
              className="p-3 rounded-lg border border-sky-100 bg-sky-50/60 hover:bg-sky-100/70 text-sky-800 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <FileSpreadsheet className="w-4 h-4 text-sky-700" />
              <span>Generate Report</span>
            </button>

            <a
              href={getExportCsvUrl()}
              className="p-3 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <Download className="w-4 h-4 text-stone-600" />
              <span>Export CSV</span>
            </a>

            <button
              onClick={() => navigate('/cameras')}
              className="p-3 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <Sliders className="w-4 h-4 text-stone-600" />
              <span>Manage Cameras</span>
            </button>
          </div>

          <div className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
            Direct access to Forest Department operational tools
          </div>
        </div>
      </div>
    </div>
  );
};
