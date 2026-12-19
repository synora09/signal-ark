import { useState } from 'react';
import {
  NEED_TYPE_LABELS,
  type SosRequest,
  type SosStatus,
} from '../types/sos';
import { MapPinIcon, RefreshCwIcon, UsersIcon } from './Icons';

const VITE_RESPONDER_SMS =
  import.meta.env.VITE_RESPONDER_SMS?.trim() || '+15550199';

function buildSmsBody(item: SosRequest): string {
  const shortId = item.id.slice(0, 8);
  const coords =
    item.lat !== null && item.lng !== null
      ? `${item.lat.toFixed(5)},${item.lng.toFixed(5)}`
      : 'no-gps';
  return `SIGNAL ARK SOS | ${shortId} | ${item.need_type} | ${item.people_count} people | ${coords} | ${item.note}`;
}

function buildSmsHref(body: string): string {
  return `sms:${VITE_RESPONDER_SMS}?body=${encodeURIComponent(body)}`;
}

interface MySosListProps {
  items: SosRequest[];
  effectiveOnline: boolean;
  isSyncing: boolean;
  syncError?: string | null;
  onSyncNow: () => void;
}

const STATUS_BADGE: Record<
  SosStatus,
  { label: string; classes: string }
> = {
  queued: {
    label: 'queued',
    classes: 'bg-amber-500/20 text-amber-300 ring-amber-500/40',
  },
  sent: {
    label: 'sent',
    classes: 'bg-sky-500/20 text-sky-300 ring-sky-500/40',
  },
  acknowledged: {
    label: 'acknowledged',
    classes: 'bg-violet-500/20 text-violet-300 ring-violet-500/40',
  },
  resolved: {
    label: 'resolved',
    classes: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40',
  },
};

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Displays SOS requests stored locally on this device along with their sync status.
 */
export function MySosList({
  items,
  effectiveOnline,
  isSyncing,
  syncError,
  onSyncNow,
}: MySosListProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const queuedCount = items.filter((item) => item.status === 'queued').length;
  const firstItemError = items.find(
    (item) => item.status === 'queued' && item.last_error,
  )?.last_error;
  const displayError = syncError || firstItemError || null;

  const handleCopySosText = async (id: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const el = document.createElement('textarea');
        el.value = text;
        el.setAttribute('readonly', '');
        el.style.position = 'absolute';
        el.style.left = '-9999px';
        document.body.appendChild(el);
        el.select();
        document.execCommand('copy');
        document.body.removeChild(el);
      }
      setCopiedId(id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === id ? null : current));
      }, 2500);
    } catch {
      // Ignore clipboard failures on restricted contexts
    }
  };

  return (
    <section
      aria-label="My SOS requests"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-100">
            My SOS requests ({items.length})
          </h3>
          <p className="text-xs text-slate-400">
            Saved on this device in IndexedDB so reports survive refreshes and blackouts.
          </p>
        </div>

        {(queuedCount > 0 || displayError) && (
          <div className="flex flex-wrap items-center gap-2.5">
            {displayError && (
              <span
                role="alert"
                className="max-w-md rounded-lg border border-rose-500/40 bg-rose-950/50 px-2.5 py-1 text-xs font-medium text-rose-200"
              >
                Sync error: {displayError}
              </span>
            )}
            {queuedCount > 0 && (
              <button
                type="button"
                onClick={onSyncNow}
                disabled={!effectiveOnline || isSyncing}
                className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCwIcon
                  className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>
                  {isSyncing
                    ? 'Syncing…'
                    : effectiveOnline
                      ? `Sync ${queuedCount} queued`
                      : `Waiting for signal (${queuedCount})`}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-5 text-center">
          <p className="text-sm font-medium text-slate-300">
            No SOS requests submitted from this device yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tap <span className="text-rose-300">Send SOS</span> above to submit a
            report — it works even when offline or during a simulated outage.
          </p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <li
                key={item.id}
                className="rounded-xl border border-slate-800 bg-slate-950/80 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-slate-100">
                      {NEED_TYPE_LABELS[item.need_type]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                      <UsersIcon className="h-3.5 w-3.5 text-slate-400" />
                      {item.people_count}{' '}
                      {item.people_count === 1 ? 'person' : 'people'}
                    </span>
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ring-1 ${badge.classes}`}
                  >
                    {badge.label}
                  </span>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                  {item.note}
                </p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="inline-flex items-center gap-1">
                    <MapPinIcon className="h-3.5 w-3.5 text-slate-500" />
                    {item.lat !== null && item.lng !== null
                      ? `${item.lat.toFixed(4)}, ${item.lng.toFixed(4)}`
                      : 'No GPS coordinates'}
                  </span>
                  <span>
                    Created {formatTime(item.created_at_client)}
                    {item.synced_at ? ` • Synced ${formatTime(item.synced_at)}` : ''}
                  </span>
                </div>

                {item.status === 'queued' && (
                  <div className="mt-3 border-t border-slate-800/80 pt-3">
                    {(() => {
                      const smsBody = buildSmsBody(item);
                      const smsHref = buildSmsHref(smsBody);
                      const isCopied = copiedId === item.id;
                      return (
                        <>
                          <div className="flex flex-wrap items-center gap-2">
                            <a
                              href={smsHref}
                              className="inline-flex min-h-[38px] items-center justify-center rounded-lg border border-amber-500/45 bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/25"
                            >
                              Send via SMS
                            </a>
                            <button
                              type="button"
                              onClick={() => void handleCopySosText(item.id, smsBody)}
                              className="inline-flex min-h-[38px] cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                            >
                              {isCopied ? 'Copied!' : 'Copy SOS text'}
                            </button>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-400">
                            No internet? Send by text message instead.
                          </p>
                        </>
                      );
                    })()}
                  </div>
                )}

                {item.status === 'queued' && item.last_error && (
                  <p className="mt-2 text-xs text-amber-300/90">
                    Waiting to retry sync ({item.last_error})
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
