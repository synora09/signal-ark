import {
  TRUST_LEVEL_LABELS,
  type Bulletin,
  type BulletinConflict,
  type TrustLevel,
} from '../types/bulletin';
import { AlertTriangleIcon, NewspaperIcon, SparklesIcon } from './Icons';

interface BulletinsSectionProps {
  bulletins: Bulletin[];
  conflicts: BulletinConflict[];
  isLoading: boolean;
  isInjecting: boolean;
  onInjectConflict: () => void;
  onClose?: () => void;
}

const TRUST_BADGE_CLASSES: Record<TrustLevel, string> = {
  official: 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40',
  verified: 'bg-sky-500/20 text-sky-300 ring-sky-500/40',
  unverified: 'bg-amber-500/15 text-amber-300 ring-amber-500/35',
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
 * Displays verified emergency bulletins sorted by trust then recency,
 * rule-based "Conflict detected" cards, and a live "Inject conflicting alert" demo button.
 */
export function BulletinsSection({
  bulletins,
  conflicts,
  isLoading,
  isInjecting,
  onInjectConflict,
  onClose,
}: BulletinsSectionProps) {
  return (
    <section
      aria-label="Verified emergency bulletins"
      className="space-y-5 rounded-2xl border border-sky-500/35 bg-slate-900/80 p-5 shadow-xl sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-500/30">
            <NewspaperIcon className="h-3.5 w-3.5" />
            Verified Bulletins & Conflict Check
          </span>
          <h3 className="mt-2 text-xl font-bold text-slate-50">
            Emergency Bulletins ({bulletins.length})
          </h3>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Sorted automatically by trust authority (Official &gt; Verified &gt;
            Unverified), then most recent.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onInjectConflict}
            disabled={isInjecting}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 shadow-sm transition hover:bg-amber-400 disabled:opacity-60 sm:text-sm"
          >
            <SparklesIcon className="h-4 w-4" />
            <span>
              {isInjecting ? 'Injecting…' : 'Inject conflicting alert'}
            </span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] cursor-pointer rounded-xl border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Conflict detection cards */}
      {conflicts.length > 0 && (
        <div className="space-y-3" aria-label="Detected alert conflicts">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <AlertTriangleIcon className="h-4 w-4 shrink-0" />
            <span>
              {conflicts.length}{' '}
              {conflicts.length === 1 ? 'Conflict Detected' : 'Conflicts Detected'}
            </span>
          </div>

          {conflicts.map((conflict) => (
            <article
              key={conflict.id}
              className="rounded-2xl border border-amber-500/50 bg-amber-950/25 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-300 ring-1 ring-amber-500/40">
                  <AlertTriangleIcon className="h-3.5 w-3.5" />
                  Conflict detected
                </span>
                <span className="text-xs font-medium text-slate-300">
                  Area: <strong className="text-slate-100">{conflict.area}</strong> •
                  Topic:{' '}
                  <strong className="text-slate-100">
                    {conflict.topic.replace(/_/g, ' ')}
                  </strong>
                </span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {[conflict.first, conflict.second].map((side) => {
                  const isRecommended = side.id === conflict.recommended.id;
                  return (
                    <div
                      key={side.id}
                      className={`rounded-xl border p-3.5 ${
                        isRecommended
                          ? 'border-emerald-500/50 bg-emerald-950/25'
                          : 'border-slate-800 bg-slate-950/75 opacity-90'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ring-1 ${TRUST_BADGE_CLASSES[side.trust_level]}`}
                        >
                          {TRUST_LEVEL_LABELS[side.trust_level]}
                        </span>
                        {isRecommended && (
                          <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-500/40">
                            Recommended
                          </span>
                        )}
                      </div>
                      <h4 className="mt-2 text-sm font-bold text-slate-100">
                        {side.title}
                      </h4>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {side.body}
                      </p>
                      <p className="mt-2 text-[11px] text-slate-400">
                        Source: <strong className="text-slate-200">{side.source}</strong>{' '}
                        • {formatTime(side.created_at)}
                      </p>
                    </div>
                  );
                })}
              </div>

              <p className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-200 sm:text-sm">
                <strong className="font-bold">Guidance:</strong> {conflict.reason}
              </p>
            </article>
          ))}
        </div>
      )}

      {/* Full sorted bulletin feed */}
      {isLoading && bulletins.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-sm text-slate-400">
          Loading verified bulletins…
        </div>
      ) : bulletins.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-6 text-center">
          <p className="text-sm font-medium text-slate-300">
            No bulletins available yet.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Click &ldquo;Load demo scenario&rdquo; or &ldquo;Inject conflicting
            alert&rdquo; to populate sample updates.
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {bulletins.map((b) => (
            <li
              key={b.id}
              className="rounded-xl border border-slate-800 bg-slate-950/80 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase tracking-wide ring-1 ${TRUST_BADGE_CLASSES[b.trust_level]}`}
                  >
                    {TRUST_LEVEL_LABELS[b.trust_level]}
                  </span>
                  <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                    {b.area}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    #{b.topic.replace(/_/g, ' ')}
                  </span>
                </div>
                <span className="text-xs text-slate-400">
                  {formatTime(b.created_at)}
                </span>
              </div>

              <h4 className="mt-2.5 text-base font-bold text-slate-100">
                {b.title}
              </h4>
              <p className="mt-1 text-sm leading-relaxed text-slate-300">
                {b.body}
              </p>
              <p className="mt-2.5 text-xs text-slate-400">
                Source: <span className="font-semibold text-slate-200">{b.source}</span>
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
