import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { ActionCard } from './components/ActionCard';
import {
  AlertTriangleIcon,
  NewspaperIcon,
  ShieldCheckIcon,
} from './components/Icons';
import { StatusBar } from './components/StatusBar';
import { Toast } from './components/Toast';
import { useNetworkStatus } from './hooks/useNetworkStatus';
import type { ToastMessage } from './types/network';

type HomeAction = 'sos' | 'bulletins' | 'safe';

const ACTION_PREVIEW: Record<
  HomeAction,
  { title: string; summary: string }
> = {
  sos: {
    title: 'Send SOS',
    summary:
      'SOS reporting form and offline IndexedDB queue will be wired in the next phase.',
  },
  bulletins: {
    title: 'Check Bulletins',
    summary:
      'Verified emergency bulletins and conflicting-alert detection will be wired in an upcoming phase.',
  },
  safe: {
    title: "I'm Safe Check-In",
    summary:
      'Community safety check-ins and name search with offline queuing will be wired in an upcoming phase.',
  },
};

export function App() {
  const {
    browserOnline,
    simulatedOutage,
    effectiveOnline,
    queuedCount,
    toggleSimulatedOutage,
  } = useNetworkStatus();

  const [swCached, setSwCached] = useState(false);
  const [selectedAction, setSelectedAction] = useState<HomeAction | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'info') => {
      setToast({ id: Date.now(), text, tone });
    },
    [],
  );

  // Auto-dismiss toasts after 4 seconds
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Register the PWA service worker so the app shell caches for offline launches
  useEffect(() => {
    try {
      registerSW({
        immediate: true,
        onOfflineReady() {
          setSwCached(true);
          showToast('App shell cached — ready to open offline.', 'success');
        },
      });
    } catch {
      // Service worker registration may be unavailable in unsupported contexts
    }
  }, [showToast]);

  const handleToggleOutage = () => {
    const next = !simulatedOutage;
    toggleSimulatedOutage();
    showToast(
      next
        ? 'Outage simulation enabled: app forced offline.'
        : 'Outage simulation ended: connectivity restored.',
      next ? 'warning' : 'success',
    );
  };

  const handleActionClick = (action: HomeAction) => {
    setSelectedAction(action);
    showToast(ACTION_PREVIEW[action].summary, 'info');
  };

  return (
    <div className="flex min-h-dvh flex-col bg-slate-950 text-slate-100">
      <StatusBar
        effectiveOnline={effectiveOnline}
        browserOnline={browserOnline}
        simulatedOutage={simulatedOutage}
        queuedCount={queuedCount}
        onToggleOutage={handleToggleOutage}
      />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col gap-6 px-4 py-6 sm:py-8">
        {/* Self-explanatory intro banner for judges and first-time visitors */}
        <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center rounded-full bg-amber-500/15 px-3 py-1 text-xs font-semibold text-amber-300 ring-1 ring-amber-500/30">
              Emergency Communication Network
            </span>
            <span className="text-xs font-medium text-slate-400">
              {swCached ? 'PWA Cache: Ready offline' : 'PWA Cache: Active in build/preview'}
            </span>
          </div>

          <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
            Stay connected when networks fail.
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
            Signal Ark is an offline-first emergency PWA. Report urgent SOS needs,
            verify community bulletins, and let family know you are safe — even
            during a complete communication blackout. No login required.
          </p>
        </section>

        {/* Three primary big action buttons */}
        <section aria-label="Primary emergency actions">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <ActionCard
              title="Send SOS"
              description="Request medical, rescue, shelter, or food/water help. Queues offline automatically."
              badge="Urgent"
              accent="sos"
              icon={<AlertTriangleIcon className="h-6 w-6" />}
              onClick={() => handleActionClick('sos')}
            />
            <ActionCard
              title="Check Bulletins"
              description="Read verified official updates and detect conflicting emergency alerts."
              badge="Verified Info"
              accent="bulletins"
              icon={<NewspaperIcon className="h-6 w-6" />}
              onClick={() => handleActionClick('bulletins')}
            />
            <ActionCard
              title="I'm Safe"
              description="Post a safety check-in or search by name to confirm loved ones are okay."
              badge="Check-In"
              accent="safe"
              icon={<ShieldCheckIcon className="h-6 w-6" />}
              onClick={() => handleActionClick('safe')}
            />
          </div>
        </section>

        {/* Visible feedback area when user taps an action during Phase 1 */}
        <section
          aria-live="polite"
          className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-5"
        >
          {selectedAction ? (
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-100">
                  {ACTION_PREVIEW[selectedAction].title}
                </p>
                <p className="mt-0.5 text-sm text-slate-400">
                  {ACTION_PREVIEW[selectedAction].summary}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAction(null)}
                className="mt-3 w-fit cursor-pointer rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-slate-800 sm:mt-0"
              >
                Clear
              </button>
            </div>
          ) : (
            <p className="text-sm text-slate-400">
              <strong className="font-semibold text-slate-200">
                Try testing Phase 1:
              </strong>{' '}
              Click <span className="text-amber-300">Simulate Outage</span> in the
              top header to force offline mode, or tap any action above to verify
              mobile-friendly feedback.
            </p>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-900 px-4 py-4 text-center text-xs text-slate-500">
        Signal Ark • Offline-First Emergency Communication PWA • Phase 1 Shell
      </footer>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
