import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  RotateCcw,
  AlertTriangle,
  Battery,
  Signal,
  HardDrive,
  Compass,
  Camera as CameraIcon,
} from 'lucide-react';

import type { Camera, CameraMarkerStatus } from '../../types';
import { Badge } from '../common/Badge';

const PENCH_CENTER: [number, number] = [21.6950552, 79.2487702];

const getCameraMarkerStatus = (camera: Camera): CameraMarkerStatus => {
  if (camera.hasAlert) return 'alert';
  return camera.status === 'offline' || camera.status === 'maintenance' ? camera.status : 'online';
};

// Custom SVG-based Leaflet DivIcon for crisp rendering and zero missing-asset issues
const createCustomMarkerIcon = (status: CameraMarkerStatus, isSelected: boolean = false) => {
  const markerColors = {
    online: {
      bg: '#10b981',       // emerald-500
      ring: '#34d399',      // emerald-400
      pulse: false,
    },
    offline: {
      bg: '#f43f5e',       // rose-500
      ring: '#fb7185',      // rose-400
      pulse: false,
    },
    alert: {
      bg: '#ea580c',       // orange-600
      ring: '#f97316',      // orange-500
      pulse: true,
    },
    maintenance: {
      bg: '#64748b',       // slate-500
      ring: '#94a3b8',      // slate-400
      pulse: false,
    },
  }[status];

  const size = isSelected ? 34 : 26;
  const iconInnerSize = isSelected ? 16 : 13;

  const html = `
    <div style="position: relative; display: flex; align-items: center; justify-content: center; width: ${size}px; height: ${size}px; cursor: pointer;">
      ${markerColors.pulse ? `
        <span style="position: absolute; inset: -5px; border-radius: 9999px; background-color: ${markerColors.ring}; opacity: 0.7; animation: ping 1.6s cubic-bezier(0, 0, 0.2, 1) infinite;"></span>
      ` : ''}
      <span style="position: absolute; inset: -2px; border-radius: 9999px; background-color: ${markerColors.ring}; opacity: 0.35;"></span>
      <div style="position: relative; display: flex; align-items: center; justify-content: center; width: ${size}px; height: ${size}px; border-radius: 9999px; background-color: ${markerColors.bg}; border: 2px solid #ffffff; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.3), 0 2px 4px -2px rgba(0, 0, 0, 0.2); transition: transform 0.2s ease;">
        <svg xmlns="http://www.w3.org/2000/svg" width="${iconInnerSize}" height="${iconInnerSize}" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          ${status === 'alert'
            ? '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>'
            : status === 'offline'
            ? '<circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>'
            : status === 'maintenance'
            ? '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>'
            : '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>'
          }
        </svg>
      </div>
    </div>
  `;

  return L.divIcon({
    html,
    className: 'wildwatch-marker-div',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2 - 4],
  });
};

// Map controller for reactive zooming, bounds fitting, and pan
function MapViewController({
  selectedCamera,
  resetTrigger,
  center,
}: {
  selectedCamera?: Camera | null;
  resetTrigger: number;
  center: [number, number];
}) {
  const map = useMap();

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);
    return () => clearTimeout(timer);
  }, [map]);

  // Pan to selected camera trap
  useEffect(() => {
    if (selectedCamera) {
      map.flyTo([selectedCamera.location.lat, selectedCamera.location.lng], 14, {
        animate: true,
        duration: 0.8,
      });
    }
  }, [selectedCamera, map]);

  // Reset or recenter when cameras dataset changes
  useEffect(() => {
    if (resetTrigger > 0 || !selectedCamera) {
      map.setView(center, 12, { animate: true });
    }
  }, [resetTrigger, center, selectedCamera, map]);

  return null;
}

