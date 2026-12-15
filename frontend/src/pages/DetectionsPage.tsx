import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Download,
  RotateCcw,
  Eye,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Layers,
  Activity,
  Table as TableIcon,
  LayoutGrid,
  CheckCircle2,
  ShieldAlert,
  Video,
  Image as ImageIcon,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';

import { PageHeader } from '../components/common/PageHeader';
import { Badge } from '../components/common/Badge';
import { StatCard } from '../components/common/StatCard';
import {
  fetchDetections,
  updateDetectionVerification,
  processVideos,
  getExportCsvUrl,
} from '../services/api';
import { useSearchParams } from 'react-router-dom';
import type { Detection } from '../types';

const BAR_COLORS = ['#059669', '#0d9488', '#d97706', '#2563eb', '#7c3aed', '#db2777', '#65a30d', '#ea580c'];

function deriveVideoUrlFromFrame(imageUrl: string): string | null {
  const match = imageUrl.match(/\/media\/frames\/(.+?)(?:_best|_trk\d+|_thumb)\.jpg$/);
  if (match && match[1]) {
    return `/videos/${match[1]}.mp4`;
  }
  return null;
}

export const DetectionsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const inspectorRef = useRef<HTMLDivElement>(null);
  const [detections, setDetections] = useState<Detection[]>([]);
  const [selectedDetection, setSelectedDetection] = useState<Detection | null>(null);
  const [mediaMode, setMediaMode] = useState<'snapshot' | 'video'>('snapshot');
  const [activeView, setActiveView] = useState<'table' | 'gallery'>('table');
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [zoneFilter, setZoneFilter] = useState('all');
  const [speciesFilter, setSpeciesFilter] = useState('all');
  const [confidenceFilter, setConfidenceFilter] = useState('all');
  const [verifiedFilter, setVerifiedFilter] = useState('all');
  const [isProcessing, setIsProcessing] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isLoadingDetections, setIsLoadingDetections] = useState(true);
  const [pageError, setPageError] = useState('');

  const loadDetections = useCallback(async () => {
    setPageError('');
    setIsLoadingDetections(true);
    try {
      const rows: any[] = await fetchDetections({ limit: 100 });
      const mapped: Detection[] = rows.map((r) => ({
        id: r.id,
        image: r.image_url,
        species: r.species_name,
        scientificName: r.scientific_name || '',
        confidence: r.confidence,
        timestamp: new Date(r.timestamp).toLocaleString(),
        cameraId: r.camera_id,
        zone: r.zone_id as Detection['zone'],
        zoneName: r.zone_name || r.zone_id,
        location: {
          lat: r.lat ?? 0,
          lng: r.lng ?? 0,
          description: r.zone_name || r.zone_id,
        },
        count: r.count ?? 1,
        behaviour: r.behaviour || undefined,
        boundingBox: r.bounding_box || undefined,
        isVerified: Boolean(r.is_verified),
        isRare: Boolean(r.is_rare),
      }));
      setDetections(mapped);
      setSelectedDetection((previous) => mapped.find((row) => row.id === previous?.id) || mapped[0] || null);
    } catch (loadError) {
      setPageError(loadError instanceof Error ? loadError.message : 'Could not load detections.');
    } finally {
      setIsLoadingDetections(false);
    }
  }, []);

  useEffect(() => {
    loadDetections();
  }, [loadDetections]);

  const handleRescanVideos = async () => {
    setIsProcessing(true);
    setPageError('');
    try {
      await processVideos();
      await loadDetections();
    } catch (scanError) {
      setPageError(scanError instanceof Error ? scanError.message : 'Could not process videos.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleToggleVerify = async (det: Detection) => {
    setIsVerifying(true);
    setPageError('');
    try {
      const nextState = !det.isVerified;
      await updateDetectionVerification(det.id, nextState);
      setDetections((prev) =>
        prev.map((d) => (d.id === det.id ? { ...d, isVerified: nextState } : d))
      );
      setSelectedDetection((prev) =>
        prev?.id === det.id ? { ...prev, isVerified: nextState } : prev
      );
    } catch (verifyError) {
      setPageError(verifyError instanceof Error ? verifyError.message : 'Could not update verification.');
    } finally {
      setIsVerifying(false);
    }
  };

  const availableSpecies = useMemo(
    () => Array.from(new Set(detections.map((d) => d.species))).sort(),
    [detections]
  );

  const availableZones = useMemo(
    () => Array.from(new Set(detections.map((d) => d.zone))).sort(),
    [detections]
  );

  // Live model-label breakdown for chart
  const speciesChartData = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of detections) {
      counts[d.species] = (counts[d.species] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [detections]);

  // Live KPI metrics
  const verifiedCount = useMemo(() => detections.filter((d) => d.isVerified).length, [detections]);
  const pendingCount = detections.length - verifiedCount;
  const rareCount = useMemo(() => detections.filter((d) => d.isRare).length, [detections]);

  // Filter detections
  const filteredDetections = useMemo(() => {
    return detections.filter((item) => {
      const matchesSearch =
        item.species.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.cameraId.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.zone.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.id.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesZone = zoneFilter === 'all' || item.zone === zoneFilter;
      const matchesSpecies = speciesFilter === 'all' || item.species === speciesFilter;
      const matchesConf =
        confidenceFilter === 'all' ||
        (confidenceFilter === 'high' && item.confidence >= 0.85) ||
        (confidenceFilter === 'med' && item.confidence >= 0.6 && item.confidence < 0.85) ||
        (confidenceFilter === 'low' && item.confidence < 0.6);
      const matchesVer =
        verifiedFilter === 'all' ||
        (verifiedFilter === 'verified' && item.isVerified) ||
        (verifiedFilter === 'pending' && !item.isVerified);
      return matchesSearch && matchesZone && matchesSpecies && matchesConf && matchesVer;
    });
  }, [detections, searchQuery, zoneFilter, speciesFilter, confidenceFilter, verifiedFilter]);

  const selectedIndex = filteredDetections.findIndex((d) => d.id === selectedDetection?.id);
  const sourceVideoUrl = selectedDetection ? deriveVideoUrlFromFrame(selectedDetection.image) : null;

  const handleSelectPrev = () => {
    if (!filteredDetections.length) return;
    const prevIdx = selectedIndex > 0 ? selectedIndex - 1 : filteredDetections.length - 1;
    setSelectedDetection(filteredDetections[prevIdx]);
  };

  const handleSelectNext = () => {
    if (!filteredDetections.length) return;
    const nextIdx = selectedIndex >= 0 && selectedIndex < filteredDetections.length - 1 ? selectedIndex + 1 : 0;
    setSelectedDetection(filteredDetections[nextIdx]);
  };

  const handleWatchVideo = (det: Detection, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedDetection(det);
    setMediaMode('video');
    inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Wildlife Detections"
        subtitle="Review model-class detections, image evidence, confidence, location, and human verification."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={handleRescanVideos}
              disabled={isProcessing}
              className="px-3.5 py-2 bg-white border border-stone-200 hover:bg-stone-50 text-stone-700 rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isProcessing ? 'animate-spin text-emerald-700' : ''}`} />
              <span>{isProcessing ? 'Scanning Videos...' : 'Re-scan Videos'}</span>
            </button>
            <a
              href={getExportCsvUrl(zoneFilter)}
              className="px-3.5 py-2 bg-emerald-800 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-2 shadow-xs transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </a>
          </div>
        }
      />

      {pageError && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {pageError}
          <button onClick={() => void loadDetections()} className="ml-3 font-semibold underline">Retry</button>
        </div>
      )}

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
        YOLO labels are model predictions, not confirmed species identifications. Hippopotamuses are not a supported class in the current weights.
      </div>

      {/* Multi-Facet Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-stone-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Zones */}
          <div>
            <label className="block text-[10px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
              Zone
            </label>
            <select
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="text-xs bg-stone-50 border border-stone-200 py-1.5 px-3 rounded-lg text-stone-700"
            >
              <option value="all">All Zones</option>
              {availableZones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </div>

          {/* Species */}
          <div>
            <label className="block text-[10px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
              Model label
            </label>
            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="text-xs bg-stone-50 border border-stone-200 py-1.5 px-3 rounded-lg text-stone-700"
            >
              <option value="all">All labels</option>
              {availableSpecies.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          {/* Confidence */}
          <div>
            <label className="block text-[10px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
              Confidence
            </label>
            <select
              value={confidenceFilter}
              onChange={(e) => setConfidenceFilter(e.target.value)}
              className="text-xs bg-stone-50 border border-stone-200 py-1.5 px-3 rounded-lg text-stone-700"
            >
              <option value="all">All Scores</option>
              <option value="high">≥ 85% (High)</option>
              <option value="med">60% – 84% (Medium)</option>
              <option value="low">&lt; 60% (Review)</option>
            </select>
          </div>

          {/* Verification */}
          <div>
            <label className="block text-[10px] font-semibold text-stone-400 uppercase tracking-wider mb-1">
              Review Status
            </label>
            <select
              value={verifiedFilter}
              onChange={(e) => setVerifiedFilter(e.target.value)}
              className="text-xs bg-stone-50 border border-stone-200 py-1.5 px-3 rounded-lg text-stone-700"
            >
              <option value="all">All Statuses</option>
              <option value="verified">Verified</option>
              <option value="pending">Pending Review</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-4 sm:pt-0">
          <span className="text-xs text-stone-500 mr-1">
            Showing <strong className="text-stone-800">{filteredDetections.length}</strong> of {detections.length}
          </span>
          <button
            onClick={() => {
              setZoneFilter('all');
              setSpeciesFilter('all');
              setConfidenceFilter('all');
              setVerifiedFilter('all');
              setSearchQuery('');
            }}
            className="px-3 py-1.5 border border-stone-200 text-stone-600 rounded-lg text-xs hover:bg-stone-50 flex items-center gap-1.5"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Detection records"
          value={detections.length.toString()}
          subtitle="Loaded from processed videos"
          icon={Activity}
        />
        <StatCard
          title="Verified Sightings"
          value={verifiedCount.toString()}
          subtitle={`${detections.length ? Math.round((verifiedCount / detections.length) * 100) : 0}% confirmed`}
          icon={Sparkles}
        />
        <StatCard
          title="Model labels"
          value={availableSpecies.length.toString()}
          subtitle="COCO categories in saved records"
          icon={Layers}
        />
        <StatCard
          title="Pending review"
          value={pendingCount.toString()}
          subtitle={`${rareCount} rarity flags require review`}
          icon={ShieldAlert}
        />
      </div>

      {/* Hero: Selected Detection Inspector + Live Breakdown */}
      {selectedDetection ? (
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Featured Inspector Card (8 cols) */}
        <div ref={inspectorRef} className="lg:col-span-8 bg-white rounded-xl border border-stone-200/80 shadow-xs overflow-hidden flex flex-col justify-between">
          <div className="p-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
              <h3 className="font-semibold text-stone-900 text-sm">AI Detection Inspector</h3>
              <span className="text-xs text-stone-400 font-mono">• {selectedDetection.id}</span>
            </div>

            <div className="flex items-center gap-2">
              {sourceVideoUrl && (
                <div className="flex bg-stone-100 p-0.5 rounded-lg border border-stone-200">
                  <button
                    onClick={() => setMediaMode('snapshot')}
                    className={`px-2.5 py-1 text-[11px] rounded font-medium flex items-center gap-1 ${
                      mediaMode === 'snapshot' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-500'
                    }`}
                  >
                    <ImageIcon className="w-3 h-3" /> Snapshot
                  </button>
                  <button
                    onClick={() => setMediaMode('video')}
                    className={`px-2.5 py-1 text-[11px] rounded font-medium flex items-center gap-1 ${
                      mediaMode === 'video' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-500'
                    }`}
                  >
                    <Video className="w-3 h-3" /> Source Video
                  </button>
                </div>
              )}

              <div className="flex items-center gap-1">
                <button
                  onClick={handleSelectPrev}
                  title="Previous detection"
                  className="p-1.5 border border-stone-200 rounded-lg hover:bg-stone-50 text-stone-600"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={handleSelectNext}
                  title="Next detection"
                  className="p-1.5 border border-stone-200 rounded-lg hover:bg-stone-50 text-stone-600"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Visual Frame / Video (7 cols) */}
            <div className="md:col-span-7 relative rounded-lg overflow-hidden bg-stone-950 h-[360px] flex items-center justify-center">
              {mediaMode === 'video' && sourceVideoUrl ? (
                <video
                  key={sourceVideoUrl}
                  src={sourceVideoUrl}
                  controls
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <>
                  <img
                    src={selectedDetection.image}
                    alt={selectedDetection.species}
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute bottom-2 left-2 bg-black/75 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded font-mono">
                    {selectedDetection.cameraId} • {selectedDetection.count} animal(s) • {selectedDetection.timestamp}
                  </div>
                </>
              )}
            </div>

            {/* Scientific & Telemetry Details Panel (5 cols) */}
            <div className="md:col-span-5 space-y-3 text-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h4 className="text-base font-bold text-stone-900 leading-tight">
                    {selectedDetection.species}
                  </h4>
                  <Badge variant={selectedDetection.confidence >= 0.8 ? 'success' : 'warning'} size="sm">
                    {(selectedDetection.confidence * 100).toFixed(0)}% Conf
                  </Badge>
                </div>
                <p className="text-stone-400 italic text-[11px] mt-0.5">
                  {selectedDetection.scientificName || 'Wildlife Specimen'}
                </p>

                {/* Confidence Progress Bar */}
                <div className="mt-2.5 w-full bg-stone-100 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="bg-emerald-600 h-1.5 rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.round(selectedDetection.confidence * 100))}%` }}
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-stone-100">
                <div className="flex justify-between">
                  <span className="text-stone-400">Camera ID:</span>
                  <span className="font-semibold text-stone-800 font-mono">{selectedDetection.cameraId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Zone:</span>
                  <span className="font-medium text-emerald-700">{selectedDetection.zoneName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Captured At:</span>
                  <span className="text-stone-700">{selectedDetection.timestamp}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Coordinates:</span>
                  <span className="font-mono text-stone-600">
                    {selectedDetection.location.lat && selectedDetection.location.lng
                      ? `${Math.abs(selectedDetection.location.lat).toFixed(4)}° ${selectedDetection.location.lat >= 0 ? 'N' : 'S'}, ${Math.abs(selectedDetection.location.lng).toFixed(4)}° ${selectedDetection.location.lng >= 0 ? 'E' : 'W'}`
                      : 'Unavailable'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-400">Tracking Status:</span>
                  <span className="text-stone-800">{selectedDetection.behaviour || 'Tracked in video'}</span>
                </div>
                {selectedDetection.boundingBox && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">BBox (x,y,w,h):</span>
                    <span className="font-mono text-[11px] text-stone-600">
                      {selectedDetection.boundingBox.x.toFixed(2)}, {selectedDetection.boundingBox.y.toFixed(2)}, {selectedDetection.boundingBox.width.toFixed(2)}, {selectedDetection.boundingBox.height.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center">
                  <span className="text-stone-400">Rarity assessment:</span>
                  {selectedDetection.isRare ? (
                    <Badge variant="warning" size="sm">Rare / Vulnerable</Badge>
                  ) : (
                    <span className="text-stone-600">Unassessed</span>
                  )}
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={() => handleToggleVerify(selectedDetection)}
                  disabled={isVerifying}
                  className={`w-full py-2 font-semibold rounded-lg text-xs transition flex items-center justify-center gap-1.5 ${
                    selectedDetection.isVerified
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                      : 'bg-emerald-800 hover:bg-emerald-700 text-white'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {selectedDetection.isVerified ? 'Human Verified (Click to Undo)' : 'Confirm Human Verification'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right Charts: Model-Class Distribution & Verification (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white p-4 rounded-xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-semibold text-stone-800 mb-1">Detected Model-Class Breakdown</h4>
            <p className="mb-2 text-[10px] text-stone-500">COCO categories, not confirmed species</p>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={speciesChartData} layout="vertical" margin={{ top: 0, right: 12, left: 4, bottom: 0 }}>
                  <XAxis type="number" tick={{ fontSize: 10, fill: '#94a3b8' }} allowDecimals={false} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    width={145}
                    tick={{ fontSize: 10, fill: '#44403c' }}
                  />
                  <Tooltip contentStyle={{ fontSize: '11px', borderRadius: '6px' }} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {speciesChartData.map((_, i) => (
                      <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white p-4 rounded-xl border border-stone-200/80 shadow-xs">
            <h4 className="text-xs font-semibold text-stone-800 mb-2">Verification & Triage Summary</h4>
            <div className="flex items-center justify-between text-xs py-2 border-b border-stone-100">
              <span className="text-stone-500">Verified Detections:</span>
              <span className="font-semibold text-emerald-700">{verifiedCount}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-2 border-b border-stone-100">
              <span className="text-stone-500">Pending Officer Review:</span>
              <span className="font-semibold text-amber-600">{pendingCount}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-2">
              <span className="text-stone-500">Rare / Vulnerable Flagged:</span>
              <span className="font-semibold text-rose-600">{rareCount}</span>
            </div>
          </div>
        </div>
      </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <ImageIcon className="mx-auto h-8 w-8 text-stone-400" />
          <h2 className="mt-3 text-sm font-semibold text-stone-800">
            {isLoadingDetections ? 'Loading detection records…' : 'No detections available'}
          </h2>
          <p className="mt-1 text-xs text-stone-500">Process videos to create image-backed wildlife detection records.</p>
        </div>
      )}

      {/* Detection Log Table & Gallery Section */}
      <div className="bg-white rounded-xl border border-stone-200/80 shadow-xs p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="font-semibold text-stone-900 text-sm">Detection Log</h3>
            <p className="text-xs text-stone-400">
              Click any row or snapshot card to inspect bounding box & source video
            </p>
          </div>

          <div className="flex items-center space-x-3">
            <input
              type="text"
              placeholder="Search species, camera, zone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="text-xs bg-stone-50 border border-stone-200 rounded-lg px-3 py-1.5 w-52 focus:outline-none focus:ring-1 focus:ring-emerald-600"
            />

            {/* Toggle Table/Gallery */}
            <div className="flex bg-stone-100 p-0.5 rounded-lg border border-stone-200">
              <button
                onClick={() => setActiveView('table')}
                className={`px-2.5 py-1 text-xs rounded font-medium flex items-center gap-1 ${
                  activeView === 'table' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-500'
                }`}
              >
                <TableIcon className="w-3.5 h-3.5" /> Table
              </button>
              <button
                onClick={() => setActiveView('gallery')}
                className={`px-2.5 py-1 text-xs rounded font-medium flex items-center gap-1 ${
                  activeView === 'gallery' ? 'bg-white text-emerald-800 shadow-xs' : 'text-stone-500'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" /> Gallery
              </button>
            </div>
          </div>
        </div>

        {/* View Component */}
        {activeView === 'table' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase text-[10px]">
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">Frame</th>
                  <th className="py-2.5 px-3">Date & Time</th>
                  <th className="py-2.5 px-3">Model label</th>
                  <th className="py-2.5 px-3">Confidence</th>
                  <th className="py-2.5 px-3">Camera ID</th>
                  <th className="py-2.5 px-3">Zone</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredDetections.map((det, idx) => (
                  <tr
                    key={det.id}
                    onClick={() => setSelectedDetection(det)}
                    className={`hover:bg-stone-50 cursor-pointer transition ${
                      selectedDetection?.id === det.id ? 'bg-emerald-50/60' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 text-stone-400">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <img
                        src={det.image}
                        alt={det.species}
                        className="w-12 h-9 rounded object-cover border border-stone-200"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-stone-600">{det.timestamp}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-stone-900">{det.species}</div>
                      {det.scientificName && (
                        <div className="text-[10px] text-stone-400 italic">{det.scientificName}</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          det.confidence >= 0.8
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {(det.confidence * 100).toFixed(0)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-stone-700">{det.cameraId}</td>
                    <td className="py-2.5 px-3 font-medium text-emerald-800">{det.zone}</td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1">
                        {det.isVerified ? (
                          <Badge variant="success" size="sm">Verified</Badge>
                        ) : (
                          <Badge variant="warning" size="sm">Pending</Badge>
                        )}
                        {det.isRare && <Badge variant="danger" size="sm">Rare</Badge>}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={(e) => handleWatchVideo(det, e)}
                          title="Watch source video"
                          className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Video className="w-3 h-3" /> Video
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedDetection(det);
                            setMediaMode('snapshot');
                            inspectorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          title="Inspect frame"
                          className="p-1.5 hover:bg-stone-200 rounded text-stone-600"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          /* Gallery Grid */
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {filteredDetections.map((det) => (
              <div
                key={det.id}
                onClick={() => setSelectedDetection(det)}
                className={`rounded-lg border overflow-hidden bg-white cursor-pointer group transition ${
                  selectedDetection?.id === det.id ? 'border-emerald-600 ring-2 ring-emerald-600/30' : 'border-stone-200'
                }`}
              >
                <div className="relative aspect-square overflow-hidden bg-stone-900">
                  <img
                    src={det.image}
                    alt={det.species}
                    className="w-full h-full object-cover group-hover:scale-105 transition"
                  />
                  <div className="absolute top-1.5 left-1.5 bg-black/70 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
                    {(det.confidence * 100).toFixed(0)}%
                  </div>
                  {det.isRare && (
                    <div className="absolute top-1.5 right-1.5 bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                      RARE
                    </div>
                  )}
                  <button
                    onClick={(e) => handleWatchVideo(det, e)}
                    className="absolute bottom-1.5 right-1.5 bg-emerald-700/90 hover:bg-emerald-600 text-white text-[10px] font-semibold px-2 py-0.5 rounded flex items-center gap-1 shadow"
                  >
                    <Video className="w-3 h-3" /> Play
                  </button>
                </div>
                <div className="p-2.5 text-xs">
                  <div className="font-semibold text-stone-800 truncate">{det.species}</div>
                  <div className="text-[10px] text-stone-400 mt-0.5">
                    {det.cameraId} • {det.zone}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
