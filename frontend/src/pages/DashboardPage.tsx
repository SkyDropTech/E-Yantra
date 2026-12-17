import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  Camera,
  Layers,
  Leaf,
  Sparkles,
  ArrowRight,
  HardDrive,
  BatteryCharging,
  Video,
  FileSpreadsheet,
  Download,
  Sliders,
  AlertTriangle,
  X,
  MapPin,
  Clock,
  ShieldCheck,
  CheckCircle2,
  Play,
  Pause,
} from 'lucide-react';
import { computeAnimalMotionTrack } from '../utils/motionTracking';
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
import {
  RECENT_DETECTIONS,
  SPECIES_DISTRIBUTION,
  HOURLY_ACTIVITY_DATA,
  ZONE_DETECTIONS_DATA,
  PRIORITY_ALERTS,
  TELEMETRY_DATA,
  CAMERAS_108,
} from '../data/mockData';
import { WildWatchMap } from '../components/map/WildWatchMap';
import type { Detection } from '../types';
import { fetchDashboardSummary, updateDetectionVerification } from '../services/api';

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [verifiedMap, setVerifiedMap] = useState<Record<string, boolean>>({});
  const [selectedObservationId, setSelectedObservationId] = useState<string | null>(null);
  const [liveSummary, setLiveSummary] = useState<{
    totalDetections: number;
    uniqueAnimals: number;
    speciesCount: number;
    activeCameras: number;
    totalCameras: number;
    batteryPct: number;
    storageUsedGb: number;
    storageTotalGb: number;
    speciesDist: Array<{ name: string; value: number; percentage: number; color: string }>;
    zoneDets: Array<{ zone: string; count: number; color: string }>;
  }>({
    totalDetections: 1248,
    uniqueAnimals: 186,
    speciesCount: 23,
    activeCameras: TELEMETRY_DATA.activeCamerasCount,
    totalCameras: TELEMETRY_DATA.totalCamerasCount,
    batteryPct: TELEMETRY_DATA.batteryOverallPct,
    storageUsedGb: TELEMETRY_DATA.storageUsedGb,
    storageTotalGb: TELEMETRY_DATA.storageTotalGb,
    speciesDist: SPECIES_DISTRIBUTION,
    zoneDets: ZONE_DETECTIONS_DATA,
  });

  useEffect(() => {
    fetchDashboardSummary()
      .then((res) => {
        if (!res) return;
        const barColors = ['#059669', '#10b981', '#047857', '#0d9488', '#16a34a', '#0f766e'];
        setLiveSummary((prev) => ({
          ...prev,
          totalDetections: res.total_detections ?? prev.totalDetections,
          uniqueAnimals: res.unique_animals_estimated ?? prev.uniqueAnimals,
          speciesCount: res.species_identified_count ?? prev.speciesCount,
          activeCameras: res.active_cameras_count ?? prev.activeCameras,
          totalCameras: res.total_cameras_count ?? prev.totalCameras,
          batteryPct: res.telemetry?.battery_overall_pct ?? prev.batteryPct,
          storageUsedGb: res.telemetry?.storage_used_gb ?? prev.storageUsedGb,
          storageTotalGb: res.telemetry?.storage_total_gb ?? prev.storageTotalGb,
          speciesDist:
            Array.isArray(res.species_distribution) && res.species_distribution.length > 0
              ? res.species_distribution
              : prev.speciesDist,
          zoneDets:
            Array.isArray(res.zone_detections) && res.zone_detections.length > 0
              ? res.zone_detections.map((z: any, i: number) => ({
                  zone: z.zone,
                  count: z.count,
                  color: barColors[i % barColors.length],
                }))
              : prev.zoneDets,
        }));
      })
      .catch(() => {});
  }, []);

  // Dynamic AI Wildlife Motion Tracking Simulation (ByteTrack / YOLO)
  const [isMotionTrackingActive, setIsMotionTrackingActive] = useState(true);
  const [motionTick, setMotionTick] = useState(0);

  useEffect(() => {
    if (!isMotionTrackingActive) return;
    const interval = setInterval(() => {
      setMotionTick((prev) => prev + 0.08);
    }, 80);
    return () => clearInterval(interval);
  }, [isMotionTrackingActive]);

  const detectionsList = RECENT_DETECTIONS.map((d) => ({
    ...d,
    isVerified: verifiedMap[d.id] !== undefined ? verifiedMap[d.id] : d.isVerified,
  }));

  const selectedObservation = detectionsList.find((d) => d.id === selectedObservationId) || null;

  const toggleVerification = (detectionId: string) => {
    const nextVal =
      verifiedMap[detectionId] !== undefined
        ? !verifiedMap[detectionId]
        : !RECENT_DETECTIONS.find((d) => d.id === detectionId)?.isVerified;
    setVerifiedMap((prev) => ({
      ...prev,
      [detectionId]: nextVal,
    }));
    updateDetectionVerification(detectionId, nextVal).catch(() => {});
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        subtitle="Real-time insights from camera traps across forest zones"
        tagline="Monitoring Today for a Wilder Tomorrow"
      />

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard
          title="Total Detections"
          value={liveSummary.totalDetections.toLocaleString()}
          trend={{ value: "Live DB synced", isPositive: true }}
          icon={Activity}
          iconBgColor="bg-emerald-50"
          iconColor="text-emerald-700"
        />

        <StatCard
          title="Estimated Unique Animals"
          value={String(liveSummary.uniqueAnimals)}
          subtitle="Cross-camera heuristic"
          trend={{ value: "8% vs last week", isPositive: true }}
          icon={Sparkles}
          iconBgColor="bg-teal-50"
          iconColor="text-teal-700"
        />

        <StatCard
          title="Species Identified"
          value={String(liveSummary.speciesCount)}
          trend={{ value: "0% vs last week", isNeutral: true }}
          icon={Leaf}
          iconBgColor="bg-lime-50"
          iconColor="text-lime-700"
        />

        <StatCard
          title="Active Cameras"
          value={`${liveSummary.activeCameras} / ${liveSummary.totalCameras}`}
          subtitle="12 offline • 4 maintenance"
          trend={{ value: `${Math.round((liveSummary.activeCameras / Math.max(1, liveSummary.totalCameras)) * 100)}% online rate`, isPositive: true }}
          icon={Camera}
          iconBgColor="bg-sky-50"
          iconColor="text-sky-700"
        />

        <StatCard
          title="Zones Monitored"
          value="10"
          subtitle="Zone 01 to Zone 10"
          trend={{ value: "100% Amazon coverage", isPositive: true }}
          icon={Layers}
          iconBgColor="bg-emerald-50"
          iconColor="text-emerald-700"
        />
      </div>

      {/* Middle Row: Analytics Visualizations */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* 1. Species Distribution */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-stone-800">Species Distribution</h3>
            <span className="text-[11px] font-medium text-stone-400 bg-stone-50 px-2 py-0.5 rounded border border-stone-100">
              Last 30 days
            </span>
          </div>

          <div className="flex items-center justify-center my-1 relative">
            <div className="w-44 h-44">
              <ResponsiveContainer width="100%" height={176}>
                <PieChart>
                  <Pie
                    data={liveSummary.speciesDist}
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {liveSummary.speciesDist.map((entry, index) => (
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
            {/* Center Summary */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-lg font-bold text-stone-800">{liveSummary.totalDetections.toLocaleString()}</span>
              <span className="text-[10px] text-stone-400 uppercase tracking-wider">Detections</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-2 border-t border-stone-100 text-xs">
            {liveSummary.speciesDist.map((s) => (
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

        {/* 2. Diurnal Activity Pattern */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-stone-800">Activity Pattern (Diurnal Curve)</h3>
            <span className="text-[11px] font-medium text-stone-400 bg-stone-50 px-2 py-0.5 rounded border border-stone-100">
              Last 7 days
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px] text-stone-500 mb-2">
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-600"></span> Jaguar</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-teal-500"></span> Tapir</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-600"></span> Harpy Eagle</span>
            <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-stone-400"></span> Others</span>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height={176}>
              <AreaChart data={HOURLY_ACTIVITY_DATA} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                <defs>
                  <linearGradient id="jaguarGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#059669" stopOpacity={0.45}/>
                    <stop offset="95%" stopColor="#059669" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="tapirGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.35}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="eagleGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#d97706" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#d97706" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip contentStyle={{ borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }} />
                <Area type="monotone" dataKey="jaguar" name="Jaguar" stroke="#059669" strokeWidth={2} fillOpacity={1} fill="url(#jaguarGrad)" />
                <Area type="monotone" dataKey="tapir" name="Tapir" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#tapirGrad)" />
                <Area type="monotone" dataKey="harpyEagle" name="Harpy Eagle" stroke="#d97706" strokeWidth={2} fillOpacity={1} fill="url(#eagleGrad)" />
                <Area type="monotone" dataKey="others" name="Others" stroke="#94a3b8" strokeWidth={1.5} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="text-[11px] text-stone-400 text-center pt-2 border-t border-stone-100">
            Detections peak in early morning (06:00 - 09:00) and twilight (18:00 - 20:00)
          </div>
        </div>

        {/* 3. Zone-wise Detections */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-stone-800">Zone-wise Detections</h3>
            <span className="text-[11px] font-medium text-stone-400 bg-stone-50 px-2 py-0.5 rounded border border-stone-100">
              Last 7 days
            </span>
          </div>

          <div className="h-48 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={liveSummary.zoneDets} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                <XAxis dataKey="zone" tick={{ fontSize: 10, fill: '#64748b' }} />
                <YAxis tick={{ fontSize: 10, fill: '#64748b' }} />
                <Tooltip
                  formatter={(val: any) => [`${val} detections`, 'Total']}
                  contentStyle={{ borderRadius: '8px', fontSize: '11px', border: '1px solid #e2e8f0' }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {liveSummary.zoneDets.map((entry, index) => (
                    <Cell key={`bar-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex justify-between items-center text-xs pt-2 border-t border-stone-100 text-stone-600">
            <span>Highest: <strong className="text-emerald-700">Zone 06 (190)</strong></span>
            <button
              onClick={() => navigate('/zones')}
              className="text-emerald-700 hover:text-emerald-800 font-semibold text-[11px] flex items-center gap-1"
            >
              Analyze Zones <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Main Grid: Recent Detections + Forest Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recent AI Detections Grid (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">Recent AI Detections</h3>
              <p className="text-xs text-stone-400">Latest camera trap events with model inference</p>
            </div>
            <button
              onClick={() => navigate('/detections')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              View All <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
            {detectionsList.map((det) => (
              <div
                key={det.id}
                onClick={() => setSelectedObservationId(det.id)}
                className="group cursor-pointer rounded-lg border border-stone-200 overflow-hidden bg-white hover:border-emerald-600 hover:shadow-md transition duration-200"
              >
                <div className="relative h-28 w-full overflow-hidden bg-stone-900">
                  <img
                    src={det.image}
                    alt={det.species}
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      e.currentTarget.onerror = null;
                      e.currentTarget.src = '/images/animals/bengal_tiger.jpg';
                    }}
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  {/* Bounding box visual overlay */}
                  {det.boundingBox && (
                    <div
                      className="absolute border border-emerald-400/90 bg-emerald-500/10 rounded-xs pointer-events-none"
                      style={{
                        left: `${det.boundingBox.x * 100}%`,
                        top: `${det.boundingBox.y * 100}%`,
                        width: `${det.boundingBox.width * 100}%`,
                        height: `${det.boundingBox.height * 100}%`,
                      }}
                    />
                  )}
                  {/* Detection Badge */}
                  <div className="absolute top-2 left-2 bg-emerald-700/90 backdrop-blur-xs text-white text-[10px] font-semibold px-2 py-0.5 rounded shadow-xs flex items-center gap-1">
                    <span>{det.species}</span>
                    <span className="font-mono text-emerald-200 text-[9px]">{Math.round(det.confidence * 100)}%</span>
                  </div>
                  {/* Verification Pill */}
                  {det.isVerified && (
                    <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-xs text-emerald-400 text-[9px] font-semibold px-1.5 py-0.5 rounded flex items-center gap-0.5">
                      <CheckCircle2 className="w-2.5 h-2.5" /> Verified
                    </div>
                  )}
                </div>

                <div className="p-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-900 truncate">{det.species}</span>
                    <span className="font-mono text-[10px] text-stone-400">{det.cameraId}</span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-stone-500 mt-1">
                    <span className="truncate">{det.behaviour || 'Observed'}</span>
                    <span className="font-medium text-emerald-700">{det.zone}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Forest Map & Camera Locations (5 cols) */}
        {/* Forest Map & Camera Traps (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">Amazon Rainforest Map & Traps</h3>
              <p className="text-xs text-stone-400">Interactive OpenStreetMap across 10 demonstration zones (Brazil)</p>
            </div>
            <button
              onClick={() => navigate('/cameras')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              Full Fleet Map <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          {/* Interactive Leaflet Map Component */}
          <WildWatchMap
            cameras={CAMERAS_108}
            height="340px"
            compactMode={false}
            showFilters={true}
            showLegend={true}
          />

          <div className="mt-3 flex items-center justify-between text-xs text-stone-500">
            <span>Coordinate System: WGS84 (Amazonas, Brazil)</span>
            <span className="font-medium text-emerald-700">108 Active Nodes • 10 Zones</span>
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
              <h3 className="text-sm font-semibold text-stone-800">Priority Alerts</h3>
            </div>
            <button
              onClick={() => navigate('/alerts')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800"
            >
              View All
            </button>
          </div>

          <div className="space-y-2.5 flex-1">
            {PRIORITY_ALERTS.map((alert) => (
              <div
                key={alert.id}
                className="p-2.5 rounded-lg border border-stone-100 bg-stone-50/70 hover:bg-stone-50 transition"
              >
                <div className="flex items-start justify-between">
                  <div className="text-xs font-semibold text-stone-800">{alert.title}</div>
                  <span className="text-[10px] text-stone-400">{alert.timestamp}</span>
                </div>
                <p className="text-[11px] text-stone-500 mt-1 line-clamp-2">{alert.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Resource Availability */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-stone-800">Resource Availability</h3>
            <Badge variant="online" size="sm" dot>Live Telemetry</Badge>
          </div>

          <div className="space-y-4 my-auto">
            {/* Storage Progress */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-stone-600 flex items-center gap-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-stone-400" /> Storage Capacity
                </span>
                <span className="font-semibold text-stone-800">
                  {liveSummary.storageUsedGb} GB / {liveSummary.storageTotalGb} GB ({Math.round((liveSummary.storageUsedGb / Math.max(1, liveSummary.storageTotalGb)) * 100)}%)
                </span>
              </div>
              <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                <div
                  className="bg-emerald-600 h-2 rounded-full"
                  style={{ width: `${Math.min(100, Math.round((liveSummary.storageUsedGb / Math.max(1, liveSummary.storageTotalGb)) * 100))}%` }}
                ></div>
              </div>
            </div>

            {/* Battery Status */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-stone-600 flex items-center gap-1.5">
                  <BatteryCharging className="w-3.5 h-3.5 text-emerald-600" /> Battery Health
                </span>
                <span className="font-semibold text-stone-800">
                  {liveSummary.batteryPct}% Average
                </span>
              </div>
              <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                <div className="bg-emerald-500 h-2 rounded-full" style={{ width: `${Math.min(100, liveSummary.batteryPct)}%` }}></div>
              </div>
              <div className="text-[10px] text-stone-400 mt-1 flex justify-between">
                <span>{liveSummary.activeCameras} / {liveSummary.totalCameras} online with solar backup</span>
                <span className="text-amber-600 font-medium">3 low battery warnings</span>
              </div>
            </div>
          </div>

          <div className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
            Telemetry refreshed every 60s from edge gateways
          </div>
        </div>

        {/* Quick Actions */}
        <div className="bg-white rounded-xl p-5 border border-stone-200/80 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-stone-800">Quick Actions</h3>
            <span className="text-xs text-stone-400">Operational Tools</span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 my-auto">
            <button
              onClick={() => navigate('/live')}
              className="p-3 rounded-lg border border-emerald-100 bg-emerald-50/60 hover:bg-emerald-100/70 text-emerald-800 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <Video className="w-4 h-4 text-emerald-700" />
              <span>View Live Feed</span>
            </button>

            <button
              onClick={() => navigate('/reports')}
              className="p-3 rounded-lg border border-sky-100 bg-sky-50/60 hover:bg-sky-100/70 text-sky-800 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <FileSpreadsheet className="w-4 h-4 text-sky-700" />
              <span>Generate Report</span>
            </button>

            <button
              onClick={() => navigate('/detections')}
              className="p-3 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <Download className="w-4 h-4 text-stone-600" />
              <span>Export Data</span>
            </button>

            <button
              onClick={() => navigate('/cameras')}
              className="p-3 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-stone-700 text-xs font-semibold flex flex-col items-center justify-center gap-1.5 transition text-center"
            >
              <Sliders className="w-4 h-4 text-stone-600" />
              <span>Manage Cameras</span>
            </button>
          </div>

          <div className="text-[11px] text-stone-400 pt-2 border-t border-stone-100">
            Direct access to field operational tools
          </div>
        </div>
      </div>

      {/* Observation Detail Inspection Modal */}
      {selectedObservation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-stone-200 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="px-5 py-3.5 border-b border-stone-100 flex items-center justify-between bg-stone-50/80">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                  AI
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 text-sm flex items-center gap-2">
                    {selectedObservation.species}
                    <span className="italic text-xs font-normal text-stone-500 font-serif">
                      ({selectedObservation.scientificName || 'Wildlife Species'})
                    </span>
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Observation #{selectedObservation.id} • Node {selectedObservation.cameraId}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedObservationId(null)}
                className="w-7 h-7 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body: Image & Info */}
            <div className="p-5 space-y-4 overflow-y-auto">
              {/* Full Image with actual pixel-accurate bounding box & dynamic motion tracking */}
              <div className="relative rounded-xl overflow-hidden bg-stone-950 aspect-video max-h-72 flex items-center justify-center border border-stone-800 p-2">
                <div className="relative inline-block max-w-full max-h-full">
                  <img
                    src={selectedObservation.image}
                    alt={selectedObservation.species}
                    referrerPolicy="no-referrer"
                    className="max-h-64 w-auto max-w-full object-contain block mx-auto rounded shadow-md"
                  />

                  {/* Multi-Animal & Single-Animal Dynamic Bounding Box Overlays */}
                  {selectedObservation.detectedObjects && selectedObservation.detectedObjects.length > 0 ? (
                    selectedObservation.detectedObjects.map((obj, idx) => {
                      const track = computeAnimalMotionTrack(
                        obj.boundingBox,
                        idx,
                        motionTick,
                        selectedObservation.behaviour || 'Walking',
                        isMotionTrackingActive
                      );
                      return (
                        <div
                          key={obj.id}
                          className="absolute border-2 border-emerald-400 bg-emerald-500/15 rounded-xs pointer-events-none transition-all duration-150 ease-out"
                          style={{
                            left: `${track.x * 100}%`,
                            top: `${track.y * 100}%`,
                            width: `${track.width * 100}%`,
                            height: `${track.height * 100}%`,
                          }}
                        >
                          <div className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-emerald-300" />
                          <div className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-emerald-300" />
                          <div className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-emerald-300" />
                          <div className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-emerald-300" />

                          <div className="absolute -top-5 left-0 bg-emerald-800/95 backdrop-blur-xs text-white font-mono text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs whitespace-nowrap flex items-center gap-1 border border-emerald-600/50">
                            <span className={`w-1.5 h-1.5 rounded-full ${isMotionTrackingActive ? 'bg-emerald-400 animate-pulse' : 'bg-stone-400'}`} />
                            <span>{obj.label}</span>
                            <span className="text-emerald-200">({Math.round(obj.confidence * 100)}%)</span>
                            {isMotionTrackingActive && (
                              <span className="text-amber-300 text-[8px] bg-black/50 px-1 rounded">
                                {track.velocity} m/s
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  ) : selectedObservation.boundingBox ? (() => {
                    const track = computeAnimalMotionTrack(
                      selectedObservation.boundingBox,
                      0,
                      motionTick,
                      selectedObservation.behaviour || 'Walking',
                      isMotionTrackingActive
                    );
                    return (
                      <div
                        className="absolute border-2 border-emerald-400 bg-emerald-500/15 rounded-xs pointer-events-none transition-all duration-150 ease-out"
                        style={{
                          left: `${track.x * 100}%`,
                          top: `${track.y * 100}%`,
                          width: `${track.width * 100}%`,
                          height: `${track.height * 100}%`,
                        }}
                      >
                        <div className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-emerald-300" />
                        <div className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-emerald-300" />
                        <div className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-emerald-300" />
                        <div className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-emerald-300" />

                        <div className="absolute -top-5 left-0 bg-emerald-800/95 backdrop-blur-xs text-white font-mono text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs whitespace-nowrap flex items-center gap-1 border border-emerald-600/50">
                          <span className={`w-1.5 h-1.5 rounded-full ${isMotionTrackingActive ? 'bg-emerald-400 animate-pulse' : 'bg-stone-400'}`} />
                          <span>{selectedObservation.species}</span>
                          <span className="text-emerald-200">({Math.round(selectedObservation.confidence * 100)}%)</span>
                          {isMotionTrackingActive && (
                            <span className="text-amber-300 text-[8px] bg-black/50 px-1 rounded">
                              {track.velocity} m/s
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })() : null}
                </div>

                {/* Bottom Motion Tracking Toggle */}
                <div className="absolute bottom-2 right-2 z-10">
                  <button
                    type="button"
                    onClick={() => setIsMotionTrackingActive(!isMotionTrackingActive)}
                    className="px-2.5 py-1 bg-black/80 hover:bg-black text-white text-[10px] font-mono rounded flex items-center gap-1.5 backdrop-blur-xs border border-white/20 transition shadow"
                  >
                    {isMotionTrackingActive ? (
                      <>
                        <Pause className="w-3 h-3 text-emerald-400" />
                        <span>Motion Tracking: Active</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3 text-stone-300" />
                        <span>Motion Tracking: Paused</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Observation Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200/60">
                  <span className="text-[10px] text-stone-400 font-medium block">Camera Trap</span>
                  <span className="font-bold text-stone-800 font-mono">{selectedObservation.cameraId}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200/60">
                  <span className="text-[10px] text-stone-400 font-medium block">Animal Count</span>
                  <span className="font-bold text-stone-800 truncate block">
                    {selectedObservation.count} {selectedObservation.count > 1 ? (selectedObservation.isMultiSpecies ? 'Animals (Multi-Species)' : 'Animals (Pair)') : 'Individual'}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200/60">
                  <span className="text-[10px] text-stone-400 font-medium block">Behaviour</span>
                  <span className="font-bold text-emerald-800">{selectedObservation.behaviour || 'Active'}</span>
                </div>
                <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200/60">
                  <span className="text-[10px] text-stone-400 font-medium block">Confidence</span>
                  <span className="font-bold text-stone-800 font-mono">{(selectedObservation.confidence * 100).toFixed(1)}%</span>
                </div>
              </div>

              {/* Multi-Animal Object List in Modal */}
              {selectedObservation.detectedObjects && selectedObservation.detectedObjects.length > 1 && (
                <div className="p-3 rounded-lg bg-stone-50 border border-stone-200/80 space-y-1.5 text-xs">
                  <span className="text-[10px] font-semibold text-stone-500 uppercase tracking-wider block">
                    Individual Targets In Frame ({selectedObservation.detectedObjects.length}):
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {selectedObservation.detectedObjects.map((obj) => (
                      <div key={obj.id} className="flex justify-between items-center bg-white p-2 rounded border border-stone-200/60">
                        <div>
                          <div className="font-semibold text-stone-800 text-[11px]">{obj.label}</div>
                          <div className="text-[10px] text-stone-400 italic">{obj.species}</div>
                        </div>
                        <span className="font-mono text-emerald-700 font-bold text-[10px] bg-emerald-50 px-1.5 py-0.5 rounded">
                          {(obj.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Location details */}
              <div className="flex items-start gap-2 p-3 rounded-lg bg-emerald-50/50 border border-emerald-100 text-xs text-stone-700">
                <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-emerald-900">{selectedObservation.zoneName || selectedObservation.zone}</span>
                  <p className="text-stone-500 text-[11px] mt-0.5">
                    {selectedObservation.location.description} (GPS: {selectedObservation.location.lat.toFixed(4)}, {selectedObservation.location.lng.toFixed(4)})
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Actions Footer */}
            <div className="px-5 py-3 border-t border-stone-100 bg-stone-50 flex items-center justify-between">
              <button
                onClick={() => toggleVerification(selectedObservation.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  selectedObservation.isVerified
                    ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                    : 'bg-stone-200 text-stone-700 hover:bg-stone-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{selectedObservation.isVerified ? 'Verified by Ranger' : 'Mark as Verified'}</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setSelectedObservationId(null);
                    navigate('/cameras');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-stone-200 bg-white hover:bg-stone-100 text-stone-700 text-xs font-semibold transition"
                >
                  Locate Camera
                </button>
                <button
                  onClick={() => {
                    setSelectedObservationId(null);
                    navigate('/detections');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-700 text-white text-xs font-semibold transition flex items-center gap-1"
                >
                  View in Archive <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
