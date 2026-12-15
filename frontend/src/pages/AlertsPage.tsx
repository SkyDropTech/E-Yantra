import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clock3,
  ClipboardList,
  LoaderCircle,
  Search,
  ShieldAlert,
  UserRound,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Badge } from '../components/common/Badge';
import { StatCard } from '../components/common/StatCard';
import { fetchAlerts, updateAlertAssignment, updateAlertStatus } from '../services/api';
import type { AlertItem } from '../types';

type AlertApiRecord = {
  id: string;
  title: string;
  alert_type: AlertItem['type'];
  severity: AlertItem['severity'];
  created_at: string;
  zone_id: string;
  camera_id?: string | null;
  description: string;
  evidence?: string | null;
  assignee?: string | null;
  operator_task?: string | null;
  status: AlertItem['status'];
};

function mapAlert(row: AlertApiRecord): AlertItem {
  return {
    id: row.id,
    title: row.title,
    type: row.alert_type,
    severity: row.severity,
    timestamp: new Date(row.created_at).toLocaleString(),
    zone: row.zone_id,
    cameraId: row.camera_id || undefined,
    description: row.description,
    evidence: row.evidence || undefined,
    assignee: row.assignee,
    operator_task: row.operator_task,
    status: row.status,
  };
}

function evidenceImage(evidence?: string) {
  return evidence?.match(/\/media\/[^\s]+/)?.[0];
}