// Map Zoom and Reset control buttons
function CustomMapControls({
  onReset,
  onToggleFullscreen,
  isFullscreen,
}: {
  onReset: () => void;
  onToggleFullscreen?: () => void;
  isFullscreen?: boolean;
}) {
  const map = useMap();

  return (
    <div className="leaflet-top leaflet-right" style={{ pointerEvents: 'auto', margin: '12px' }}>
      <div className="flex flex-col bg-white/95 backdrop-blur-md rounded-lg shadow-md border border-stone-200/90 overflow-hidden text-stone-700">
        <button
          type="button"
          onClick={() => map.zoomIn()}
          title="Zoom In"
          className="p-2 hover:bg-stone-100 hover:text-emerald-700 transition flex items-center justify-center border-b border-stone-200"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => map.zoomOut()}
          title="Zoom Out"
          className="p-2 hover:bg-stone-100 hover:text-emerald-700 transition flex items-center justify-center border-b border-stone-200"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onReset}
          title="Reset map view"
          className="p-2 hover:bg-stone-100 hover:text-emerald-700 transition flex items-center justify-center border-b border-stone-200"
        >
          <Compass className="w-4 h-4" />
        </button>
        {onToggleFullscreen && (
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Exit Full Screen' : 'Full Screen View'}
            className="p-2 hover:bg-stone-100 hover:text-emerald-700 transition flex items-center justify-center"
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export interface WildWatchMapProps {
  cameras: Camera[];
  selectedCamera?: Camera | null;
  onSelectCamera?: (camera: Camera) => void;
  height?: string;
  className?: string;
  showFilters?: boolean;
  showLegend?: boolean;
  compactMode?: boolean;
}

export const WildWatchMap: React.FC<WildWatchMapProps> = ({
  cameras,
  selectedCamera,
  onSelectCamera,
  height = '500px',
  className = '',
  showFilters = true,
  showLegend = true,
  compactMode = false,
}) => {
  const [resetTrigger, setResetTrigger] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showMarkers, setShowMarkers] = useState(true);
  const [mapLayer, setMapLayer] = useState<'satellite' | 'terrain' | 'street'>('satellite');
  const [statusFilter, setStatusFilter] = useState<'all' | 'online' | 'offline' | 'alert' | 'maintenance'>('all');

  const mapCenter = useMemo<[number, number]>(() => {
    if (cameras.length === 0) return PENCH_CENTER;
    const avgLat = cameras.reduce((acc, c) => acc + c.location.lat, 0) / cameras.length;
    const avgLng = cameras.reduce((acc, c) => acc + c.location.lng, 0) / cameras.length;
    return [avgLat, avgLng];
  }, [cameras]);
  const [zoneFilter, setZoneFilter] = useState<'all' | string>('all');
  const [speciesFilter, setSpeciesFilter] = useState<string>('all');
  const mapContainerRef = useRef<HTMLDivElement>(null);

  // Extract unique model labels across all cameras for filter dropdown
  const uniqueSpecies = useMemo(() => {
    const set = new Set<string>();
    cameras.forEach((c) => {
      if (c.lastDetection?.species) {
        set.add(c.lastDetection.species);
      }
    });
    return Array.from(set).sort();
  }, [cameras]);

  const uniqueZones = useMemo(() => {
    const zones = new Map<string, string>();
    cameras.forEach((camera) => zones.set(camera.zone, camera.zoneName));
    return Array.from(zones.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [cameras]);

  // Compute marker statuses and counts
  const statusCounts = useMemo(() => {
    let online = 0;
    let offline = 0;
    let alert = 0;
    let maintenance = 0;

    cameras.forEach((c) => {
      const st = getCameraMarkerStatus(c);
      if (st === 'alert') alert++;
      else if (st === 'offline') offline++;
      else if (st === 'maintenance') maintenance++;
      else online++;
    });

    return { online, offline, alert, maintenance, total: cameras.length };
  }, [cameras]);

  // Filter cameras according to user filters (zone, status, model label)
  const filteredCameras = useMemo(() => {
    return cameras.filter((cam) => {
      const markerStatus = getCameraMarkerStatus(cam);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'online' && markerStatus === 'online') ||
        (statusFilter === 'offline' && markerStatus === 'offline') ||
        (statusFilter === 'alert' && markerStatus === 'alert') ||
        (statusFilter === 'maintenance' && markerStatus === 'maintenance');

      const matchesZone =
        zoneFilter === 'all' ||
        cam.zone === zoneFilter ||
        cam.zoneName.toLowerCase().includes(zoneFilter.toLowerCase());

      const matchesSpecies =
        speciesFilter === 'all' ||
        cam.lastDetection?.species === speciesFilter;

      return matchesStatus && matchesZone && matchesSpecies;
    });
  }, [cameras, statusFilter, zoneFilter, speciesFilter]);

  const handleResetView = () => {
    setResetTrigger((prev) => prev + 1);
    setStatusFilter('all');
    setZoneFilter('all');
    setSpeciesFilter('all');
    setMapLayer('street');
  };

  const handleToggleFullscreen = () => {
    if (!mapContainerRef.current) return;
    if (!document.fullscreenElement) {
      mapContainerRef.current.requestFullscreen?.().then(() => {
        setIsFullscreen(true);
      });
    } else {
      document.exitFullscreen?.().then(() => {
        setIsFullscreen(false);
      });
    }
  };

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  return (
    <div
      ref={mapContainerRef}
      className={`relative rounded-xl overflow-hidden border border-emerald-900/20 bg-stone-100 shadow-xs flex flex-col ${className}`}
      style={{ height: isFullscreen ? '100vh' : height }}
    >
      {/* Top Map Toolbar */}
      <div className="absolute top-3 left-3 z-[1000] flex flex-wrap items-center gap-2 pointer-events-auto max-w-[calc(100%-80px)]">
        <div className="bg-white/95 backdrop-blur-md px-3 py-1.5 rounded-lg shadow-sm border border-emerald-200/80 flex items-center gap-2 text-xs">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-pulse"></span>
          <span className="font-bold text-stone-900">Camera Trap Network</span>
          <span className="text-[10px] text-stone-500 font-medium hidden sm:inline">
            • {uniqueZones.length} zones • {filteredCameras.length} cameras visible
          </span>
        </div>

        {/* Filters Bar */}
        {showFilters && !compactMode && (
          <div className="flex flex-wrap items-center gap-1.5 bg-white/95 backdrop-blur-md p-1 rounded-lg shadow-sm border border-stone-200/90 text-[11px]">
            {/* Zone Filter */}
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="bg-stone-50 border border-stone-200 text-stone-700 rounded px-2 py-1 text-[11px] font-medium focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
            >
              <option value="all">All zones</option>
              {uniqueZones.map(([zoneId, zoneName]) => (
                <option key={zoneId} value={zoneId}>
                  {zoneId} ({zoneName})
                </option>
              ))}
            </select>

            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-stone-50 border border-stone-200 text-stone-700 rounded px-2 py-1 text-[11px] font-medium focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer"
            >
              <option value="all">All Statuses ({statusCounts.total})</option>
              <option value="online">Online ({statusCounts.online})</option>
              <option value="alert">Alerts ({statusCounts.alert})</option>
              <option value="offline">Offline ({statusCounts.offline})</option>
              <option value="maintenance">Maintenance ({statusCounts.maintenance})</option>
            </select>

            {/* Model Label Filter */}
            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="bg-stone-50 border border-stone-200 text-stone-700 rounded px-2 py-1 text-[11px] font-medium focus:outline-none focus:ring-1 focus:ring-emerald-600 cursor-pointer max-w-[140px]"
            >
              <option value="all">All model labels</option>
              {uniqueSpecies.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>

            {/* Reset Map View Button */}
            <button
              type="button"
              onClick={handleResetView}
              title="Reset map view"
              className="px-2 py-1 text-stone-600 hover:text-emerald-800 hover:bg-stone-100 rounded flex items-center gap-1 font-semibold transition"
            >
              <RotateCcw className="w-3 h-3 text-stone-500" />
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>

      {/* Layer controls */}
      <div className="absolute top-14 left-3 z-[1000] flex items-center gap-1 bg-white/95 backdrop-blur-md px-2.5 py-1 rounded-lg shadow-sm border border-stone-200/90 text-[11px] text-stone-700 pointer-events-auto">
        <label className="flex items-center gap-1.5 cursor-pointer hover:text-emerald-800 px-1 py-0.5">
          <input
            type="checkbox"
            checked={showMarkers}
            onChange={(e) => setShowMarkers(e.target.checked)}
            className="w-3.5 h-3.5 rounded text-emerald-600 focus:ring-emerald-500 border-stone-300 cursor-pointer"
          />
          <span className="font-semibold text-stone-800">Camera Traps ({filteredCameras.length})</span>
        </label>
        <div className="h-3 w-px bg-stone-200"></div>
        <div className="flex items-center gap-0.5 bg-stone-100 rounded-md p-0.5">
          {(['satellite', 'terrain', 'street'] as const).map((layer) => (
            <button
              key={layer}
              onClick={() => setMapLayer(layer)}
              className={`px-2 py-0.5 rounded text-[10px] font-semibold capitalize transition ${
                mapLayer === layer ? 'bg-emerald-800 text-white shadow-xs' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {layer}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive camera map */}
      <MapContainer
        center={mapCenter}
        zoom={12}
        minZoom={3}
        maxZoom={19}
        zoomControl={false}
        scrollWheelZoom={true}
        className="w-full h-full z-10"
      >
        {mapLayer === 'satellite' && (
          <TileLayer
            attribution="Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics"
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            maxZoom={19}
          />
        )}
        {mapLayer === 'terrain' && (
          <TileLayer
            attribution="Map data: &copy; OpenStreetMap contributors, SRTM | Map style: &copy; OpenTopoMap"
            url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
            maxZoom={17}
          />
        )}
        {mapLayer === 'street' && (
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            maxZoom={19}
          />
        )}

        {/* View Controller */}
        <MapViewController
          selectedCamera={selectedCamera}
          resetTrigger={resetTrigger}
          center={mapCenter}
        />

        {/* Custom Zoom & Fullscreen Controls */}
        <CustomMapControls
          onReset={handleResetView}
          onToggleFullscreen={handleToggleFullscreen}
          isFullscreen={isFullscreen}
        />

        {/* Camera Trap Markers */}
        {showMarkers &&
          filteredCameras.map((cam) => {
            const markerStatus = getCameraMarkerStatus(cam);
            const isSelected = selectedCamera?.id === cam.id;
            const icon = createCustomMarkerIcon(markerStatus, isSelected);

            return (
              <Marker
                key={cam.id}
                position={[cam.location.lat, cam.location.lng]}
                icon={icon}
                eventHandlers={{
                  click: () => {
                    onSelectCamera?.(cam);
                  },
                }}
              >
                {/* Clicking camera shows camera ID, zone, status, last capture time, and latest detection */}
                <Popup className="wildwatch-leaflet-popup" maxWidth={330} minWidth={280}>
                  <div className="p-3 text-stone-800">
                    {/* Header: Camera ID, Status Badge */}
                    <div className="flex items-center justify-between pb-2 border-b border-stone-100">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <CameraIcon className="w-3.5 h-3.5 text-emerald-700" />
                          <h4 className="font-bold text-sm text-stone-900 tracking-tight">
                            {cam.id}
                          </h4>
                        </div>
                        <p className="text-[10px] text-stone-400 font-mono mt-0.5">
                          {Math.abs(cam.location.lat).toFixed(4)}° {cam.location.lat >= 0 ? 'N' : 'S'}, {Math.abs(cam.location.lng).toFixed(4)}° {cam.location.lng >= 0 ? 'E' : 'W'}
                        </p>
                      </div>

                      <Badge
                        variant={
                          markerStatus === 'alert'
                            ? 'alert'
                            : markerStatus === 'online'
                            ? 'online'
                            : markerStatus === 'offline'
                            ? 'offline'
                            : 'maintenance'
                        }
                        size="sm"
                        dot
                      >
                        {markerStatus.toUpperCase()}
                      </Badge>
                    </div>

                    {/* Zone ID & Name */}
                    <div className="py-2 text-xs flex items-center justify-between text-stone-600">
                      <span className="text-stone-400">Monitoring Zone:</span>
                      <span className="font-semibold text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded text-[11px] border border-emerald-200/70">
                        {cam.zone} — {cam.zoneName}
                      </span>
                    </div>

                    {/* Last Capture Time */}
                    <div className="pb-2 text-xs flex items-center justify-between text-stone-600">
                      <span className="text-stone-400">Last Capture Time:</span>
                      <span className="font-medium text-stone-800 text-[11px]">
                        {cam.lastCaptureTime}
                      </span>
                    </div>

                    {/* Priority Alert Banner if active */}
                    {cam.hasAlert && cam.alertDetails && (
                      <div className="mb-2 p-2 rounded-lg bg-orange-50 border border-orange-200/80 text-[11px] text-orange-900 flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                        <div>
                          <div className="font-bold">{cam.alertDetails.title}</div>
                          <div className="text-[10px] text-orange-700 mt-0.5">
                            Triggered {cam.alertDetails.timestamp} • Priority: {cam.alertDetails.severity.toUpperCase()}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Latest Detection Details */}
                    <div className="rounded-lg bg-stone-50 p-2.5 border border-stone-200/80 mb-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                          Latest Wildlife Detection
                        </span>
                        <span className="text-[10px] text-stone-500 font-medium">
                          {cam.lastDetection ? cam.lastDetection.timestamp : 'Awaiting ping'}
                        </span>
                      </div>

                      {cam.lastDetection ? (
                        <div className="flex items-center gap-2.5">
                          {cam.thumbnailUrl && (
                            <img
                              src={cam.thumbnailUrl}
                              alt={cam.lastDetection.species}
                              className="w-12 h-12 rounded object-cover border border-stone-200 shrink-0 shadow-2xs"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-stone-900 truncate">
                              {cam.lastDetection.species}
                            </div>
                            <div className="flex items-center gap-2 text-[10px] text-stone-500 mt-0.5">
                              <span>Confidence:</span>
                              <span className="font-semibold text-emerald-700">
                                {Math.round(cam.lastDetection.confidence * 100)}%
                              </span>
                            </div>
                            <div className="text-[10px] text-stone-400 truncate mt-0.5">
                              Model-generated label · verify before use
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-stone-400 italic py-1">
                          No recent detection is linked to this camera.
                        </div>
                      )}
                    </div>

                    {/* Telemetry Stats */}
                    <div className="grid grid-cols-3 gap-1 py-1.5 border-t border-stone-100 text-[10px] text-stone-600">
                      <div className="flex flex-col">
                        <span className="text-stone-400 flex items-center gap-0.5">
                          <Battery className="w-3 h-3 text-emerald-600" /> Battery
                        </span>
                        <span className={`font-semibold ${cam.batteryPercentage < 20 ? 'text-rose-600 font-bold' : 'text-stone-800'}`}>
                          {cam.batteryPercentage}%
                        </span>
                      </div>

                      <div className="flex flex-col">
                        <span className="text-stone-400 flex items-center gap-0.5">
                          <Signal className="w-3 h-3 text-sky-600" /> Signal
                        </span>
                        <span className="font-semibold text-stone-800">{cam.signalStrength}</span>
                      </div>

                      <div className="flex flex-col">
                        <span className="text-stone-400 flex items-center gap-0.5">
                          <HardDrive className="w-3 h-3 text-stone-400" /> Storage
                        </span>
                        <span className="font-semibold text-stone-800 truncate">
                          {cam.storageUsedGb}GB
                        </span>
                      </div>
                    </div>

                    {/* Camera metadata */}
                    <div className="mt-2 pt-1.5 border-t border-stone-100 flex items-center justify-between text-[10px] text-stone-400">
                      <span>Hardware: {cam.model}</span>
                      <span>Configured camera</span>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}
      </MapContainer>

      {/* Map legend */}
      {showLegend && (
        <div className="absolute bottom-3 left-3 z-[1000] bg-stone-900/90 backdrop-blur-md px-3.5 py-2.5 rounded-lg text-white text-[11px] border border-stone-700/80 shadow-md max-w-[360px] pointer-events-auto">
          <div className="flex items-center justify-between gap-4 font-semibold text-stone-200 text-[10px] uppercase tracking-wider mb-1.5">
        <span className="text-emerald-400">Camera Status</span>
            <span className="text-stone-400 lowercase font-normal">WGS84 • EPSG:4326</span>
          </div>

          {/* Camera Status Markers */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-xs"></span>
              <span className="text-stone-300">Online ({statusCounts.online})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 shadow-xs"></span>
              <span className="text-stone-300">Offline ({statusCounts.offline})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-orange-500 animate-pulse shadow-xs"></span>
              <span className="text-amber-300 font-medium">Alert ({statusCounts.alert})</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-400 shadow-xs"></span>
              <span className="text-stone-300">Maint. ({statusCounts.maintenance})</span>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};
