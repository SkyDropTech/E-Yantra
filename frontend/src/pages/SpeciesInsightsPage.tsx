import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Download, Leaf, Search, ShieldCheck, Sparkles } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { StatCard } from '../components/common/StatCard';
import { Badge } from '../components/common/Badge';
import { fetchDetections, fetchSpecies, getExportCsvUrl } from '../services/api';

type SpeciesItem = {
  id: string;
  common_name: string;
  scientific_name: string;
  category: string;
  rarity_status: string;
  total_detections: number;
  estimated_unique: number;
  last_sighting_time: string | null;
};

type SpeciesDetection = {
  image_url: string;
  species_name: string;
  camera_id: string;
  zone_id: string;
  confidence: number;
  timestamp: string;
};

export const SpeciesInsightsPage: React.FC = () => {
  const [species, setSpecies] = useState<SpeciesItem[]>([]);
  const [detections, setDetections] = useState<SpeciesDetection[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([fetchSpecies(), fetchDetections()])
      .then(([speciesRows, detectionRows]) => {
        setSpecies(speciesRows);
        setDetections(detectionRows);
        setSelectedId(speciesRows[0]?.id || '');
      })
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Could not load species records.'))
      .finally(() => setLoading(false));
  }, []);

  const filteredSpecies = useMemo(() => species.filter((item) => {
    const term = search.trim().toLowerCase();
    return (!term || `${item.common_name} ${item.scientific_name}`.toLowerCase().includes(term))
      && (category === 'all' || item.category === category);
  }), [category, search, species]);
  const selectedSpecies = species.find((item) => item.id === selectedId) || filteredSpecies[0] || species[0];
  const selectedDetection = selectedSpecies
    ? detections.find((detection) => detection.species_name === selectedSpecies.common_name)
    : undefined;
  const totalEvents = species.reduce((sum, item) => sum + item.total_detections, 0);
  const observedSpecies = species.filter((item) => item.total_detections > 0).length;
  const humanReviewed = detections.filter((detection) => detection.confidence >= 0.9).length;
  const chartData = [...species]
    .filter((item) => item.total_detections > 0)
    .sort((a, b) => b.total_detections - a.total_detections)
    .slice(0, 8)
    .map((item) => ({ name: item.common_name, detections: item.total_detections }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Species & Model Labels"
        subtitle="Review recorded animal categories, supporting evidence, and observation counts."
        tagline="Wildlife Catalog"
      />

      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
        Model labels are not confirmed species identifications. Review the detection image before using a record for conservation decisions.
      </div>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</div>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Catalog entries" value={species.length} subtitle="From current database" icon={Leaf} />
        <StatCard title="Observed labels" value={observedSpecies} subtitle="At least one saved detection" icon={Sparkles} iconBgColor="bg-teal-50" iconColor="text-teal-700" />
        <StatCard title="Detection events" value={totalEvents} subtitle="Across all catalog entries" icon={ShieldCheck} iconBgColor="bg-sky-50" iconColor="text-sky-700" />
        <StatCard title="High confidence" value={humanReviewed} subtitle="≥ 90% model confidence; not human-confirmed" icon={Search} iconBgColor="bg-amber-50" iconColor="text-amber-700" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,0.7fr)]">
        <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-stone-900">Observed model-label volume</h2>
              <p className="mt-1 text-sm text-stone-500">Saved detections grouped by the database label, not confirmed species.</p>
            </div>
            <div className="flex gap-2">
              <label className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search label" className="w-44 rounded-lg border border-stone-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600" />
              </label>
              <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700">
                <option value="all">All categories</option>
                <option value="Mammal">Mammals</option>
                <option value="Bird">Birds</option>
                <option value="Reptile">Reptiles</option>
              </select>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#edf1ed" horizontal={false} />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#78716c' }} />
                <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 10, fill: '#57534e' }} />
                <Tooltip />
                <Bar dataKey="detections" name="Detections" fill="#047857" radius={[0, 5, 5, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="relative h-52 bg-stone-100">
            {selectedDetection ? (
              <img src={selectedDetection.image_url} alt={selectedDetection.species_name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full items-center justify-center text-stone-400">
                <Leaf className="h-10 w-10" />
              </div>
            )}
            {selectedSpecies && (
              <div className="absolute bottom-3 left-3 rounded-lg bg-stone-950/75 px-3 py-2 text-white backdrop-blur">
                <div className="text-sm font-semibold">{selectedSpecies.common_name}</div>
                <div className="text-xs text-stone-200">{selectedDetection ? `${selectedDetection.camera_id} · ${selectedDetection.zone_id}` : 'No image evidence available'}</div>
              </div>
            )}
          </div>
          <div className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-stone-900">{selectedSpecies?.common_name || 'Select a category'}</h2>
                <p className="mt-1 text-sm italic text-stone-500">{selectedSpecies?.scientific_name || 'No scientific identification recorded'}</p>
              </div>
              {selectedSpecies && <Badge variant={selectedSpecies.rarity_status === 'Unverified' ? 'warning' : 'neutral'} size="sm">{selectedSpecies.rarity_status}</Badge>}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-stone-50 p-3">
                <div className="text-xs text-stone-500">Saved events</div>
                <div className="mt-1 text-xl font-bold text-stone-900">{selectedSpecies?.total_detections ?? 0}</div>
              </div>
              <div className="rounded-xl bg-stone-50 p-3">
                <div className="text-xs text-stone-500">Last sighting</div>
                <div className="mt-1 text-sm font-semibold text-stone-900">
                  {selectedSpecies?.last_sighting_time ? new Date(selectedSpecies.last_sighting_time).toLocaleDateString() : 'No records'}
                </div>
              </div>
            </div>
            {selectedSpecies && (
              <a href={getExportCsvUrl('all', selectedSpecies.id)} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-900 hover:bg-emerald-100">
                <Download className="h-4 w-4" /> Download detections for this label
              </a>
            )}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="border-b border-stone-100 px-5 py-4">
          <h2 className="text-base font-semibold text-stone-900">Wildlife label catalog</h2>
          <p className="mt-1 text-sm text-stone-500">{loading ? 'Loading catalog…' : `${filteredSpecies.length} categories`}</p>
        </div>
        {filteredSpecies.length ? (
          <div className="divide-y divide-stone-100">
            {filteredSpecies.map((item) => {
              const isSelected = item.id === selectedSpecies?.id;
              const lastImage = detections.find((detection) => detection.species_name === item.common_name);
              return (
                <button key={item.id} onClick={() => setSelectedId(item.id)} className={`flex w-full items-center gap-4 px-5 py-3 text-left transition hover:bg-stone-50 ${isSelected ? 'bg-emerald-50/60' : ''}`}>
                  {lastImage ? (
                    <img src={lastImage.image_url} alt="" className="h-12 w-16 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-12 w-16 items-center justify-center rounded-lg bg-stone-100 text-stone-400"><Leaf className="h-5 w-5" /></div>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-stone-900">{item.common_name}</span>
                    <span className="block text-xs text-stone-500">{item.category} · {item.rarity_status}</span>
                  </span>
                  <span className="text-right">
                    <span className="block text-sm font-bold text-stone-900">{item.total_detections}</span>
                    <span className="text-[11px] text-stone-500">events</span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-10 text-center text-sm text-stone-500">No catalog entries match your search.</div>
        )}
      </section>
    </div>
  );
};
