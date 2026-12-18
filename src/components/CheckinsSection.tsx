import { useMemo, useState, type FormEvent } from 'react';
import type { Checkin, CheckinStatus } from '../types/checkin';
import { CheckCircleIcon, SearchIcon, ShieldCheckIcon } from './Icons';

interface CheckinsSectionProps {
  checkins: Checkin[];
  effectiveOnline: boolean;
  isSubmitting: boolean;
  onSubmitCheckin: (values: {
    name: string;
    status: CheckinStatus;
    note: string;
  }) => Promise<void>;
  onClose?: () => void;
}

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
 * Community safety check-ins: submit "I'm safe" / "Need help" (queues offline)
 * and search by name to see a person's latest check-in.
 */
export function CheckinsSection({
  checkins,
  effectiveOnline,
  isSubmitting,
  onSubmitCheckin,
  onClose,
}: CheckinsSectionProps) {
  const [name, setName] = useState('');
  const [status, setStatus] = useState<CheckinStatus>('safe');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setFormError('Please enter your name so family and neighbors can find you.');
      return;
    }

    await onSubmitCheckin({
      name: trimmed,
      status,
      note:
        note.trim() ||
        (status === 'safe' ? 'Checked in as safe.' : 'Needs assistance.'),
    });

    setName('');
    setNote('');
  };

  const trimmedQuery = searchQuery.trim().toLowerCase();

  // Compute each person's latest check-in matching the search query
  const matchingCheckins = useMemo(() => {
    const sorted = [...checkins].sort((a, b) =>
      b.created_at_client.localeCompare(a.created_at_client),
    );
    if (!trimmedQuery) return sorted;
    return sorted.filter((c) => c.name.toLowerCase().includes(trimmedQuery));
  }, [checkins, trimmedQuery]);

  const latestMatch = trimmedQuery ? matchingCheckins[0] ?? null : null;

  return (
    <section
      aria-label="Community safety check-ins"
      className="space-y-5 rounded-2xl border border-emerald-500/35 bg-slate-900/80 p-5 shadow-xl sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/30">
            <ShieldCheckIcon className="h-3.5 w-3.5" />
            Community Safety Check-Ins
          </span>
          <h3 className="mt-2 text-xl font-bold text-slate-50">
            Share Status or Search Loved Ones
          </h3>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            {effectiveOnline
              ? 'Check-ins save to your device and sync right away.'
              : 'Offline mode: check-ins queue locally and sync automatically when signal returns.'}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] cursor-pointer rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800"
          >
            Close
          </button>
        )}
      </div>

      {/* Check-in submission form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-800 bg-slate-950/75 p-4"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="checkin-name"
              className="block text-sm font-semibold text-slate-200"
            >
              Your full name
            </label>
            <input
              id="checkin-name"
              type="text"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Priya Nair"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-sm font-semibold text-slate-200">
              Current status
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setStatus('safe')}
                aria-pressed={status === 'safe'}
                className={`min-h-[44px] cursor-pointer rounded-xl border px-3 text-sm font-bold transition ${
                  status === 'safe'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                I&apos;m safe
              </button>
              <button
                type="button"
                onClick={() => setStatus('need_help')}
                aria-pressed={status === 'need_help'}
                className={`min-h-[44px] cursor-pointer rounded-xl border px-3 text-sm font-bold transition ${
                  status === 'need_help'
                    ? 'border-rose-400 bg-rose-500/20 text-rose-200 ring-1 ring-rose-400/50'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                }`}
              >
                Need help
              </button>
            </div>
          </div>
        </div>

        <div className="mt-3.5">
          <label
            htmlFor="checkin-note"
            className="block text-xs font-medium text-slate-400"
          >
            Short location or message (optional)
          </label>
          <input
            id="checkin-note"
            type="text"
            maxLength={180}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. Safe at East Relief Shelter, battery low."
            className="mt-1 h-10 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        {formError && (
          <p role="alert" className="mt-3 text-xs font-medium text-rose-300">
            {formError}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-4 min-h-[46px] w-full cursor-pointer rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-500 disabled:opacity-60 sm:w-auto"
        >
          {isSubmitting
            ? 'Saving check-in…'
            : effectiveOnline
              ? 'Post Check-In'
              : 'Queue Check-In Offline'}
        </button>
      </form>

      {/* Search box */}
      <div>
        <label
          htmlFor="checkin-search"
          className="block text-sm font-semibold text-slate-200"
        >
          Search someone&apos;s latest check-in
        </label>
        <div className="relative mt-2">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="checkin-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Type a name (e.g. Aarav, Rohan, Priya)…"
            className="h-11 w-full rounded-xl border border-slate-700 bg-slate-950 pr-4 pl-10 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
        </div>

        {/* Highlight latest check-in when searching */}
        {trimmedQuery && (
          <div className="mt-3">
            {latestMatch ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/25 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-emerald-300">
                    <CheckCircleIcon className="h-4 w-4" />
                    Latest check-in match
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ring-1 ${
                      latestMatch.status === 'safe'
                        ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40'
                        : 'bg-rose-500/20 text-rose-300 ring-rose-500/40'
                    }`}
                  >
                    {latestMatch.status === 'safe' ? "I'm safe" : 'Need help'}
                  </span>
                </div>
                <p className="mt-2 text-base font-bold text-slate-50">
                  {latestMatch.name}
                </p>
                <p className="mt-0.5 text-sm text-slate-300">{latestMatch.note}</p>
                <p className="mt-2 text-xs text-slate-400">
                  Updated {formatTime(latestMatch.created_at_client)}
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-4 text-sm text-slate-400">
                No check-ins found matching &ldquo;{searchQuery.trim()}&rdquo;.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recent check-ins list */}
      <div>
        <h4 className="text-sm font-bold text-slate-200">
          Recent check-ins ({matchingCheckins.length})
        </h4>
        {matchingCheckins.length === 0 ? (
          <div className="mt-2 rounded-xl border border-dashed border-slate-800 bg-slate-950/50 p-5 text-center text-sm text-slate-400">
            No community check-ins recorded yet.
          </div>
        ) : (
          <ul className="mt-2.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {matchingCheckins.map((item) => {
              const isQueued = item.sync_state === 'queued';
              return (
                <li
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-slate-950/80 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-100">
                      {item.name}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {isQueued && (
                        <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300 ring-1 ring-amber-500/40">
                          queued
                        </span>
                      )}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold uppercase ring-1 ${
                          item.status === 'safe'
                            ? 'bg-emerald-500/20 text-emerald-300 ring-emerald-500/40'
                            : 'bg-rose-500/20 text-rose-300 ring-rose-500/40'
                        }`}
                      >
                        {item.status === 'safe' ? 'Safe' : 'Need help'}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    {item.note}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    {formatTime(item.created_at_client)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
