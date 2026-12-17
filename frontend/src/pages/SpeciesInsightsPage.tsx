import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  Search,
  Sparkles,
  Layers,
  Leaf,
  AlertCircle,
  Eye,
  CheckCircle,
  Clock,
  MapPin,
  Download,
  Globe2,
  ShieldAlert,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { SPECIES_RECORDS } from '../data/mockData';
import type { SpeciesRecord } from '../types';
import { fetchGbifTaxonomy, type GbifSpeciesTaxonomy } from '../services/gbifService';
import { fetchDashboardSummary, fetchSpecies } from '../services/api';

export const SpeciesInsightsPage: React.FC = () => {
  const [speciesList, setSpeciesList] = useState<SpeciesRecord[]>(SPECIES_RECORDS);
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesRecord>(SPECIES_RECORDS[0]);
  const [taxonomy, setTaxonomy] = useState<GbifSpeciesTaxonomy | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [isDownloading, setIsDownloading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [summaryStats, setSummaryStats] = useState({ totalSpecies: 23, uniqueAnimals: 186, totalDetections: 1248 });

  useEffect(() => {
    fetchDashboardSummary()
      .then((s) => {
        if (s) {
          setSummaryStats({
            totalSpecies: s.species_identified_count ?? 23,
            uniqueAnimals: s.unique_animals_estimated ?? 186,
            totalDetections: s.total_detections ?? 1248,
          });
        }
      })
      .catch(() => {});

    fetchSpecies()
      .then((rows) => {
        if (!Array.isArray(rows) || rows.length === 0) return;
        const byName = new Map<string, any>();
        rows.forEach((r: any) => byName.set((r.common_name || '').toLowerCase(), r));
        setSpeciesList((prev) =>
          prev.map((sp) => {
            const match = byName.get(sp.name.toLowerCase());
            if (!match) return sp;
            return {
              ...sp,
              totalDetections: match.total_detections || sp.totalDetections,
              estimatedUnique: match.estimated_unique || sp.estimatedUnique,
            };
          })
        );
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchGbifTaxonomy(selectedSpecies.name).then(setTaxonomy);
  }, [selectedSpecies.name]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDownloadDossier = () => {
    setIsDownloading(true);
    setTimeout(() => {
      let csv = `Species_Conservation_Dossier,"${selectedSpecies.name}","${selectedSpecies.scientificName}"\n`;
      csv += `IUCN_Red_List_Category,"${taxonomy?.iucnCategory || selectedSpecies.rarity}",IUCN_Code,"${taxonomy?.iucnCode || 'N/A'}"\n`;
      csv += `GBIF_Taxon_ID,"${taxonomy?.usageKey || 'N/A'}",GBIF_Family,"${taxonomy?.family || 'N/A'}",GBIF_Order,"${taxonomy?.order || 'N/A'}"\n`;
      csv += `Total_Sighted_Events,${selectedSpecies.totalDetections},Estimated_Unique_Animals,${selectedSpecies.estimatedUnique}\n`;
      csv += `Last_Sighting_Time,"${selectedSpecies.lastSightingTime}",Last_Camera_Trigger,"${selectedSpecies.lastCameraId}"\n\n`;
      csv += 'Zone,Occurrence_Count\n';
      Object.entries(selectedSpecies.zonePresence).forEach(([z, cnt]) => {
        csv += `"${z}",${cnt}\n`;
      });
      const encodedUri = encodeURI('data:text/csv;charset=utf-8,' + csv);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `${selectedSpecies.name.replace(/\s+/g, '_')}_Conservation_Dossier.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setIsDownloading(false);
      showToast(`Downloaded ${selectedSpecies.name} Conservation Dossier!`);
    }, 400);
  };

  const filteredSpecies = speciesList.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.scientificName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || s.category === categoryFilter;
    return matchesSearch && matchesCategory;
  });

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
        title="Species Insights"
        subtitle="Taxonomical analysis, estimated populations, and zone presence verification"
        tagline="IUCN Red List & Regional Conservation"
      />

      {/* Top Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Identified Species"
          value={String(summaryStats.totalSpecies)}
          subtitle="Taxa recorded"
          trend={{ value: "DB synced", isPositive: true }}
          icon={Leaf}
        />
        <StatCard
          title="Estimated Unique Animals"
          value={String(summaryStats.uniqueAnimals)}
          subtitle="Cross-camera baseline"
          trend={{ value: "8% growth", isPositive: true }}
          icon={Sparkles}
        />
        <StatCard
          title="Total Sighting Events"
          value={summaryStats.totalDetections.toLocaleString()}
          trend={{ value: "12% vs last week", isPositive: true }}
          icon={Layers}
        />
        <StatCard
          title="Rare Species Records"
          value="4"
          subtitle="Awaiting review"
          trend={{ value: "Urgent triage", isPositive: false }}
          icon={AlertCircle}
          iconBgColor="bg-amber-50"
          iconColor="text-amber-700"
        />
      </div>

      {/* Main Grid: Species Inventory Table & Heatmap Presence */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Side: Searchable Species Table (8 cols) */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-stone-200/80 shadow-xs p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="font-semibold text-stone-900 text-sm">Monitored Species Catalog</h3>
              <p className="text-xs text-stone-400">Classified wildlife across forest camera traps</p>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search species..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="text-xs bg-stone-50 border border-stone-200 py-1.5 px-3 rounded-lg text-stone-700"
              >
                <option value="all">All Classes</option>
                <option value="Mammal">Mammals</option>
                <option value="Bird">Birds</option>
                <option value="Reptile">Reptiles</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-stone-50 border-b border-stone-200 text-stone-500 font-semibold uppercase text-[10px]">
                  <th className="py-2.5 px-3">Species Name</th>
                  <th className="py-2.5 px-3">Category</th>
                  <th className="py-2.5 px-3">Total Events</th>
                  <th className="py-2.5 px-3">Unique (Est.)</th>
                  <th className="py-2.5 px-3">Rarity Status</th>
                  <th className="py-2.5 px-3">Last Sighting</th>
                  <th className="py-2.5 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filteredSpecies.map((s) => (
                  <tr
                    key={s.id}
                    onClick={() => setSelectedSpecies(s)}
                    className={`cursor-pointer hover:bg-stone-50 transition ${
                      selectedSpecies.id === s.id ? 'bg-emerald-50/60 font-medium' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-stone-900">{s.name}</div>
                      <div className="text-[10px] text-stone-400 italic">{s.scientificName}</div>
                    </td>
                    <td className="py-2.5 px-3 text-stone-600">{s.category}</td>
                    <td className="py-2.5 px-3 font-semibold text-stone-800">{s.totalDetections}</td>
                    <td className="py-2.5 px-3 font-mono text-emerald-800">{s.estimatedUnique}</td>
                    <td className="py-2.5 px-3">
                      <Badge
                        variant={
                          s.rarity === 'Common'
                            ? 'neutral'
                            : s.rarity === 'Rare'
                            ? 'danger'
                            : 'warning'
                        }
                        size="sm"
                      >
                        {s.rarity}
                      </Badge>
                    </td>
                    <td className="py-2.5 px-3 text-stone-500 text-[11px]">{s.lastSightingTime}</td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedSpecies(s);
                          showToast(`Focused profile on ${s.name} (${s.scientificName})`);
                        }}
                        className="p-1.5 hover:bg-emerald-100 text-stone-600 hover:text-emerald-800 rounded transition"
                        title={`View ${s.name} profile`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Selected Species Detail Profile (4 cols) */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-stone-200/80 shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between pb-3 border-b border-stone-100">
              <div>
                <h3 className="font-bold text-stone-900 text-base">{selectedSpecies.name}</h3>
                <p className="text-xs text-stone-400 italic mt-0.5">{selectedSpecies.scientificName}</p>
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge variant={selectedSpecies.rarity === 'Rare' ? 'danger' : 'neutral'} size="sm">
                  {selectedSpecies.rarity}
                </Badge>
                {taxonomy?.iucnCode && (
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                    <ShieldAlert className="w-2.5 h-2.5 text-amber-600" />
                    IUCN {taxonomy.iucnCode}
                  </span>
                )}
              </div>
            </div>

            {/* Live GBIF & IUCN Integration Card */}
            {taxonomy && (
              <div className="mt-3 p-2.5 rounded-lg bg-emerald-50/60 border border-emerald-200/80 text-[11px] space-y-1.5">
                <div className="flex items-center justify-between text-emerald-950 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Globe2 className="w-3.5 h-3.5 text-emerald-700" />
                    GBIF Verified Backbone
                  </span>
                  <span className="font-mono text-[10px] text-emerald-700 font-bold bg-white px-1.5 py-0.5 rounded border border-emerald-200">
                    ID #{taxonomy.usageKey}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1 text-[10px] text-stone-600 pt-1 border-t border-emerald-200/50">
                  <div><span className="text-stone-400">Family:</span> <strong className="text-stone-800">{taxonomy.family}</strong></div>
                  <div><span className="text-stone-400">Order:</span> <strong className="text-stone-800">{taxonomy.order}</strong></div>
                  <div><span className="text-stone-400">Class:</span> <strong className="text-stone-800">{taxonomy.className}</strong></div>
                  <div><span className="text-stone-400">Threat:</span> <strong className="text-amber-800 font-semibold">{taxonomy.iucnCategory}</strong></div>
                </div>
              </div>
            )}

            <div className="py-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="p-3 bg-stone-50 rounded-lg">
                  <div className="text-[10px] text-stone-400 uppercase font-semibold">Total Sighted</div>
                  <div className="text-xl font-bold text-stone-900 mt-0.5">{selectedSpecies.totalDetections}</div>
                </div>
                <div className="p-3 bg-stone-50 rounded-lg">
                  <div className="text-[10px] text-stone-400 uppercase font-semibold">Unique Animals (Est.)</div>
                  <div className="text-xl font-bold text-emerald-700 mt-0.5">{selectedSpecies.estimatedUnique}</div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-stone-100">
                <div className="flex items-center justify-between">
                  <span className="text-stone-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-stone-400" /> Last Detected:
                  </span>
                  <span className="font-medium text-stone-800">{selectedSpecies.lastSightingTime}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-stone-500 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-stone-400" /> Sensor Trigger:
                  </span>
                  <span className="font-mono text-emerald-800 font-semibold">{selectedSpecies.lastCameraId}</span>
                </div>
              </div>

              {/* Zone Presence Distribution */}
              <div className="pt-3 border-t border-stone-100">
                <h4 className="text-xs font-semibold text-stone-800 mb-2">Zone Occurrence Footprint</h4>
                <div className="space-y-1.5">
                  {Object.entries(selectedSpecies.zonePresence).map(([zone, count]) => (
                    <div key={zone} className="flex items-center justify-between text-xs">
                      <span className="text-stone-600 font-medium">{zone}</span>
                      <span className="font-mono text-stone-800">{count} events</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-stone-100">
            <button
              type="button"
              onClick={handleDownloadDossier}
              disabled={isDownloading}
              className="w-full py-2 bg-emerald-800 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold transition flex items-center justify-center gap-2 shadow-xs"
              title="Download structured CSV dataset for this species"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isDownloading ? 'Exporting Dossier...' : `Download ${selectedSpecies.name} Dossier`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
