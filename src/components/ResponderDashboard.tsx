import { isDelayedByOutage } from '../lib/sosSync';
import {
  NEED_TYPE_LABELS,
  type NeedType,
  type SosRequest,
  type SosStatus,
} from '../types/sos';
import {
  ArrowLeftIcon,
  ClockIcon,
  MapPinIcon,
  RefreshCwIcon,
  UsersIcon,
} from './Icons';
import { ResponderMap } from './ResponderMap';

interface ResponderDashboardProps {
  items: SosRequest[];
  effectiveOnline: boolean;
  isLoading: boolean;
  updatingId: string | null;
  onRefresh: () => void;
  onUpdateStatus: (id: string, nextStatus: 'acknowledged' | 'resolved') => void;
  onBackHome: () => void;
}

const NEED_BADGE: Record<NeedType, string> = {
  medical: 'bg-rose-500/20 text-rose-200 ring-rose-500/40',
  rescue: 'bg-orange-500/20 text-orange-200 ring-orange-500/40',
  shelter: 'bg-sky-500/20 text-sky-200 ring-sky-500/40',
  food_water: 'bg-amber-500/20 text-amber-200 ring-amber-500/40',
};

const STATUS_BADGE: Record<SosStatus, string> = {
  queued: 'bg-amber-500/20 text-amber-300 ring-amber-500/40',
  sent: 'bg-sky-500/20 text-sky-300 ring-sky-500/40',
  acknowledged: 'bg-violet-500/20 text-violet-300 ring-violet-500/40',
  resolved: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40',
};

function formatWaitTime(createdIso: string): string {
  const createdMs = Date.parse(createdIso);
  if (!Number.isFinite(createdMs)) return 'unknown wait';
  const diffMin = Math.max(0, Math.round((Date.now() - createdMs) / 60_000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m waiting`;
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  return `${hrs}h ${mins}m waiting`;
}

/**
 * Responder Dispatch Dashboard (/responder, no login required):
 * Displays Leaflet/OpenStreetMap view + priority-ranked SOS queue
 * (medical > rescue > shelter > food_water, then people_count, then waiting time).
 */
export function ResponderDashboard({
  items,
  effectiveOnline,
  isLoading,
  updatingId,
  onRefresh,
  onUpdateStatus,
  onBackHome,
}: ResponderDashboardProps) {
  const activeCount = items.filter((i) => i.status !== 'resolved').length;
  const criticalCount = items.filter(
    (i) =>
      i.status !== 'resolved' &&
      (i.need_type === 'medical' || i.need_type === 'rescue'),
  ).length;
  const delayedCount = items.filter((i) => isDelayedByOutage(i)).length;
  const resolvedCount = items.filter((i) => i.status === 'resolved').length;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <button
              type="button"
              onClick={onBackHome}
              className="mb-2 inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
            >
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              Back to Citizen App
            </button>
            <h2 className="text-2xl font-bold text-slate-50">
              Responder Dispatch Dashboard
            </h2>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Ranked by priority: Medical &gt; Rescue &gt; Shelter &gt; Food/Water,
              then number of people, then longest wait time.
            </p>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 disabled:opacity-60 sm:text-sm"
          >
            <RefreshCwIcon
              className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`}
            />
            <span>{isLoading ? 'Refreshing…' : 'Refresh Queue'}</span>
          </button>
        </div>

        {/* Summary metrics */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-3">
            <div className="text-xs text-slate-400">Active SOS</div>
            <div className="mt-1 text-2xl font-bold text-slate-50">
              {activeCount}
            </div>
          </div>
          <div className="rounded-xl border border-rose-500/30 bg-rose-950/25 p-3">
            <div className="text-xs text-rose-300">Medical / Rescue</div>
            <div className="mt-1 text-2xl font-bold text-rose-200">
              {criticalCount}
            </div>
          </div>
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-3">
            <div className="text-xs text-amber-300">Delayed by Outage</div>
            <div className="mt-1 text-2xl font-bold text-amber-200">
              {delayedCount}
            </div>
          </div>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-3">
            <div className="text-xs text-emerald-300">Resolved</div>
            <div className="mt-1 text-2xl font-bold text-emerald-200">
              {resolvedCount}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Map */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <h3 className="mb-3 text-base font-bold text-slate-100">
          Live SOS Map (OpenStreetMap)
        </h3>
        <ResponderMap items={items} effectiveOnline={effectiveOnline} />
      </section>

      {/* Priority-ranked SOS list */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
        <h3 className="text-base font-bold text-slate-100">
          Priority SOS Queue ({items.length})
        </h3>

        {items.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-6 text-center">
            <p className="text-sm font-medium text-slate-300">
              No SOS requests in the queue yet.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Submit an SOS from the Citizen App or load the demo scenario to
              populate dispatch requests.
            </p>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {items.map((item, idx) => {
              const delayed = isDelayedByOutage(item);
              const isBusy = updatingId === item.id;

              return (
                <li
                  key={item.id}
                  className={`rounded-xl border p-4 ${
                    item.status === 'resolved'
                      ? 'border-slate-800/80 bg-slate-950/50 opacity-75'
                      : 'border-slate-800 bg-slate-950/90'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-300">
                        #{idx + 1}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ring-1 ${NEED_BADGE[item.need_type]}`}
                      >
                        {NEED_TYPE_LABELS[item.need_type]}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-200">
                        <UsersIcon className="h-3.5 w-3.5 text-slate-400" />
                        {item.people_count}{' '}
                        {item.people_count === 1 ? 'person' : 'people'}
                      </span>
                      {delayed && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-300 ring-1 ring-amber-500/40">
                          <ClockIcon className="h-3 w-3" />
                          delayed by outage
                        </span>
                      )}
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ring-1 ${STATUS_BADGE[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </div>

                  <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                    {item.note}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <MapPinIcon className="h-3.5 w-3.5 text-slate-500" />
                        {item.lat !== null && item.lng !== null
                          ? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`
                          : 'Manual / no GPS'}
                      </span>
                      <span>{formatWaitTime(item.created_at_client)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          isBusy ||
                          item.status === 'acknowledged' ||
                          item.status === 'resolved'
                        }
                        onClick={() => onUpdateStatus(item.id, 'acknowledged')}
                        className="min-h-[36px] cursor-pointer rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-xs font-semibold text-violet-200 transition hover:bg-violet-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Acknowledge
                      </button>
                      <button
                        type="button"
                        disabled={isBusy || item.status === 'resolved'}
                        onClick={() => onUpdateStatus(item.id, 'resolved')}
                        className="min-h-[36px] cursor-pointer rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Resolve
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
