import { SparklesIcon, XIcon } from './Icons';

interface OnboardingGuideProps {
  onDismiss: () => void;
  onJumpToBulletins: () => void;
  onToggleOutage: () => void;
  simulatedOutage: boolean;
}

/**
 * Dismissible 3-step first-visit guide explaining Signal Ark for judges & new users,
 * highlighting "Simulate Outage" and "Inject conflicting alert".
 */
export function OnboardingGuide({
  onDismiss,
  onJumpToBulletins,
  onToggleOutage,
  simulatedOutage,
}: OnboardingGuideProps) {
  return (
    <section
      aria-label="Quick start guide"
      className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-amber-950/40 via-slate-900 to-slate-900 p-5 shadow-lg"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40">
            <SparklesIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-50 sm:text-lg">
              Welcome to Signal Ark — 3-Step Judge & Demo Guide
            </h2>
            <p className="text-xs text-slate-400">
              Flood demo scenario loaded automatically so you can explore right away.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss guide"
          className="inline-flex min-h-[34px] cursor-pointer items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-xs font-semibold text-slate-300 transition hover:bg-slate-700 hover:text-white"
        >
          <XIcon className="h-3.5 w-3.5" />
          <span>Dismiss</span>
        </button>
      </div>

      <ol className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <li className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5">
          <span className="text-xs font-bold uppercase tracking-wide text-amber-300">
            Step 1 • Test Blackout Mode
          </span>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            Click <strong className="text-amber-200">Simulate Outage</strong> in the top
            header, then submit an SOS or check-in. It queues locally in IndexedDB and
            auto-syncs when you restore signal.
          </p>
          <button
            type="button"
            onClick={onToggleOutage}
            className="mt-2.5 cursor-pointer rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-200 ring-1 ring-amber-500/35 transition hover:bg-amber-500/25"
          >
            {simulatedOutage ? 'Turn Off Outage' : 'Try Simulate Outage'}
          </button>
        </li>

        <li className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5">
          <span className="text-xs font-bold uppercase tracking-wide text-sky-300">
            Step 2 • Verify Conflicts
          </span>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            Open <strong className="text-sky-200">Check Bulletins</strong> to see trust
            rankings and click{' '}
            <strong className="text-sky-200">Inject conflicting alert</strong> to see
            live contradiction detection.
          </p>
          <button
            type="button"
            onClick={onJumpToBulletins}
            className="mt-2.5 cursor-pointer rounded-lg bg-sky-500/15 px-2.5 py-1 text-xs font-semibold text-sky-200 ring-1 ring-sky-500/35 transition hover:bg-sky-500/25"
          >
            Open Bulletins
          </button>
        </li>

        <li className="rounded-xl border border-slate-800 bg-slate-950/75 p-3.5">
          <span className="text-xs font-bold uppercase tracking-wide text-emerald-300">
            Step 3 • Responder Dispatch
          </span>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">
            Switch to <strong className="text-emerald-200">Responder</strong> in the top
            bar to see priority-ranked SOS requests, the live map,{' '}
            <em>delayed by outage</em> tags, and Acknowledge / Resolve controls.
          </p>
        </li>
      </ol>
    </section>
  );
}
