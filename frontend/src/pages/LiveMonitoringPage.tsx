import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Video,
  Camera as CameraIcon,
  Search,
  Grid,
  List,
  Battery,
  HardDrive,
  Signal,
  Sliders,
  Download,
  History,
  Activity,
  CheckCircle2,
  CheckCircle,
  AlertCircle,
  Wrench,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  Check,
  Radio,
  SlidersHorizontal,
  Thermometer,
  CloudRain,
  Wind,
  Globe2,
  ShieldAlert,
  Play,
  Pause,
  Upload,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Badge } from '../components/common/Badge';
import { CAMERAS_108, RECENT_DETECTIONS, ZONE_SUMMARIES } from '../data/mockData';
import type { Camera, CameraStatus, ZoneId } from '../types';
import { fetchCameraWeather, type LiveMicroclimate } from '../services/weatherService';
import { fetchGbifTaxonomy, type GbifSpeciesTaxonomy } from '../services/gbifService';
import { computeAnimalMotionTrack } from '../utils/motionTracking';
import { fetchCameras, ingestCameraCapture } from '../services/api';

export const LiveMonitoringPage: React.FC = () => {
  const navigate = useNavigate();
  const [camerasList, setCamerasList] = useState<Camera[]>(CAMERAS_108);
  const [selectedCamera, setSelectedCamera] = useState<Camera>(CAMERAS_108[0]);
  const ingestInputRef = useRef<HTMLInputElement>(null);
  const [isIngesting, setIsIngesting] = useState(false);
  const [activeTab, setActiveTab] = useState<'live' | 'details' | 'detections' | 'analytics'>('live');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoneFilter, setZoneFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 36; // 3 pages for 108 cameras
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Dynamic AI Wildlife Motion Tracking State
  const [isMotionTrackingActive, setIsMotionTrackingActive] = useState(true);
  const [motionTick, setMotionTick] = useState(0);

  useEffect(() => {
    if (!isMotionTrackingActive) return;
    const timer = setInterval(() => {
      setMotionTick((t) => t + 0.1);
    }, 100);
    return () => clearInterval(timer);
  }, [isMotionTrackingActive]);

  // Live Meteorological & GBIF state
  const [cameraWeather, setCameraWeather] = useState<LiveMicroclimate | null>(null);
  const [cameraTaxonomy, setCameraTaxonomy] = useState<GbifSpeciesTaxonomy | null>(null);

  useEffect(() => {
    let isMounted = true;
    if (selectedCamera?.location) {
      fetchCameraWeather(selectedCamera.location.lat, selectedCamera.location.lng).then((w) => {
        if (isMounted) setCameraWeather(w);
      });
    }
    if (selectedCamera?.lastDetection?.species) {
      fetchGbifTaxonomy(selectedCamera.lastDetection.species).then((tax) => {
        if (isMounted) setCameraTaxonomy(tax);
      });
    } else {
      setCameraTaxonomy(null);
    }
    return () => {
      isMounted = false;
    };
  }, [selectedCamera.id]);

  useEffect(() => {
    fetchCameras()
      .then((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        const byId = new Map<string, any>();
        rows.forEach((r: any) => byId.set(r.id, r));
        setCamerasList((prev) =>
          prev.map((cam) => {
            const match = byId.get(cam.id);
            if (!match) return cam;
            return {
              ...cam,
              status: match.status || cam.status,
              batteryPercentage: match.battery_percentage ?? cam.batteryPercentage,
              lastDetection:
                match.last_detection_species && cam.lastDetection
                  ? {
                      ...cam.lastDetection,
                      species: match.last_detection_species,
                      commonName: match.last_detection_species,
                    }
                  : cam.lastDetection,
            };
          })
        );
      })
      .catch(() => {});
  }, []);

  const handleIngestUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsIngesting(true);
    try {
      const previewUrl = URL.createObjectURL(file);
      const res = await ingestCameraCapture(selectedCamera.id, file, file.name);
      if (res.status === 'ingested') {
        const updatedCam: Camera = {
          ...selectedCamera,
          status: 'online',
          thumbnailUrl: previewUrl,
          lastCaptureTime: 'Just now',
          lastDetection: {
            ...(selectedCamera.lastDetection || {}),
            species: res.species,
            commonName: res.species,
            confidence: res.confidence,
            count: res.count || 1,
            timestamp: 'Just now',
          },
        };
        setSelectedCamera(updatedCam);
        setCamerasList((prev) => prev.map((c) => (c.id === updatedCam.id ? updatedCam : c)));
        showToast(
          res.alert_id
            ? `Ingested ${res.species} on ${selectedCamera.id} & raised priority alert!`
            : `Ingested ${res.species} (${Math.round(res.confidence * 100)}%) on ${selectedCamera.id}!`
        );
      } else {
        showToast(`Heartbeat recorded on ${selectedCamera.id} (no wildlife detected in frame).`);
      }
    } catch (err: any) {
      showToast(err?.message || 'Sign in as Ranger to ingest live camera captures.');
    } finally {
      setIsIngesting(false);
      e.target.value = '';
    }
  };

  // Camera Config Modal State
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [configSensitivity, setConfigSensitivity] = useState<'low' | 'medium' | 'high'>('high');
  const [configInterval, setConfigInterval] = useState('15s');
  const [configNightVision, setConfigNightVision] = useState<'auto' | 'on' | 'off'>('auto');
  const [configBurst, setConfigBurst] = useState('3 Photos');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDownloadClip = () => {
    const link = document.createElement('a');
    link.href = selectedCamera.thumbnailUrl;
    link.download = `${selectedCamera.id}_Snapshot_${Date.now()}.jpg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`Snapshot frame downloaded for ${selectedCamera.id}`);
  };

  const handleViewHistory = () => {
    setActiveTab('detections');
    showToast(`Switched to detection capture timeline for ${selectedCamera.id}`);
  };

  const handleSaveConfig = () => {
    setIsConfigModalOpen(false);
    showToast(`Configuration parameters synced with ${selectedCamera.id} gateway`);
  };

  // Filter cameras
  const filteredCameras = useMemo(() => {
    return camerasList.filter((cam) => {
      const matchesSearch =
        cam.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cam.location.name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesZone = zoneFilter === 'all' || cam.zone === zoneFilter;
      const matchesStatus = statusFilter === 'all' || cam.status === statusFilter;
      return matchesSearch && matchesZone && matchesStatus;
    });
  }, [camerasList, searchQuery, zoneFilter, statusFilter]);

  const totalPages = Math.ceil(filteredCameras.length / itemsPerPage);
  const paginatedCameras = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredCameras.slice(start, start + itemsPerPage);
  }, [filteredCameras, currentPage]);

  const onlineCount = camerasList.filter(c => c.status === 'online').length;
  const offlineCount = camerasList.filter(c => c.status === 'offline').length;
  const maintenanceCount = camerasList.filter(c => c.status === 'maintenance').length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live Monitoring"
        subtitle="Monitor 100+ camera traps across forest zones in real-time"
        badge={
          <Badge variant="online" size="md" dot>
            Simulated Live Polling (15s)
          </Badge>
        }
        tagline="Hardware Health & Environmental Telemetry"
      />

      {/* KPI Status Row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[11px] font-medium text-stone-500 uppercase">Total Cameras</div>
          <div className="text-2xl font-bold text-stone-900 mt-1">108</div>
          <div className="text-[10px] text-stone-400 mt-0.5">Configured traps</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[11px] font-medium text-emerald-600 uppercase flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span> Online
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">{onlineCount}</div>
          <div className="text-[10px] text-emerald-600 font-medium mt-0.5">85% operational</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[11px] font-medium text-rose-600 uppercase flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500"></span> Offline
          </div>
          <div className="text-2xl font-bold text-rose-700 mt-1">{offlineCount}</div>
          <div className="text-[10px] text-rose-500 font-medium mt-0.5">11% unreachable</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[11px] font-medium text-amber-600 uppercase flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-500"></span> Maintenance
          </div>
          <div className="text-2xl font-bold text-amber-700 mt-1">{maintenanceCount}</div>
          <div className="text-[10px] text-amber-600 font-medium mt-0.5">4% servicing</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[11px] font-medium text-stone-500 uppercase">Animals (1h)</div>
          <div className="text-2xl font-bold text-stone-900 mt-1">186</div>
          <div className="text-[10px] text-stone-400 mt-0.5">Recent sightings</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs">
          <div className="text-[11px] font-medium text-stone-500 uppercase">Species Today</div>
          <div className="text-2xl font-bold text-stone-900 mt-1">23</div>
          <div className="text-[10px] text-stone-400 mt-0.5">Unique taxa logged</div>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-stone-200 shadow-xs col-span-2 sm:col-span-1">
          <div className="text-[11px] font-medium text-stone-500 uppercase">System Health</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">85%</div>
          <div className="w-full bg-stone-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
            <div className="bg-emerald-600 h-1.5 rounded-full" style={{ width: '85%' }}></div>
          </div>
        </div>
      </div>

      {/* Main Two-Column Layout: Left (Camera Inventory + Feed), Right (Selected Camera Panel) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: 108 Cameras Grid / List (8 cols) */}
        <div className="lg:col-span-8 space-y-4">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-xl border border-stone-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1 min-w-[200px]">
              <div className="relative w-full max-w-xs">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search CAM-001 or location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              {/* Zone Filter */}
              <select
                value={zoneFilter}
                onChange={(e) => setZoneFilter(e.target.value)}
                className="text-xs bg-stone-50 border border-stone-200 text-stone-700 py-1.5 px-2.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                <option value="all">All 10 Zones (108 Cams)</option>
                <option value="Zone 01">Zone 01 - Rio Negro (11)</option>
                <option value="Zone 02">Zone 02 - Anavilhanas (11)</option>
                <option value="Zone 03">Zone 03 - Jaú Canopy (11)</option>
                <option value="Zone 04">Zone 04 - Terra Firme (11)</option>
                <option value="Zone 05">Zone 05 - Igapó (11)</option>
                <option value="Zone 06">Zone 06 - Uatumã Core (11)</option>
                <option value="Zone 07">Zone 07 - Cuieiras Valley (11)</option>
                <option value="Zone 08">Zone 08 - Tapajós (11)</option>
                <option value="Zone 09">Zone 09 - Mamirauá (10)</option>
                <option value="Zone 10">Zone 10 - Purus Lowlands (10)</option>
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="text-xs bg-stone-50 border border-stone-200 text-stone-700 py-1.5 px-2.5 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600"
              >
                <option value="all">All Statuses</option>
                <option value="online">Online (92)</option>
                <option value="offline">Offline (12)</option>
                <option value="maintenance">Maintenance (4)</option>
              </select>
            </div>

            {/* View Mode & Page Info */}
            <div className="flex items-center space-x-2 text-xs">
              <span className="text-stone-400 hidden sm:inline">
                Showing {paginatedCameras.length} of {filteredCameras.length}
              </span>

              <div className="flex bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-1 rounded ${viewMode === 'grid' ? 'bg-white shadow-xs text-emerald-800' : 'text-stone-500'}`}
                  title="Grid View"
                >
                  <Grid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-1 rounded ${viewMode === 'list' ? 'bg-white shadow-xs text-emerald-800' : 'text-stone-500'}`}
                  title="List View"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Camera Grid View */}
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {paginatedCameras.map((cam) => {
                const isSelected = selectedCamera.id === cam.id;
                return (
                  <div
                    key={cam.id}
                    onClick={() => setSelectedCamera(cam)}
                    className={`group cursor-pointer rounded-xl border overflow-hidden bg-white transition duration-150 flex flex-col justify-between ${
                      isSelected
                        ? 'border-emerald-600 ring-2 ring-emerald-600/20 shadow-sm'
                        : 'border-stone-200/90 hover:border-stone-300 hover:shadow-xs'
                    }`}
                  >
                    <div className="relative h-24 w-full bg-stone-800 overflow-hidden">
                      {cam.status === 'offline' ? (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-stone-800 text-stone-500">
                          <CameraIcon className="w-6 h-6 opacity-40 mb-1" />
                          <span className="text-[10px] font-semibold text-rose-400">OFFLINE</span>
                        </div>
                      ) : (
                        <img
                          src={cam.thumbnailUrl}
                          alt={cam.id}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = '/images/animals/bengal_tiger.jpg';
                          }}
                          className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                        />
                      )}

                      {/* Status Tag */}
                      <div className="absolute top-1.5 left-1.5">
                        <Badge
                          variant={cam.status === 'online' ? 'online' : cam.status === 'offline' ? 'offline' : 'maintenance'}
                          size="sm"
                          dot
                        >
                          {cam.status === 'online' ? 'LIVE' : cam.status.toUpperCase()}
                        </Badge>
                      </div>

                      {/* Battery Pill */}
                      <div className="absolute bottom-1.5 right-1.5 bg-black/60 backdrop-blur-xs text-white text-[9px] px-1.5 py-0.5 rounded flex items-center gap-1 font-mono">
                        <Battery className="w-2.5 h-2.5" />
                        {cam.batteryPercentage}%
                      </div>
                    </div>

                    <div className="p-2.5">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-stone-900">{cam.id}</span>
                        <span className="text-[10px] font-medium text-stone-500">{cam.zone}</span>
                      </div>
                      <div className="text-[10px] text-stone-400 mt-0.5 truncate">
                        {cam.lastDetection ? `Recent: ${cam.lastDetection.species}` : 'No recent detection'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* List View */
            <div className="bg-white rounded-xl border border-stone-200 overflow-hidden shadow-xs">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase text-[10px]">
                    <th className="py-2.5 px-4">Camera ID</th>
                    <th className="py-2.5 px-4">Zone & Location</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Battery</th>
                    <th className="py-2.5 px-4">Last Detection</th>
                    <th className="py-2.5 px-4">Uptime</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-stone-700">
                  {paginatedCameras.map((cam) => (
                    <tr
                      key={cam.id}
                      onClick={() => setSelectedCamera(cam)}
                      className={`cursor-pointer hover:bg-stone-50 transition ${
                        selectedCamera.id === cam.id ? 'bg-emerald-50/60 font-medium' : ''
                      }`}
                    >
                      <td className="py-2.5 px-4 font-bold text-stone-900">{cam.id}</td>
                      <td className="py-2.5 px-4 text-stone-600">{cam.location.name}</td>
                      <td className="py-2.5 px-4">
                        <Badge
                          variant={cam.status === 'online' ? 'online' : cam.status === 'offline' ? 'offline' : 'maintenance'}
                          size="sm"
                          dot
                        >
                          {cam.status}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-4 font-mono">{cam.batteryPercentage}%</td>
                      <td className="py-2.5 px-4 text-stone-600">
                        {cam.lastDetection?.species || '—'}
                      </td>
                      <td className="py-2.5 px-4 font-mono">{cam.uptimePercentage}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 px-1 text-xs text-stone-500">
              <span>
                Page {currentPage} of {totalPages} ({filteredCameras.length} total records)
              </span>
              <div className="flex items-center space-x-1.5">
                <button
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1 rounded border border-stone-200 bg-white disabled:opacity-40 hover:bg-stone-50 flex items-center gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Prev
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                  <button
                    key={pg}
                    onClick={() => setCurrentPage(pg)}
                    className={`w-7 h-7 rounded text-xs font-semibold ${
                      currentPage === pg
                        ? 'bg-emerald-800 text-white'
                        : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
                    }`}
                  >
                    {pg}
                  </button>
                ))}
                <button
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="px-2.5 py-1 rounded border border-stone-200 bg-white disabled:opacity-40 hover:bg-stone-50 flex items-center gap-1"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right Side: Selected Camera Details Drawer (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-stone-200/90 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            {/* Header with Camera ID & Status */}
            <div className="p-4 border-b border-stone-200 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-stone-900 text-base">{selectedCamera.id}</h3>
                  <Badge
                    variant={selectedCamera.status === 'online' ? 'online' : selectedCamera.status === 'offline' ? 'offline' : 'maintenance'}
                    size="sm"
                    dot
                  >
                    {selectedCamera.status.toUpperCase()}
                  </Badge>
                </div>
                <p className="text-xs text-stone-400 mt-0.5">{selectedCamera.location.name}</p>
              </div>

              <span className="text-[11px] font-mono text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                {selectedCamera.zone}
              </span>
            </div>

            {/* Camera Tabs */}
            <div className="flex border-b border-stone-200 bg-stone-50 text-xs font-semibold">
              <button
                onClick={() => setActiveTab('live')}
                className={`flex-1 py-2.5 text-center transition ${
                  activeTab === 'live'
                    ? 'bg-white text-emerald-800 border-b-2 border-emerald-600'
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                Live Feed
              </button>
              <button
                onClick={() => setActiveTab('details')}
                className={`flex-1 py-2.5 text-center transition ${
                  activeTab === 'details'
                    ? 'bg-white text-emerald-800 border-b-2 border-emerald-600'
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                Details
              </button>
              <button
                onClick={() => setActiveTab('detections')}
                className={`flex-1 py-2.5 text-center transition ${
                  activeTab === 'detections'
                    ? 'bg-white text-emerald-800 border-b-2 border-emerald-600'
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                Detections
              </button>
              <button
                onClick={() => setActiveTab('analytics')}
                className={`flex-1 py-2.5 text-center transition ${
                  activeTab === 'analytics'
                    ? 'bg-white text-emerald-800 border-b-2 border-emerald-600'
                    : 'text-stone-500 hover:text-stone-700'
                }`}
              >
                Analytics
              </button>
            </div>

            {/* Tab Body */}
            <div className="p-4">
              {activeTab === 'live' && (
                <div className="space-y-3.5">
                  {/* Live Feed Simulator with Real-Time Motion Tracking Overlays */}
                  <div className="relative rounded-lg overflow-hidden bg-stone-950 aspect-video flex items-center justify-center group border border-stone-800 p-2">
                    {selectedCamera.status === 'offline' ? (
                      <div className="text-center text-stone-400 p-4">
                        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
                        <p className="font-semibold text-xs text-rose-300">Camera Unreachable</p>
                        <p className="text-[10px] text-stone-500 mt-1">Check gateway telemetry or solar power unit.</p>
                      </div>
                    ) : (
                      <>
                        {/* Pixel-Accurate Media Frame with Dynamic Object Tracking */}
                        <div className="relative inline-block max-w-full max-h-full">
                          <img
                            src={selectedCamera.thumbnailUrl}
                            alt="Live Stream"
                            className="max-h-[380px] w-auto max-w-full object-contain block mx-auto rounded"
                          />

                          {/* Dynamic Motion Tracking Bounding Boxes */}
                          {selectedCamera.lastDetection?.detectedObjects && selectedCamera.lastDetection.detectedObjects.length > 0 ? (
                            selectedCamera.lastDetection.detectedObjects.map((obj, idx) => {
                              const track = computeAnimalMotionTrack(
                                obj.boundingBox,
                                idx,
                                motionTick,
                                selectedCamera.lastDetection?.behaviour || 'Walking',
                                isMotionTrackingActive
                              );
                              return (
                                <div
                                  key={obj.id}
                                  className="absolute border-2 border-emerald-400 bg-emerald-400/15 pointer-events-none transition-all duration-150 ease-out rounded-xs"
                                  style={{
                                    left: `${track.x * 100}%`,
                                    top: `${track.y * 100}%`,
                                    width: `${track.width * 100}%`,
                                    height: `${track.height * 100}%`,
                                  }}
                                >
                                  {/* Corner Reticle Accents */}
                                  <div className="absolute -top-1 -left-1 w-2 h-2 border-t-2 border-l-2 border-emerald-300" />
                                  <div className="absolute -top-1 -right-1 w-2 h-2 border-t-2 border-r-2 border-emerald-300" />
                                  <div className="absolute -bottom-1 -left-1 w-2 h-2 border-b-2 border-l-2 border-emerald-300" />
                                  <div className="absolute -bottom-1 -right-1 w-2 h-2 border-b-2 border-r-2 border-emerald-300" />

                                  {/* Floating Tracking Badge */}
                                  <div className="absolute -top-5 left-0 bg-emerald-800/95 backdrop-blur-xs text-white font-mono text-[9px] font-bold px-1.5 py-0.5 rounded shadow-xs whitespace-nowrap flex items-center gap-1 border border-emerald-600/50">
                                    <span className={`w-1.5 h-1.5 rounded-full ${isMotionTrackingActive ? 'bg-emerald-400 animate-pulse' : 'bg-stone-400'}`} />
                                    <span>{obj.label}</span>
                                    <span className="text-emerald-200">({(obj.confidence * 100).toFixed(0)}%)</span>
                                    {isMotionTrackingActive && (
                                      <span className="text-amber-300 text-[8px] bg-black/50 px-1 rounded">
                                        {track.velocity} m/s
                                      </span>
                                    )}
                                  </div>
                                </div>
                              );
                            })
                          ) : selectedCamera.lastDetection?.boundingBox ? (() => {
                            const track = computeAnimalMotionTrack(
                              selectedCamera.lastDetection.boundingBox,
                              0,
                              motionTick,
                              selectedCamera.lastDetection.behaviour || 'Walking',
                              isMotionTrackingActive
                            );
                            return (
                              <div
                                className="absolute border-2 border-emerald-400 bg-emerald-400/15 pointer-events-none transition-all duration-150 ease-out rounded-xs"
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
                                  <span>{selectedCamera.lastDetection.species}</span>
                                  <span className="text-emerald-200">({(selectedCamera.lastDetection.confidence * 100).toFixed(0)}%)</span>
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

                        {/* Top Left: Live Status Badge */}
                        <div className="absolute top-2 left-2 bg-rose-600 text-white text-[9px] font-bold px-2 py-0.5 rounded flex items-center gap-1 shadow-xs pointer-events-none">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse"></span>
                          LIVE SENSOR FEED
                        </div>

                        {/* Top Right: Microclimate Telemetry */}
                        {cameraWeather && (
                          <div className="absolute top-2 right-10 bg-black/75 backdrop-blur-xs text-white text-[9px] font-mono px-2 py-0.5 rounded flex items-center gap-1.5 border border-white/10 shadow-xs pointer-events-none">
                            <Thermometer className="w-3 h-3 text-amber-400" />
                            <span>{cameraWeather.temperature}°C</span>
                            <span className="text-stone-400">•</span>
                            <CloudRain className="w-3 h-3 text-cyan-400" />
                            <span>{cameraWeather.humidity}% Hum</span>
                            <span className="text-stone-400">•</span>
                            <Wind className="w-3 h-3 text-emerald-400" />
                            <span>{cameraWeather.windSpeed} km/h</span>
                          </div>
                        )}

                        {/* Bottom Left: Node Capture Telemetry */}
                        <div className="absolute bottom-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded font-mono pointer-events-none">
                          {selectedCamera.id} • {selectedCamera.lastCaptureTime}
                        </div>

                        {/* Bottom Right: Motion Tracking Toggle Button */}
                        <button
                          type="button"
                          onClick={() => setIsMotionTrackingActive(!isMotionTrackingActive)}
                          className={`absolute bottom-2 right-2 px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1.5 transition border shadow-xs ${
                            isMotionTrackingActive
                              ? 'bg-emerald-800/90 hover:bg-emerald-700 text-emerald-100 border-emerald-500/50'
                              : 'bg-stone-800/90 hover:bg-stone-700 text-stone-300 border-stone-600'
                          }`}
                          title="Toggle dynamic object tracking simulation"
                        >
                          {isMotionTrackingActive ? (
                            <>
                              <Pause className="w-3 h-3 text-emerald-300" />
                              <span>Motion Tracking Active</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3 text-stone-300" />
                              <span>Paused (Static View)</span>
                            </>
                          )}
                        </button>

                        <button className="absolute top-2 right-2 p-1.5 bg-black/60 rounded text-white hover:bg-black/80">
                          <Maximize2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>

                  {/* Live Edge Camera Ingest Trigger */}
                  <div className="flex items-center justify-between gap-2">
                    <input
                      ref={ingestInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleIngestUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isIngesting}
                      onClick={() => ingestInputRef.current?.click()}
                      className="w-full py-1.5 px-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isIngesting ? 'Running Edge AI Ingest...' : `Ingest Live Trap Frame (${selectedCamera.id})`}</span>
                    </button>
                  </div>

                  {/* AI Animal & Species Identification Section */}
                  {selectedCamera.status !== 'offline' && selectedCamera.lastDetection ? (
                    <div className="bg-emerald-50/70 border border-emerald-200/90 rounded-xl p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                            <h4 className="font-bold text-stone-900 text-sm">
                              {selectedCamera.lastDetection.commonName || selectedCamera.lastDetection.species}
                            </h4>
                          </div>
                          <p className="text-[11px] text-emerald-800 font-medium italic mt-0.5">
                            Species: {cameraTaxonomy?.canonicalName || selectedCamera.lastDetection.scientificName || 'Panthera onca'}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-700 text-white shadow-2xs">
                          {(selectedCamera.lastDetection.confidence * 100).toFixed(0)}% Conf
                        </span>
                      </div>

                      {/* Species Badges Row with GBIF & Live IUCN Red List */}
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="px-2 py-0.5 rounded-md font-semibold bg-white border border-emerald-200 text-emerald-800">
                          {selectedCamera.lastDetection.count && selectedCamera.lastDetection.count > 1
                            ? `${selectedCamera.lastDetection.count} Animals Detected (${selectedCamera.lastDetection.isMultiSpecies ? 'Multi-Species' : 'Pair/Troop'})`
                            : '1 Animal Individual'}
                        </span>

                        {/* Official IUCN Threat Status Badge */}
                        <span className="px-2 py-0.5 rounded-md font-bold bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-1">
                          <ShieldAlert className="w-3 h-3 text-rose-600" />
                          <span>IUCN Red List: {cameraTaxonomy?.iucnCategory || selectedCamera.lastDetection.rarity || 'Near Threatened'} ({cameraTaxonomy?.iucnCode || 'NT'})</span>
                        </span>

                        {/* Official GBIF Taxonomic Verification Badge */}
                        {cameraTaxonomy?.isVerified && (
                          <span className="px-2 py-0.5 rounded-md font-semibold bg-blue-50 border border-blue-200 text-blue-800 flex items-center gap-1" title={`GBIF Order: ${cameraTaxonomy.order} • Family: ${cameraTaxonomy.family}`}>
                            <Globe2 className="w-3 h-3 text-blue-600" />
                            <span>GBIF: {cameraTaxonomy.family}</span>
                          </span>
                        )}

                        <span className="px-2 py-0.5 rounded-md font-medium bg-stone-100 border border-stone-200 text-stone-700">
                          Activity: {selectedCamera.lastDetection.behaviour || 'Walking'}
                        </span>
                      </div>

                      {/* Multi-Animal Detected Objects Breakdown */}
                      {selectedCamera.lastDetection.detectedObjects && selectedCamera.lastDetection.detectedObjects.length > 1 && (
                        <div className="pt-2 border-t border-emerald-200/80">
                          <div className="text-[10px] font-semibold text-emerald-900 uppercase tracking-wider mb-1.5">
                            Individual In-Frame Detections ({selectedCamera.lastDetection.detectedObjects.length})
                          </div>
                          <div className="space-y-1.5">
                            {selectedCamera.lastDetection.detectedObjects.map((obj, i) => (
                              <div
                                key={obj.id}
                                className="bg-white/90 border border-emerald-200 rounded-lg p-2 text-xs flex items-center justify-between"
                              >
                                <div>
                                  <div className="font-semibold text-stone-800 text-[11px] flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                                    {obj.label}
                                  </div>
                                  <div className="text-[10px] text-stone-400 italic">
                                    {obj.species} ({obj.scientificName || 'Taxa'})
                                  </div>
                                </div>
                                <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                                  {(obj.confidence * 100).toFixed(0)}%
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-center text-xs text-stone-400">
                      No wildlife detected in latest motion window. Camera sensor standby.
                    </div>
                  )}

                  {/* Hardware Telemetry Specs */}
                  <div className="bg-stone-50 p-3.5 rounded-xl border border-stone-200/80 text-xs">
                    <div className="text-[10px] font-semibold text-stone-400 uppercase tracking-wider mb-2">
                      Hardware & Node Telemetry
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="flex items-center justify-between text-stone-600 bg-white p-2 rounded-lg border border-stone-100">
                        <span className="flex items-center gap-1.5">
                          <Battery className="w-3.5 h-3.5 text-stone-400" /> Battery
                        </span>
                        <span className="font-semibold text-stone-800 font-mono">
                          {selectedCamera.batteryPercentage}%
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-stone-600 bg-white p-2 rounded-lg border border-stone-100">
                        <span className="flex items-center gap-1.5">
                          <HardDrive className="w-3.5 h-3.5 text-stone-400" /> Storage
                        </span>
                        <span className="font-semibold text-stone-800 font-mono">
                          {selectedCamera.storageUsedGb} GB
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-stone-600 bg-white p-2 rounded-lg border border-stone-100">
                        <span className="flex items-center gap-1.5">
                          <Signal className="w-3.5 h-3.5 text-stone-400" /> 4G Signal
                        </span>
                        <span className="font-semibold text-emerald-700">
                          {selectedCamera.signalStrength}
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-stone-600 bg-white p-2 rounded-lg border border-stone-100">
                        <span className="flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-stone-400" /> Model
                        </span>
                        <span className="font-medium text-stone-700 truncate max-w-[80px]" title={selectedCamera.model}>
                          {selectedCamera.model.split(' ')[0]}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'details' && (
                <div className="space-y-3 text-xs text-stone-700">
                  <div className="p-3 bg-stone-50 rounded-lg">
                    <div className="text-[10px] text-stone-400 uppercase font-semibold">Coordinates</div>
                    <div className="font-mono text-stone-800 mt-0.5">
                      {selectedCamera.location.lat}° N, {selectedCamera.location.lng}° E
                    </div>
                  </div>
                  <div className="p-3 bg-stone-50 rounded-lg">
                    <div className="text-[10px] text-stone-400 uppercase font-semibold">Zone Habitat</div>
                    <div className="text-stone-800 mt-0.5">
                      {ZONE_SUMMARIES[selectedCamera.zone]?.habitatDescription || 'Forest sector'}
                    </div>
                  </div>
                  <div className="p-3 bg-stone-50 rounded-lg">
                    <div className="text-[10px] text-stone-400 uppercase font-semibold">30-Day Uptime</div>
                    <div className="font-bold text-emerald-700 text-sm mt-0.5">
                      {selectedCamera.uptimePercentage}%
                    </div>
                  </div>

                  {/* Open-Meteo Live Microclimate Section */}
                  {cameraWeather && (
                    <div className="p-3 bg-cyan-50/70 border border-cyan-200 rounded-lg space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold text-cyan-900 uppercase flex items-center gap-1">
                          <CloudRain className="w-3.5 h-3.5 text-cyan-700" />
                          Live Sensor Microclimate (Open-Meteo)
                        </span>
                        <span className="text-[9px] font-semibold bg-cyan-100 text-cyan-800 px-1.5 py-0.5 rounded">
                          {cameraWeather.weatherDescription}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                        <div>
                          <span className="text-stone-400 block text-[9px]">Ambient Temp</span>
                          <strong className="text-stone-900">{cameraWeather.temperature}°C</strong>
                        </div>
                        <div>
                          <span className="text-stone-400 block text-[9px]">Humidity</span>
                          <strong className="text-stone-900">{cameraWeather.humidity}%</strong>
                        </div>
                        <div>
                          <span className="text-stone-400 block text-[9px]">Wind Speed</span>
                          <strong className="text-stone-900">{cameraWeather.windSpeed} km/h</strong>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'detections' && (
                <div className="space-y-2 text-xs">
                  <div className="text-stone-400 text-[11px] mb-2">Recent captures from this sensor</div>
                  {RECENT_DETECTIONS.filter(d => d.zone === selectedCamera.zone).slice(0, 3).map(det => (
                    <div key={det.id} className="p-2 border border-stone-200 rounded-lg flex items-center justify-between">
                      <div>
                        <div className="font-semibold text-stone-800">{det.species}</div>
                        <div className="text-[10px] text-stone-400">{det.timestamp}</div>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        {(det.confidence * 100).toFixed(0)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {activeTab === 'analytics' && (
                <div className="p-4 text-center text-xs text-stone-500">
                  <Activity className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                  <p className="font-medium text-stone-700">Camera Activity Footprint</p>
                  <p className="text-[11px] text-stone-400 mt-1">Average 14 triggers/day with 0.91 mean confidence score.</p>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons Footer */}
          <div className="p-4 border-t border-stone-200 bg-stone-50 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={handleViewHistory}
              className="py-2 px-2 bg-white border border-stone-200 rounded-lg text-[11px] font-medium text-stone-700 hover:bg-stone-100 flex items-center justify-center gap-1 transition"
              title="View recent detections timeline for this camera"
            >
              <History className="w-3 h-3 text-stone-500" /> History
            </button>
            <button
              type="button"
              onClick={handleDownloadClip}
              className="py-2 px-2 bg-white border border-stone-200 rounded-lg text-[11px] font-medium text-stone-700 hover:bg-stone-100 flex items-center justify-center gap-1 transition"
              title="Download high-resolution snapshot frame"
            >
              <Download className="w-3 h-3 text-stone-500" /> Clip
            </button>
            <button
              type="button"
              onClick={() => setIsConfigModalOpen(true)}
              className="py-2 px-2 bg-emerald-800 text-white rounded-lg text-[11px] font-medium hover:bg-emerald-700 flex items-center justify-center gap-1 transition shadow-xs"
              title="Configure sensor parameters and trigger sensitivity"
            >
              <Sliders className="w-3 h-3" /> Config
            </button>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-20 right-6 z-50 bg-emerald-800 text-white px-4 py-2.5 rounded-xl shadow-lg border border-emerald-600 flex items-center gap-2 text-xs font-semibold animate-in fade-in slide-in-from-top-2">
          <CheckCircle className="w-4 h-4 text-emerald-300" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Sensor Hardware Config Modal */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl border border-stone-200">
            <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between bg-stone-50">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-stone-900 text-sm">
                    Sensor Config: {selectedCamera.id}
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    {selectedCamera.zone} • {selectedCamera.model}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="w-8 h-8 rounded-lg text-stone-400 hover:text-stone-700 hover:bg-stone-200/60 flex items-center justify-center transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {/* PIR Sensitivity */}
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  PIR Motion Sensor Sensitivity
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['low', 'medium', 'high'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setConfigSensitivity(s)}
                      className={`py-2 text-center rounded-lg border text-xs font-semibold capitalize transition ${
                        configSensitivity === s
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              {/* Trigger Re-arm Interval */}
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Telemetry Trigger Re-arm Interval
                </label>
                <select
                  value={configInterval}
                  onChange={(e) => setConfigInterval(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg p-2 text-stone-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                >
                  <option value="5s">5 Seconds (High Traffic Mode)</option>
                  <option value="15s">15 Seconds (Standard Conservation)</option>
                  <option value="30s">30 Seconds (Battery Saver)</option>
                  <option value="60s">60 Seconds (Low Power Standby)</option>
                </select>
              </div>

              {/* Capture Burst Mode */}
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Capture Trigger Mode
                </label>
                <select
                  value={configBurst}
                  onChange={(e) => setConfigBurst(e.target.value)}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg p-2 text-stone-700 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                >
                  <option value="1 Photo">Single High-Res Frame (24MP)</option>
                  <option value="3 Photos">3-Photo Burst (Fast Motion Analysis)</option>
                  <option value="5s Video">5-Second 1080p Video Clip</option>
                  <option value="10s Video">10-Second 1080p Video Clip + Audio</option>
                </select>
              </div>

              {/* Infrared Night Vision */}
              <div>
                <label className="block text-stone-700 font-semibold mb-1">
                  Infrared 940nm No-Glow Night Vision
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['auto', 'on', 'off'] as const).map((nv) => (
                    <button
                      key={nv}
                      type="button"
                      onClick={() => setConfigNightVision(nv)}
                      className={`py-2 text-center rounded-lg border text-xs font-semibold capitalize transition ${
                        configNightVision === nv
                          ? 'bg-emerald-800 text-white border-emerald-800'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      {nv === 'auto' ? 'Auto Lux' : nv}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 border-t border-stone-200 bg-stone-50 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsConfigModalOpen(false)}
                className="px-4 py-2 border border-stone-200 text-stone-700 hover:bg-stone-100 rounded-lg text-xs font-semibold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveConfig}
                className="px-4 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs transition"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save & Sync Parameters</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
