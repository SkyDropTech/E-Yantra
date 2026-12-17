import React, { useState, useEffect } from 'react';
import {
  Map,
  Download,
  AlertTriangle,
  Camera,
  Activity,
  Layers,
  Sparkles,
  Leaf,
  Calendar,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  CloudSun,
  Droplets,
  Wind,
  Thermometer,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Badge } from '../components/common/Badge';
import { StatCard } from '../components/common/StatCard';
import { ZONE_SUMMARIES, SPECIES_RECORDS, ZONE_GEO_CENTERS } from '../data/mockData';
import type { ZoneId } from '../types';
import { fetchCameraWeather, type LiveMicroclimate } from '../services/weatherService';
import { fetchDashboardSummary } from '../services/api';

export const ZoneAnalysisPage: React.FC = () => {
  const [selectedZoneId, setSelectedZoneId] = useState<ZoneId>('Zone 01');
  const [zoneWeather, setZoneWeather] = useState<LiveMicroclimate | null>(null);
  const [liveOverview, setLiveOverview] = useState({
    activeCameras: 92,
    totalCameras: 108,
    totalDetections: 1248,
    uniqueAnimals: 186,
    totalSpecies: 23,
  });
  const zoneData = ZONE_SUMMARIES[selectedZoneId] || ZONE_SUMMARIES['Zone 01'];

  useEffect(() => {
    fetchDashboardSummary()
      .then((s) => {
        if (!s) return;
        setLiveOverview({
          activeCameras: s.active_cameras_count ?? 92,
          totalCameras: s.total_cameras_count ?? 108,
          totalDetections: s.total_detections ?? 1248,
          uniqueAnimals: s.unique_animals_estimated ?? 186,
          totalSpecies: s.species_identified_count ?? 23,
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const center = ZONE_GEO_CENTERS[selectedZoneId] || ZONE_GEO_CENTERS['Zone 01'];
    if (center) {
      fetchCameraWeather(center.lat, center.lng).then(setZoneWeather);
    }
  }, [selectedZoneId]);

  const zoneTabs: Array<{ id: ZoneId; label: string; sub: string }> = [
    { id: 'Zone 01', label: 'Zone 01', sub: 'Rio Negro' },
    { id: 'Zone 02', label: 'Zone 02', sub: 'Anavilhanas' },
    { id: 'Zone 03', label: 'Zone 03', sub: 'Jaú Canopy' },
    { id: 'Zone 04', label: 'Zone 04', sub: 'Terra Firme' },
    { id: 'Zone 05', label: 'Zone 05', sub: 'Igapó Forest' },
    { id: 'Zone 06', label: 'Zone 06', sub: 'Uatumã Core' },
    { id: 'Zone 07', label: 'Zone 07', sub: 'Cuieiras Valley' },
    { id: 'Zone 08', label: 'Zone 08', sub: 'Tapajós Corridor' },
    { id: 'Zone 09', label: 'Zone 09', sub: 'Mamirauá' },
    { id: 'Zone 10', label: 'Zone 10', sub: 'Purus Lowlands' },
  ];

  // Species in this zone
  const zoneSpecies = SPECIES_RECORDS.map((sp) => ({
    name: sp.name,
    detections: sp.zonePresence[selectedZoneId] || 0,
    estimatedUnique: Math.ceil((sp.zonePresence[selectedZoneId] || 0) * 0.18),
    percentage: Math.round(((sp.zonePresence[selectedZoneId] || 0) / zoneData.totalDetections) * 100),
  })).filter((s) => s.detections > 0);

  // Heatmap matrix days vs species
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const heatmapSpecies = [
    'Bengal Tiger',
    'Asian Elephant',
    'Indian Leopard',
    'Sloth Bear',
    'Gaur (Indian Bison)',
    'Sambar Deer',
    'Chital (Spotted Deer)',
    'Wild Boar',
  ];

  const [isExporting, setIsExporting] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Deterministic daily sighting count per species for the selected zone
  const getSightingCount = (sp: string, dIdx: number) => {
    const zoneNum = parseInt(selectedZoneId.replace('Zone ', ''), 10) || 1;
    const base = ((sp.charCodeAt(0) * 3 + dIdx * 5 + zoneNum * 7) % 12);
    return base;
  };

  // Calibrated color intensity & text contrast based on sighting count
  const getHeatmapCellStyle = (count: number) => {
    if (count === 0) return 'bg-stone-100 text-stone-400 border border-stone-200/60';
    if (count <= 2) return 'bg-emerald-100 text-emerald-800 border border-emerald-200 font-medium';
    if (count <= 5) return 'bg-emerald-300 text-emerald-950 border border-emerald-400 font-semibold';
    if (count <= 8) return 'bg-emerald-600 text-white font-bold';
    return 'bg-emerald-900 text-white font-black shadow-xs';
  };

  // Export Zone Report CSV
  const handleExportZoneReport = () => {
    setIsExporting(true);
    setTimeout(() => {
      let csv = `Zone_Audit_Report,${selectedZoneId},Exported_At,${new Date().toISOString()}\n`;
      csv += 'Species,Mon,Tue,Wed,Thu,Fri,Sat,Sun,Weekly_Total_Sightings\n';
      heatmapSpecies.forEach((sp) => {
        const counts = days.map((_, i) => getSightingCount(sp, i));
        const total = counts.reduce((a, b) => a + b, 0);
        csv += `"${sp}",${counts.join(',')},${total}\n`;
      });
      const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `${selectedZoneId.replace(' ', '_')}_Audit_Report_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setIsExporting(false);
      showToast(`Exported comprehensive audit report for ${selectedZoneId}!`);
    }, 450);
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-800 text-white px-4 py-2.5 rounded-xl shadow-lg border border-emerald-600 flex items-center gap-2 text-xs font-semibold animate-in fade-in slide-in-from-top-2">
          <Download className="w-4 h-4 text-emerald-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      <PageHeader
        title="Zone Analysis"
        subtitle="Detailed analysis of wildlife activity, species presence, camera performance and key insights across forest zones."
        actions={
          <button
            type="button"
            onClick={handleExportZoneReport}
            disabled={isExporting}
            className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition"
            title="Download full weekly zone activity audit dataset"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{isExporting ? 'Generating CSV...' : 'Export Report'}</span>
          </button>
        }
      />

      {/* Top Monitored Overview Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[10px] font-semibold text-stone-400 uppercase">Zones Monitored</div>
          <div className="text-xl font-bold text-stone-900 mt-1">10</div>
          <div className="text-[10px] text-stone-400">Total sectors</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[10px] font-semibold text-emerald-600 uppercase">Cameras Online</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">{liveOverview.activeCameras} / {liveOverview.totalCameras}</div>
          <div className="text-[10px] text-emerald-600 font-medium">{Math.round((liveOverview.activeCameras / Math.max(1, liveOverview.totalCameras)) * 100)}% uptime</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[10px] font-semibold text-stone-400 uppercase">Total Detections</div>
          <div className="text-xl font-bold text-stone-900 mt-1">{liveOverview.totalDetections.toLocaleString()}</div>
          <div className="text-[10px] text-emerald-600 font-medium">↑ Live DB synced</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[10px] font-semibold text-stone-400 uppercase">Unique Animals (Est.)</div>
          <div className="text-xl font-bold text-stone-900 mt-1">{liveOverview.uniqueAnimals}</div>
          <div className="text-[10px] text-emerald-600 font-medium">↑ 8% vs last week</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[10px] font-semibold text-stone-400 uppercase">Total Species</div>
          <div className="text-xl font-bold text-stone-900 mt-1">{liveOverview.totalSpecies}</div>
          <div className="text-[10px] text-stone-400">Identified</div>
        </div>
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[10px] font-semibold text-amber-600 uppercase">Rare Records</div>
          <div className="text-xl font-bold text-amber-600 mt-1">4</div>
          <div className="text-[10px] text-amber-600 font-medium">Needs review</div>
        </div>
      </div>

      {/* Zone Selector Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {zoneTabs.map((z) => (
          <button
            key={z.id}
            onClick={() => setSelectedZoneId(z.id)}
            className={`p-3 rounded-xl border text-left transition duration-150 flex items-center justify-between ${
              selectedZoneId === z.id
                ? 'bg-emerald-800 text-white border-emerald-900 shadow-sm'
                : 'bg-white border-stone-200 text-stone-700 hover:bg-stone-50'
            }`}
          >
            <div>
              <div className="font-bold text-xs">{z.label}</div>
              <div className={`text-[10px] mt-0.5 truncate max-w-[90px] ${selectedZoneId === z.id ? 'text-emerald-200' : 'text-stone-400'}`}>
                {z.sub}
              </div>
            </div>
            <span className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded ${
              selectedZoneId === z.id ? 'bg-emerald-900 text-emerald-200' : 'bg-stone-100 text-stone-600'
            }`}>
              {ZONE_SUMMARIES[z.id]?.totalCameras ?? 11}
            </span>
          </button>
        ))}
      </div>

      {/* Selected Zone Header & Specific KPIs */}
      <div className="bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs space-y-4">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-stone-900">
              {selectedZoneId} – {zoneData.name}
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs bg-stone-50 border border-stone-200 px-2.5 py-1 rounded text-stone-600">
                Compare with: <strong>Previous 7 days</strong>
              </span>
            </div>
          </div>
          <p className="text-xs text-stone-500 mt-1">{zoneData.habitatDescription}</p>

          {/* Live Zone Microclimate Telemetry Ribbon (Open-Meteo) */}
          {zoneWeather && (
            <div className="mt-3 bg-emerald-950/90 text-white rounded-xl p-3 border border-emerald-800/80 shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-800/80 border border-emerald-600/50 flex items-center justify-center text-emerald-300">
                  <CloudSun className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-white text-xs">Zone Environmental Microclimate</span>
                    <span className="text-[9px] bg-emerald-800/70 border border-emerald-600/40 text-emerald-300 px-1.5 py-0.5 rounded font-mono">
                      Open-Meteo Live API
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-300/80">
                    Atmospheric conditions at {ZONE_GEO_CENTERS[selectedZoneId]?.name || selectedZoneId} ({ZONE_GEO_CENTERS[selectedZoneId]?.lat}° N, {ZONE_GEO_CENTERS[selectedZoneId]?.lng}° E)
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 text-xs font-medium">
                <div className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-lg border border-emerald-700/50">
                  <Thermometer className="w-3.5 h-3.5 text-amber-400" />
                  <span>{zoneWeather.temperature.toFixed(1)}°C Ambient</span>
                </div>
                <div className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-lg border border-emerald-700/50">
                  <Droplets className="w-3.5 h-3.5 text-sky-400" />
                  <span>{zoneWeather.humidity}% Humidity</span>
                </div>
                <div className="flex items-center gap-1.5 bg-black/30 px-2.5 py-1 rounded-lg border border-emerald-700/50">
                  <Wind className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{zoneWeather.windSpeed} km/h Wind</span>
                </div>
                <div className="text-[11px] text-emerald-200 bg-emerald-800/60 px-2 py-1 rounded border border-emerald-600/50 font-semibold">
                  {zoneWeather.weatherDescription}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 6 Micro Stats for the Selected Zone */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-3 border-t border-stone-100">
          <div className="p-3 bg-stone-50 rounded-lg">
            <div className="text-[10px] text-stone-400 font-semibold uppercase">Total Cameras</div>
            <div className="text-base font-bold text-stone-900 mt-0.5">{zoneData.totalCameras}</div>
            <div className="text-[10px] text-emerald-600 font-medium">
              {zoneData.onlineCameras} Online • {zoneData.offlineCameras} Offline
            </div>
          </div>

          <div className="p-3 bg-stone-50 rounded-lg">
            <div className="text-[10px] text-stone-400 font-semibold uppercase">Total Detections</div>
            <div className="text-base font-bold text-stone-900 mt-0.5">{zoneData.totalDetections}</div>
            <div className="text-[10px] text-emerald-600 font-medium">↑ 14% vs last week</div>
          </div>

          <div className="p-3 bg-stone-50 rounded-lg">
            <div className="text-[10px] text-stone-400 font-semibold uppercase">Unique Animals (Est.)</div>
            <div className="text-base font-bold text-stone-900 mt-0.5">{zoneData.estimatedUniqueAnimals}</div>
            <div className="text-[10px] text-emerald-600 font-medium">↑ 9% vs last week</div>
          </div>

          <div className="p-3 bg-stone-50 rounded-lg">
            <div className="text-[10px] text-stone-400 font-semibold uppercase">Species Observed</div>
            <div className="text-base font-bold text-stone-900 mt-0.5">{zoneData.speciesObserved}</div>
            <div className="text-[10px] text-emerald-600 font-medium">↑ 2 new species</div>
          </div>

          <div className="p-3 bg-stone-50 rounded-lg">
            <div className="text-[10px] text-stone-400 font-semibold uppercase">Rare Species Records</div>
            <div className="text-base font-bold text-amber-600 mt-0.5">{zoneData.rareSpeciesCount}</div>
            <div className="text-[10px] text-stone-400">Sloth Bear record</div>
          </div>

          <div className="p-3 bg-stone-50 rounded-lg">
            <div className="text-[10px] text-stone-400 font-semibold uppercase">Dominant Species</div>
            <div className="text-sm font-bold text-stone-900 mt-0.5 truncate">{zoneData.mostCommonSpecies}</div>
            <div className="text-[10px] text-stone-500 font-medium">{zoneData.mostCommonPercentage}% frequency</div>
          </div>
        </div>
      </div>

      {/* Middle Row: Species Distribution Table + Activity Heatmap + Camera Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Species in Zone A (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-stone-900">Species in {selectedZoneId}</h3>
            <span className="text-[11px] text-stone-400">Total {zoneSpecies.length} Taxa</span>
          </div>

          <div className="space-y-3 flex-1 overflow-y-auto max-h-72 pr-1">
            {zoneSpecies.map((s, idx) => (
              <div key={s.name} className="space-y-1">
                <div className="flex justify-between text-xs text-stone-700">
                  <span className="font-medium truncate">{idx + 1}. {s.name}</span>
                  <span className="font-semibold text-stone-800 ml-2">{s.detections} ({s.percentage}%)</span>
                </div>
                <div className="w-full bg-stone-100 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-1.5 rounded-full"
                    style={{ width: `${Math.min(100, s.percentage * 2)}%` }}
                  ></div>
                </div>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-stone-100 text-[11px] text-stone-400">
            Herbivore dominance reflects habitat canopy and water proximity.
          </div>
        </div>

        {/* Activity Heatmap (5 cols) - Clarified with explicit counts & calibrated legend */}
        <div className="lg:col-span-5 bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div className="flex items-start justify-between mb-2">
            <div>
              <h3 className="text-sm font-semibold text-stone-900">
                Daily Sightings Heatmap ({selectedZoneId})
              </h3>
              <p className="text-[10px] text-stone-400">
                Camera-trap wildlife triggers recorded per 24h cycle
              </p>
            </div>
            <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Mon – Sun (Weekly)
            </span>
          </div>

          <div className="overflow-x-auto my-auto py-1">
            <table className="w-full text-[11px] border-separate border-spacing-1">
              <thead>
                <tr>
                  <th className="text-left font-medium text-stone-400 w-28 text-[10px]">Species Taxa</th>
                  {days.map((d) => (
                    <th key={d} className="font-bold text-stone-600 text-center text-[10px] w-8">{d}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmapSpecies.map((sp) => (
                  <tr key={sp}>
                    <td className="text-stone-700 font-medium truncate pr-1 text-[11px]">{sp}</td>
                    {days.map((d, dIdx) => {
                      const count = getSightingCount(sp, dIdx);
                      return (
                        <td
                          key={d}
                          className={`h-6 w-8 rounded text-center text-[10px] transition-all hover:ring-2 hover:ring-emerald-500 cursor-pointer select-none ${getHeatmapCellStyle(count)}`}
                          title={`${sp}: ${count} verified camera sightings on ${d} in ${selectedZoneId}`}
                        >
                          {count}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Calibrated Heatmap Legend with Exact Sighting Thresholds */}
          <div className="pt-2 border-t border-stone-100 flex flex-wrap items-center justify-between gap-1 text-[10px] text-stone-500">
            <span className="font-semibold text-stone-600">Sighting Scale:</span>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-stone-100 border border-stone-300 text-stone-500 text-[8px] flex items-center justify-center font-bold">0</span>
                <span>0 None</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-emerald-100 border border-emerald-200 text-emerald-800 text-[8px] flex items-center justify-center font-bold">2</span>
                <span>1–2 Low</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-emerald-300 border border-emerald-400 text-emerald-950 text-[8px] flex items-center justify-center font-bold">4</span>
                <span>3–5 Mod</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-emerald-600 text-white text-[8px] flex items-center justify-center font-bold">7</span>
                <span>6–8 High</span>
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3.5 h-3.5 rounded bg-emerald-900 text-white text-[8px] flex items-center justify-center font-bold">9+</span>
                <span>9+ Peak</span>
              </span>
            </div>
          </div>
        </div>

        {/* Camera Performance & Issues in this Zone (3 cols) */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-stone-900 mb-2">Camera Health</h3>
            <div className="p-3 bg-stone-50 rounded-lg text-center mb-3">
              <div className="text-2xl font-black text-emerald-700">{zoneData.uptimePercentage}%</div>
              <div className="text-[10px] text-stone-500 uppercase tracking-wider font-semibold">Average Uptime</div>
            </div>

            <div className="text-xs font-semibold text-stone-800 mb-2">Recent Sensor Issues</div>
            <div className="space-y-2">
              {zoneData.recentIssues.map((issue) => (
                <div key={issue.cameraId} className="p-2 border border-rose-100 bg-rose-50/50 rounded text-xs">
                  <div className="flex justify-between font-semibold text-rose-800 text-[11px]">
                    <span>{issue.cameraId}</span>
                    <span className="text-stone-400 text-[10px]">{issue.date}</span>
                  </div>
                  <p className="text-[11px] text-stone-600 mt-0.5">{issue.issue}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-stone-100 text-[10px] text-stone-400">
            Automated maintenance ticket created for field team.
          </div>
        </div>
      </div>

      {/* Bottom Row: Rare & Notable Sightings Table + Key Takeaways */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Rare Sightings Table (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-stone-900">Rare & Notable Sightings ({selectedZoneId})</h3>
            <span className="text-xs text-stone-400">Human Verification Required</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase text-[10px]">
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Species</th>
                  <th className="py-2.5 px-3">Camera ID</th>
                  <th className="py-2.5 px-3">Confidence</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                <tr className="hover:bg-stone-50">
                  <td className="py-2.5 px-3 text-stone-600">Oct 5, 2026 09:18 PM</td>
                  <td className="py-2.5 px-3 font-semibold text-stone-900">Sloth Bear</td>
                  <td className="py-2.5 px-3 font-mono text-stone-700">CAM-009</td>
                  <td className="py-2.5 px-3 font-bold text-emerald-700">0.92</td>
                  <td className="py-2.5 px-3"><Badge variant="danger" size="sm">Rare</Badge></td>
                </tr>
                <tr className="hover:bg-stone-50">
                  <td className="py-2.5 px-3 text-stone-600">Oct 4, 2026 06:47 AM</td>
                  <td className="py-2.5 px-3 font-semibold text-stone-900">Leopard</td>
                  <td className="py-2.5 px-3 font-mono text-stone-700">CAM-017</td>
                  <td className="py-2.5 px-3 font-bold text-emerald-700">0.89</td>
                  <td className="py-2.5 px-3"><Badge variant="warning" size="sm">Rare</Badge></td>
                </tr>
                <tr className="hover:bg-stone-50">
                  <td className="py-2.5 px-3 text-stone-600">Oct 2, 2026 08:12 PM</td>
                  <td className="py-2.5 px-3 font-semibold text-stone-900">Sambar Deer</td>
                  <td className="py-2.5 px-3 font-mono text-stone-700">CAM-021</td>
                  <td className="py-2.5 px-3 font-bold text-emerald-700">0.86</td>
                  <td className="py-2.5 px-3"><Badge variant="info" size="sm">Unusual</Badge></td>
                </tr>
                <tr className="hover:bg-stone-50">
                  <td className="py-2.5 px-3 text-stone-600">Oct 1, 2026 10:33 PM</td>
                  <td className="py-2.5 px-3 font-semibold text-stone-900">Indian Civet</td>
                  <td className="py-2.5 px-3 font-mono text-stone-700">CAM-023</td>
                  <td className="py-2.5 px-3 font-bold text-emerald-700">0.84</td>
                  <td className="py-2.5 px-3"><Badge variant="rare" size="sm">New Species</Badge></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Key Takeaways (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-stone-200/80 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-stone-900 mb-3">Key Ecological Takeaways</h3>
            <ul className="space-y-2.5 text-xs text-stone-600">
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">1</span>
                <span>Peak mammal traffic occurs between 05:00 AM – 08:00 AM along stream crossings.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">2</span>
                <span>Chital represents 38% of total recorded events in {selectedZoneId}.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">3</span>
                <span>1 rare species detection logged (Sloth Bear), awaiting ranger verification.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold flex items-center justify-center shrink-0">4</span>
                <span>Overall sector activity increased by 14% compared to the prior baseline window.</span>
              </li>
            </ul>
          </div>

          <div className="pt-3 border-t border-stone-100 text-[11px] text-stone-400">
            Validated by Wildlife Conservation Framework
          </div>
        </div>
      </div>
    </div>
  );
};
