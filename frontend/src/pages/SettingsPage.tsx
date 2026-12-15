import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle, Cpu, Save } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { fetchVideoSettings, updateVideoSettings } from '../services/api';

export const SettingsPage: React.FC = () => {
  const [confidenceFloor, setConfidenceFloor] = useState(0.7);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetchVideoSettings()
      .then(({ confidence_floor }) => setConfidenceFloor(confidence_floor))
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : 'Could not load inference settings.'))
      .finally(() => setIsLoading(false));
  }, []);

  const handleSave = async () => {
    setIsSaving(true);
    setError('');
    setSaved(false);
    try {
      const result = await updateVideoSettings(confidenceFloor);
      setConfidenceFloor(result.confidence_floor);
      setSaved(true);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save inference settings.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings"
        subtitle="Configure the confidence floor used by future video processing runs"
        tagline="Wildlife Model Calibration"
      />

      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {saved && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          <CheckCircle className="h-4 w-4 shrink-0" />
          Inference confidence floor saved.
        </div>
      )}

      <section className="space-y-5 rounded-xl border border-stone-200/80 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2 border-b border-stone-100 pb-3">
          <Cpu className="h-5 w-5 text-emerald-700" />
          <div>
            <h2 className="text-sm font-bold text-stone-900">Detection Confidence</h2>
            <p className="text-xs text-stone-500">Saved to the active model configuration</p>
          </div>
        </div>

        <div>
          <div className="mb-1 flex justify-between text-xs font-semibold text-stone-800">
            <label htmlFor="confidence-floor">Minimum confidence</label>
            <span className="font-mono text-emerald-700">{(confidenceFloor * 100).toFixed(0)}%</span>
          </div>
          <input
            id="confidence-floor"
            type="range"
            min="0.1"
            max="0.95"
            step="0.05"
            value={confidenceFloor}
            onChange={(event) => {
              setConfidenceFloor(Number(event.target.value));
              setSaved(false);
            }}
            disabled={isLoading || isSaving}
            className="w-full cursor-pointer accent-emerald-600 disabled:cursor-not-allowed"
          />
          <p className="mt-2 text-xs text-stone-500">
            Detections below this confidence are filtered from future video scans. Changing this does not relabel or rescan existing records.
          </p>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          The current COCO model cannot identify every wildlife species (including hippopotamuses). Detections remain unverified until reviewed by an operator.
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleSave}
            disabled={isLoading || isSaving}
            className="flex items-center gap-2 rounded-lg bg-emerald-800 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {isSaving ? 'Saving...' : 'Save Configuration'}
          </button>
        </div>
      </section>
    </div>
  );
};
