import { RadioIcon, WifiOffIcon } from './Icons';

export type AppRoute = '/' | '/responder';

interface StatusBarProps {
  route: AppRoute;
  effectiveOnline: boolean;
  browserOnline: boolean;
  simulatedOutage: boolean;
  queuedCount: number;
  onToggleOutage: () => void;
  onNavigate: (nextRoute: AppRoute) => void;
}

/**
 * Persistent top status bar displaying live connectivity ("Online" or "Offline (N queued)"),
 * navigation between citizen view (/) and Responder Dashboard (/responder),
 * the Simulate Outage toggle button, and an explanatory banner during outages.
 */
export function StatusBar({
  route,
  effectiveOnline,
  browserOnline,
  simulatedOutage,
  queuedCount,
  onToggleOutage,
  onNavigate,
}: StatusBarProps) {
  const statusLabel = effectiveOnline
    ? 'Online'
    : `Offline (${queuedCount} queued)`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* App brand + route switch */}
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <RadioIcon className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-100 sm:text-lg">
                Signal Ark
              </h1>
              <p className="text-xs text-slate-400">Offline-First Emergency PWA</p>
            </div>
          </button>

          <nav
            aria-label="Primary navigation"
            className="flex items-center rounded-xl border border-slate-800 bg-slate-900 p-1"
          >
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className={`min-h-[34px] cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition sm:text-sm ${
                route === '/'
                  ? 'bg-slate-800 text-slate-100 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Citizen App
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/responder')}
              className={`min-h-[34px] cursor-pointer rounded-lg px-3 py-1 text-xs font-semibold transition sm:text-sm ${
                route === '/responder'
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Responder
            </button>
          </nav>
        </div>

        {/* Status pill + Simulate Outage toggle */}
        <div className="flex items-center gap-2.5">
          <div
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 sm:text-sm ${
              effectiveOnline
                ? 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/35'
                : 'bg-amber-500/15 text-amber-300 ring-amber-500/40'
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                effectiveOnline
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                  : 'animate-pulse bg-amber-400'
              }`}
              aria-hidden="true"
            />
            <span>{statusLabel}</span>
          </div>

          <button
            type="button"
            onClick={onToggleOutage}
            aria-pressed={simulatedOutage}
            className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 sm:text-sm ${
              simulatedOutage
                ? 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/25 hover:bg-amber-400'
                : 'bg-slate-800 text-slate-100 ring-1 ring-slate-700 hover:bg-slate-700'
            }`}
          >
            <WifiOffIcon className="h-4 w-4 shrink-0" />
            <span>{simulatedOutage ? 'Outage: ON' : 'Simulate Outage'}</span>
          </button>
        </div>
      </div>

      {/* Explanatory banner whenever Simulated Outage or real offline mode is active */}
      {simulatedOutage && (
        <div
          role="alert"
          className="border-t border-amber-500/30 bg-amber-500/15 px-4 py-2.5 text-amber-100"
        >
          <div className="mx-auto flex max-w-5xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed sm:text-sm">
              <strong className="font-semibold text-amber-300">
                Outage Simulation Active:
              </strong>{' '}
              The app is forced into offline mode and background sync is paused even if your internet works. Reports & check-ins queue locally until you restore signal.
            </p>
            <button
              type="button"
              onClick={onToggleOutage}
              className="w-fit shrink-0 cursor-pointer rounded-lg bg-amber-400/20 px-3 py-1.5 text-xs font-semibold text-amber-200 ring-1 ring-amber-400/40 transition hover:bg-amber-400/30"
            >
              Restore Signal
            </button>
          </div>
        </div>
      )}

      {!simulatedOutage && !browserOnline && (
        <div
          role="alert"
          className="border-t border-rose-500/30 bg-rose-500/15 px-4 py-2.5 text-rose-100"
        >
          <div className="mx-auto max-w-5xl">
            <p className="text-xs leading-relaxed sm:text-sm">
              <strong className="font-semibold text-rose-300">
                No Network Detected:
              </strong>{' '}
              Signal Ark is running offline from cached storage. Actions you submit will queue locally and sync automatically when connectivity returns.
            </p>
          </div>
        </div>
      )}
    </header>
  );
}