export const AlertsPage: React.FC = () => {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'acknowledged' | 'resolved'>('all');
  const [severityFilter, setSeverityFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, { assignee: string; task: string }>>({});
  const [savingId, setSavingId] = useState('');

  const loadAlerts = async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await fetchAlerts();
      setAlerts(rows.map(mapAlert));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load alerts.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAlerts();
  }, []);

  const filteredAlerts = useMemo(() => alerts.filter((alert) => {
    const matchesTab = activeTab === 'all' || alert.status === activeTab;
    const matchesSeverity = severityFilter === 'all' || alert.severity === severityFilter;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [
      alert.title, alert.description, alert.zone, alert.cameraId || '',
      alert.assignee || '', alert.operator_task || '',
    ].some((value) => value.toLowerCase().includes(term));
    return matchesTab && matchesSeverity && matchesSearch;
  }), [activeTab, alerts, search, severityFilter]);

  const counts = useMemo(() => ({
    open: alerts.filter((alert) => alert.status === 'pending').length,
    assigned: alerts.filter((alert) => Boolean(alert.assignee) && alert.status !== 'resolved').length,
    high: alerts.filter((alert) => alert.severity === 'high' && alert.status !== 'resolved').length,
    resolved: alerts.filter((alert) => alert.status === 'resolved').length,
  }), [alerts]);

  const getDraft = (alert: AlertItem) => drafts[alert.id] || {
    assignee: alert.assignee || '',
    task: alert.operator_task || '',
  };

  const updateStatus = async (alert: AlertItem, status: AlertItem['status']) => {
    setSavingId(alert.id);
    setError('');
    try {
      const updated = await updateAlertStatus(alert.id, status);
      setAlerts((current) => current.map((item) => item.id === alert.id ? mapAlert(updated) : item));
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not update alert status.');
    } finally {
      setSavingId('');
    }
  };

  const saveAssignment = async (alert: AlertItem) => {
    const draft = getDraft(alert);
    setSavingId(alert.id);
    setError('');
    try {
      const updated = await updateAlertAssignment(alert.id, {
        assignee: draft.assignee.trim() || null,
        operator_task: draft.task.trim() || null,
      });
      setAlerts((current) => current.map((item) => item.id === alert.id ? mapAlert(updated) : item));
      setDrafts((current) => {
        const next = { ...current };
        delete next[alert.id];
        return next;
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the operator task.');
    } finally {
      setSavingId('');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Alerts & Response"
        subtitle="Review incidents, assign an operator, and record the action required."
        badge={<Badge variant="danger" size="md">{counts.open} open</Badge>}
        tagline="Field Operations"
      />

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
          <button onClick={() => void loadAlerts()} className="ml-3 font-semibold underline">Retry</button>
        </div>
      )}

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <StatCard title="Open" value={counts.open} subtitle="Needs action" icon={AlertTriangle} iconBgColor="bg-rose-50" iconColor="text-rose-700" />
        <StatCard title="Assigned" value={counts.assigned} subtitle="Operator tasks in progress" icon={UserRound} iconBgColor="bg-sky-50" iconColor="text-sky-700" />
        <StatCard title="High priority" value={counts.high} subtitle="Unresolved incidents" icon={ShieldAlert} iconBgColor="bg-amber-50" iconColor="text-amber-700" />
        <StatCard title="Resolved" value={counts.resolved} subtitle="Closed incidents" icon={CheckCircle2} iconBgColor="bg-emerald-50" iconColor="text-emerald-700" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-stone-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1 rounded-xl bg-stone-100 p-1">
            {([
              ['all', 'All alerts'],
              ['pending', 'Open'],
              ['acknowledged', 'In progress'],
              ['resolved', 'Resolved'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  activeTab === key ? 'bg-white text-emerald-900 shadow-sm' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {label}
                <span className="ml-1.5 text-stone-400">
                  {key === 'all' ? alerts.length : alerts.filter((alert) => alert.status === key).length}
                </span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <label className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search alerts or operators"
                className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-600 sm:w-64"
              />
            </label>
            <select
              value={severityFilter}
              onChange={(event) => setSeverityFilter(event.target.value)}
              className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700"
              aria-label="Filter by severity"
            >
              <option value="all">All priorities</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
          </div>
        </div>

        <div className="divide-y divide-stone-100">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-12 text-sm text-stone-500">
              <LoaderCircle className="h-4 w-4 animate-spin" /> Loading alerts…
            </div>
          ) : filteredAlerts.length === 0 ? (
            <div className="p-12 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <h2 className="mt-3 text-sm font-semibold text-stone-800">No alerts match this view</h2>
              <p className="mt-1 text-xs text-stone-500">Try another status or search term.</p>
            </div>
          ) : filteredAlerts.map((alert) => {
            const draft = getDraft(alert);
            const imageUrl = evidenceImage(alert.evidence);
            return (
              <article key={alert.id} className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_360px] xl:p-5">
                <div className="flex min-w-0 gap-4">
                  {imageUrl ? (
                    <a href={imageUrl} target="_blank" rel="noreferrer" className="hidden h-28 w-40 shrink-0 overflow-hidden rounded-xl bg-stone-100 sm:block">
                      <img src={imageUrl} alt="Detection evidence" className="h-full w-full object-cover" />
                    </a>
                  ) : (
                    <div className="hidden h-28 w-40 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 sm:flex">
                      <AlertTriangle className="h-8 w-8" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={alert.severity === 'high' ? 'danger' : alert.severity === 'medium' ? 'warning' : 'info'} size="sm">
                        {alert.severity} priority
                      </Badge>
                      <span className="rounded-md bg-stone-100 px-2 py-1 font-mono text-[11px] text-stone-600">{alert.zone}</span>
                      {alert.cameraId && <span className="rounded-md bg-emerald-50 px-2 py-1 font-mono text-[11px] text-emerald-800">{alert.cameraId}</span>}
                      <span className="flex items-center gap-1 text-[11px] text-stone-400">
                        <Clock3 className="h-3 w-3" /> {alert.timestamp}
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-semibold text-stone-900">{alert.title}</h2>
                    <p className="mt-1 text-sm leading-6 text-stone-600">{alert.description}</p>
                    {alert.evidence && <p className="mt-2 text-xs text-stone-400">Evidence: {alert.evidence}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-medium text-stone-500">Status</span>
                      <Badge variant={alert.status === 'resolved' ? 'success' : alert.status === 'acknowledged' ? 'info' : 'warning'} size="sm">
                        {alert.status === 'acknowledged' ? 'In progress' : alert.status}
                      </Badge>
                      {alert.assignee && <span className="text-stone-600">Assigned to <strong>{alert.assignee}</strong></span>}
                    </div>
                    {alert.operator_task && (
                      <div className="mt-3 rounded-lg border border-sky-100 bg-sky-50/60 p-3 text-sm text-sky-950">
                        <div className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-sky-800">
                          <ClipboardList className="h-3.5 w-3.5" /> Operator task
                        </div>
                        {alert.operator_task}
                      </div>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3">
                  <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-stone-800">
                    <ClipboardList className="h-4 w-4 text-emerald-700" />
                    Assignment & next action
                  </div>
                  <label className="mb-2 block text-[11px] font-medium text-stone-500">
                    Assign operator
                    <input
                      value={draft.assignee}
                      onChange={(event) => setDrafts((current) => ({
                        ...current, [alert.id]: { ...draft, assignee: event.target.value },
                      }))}
                      placeholder="Operator name"
                      maxLength={100}
                      className="mt-1 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-600"
                    />
                  </label>
                  <label className="mb-3 block text-[11px] font-medium text-stone-500">
                    Task / instructions
                    <textarea
                      value={draft.task}
                      onChange={(event) => setDrafts((current) => ({
                        ...current, [alert.id]: { ...draft, task: event.target.value },
                      }))}
                      placeholder="Describe the action required for the field team"
                      maxLength={2000}
                      rows={3}
                      className="mt-1 w-full resize-y rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none focus:border-emerald-600"
                    />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => void saveAssignment(alert)}
                      disabled={savingId === alert.id}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      {savingId === alert.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                      Save task
                    </button>
                    {alert.status === 'pending' && (
                      <button
                        onClick={() => void updateStatus(alert, 'acknowledged')}
                        disabled={savingId === alert.id}
                        className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-60"
                      >
                        Start work
                      </button>
                    )}
                    {alert.status !== 'resolved' && (
                      <button
                        onClick={() => void updateStatus(alert, 'resolved')}
                        disabled={savingId === alert.id}
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                      >
                        Mark resolved
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
